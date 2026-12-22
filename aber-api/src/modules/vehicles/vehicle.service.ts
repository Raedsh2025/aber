import type { UpdateVehicleBody } from './vehicle.schema';
import type { AuthUser } from '../../middlewares/authenticate';
import { AppError } from '../../shared/AppError';
import type { VehicleDto, VehicleRepository } from './vehicle.repository';
import type { CreateVehicleBody } from './vehicle.schema';

export interface VehicleService {
  update(user: AuthUser, id: string, body: UpdateVehicleBody): Promise<void>;
  list(user: AuthUser): Promise<VehicleDto[]>;
  create(user: AuthUser, body: CreateVehicleBody): Promise<VehicleDto>;
}

function requireCompany(user: AuthUser): string {
  if (!user.companyId) throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بشركة');
  return user.companyId;
}

export function createVehicleService(repo: VehicleRepository): VehicleService {
  return {
    async update(user, id, body) {
      if (user.role !== 'system_admin' || !user.companyId)
        throw new AppError(403, 'FORBIDDEN', 'التعديل متاح للإدارة العامة فقط');
      try {
        const updated = await repo.update(user.companyId, id, body);
        if (updated === 'busy')
          throw new AppError(
            409,
            'IN_USE',
            'المركبة مرتبطة برحلة مفتوحة. استبدلها في الرحلة أو أغلق الرحلة أولاً.',
          );
        if (!updated) throw new AppError(404, 'NOT_FOUND', 'السجل غير موجود في شركتك');
      } catch (error) {
        if (typeof error === 'object' && error && 'code' in error && error.code === '23505')
          throw new AppError(409, 'DUPLICATE', 'رقم اللوحة مستخدم في الشركة');
        throw error;
      }
    },
    list: (user) => repo.listByCompany(requireCompany(user)),

    async create(user, body) {
      const created = await repo.insert({ companyId: requireCompany(user), ...body });
      if (!created) throw new AppError(409, 'PLATE_EXISTS', 'رقم اللوحة مسجّل مسبقًا');
      return created;
    },
  };
}
