import type { UpdateStaffBody } from './staff.schema';
import bcrypt from 'bcryptjs';
import type { AuthUser } from '../../middlewares/authenticate';
import { AppError } from '../../shared/AppError';
import type { StaffDto, StaffRepository } from './staff.repository';
import type { CreateStaffBody } from './staff.schema';

const BCRYPT_ROUNDS = 12;

export interface StaffService {
  update(user: AuthUser, id: string, body: UpdateStaffBody): Promise<void>;
  list(user: AuthUser): Promise<StaffDto[]>;
  create(user: AuthUser, body: CreateStaffBody): Promise<StaffDto>;
}

function requireCompany(user: AuthUser): string {
  if (!user.companyId) throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بشركة');
  return user.companyId;
}

function scope(user: AuthUser) {
  if (user.role === 'system_admin') return undefined;
  if (user.role === 'branch_manager' && user.branchId) return user.branchId;
  throw new AppError(403, 'FORBIDDEN', 'لا تملك صلاحية إدارة الموظفين');
}
export function createStaffService(repo: StaffRepository): StaffService {
  return {
    async update(user, id, body) {
      const updated = await repo.update(requireCompany(user), id, body, scope(user));
      if (!updated) throw new AppError(404, 'NOT_FOUND', 'السجل غير موجود في شركتك');
    },
    list: (user) => repo.listByCompany(requireCompany(user), scope(user)),

    async create(user, body) {
      const companyId = requireCompany(user);
      const own = scope(user);
      if (own && (body.role !== 'branch_staff' || body.branchId !== own))
        throw new AppError(403, 'FORBIDDEN', 'يمكنك إضافة موظف في فرعك فقط');
      const branchId = body.role !== 'line_driver' ? (body.branchId ?? null) : null;
      // Company scope: the branch must belong to the caller's company.
      if (branchId && !(await repo.branchBelongsToCompany(branchId, companyId))) {
        throw new AppError(403, 'FORBIDDEN', 'الفرع لا يتبع شركتك');
      }
      const created = await repo.insert({
        companyId,
        branchId,
        fullName: body.fullName,
        email: body.email,
        phone: body.phone ?? null,
        passwordHash: await bcrypt.hash(body.password, BCRYPT_ROUNDS),
        role: body.role,
      });
      if (!created) throw new AppError(409, 'EMAIL_EXISTS', 'البريد الإلكتروني مستخدم مسبقًا');
      return created;
    },
  };
}
