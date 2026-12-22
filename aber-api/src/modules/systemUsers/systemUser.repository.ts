import type { Queryable } from '../../db/pool';

export type SystemUserRole =
  'system_admin' | 'branch_staff' | 'branch_manager' | 'line_driver' | 'customer';
export interface SystemUserDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: SystemUserRole;
  companyId: string | null;
  companyName: string | null;
  branchId: string | null;
  branchName: string | null;
  isActive: boolean;
  createdAt: string;
}
export interface SystemUserRepository {
  list(): Promise<SystemUserDto[]>;
  setActive(id: string, active: boolean): Promise<SystemUserDto | undefined>;
}
type Transaction = <T>(work: (tx: Queryable) => Promise<T>) => Promise<T>;
const COLUMNS = `u.id, u.full_name AS "fullName", u.email, u.phone, u.role,
  u.company_id AS "companyId", c.name AS "companyName",
  u.branch_id AS "branchId", b.name AS "branchName",
  u.is_active AS "isActive", u.created_at AS "createdAt"`;
export function createSystemUserRepository(
  db: Queryable,
  transaction: Transaction,
): SystemUserRepository {
  return {
    async list() {
      const { rows } = await db.query<SystemUserDto>(
        `SELECT ${COLUMNS} FROM users u
         LEFT JOIN companies c ON c.id = u.company_id
         LEFT JOIN branches b ON b.id = u.branch_id
         ORDER BY u.created_at DESC`,
      );
      return rows;
    },
    async setActive(id, active) {
      return transaction(async (tx) => {
        // Serialize admin deactivation so two concurrent requests cannot disable the last admin.
        await tx.query("SELECT pg_advisory_xact_lock(hashtext('aber-system-admin-status'))");
        const { rows } = await tx.query<SystemUserDto>(
          `UPDATE users u SET is_active = $2
           WHERE u.id = $1
             AND ($2 = true OR u.role <> 'system_admin'
                  OR (SELECT count(*) FROM users WHERE role = 'system_admin' AND is_active = true) > 1)
           RETURNING u.id, u.full_name AS "fullName", u.email, u.phone, u.role,
             u.company_id AS "companyId", NULL::text AS "companyName",
             u.branch_id AS "branchId", NULL::text AS "branchName",
             u.is_active AS "isActive", u.created_at AS "createdAt"`,
          [id, active],
        );
        return rows[0];
      });
    },
  };
}
