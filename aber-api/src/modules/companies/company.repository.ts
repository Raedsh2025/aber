import type { Queryable } from '../../db/pool';

export type CompanyStatus = 'pending' | 'approved' | 'suspended';

export interface CompanyDto {
  id: string;
  name: string;
  phone: string | null;
  status: CompanyStatus;
  createdAt: string;
}

export interface CompanyAdminDto {
  id: string;
  fullName: string;
  email: string;
}

export interface CreatedCompanyDto {
  company: CompanyDto;
  admin: CompanyAdminDto;
}

export interface NewCompanyWithAdmin {
  name: string;
  phone: string | null;
  status: CompanyStatus;
  adminFullName: string;
  adminEmail: string;
  adminPhone: string | null;
  adminPasswordHash: string;
}

export class DuplicateCompanyAdminEmailError extends Error {
  constructor() {
    super('Company administrator email already exists');
    this.name = 'DuplicateCompanyAdminEmailError';
  }
}

export interface CompanyRepository {
  list(): Promise<CompanyDto[]>;
  createWithAdmin(input: NewCompanyWithAdmin): Promise<CreatedCompanyDto>;
  /** Returns undefined when the company does not exist. */
  updateStatus(id: string, status: CompanyStatus): Promise<CompanyDto | undefined>;
}

const COLUMNS = `id, name, phone, status, created_at AS "createdAt"`;

type Transaction = <T>(work: (tx: Queryable) => Promise<T>) => Promise<T>;

// Repository: SQL only. Company and its first administrator are committed atomically.
export function createCompanyRepository(db: Queryable, transaction: Transaction = (work) => work(db)): CompanyRepository {
  return {
    async list() {
      const { rows } = await db.query<CompanyDto>(
        `SELECT ${COLUMNS} FROM companies ORDER BY created_at DESC`,
      );
      return rows;
    },
    createWithAdmin(input) {
      return transaction(async (tx) => {
        const companyResult = await tx.query<CompanyDto>(
          `INSERT INTO companies (name, phone, status)
           VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
          [input.name, input.phone, input.status],
        );
        const company = companyResult.rows[0];
        if (!company) throw new Error('Company insert did not return a row');

        const adminResult = await tx.query<CompanyAdminDto>(
          `INSERT INTO users (company_id, full_name, email, phone, password_hash, role)
           VALUES ($1, $2, lower($3), $4, $5, 'company_admin')
           ON CONFLICT (lower(email)) DO NOTHING
           RETURNING id, full_name AS "fullName", email`,
          [company.id, input.adminFullName, input.adminEmail, input.adminPhone, input.adminPasswordHash],
        );
        const admin = adminResult.rows[0];
        if (!admin) throw new DuplicateCompanyAdminEmailError();
        return { company, admin };
      });
    },
    async updateStatus(id, status) {
      const { rows } = await db.query<CompanyDto>(
        `UPDATE companies SET status = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
        [id, status],
      );
      return rows[0];
    },
  };
}
