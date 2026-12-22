import type { UpdateBranchBody } from './branch.schema';
import type { AuthUser } from '../../middlewares/authenticate';
import { AppError } from '../../shared/AppError';
import type { CreateBranchBody } from './branch.schema';
import type { BranchDto, BranchRepository } from './branch.repository';

export interface BranchService {
  update(user: AuthUser, id: string, body: UpdateBranchBody): Promise<void>;
  list(user: AuthUser): Promise<BranchDto[]>;
  create(user: AuthUser, body: CreateBranchBody): Promise<BranchDto>;
}

export function createBranchService(repo: BranchRepository): BranchService {
  return {
    async update(user, id, body) {
      if (user.role !== 'system_admin' || !user.companyId)
        throw new AppError(403, 'FORBIDDEN', 'التعديل متاح للإدارة العامة فقط');
      try {
        const updated = await repo.update(user.companyId, id, body);
        if (!updated) throw new AppError(404, 'NOT_FOUND', 'السجل غير موجود في شركتك');
      } catch (error) {
        if (typeof error === 'object' && error && 'code' in error && error.code === '23505')
          throw new AppError(409, 'DUPLICATE', 'يوجد فرع بهذا الاسم في المحافظة');
        throw error;
      }
    },
    list(user) {
      // Always scoped to the user's own company.
      if (!user.companyId) throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بشركة');
      return repo.listByCompany(user.companyId);
    },

    async create(user, body) {
      if (!user.companyId) throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بشركة');
      if (!(await repo.governorateExists(body.governorateCode))) {
        throw new AppError(400, 'UNKNOWN_GOVERNORATE', 'المحافظة غير معروفة');
      }
      const created = await repo.insert({
        companyId: user.companyId,
        governorateCode: body.governorateCode,
        name: body.name,
        address: body.address ?? null,
        phone: body.phone ?? null,
      });
      if (!created)
        throw new AppError(409, 'BRANCH_EXISTS', 'يوجد فرع بالاسم نفسه في هذه المحافظة');
      return created;
    },
  };
}
