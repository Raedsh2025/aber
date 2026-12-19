import { z } from 'zod';

export const COMPANY_STATUSES = ['pending', 'approved', 'suspended'] as const;

const optionalPhone = z
  .string()
  .trim()
  .regex(/^\\+?[0-9]{9,15}$/)
  .optional()
  .or(z.literal(''));

export const companyIdParams = z.object({ id: z.uuid() });
export const updateCompanyStatusBody = z.object({ status: z.enum(COMPANY_STATUSES) });

export const createCompanyBody = z.object({
  name: z.string().trim().min(2).max(120),
  phone: optionalPhone,
  status: z.enum(COMPANY_STATUSES).default('pending'),
  admin: z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.email().trim().toLowerCase(),
    phone: optionalPhone,
    password: z.string().min(8).max(72),
  }),
});

export type UpdateCompanyStatusBody = z.infer<typeof updateCompanyStatusBody>;
export type CreateCompanyBody = z.infer<typeof createCompanyBody>;
