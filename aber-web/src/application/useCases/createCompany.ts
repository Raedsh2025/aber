import { z } from 'zod';
import type { CompanyRepository, CreateCompanyInput, CreatedCompany } from '@/domain/repositories/CompanyRepository';

const optionalPhone = z
  .string()
  .trim()
  .regex(/^\\+?[0-9]{9,15}$/, 'أدخل رقم هاتف صحيحًا')
  .optional()
  .or(z.literal(''));

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'اسم الشركة يجب أن يتكون من حرفين على الأقل').max(120),
  phone: optionalPhone,
  status: z.enum(['pending', 'approved', 'suspended']),
  admin: z.object({
    fullName: z.string().trim().min(2, 'أدخل اسم المدير').max(100),
    email: z.email('أدخل بريدًا إلكترونيًا صحيحًا').trim().toLowerCase(),
    phone: optionalPhone,
    password: z.string().min(8, 'كلمة المرور يجب ألا تقل عن 8 أحرف').max(72),
  }),
});

export type CreateCompanyForm = z.infer<typeof createCompanySchema>;

export const makeCreateCompany =
  (repo: CompanyRepository) =>
  (input: CreateCompanyInput): Promise<CreatedCompany> =>
    repo.create(input);
