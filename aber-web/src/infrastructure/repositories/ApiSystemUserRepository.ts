import type { SystemUser } from '@/domain/entities/SystemUser';
import { http } from '../http/httpClient';
export class ApiSystemUserRepository {
  async list(): Promise<SystemUser[]> {
    const response = await http.get<{ data: SystemUser[] }>('/admin/users');
    return response.data.data;
  }
  async setActive(id: string, isActive: boolean): Promise<SystemUser> {
    const response = await http.patch<{ data: SystemUser }>(`/admin/users/${id}/status`, { isActive });
    return response.data.data;
  }
}
