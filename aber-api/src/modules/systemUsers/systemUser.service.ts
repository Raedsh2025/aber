import { AppError } from '../../shared/AppError';
import type { SystemUserDto, SystemUserRepository } from './systemUser.repository';
export interface SystemUserService {
  list(): Promise<SystemUserDto[]>;
  setActive(id: string, active: boolean, actorId: string): Promise<SystemUserDto>;
}
export function createSystemUserService(repo: SystemUserRepository): SystemUserService {
  return {
    list: () => repo.list(),
    async setActive(id, active, actorId) {
      if (!active && id === actorId) {
        throw new AppError(409, 'CANNOT_DEACTIVATE_SELF', 'لا يمكنك تعطيل حسابك الحالي');
      }
      const user = await repo.setActive(id, active);
      if (!user) throw new AppError(409, 'USER_NOT_FOUND_OR_LAST_ADMIN', 'تعذّر تغيير حالة الحساب؛ قد يكون الحساب غير موجود أو آخر حساب نشط للإدارة العامة');
      return user;
    },
  };
}
