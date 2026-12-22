import type { UpdateStaffBody } from './staff.schema';
import type { Queryable } from '../../db/pool';

export type StaffRole = 'branch_staff' | 'branch_manager' | 'line_driver';

export interface StaffDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: StaffRole;
  branchId: string | null;
  isActive: boolean;
}

export interface NewStaff {
  companyId: string;
  branchId: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: StaffRole;
}

export interface StaffRepository {
  update(companyId: string, id: string, body: UpdateStaffBody, branch?: string): Promise<boolean>;
  listByCompany(companyId: string, branch?: string): Promise<StaffDto[]>;
  branchBelongsToCompany(branchId: string, companyId: string): Promise<boolean>;
  /** Returns undefined when the email is already used. */
  insert(staff: NewStaff): Promise<StaffDto | undefined>;
}

const COLUMNS = `id, full_name AS "fullName", email, phone, role, branch_id AS "branchId", is_active AS "isActive"`;

// Repository: SQL only. No business rules here.
export function createStaffRepository(db: Queryable): StaffRepository {
  return {
    async update(companyId, id, b, branch) {
      const result = await db.query(
        `UPDATE users SET updated_at=now(),full_name=$3,phone=$4,is_active=CASE WHEN $5 THEN false ELSE is_active END WHERE company_id=$1 AND id=$2 AND role IN ('branch_staff','branch_manager','line_driver') AND ($6::uuid IS NULL OR (branch_id=$6 AND role='branch_staff'))`,
        [companyId, id, b.fullName, b.phone ?? null, b.deactivate === true, branch ?? null],
      );
      return result.rowCount === 1;
    },
    async listByCompany(companyId, branch) {
      const { rows } = await db.query<StaffDto>(
        `SELECT ${COLUMNS} FROM users
          WHERE company_id = $1 AND role IN ('branch_staff','branch_manager','line_driver') AND ($2::uuid IS NULL OR (branch_id=$2 AND role='branch_staff'))
          ORDER BY role, full_name`,
        [companyId, branch ?? null],
      );
      return rows;
    },
    async branchBelongsToCompany(branchId, companyId) {
      const { rows } = await db.query<{ id: string }>(
        'SELECT id FROM branches WHERE id = $1 AND company_id = $2',
        [branchId, companyId],
      );
      return rows.length > 0;
    },
    async insert(s) {
      const { rows } = await db.query<StaffDto>(
        `INSERT INTO users (company_id, branch_id, full_name, email, phone, password_hash, role)
         VALUES ($1, $2, $3, lower($4), $5, $6, $7)
         ON CONFLICT (lower(email)) DO NOTHING
         RETURNING ${COLUMNS}`,
        [s.companyId, s.branchId, s.fullName, s.email, s.phone, s.passwordHash, s.role],
      );
      return rows[0];
    },
  };
}
