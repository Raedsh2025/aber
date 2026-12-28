import type { LoginBody } from './auth.schema';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { AppError } from '../../shared/AppError';
import type { AuthRepository, UserRow } from './auth.repository';

export interface AuthServiceConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export type PublicUser = Omit<UserRow, 'passwordHash' | 'isActive'>;

export interface LoginResult {
  token: string;
  user: PublicUser;
}

export interface AuthService {
  login(email: string, password: string, portal?: LoginBody['portal']): Promise<LoginResult>;
}

// Same message for unknown email, wrong password and inactive account, so the API
// does not reveal which accounts exist.
const badCredentials = (): AppError =>
  new AppError(401, 'BAD_CREDENTIALS', 'البريد أو كلمة المرور غير صحيحة');

export function createAuthService(repo: AuthRepository, config: AuthServiceConfig): AuthService {
  return {
    async login(email, password, portal) {
      const row = await repo.findByEmail(email);
      const isValid = row?.isActive && (await bcrypt.compare(password, row.passwordHash));
      if (
        !row ||
        !isValid ||
        row.companyStatus === 'suspended' ||
        (row.companyId && row.companyStatus !== 'approved')
      )
        throw badCredentials();

      if (portal && (portal === 'customer') !== (row.role === 'customer')) {
        throw new AppError(
          403,
          'WRONG_PORTAL',
          row.role === 'customer'
            ? 'هذا حساب عميل. اختر دخول العملاء.'
            : 'هذا حساب فريق عابر. اختر دخول الإدارة.',
        );
      }
      const token = jwt.sign(
        {
          role: row.role,
          sessionVersion: row.sessionVersion ?? 0,
          companyId: row.companyId,
          branchId: row.branchId,
        },
        config.jwtSecret,
        { subject: row.id, expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'] },
      );

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { passwordHash, isActive, ...user } = row;
      return { token, user };
    },
  };
}
