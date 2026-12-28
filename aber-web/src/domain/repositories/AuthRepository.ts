import type { User } from '../entities/User';

export type LoginPortal = 'customer' | 'team';
export interface AuthRepository {
  login(
    email: string,
    password: string,
    portal?: LoginPortal,
  ): Promise<{ token: string; user: User }>;
}
