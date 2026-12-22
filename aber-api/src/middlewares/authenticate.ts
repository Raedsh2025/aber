import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../shared/AppError';

export type Role = 'system_admin' | 'branch_staff' | 'branch_manager' | 'line_driver' | 'customer';

export interface AuthUser {
  id: string;
  role: Role;
  sessionVersion?: number;
  companyId: string | null;
  branchId: string | null;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

const BEARER_PREFIX = 'Bearer ';

export type LoadCurrentUser = (userId: string) => Promise<AuthUser | null>;

// The secret and live-user lookup are injected so the middleware remains independently testable.
export function createAuthenticate(
  jwtSecret: string,
  loadCompanyStatus?: (companyId: string) => Promise<'pending' | 'approved' | 'suspended' | null>,
  loadCurrentUser?: LoadCurrentUser,
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new AppError(401, 'UNAUTHENTICATED', 'يلزم تسجيل الدخول');
    }
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(header.slice(BEARER_PREFIX.length), jwtSecret) as jwt.JwtPayload;
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'الجلسة غير صالحة أو منتهية');
    }

    const userId = String(payload.sub ?? '');
    if (!userId) throw new AppError(401, 'INVALID_TOKEN', 'الجلسة غير صالحة أو منتهية');

    // Read current role, company and branch from the database. This immediately
    // applies account deactivation and role changes to already-issued JWTs.
    const currentUser = loadCurrentUser ? await loadCurrentUser(userId) : null;
    if (loadCurrentUser && !currentUser) {
      throw new AppError(401, 'ACCOUNT_INACTIVE', 'الحساب غير نشط أو لم يعد موجوداً');
    }

    if (currentUser && (currentUser.sessionVersion ?? 0) !== (payload.sessionVersion ?? 0))
      throw new AppError(401, 'SESSION_EXPIRED', 'أعد تسجيل الدخول');
    const user: AuthUser = currentUser ?? {
      id: userId,
      role: payload.role as Role,
      companyId: (payload.companyId as string | null) ?? null,
      branchId: (payload.branchId as string | null) ?? null,
    };

    if (user.companyId && loadCompanyStatus) {
      const status = await loadCompanyStatus(user.companyId);
      if (status !== 'approved' && status !== 'suspended') {
        throw new AppError(
          403,
          'COMPANY_NOT_APPROVED',
          'يتطلب الدخول اعتماد الشركة من إدارة المنصة',
        );
      }
      if (status === 'suspended') {
        throw new AppError(
          403,
          'COMPANY_SUSPENDED',
          'تم إيقاف الشركة، يرجى التواصل مع إدارة المنصة',
        );
      }
    }
    req.user = user;
    next();
  };
}

export const isBranchRole = (role?: string) => role === 'branch_staff' || role === 'branch_manager';
