import { AppError } from '../../shared/AppError';
import type { SystemUserDto, SystemUserRepository } from './systemUser.repository';
export interface SystemUserService {
  list(): Promise<SystemUserDto[]>;
  setActive(id: string, active: boolean): Promise<SystemUserDto>;
}
export function createSystemUserService(repo: SystemUserRepository): SystemUserService {
  return {
    list: () => repo.list(),
    async setActive(id, active) {
      const user = await repo.setActive(id, active);
      if (!user) throw new AppError(409, 'USER_NOT_FOUND_OR_LAST_ADMIN', 'تعذّر تغيير حالة الحساب؛ قد يكون الحساب غير موجود أو آخر مدير نظام نشط');
      return user;
    },
  };
}
