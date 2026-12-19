import bcrypt from 'bcryptjs';
import { AppError } from '../../shared/AppError';
import type {
  CompanyDto,
  CompanyRepository,
  CompanyStatus,
  CreatedCompanyDto,
} from './company.repository';
import { DuplicateCompanyAdminEmailError } from './company.repository';
import type { CreateCompanyBody } from './company.schema';

const BCRYPT_ROUNDS = 12;

export interface CompanyService {
  list(): Promise<CompanyDto[]>;
  create(body: CreateCompanyBody): Promise<CreatedCompanyDto>;
  setStatus(id: string, status: CompanyStatus): Promise<CompanyDto>;
}

export function createCompanyService(repo: CompanyRepository): CompanyService {
  return {
    list: () => repo.list(),

    async create(body) {
      try {
        return await repo.createWithAdmin({
          name: body.name,
          phone: body.phone || null,
          status: body.status,
          adminFullName: body.admin.fullName,
          adminEmail: body.admin.email,
          adminPhone: body.admin.phone || null,
          adminPasswordHash: await bcrypt.hash(body.admin.password, BCRYPT_ROUNDS),
        });
      } catch (error) {
        if (error instanceof DuplicateCompanyAdminEmailError) {
          throw new AppError(409, 'EMAIL_EXISTS', 'البريد الإلكتروني لمدير الشركة مستخدم مسبقًا');
        }
        throw error;
      }
    },

    async setStatus(id, status) {
      const updated = await repo.updateStatus(id, status);
      if (!updated) throw new AppError(404, 'COMPANY_NOT_FOUND', 'الشركة غير موجودة');
      return updated;
    },
  };
}
