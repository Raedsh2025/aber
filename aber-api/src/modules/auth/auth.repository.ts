import type { Queryable } from '../../db/pool';
import type { Role } from '../../middlewares/authenticate';

export interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  sessionVersion?: number;
  companyId: string | null;
  branchId: string | null;
  passwordHash: string;
  isActive: boolean;
  companyStatus?: 'pending' | 'approved' | 'suspended' | null;
}

export interface AuthRepository {
  findByEmail(email: string): Promise<UserRow | undefined>;
}

// Repository: SQL only. No business rules here.
export function createAuthRepository(db: Queryable): AuthRepository {
  return {
    async findByEmail(email) {
      const { rows } = await db.query<UserRow>(
        `SELECT u.id, u.full_name AS "fullName", u.email, u.role,u.session_version AS "sessionVersion",
                u.company_id AS "companyId", u.branch_id AS "branchId",
                u.password_hash AS "passwordHash", u.is_active AS "isActive",
                c.status AS "companyStatus"
           FROM users u
           LEFT JOIN companies c ON c.id = u.company_id
          WHERE lower(u.email) = lower($1)`,
        [email],
      );
      return rows[0];
    },
  };
}
