import type { Company, CompanyStatus } from '../entities/Company';

export interface CreateCompanyInput {
  name: string;
  phone?: string;
  status: CompanyStatus;
  admin: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
  };
}

export interface CreatedCompany {
  company: Company;
  admin: { id: string; fullName: string; email: string };
}

export interface CompanyRepository {
  list(): Promise<Company[]>;
  create(input: CreateCompanyInput): Promise<CreatedCompany>;
  changeStatus(id: string, status: CompanyStatus): Promise<Company>;
}
