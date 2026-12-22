export type Role = 'system_admin' | 'branch_staff' | 'branch_manager' | 'line_driver' | 'customer';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  companyId: string | null;
  branchId: string | null;
}

export const ROLE_LABEL: Record<Role, string> = {
  system_admin: 'الإدارة العامة',
  branch_manager: 'مدير الفرع',
  branch_staff: 'موظف الفرع',
  line_driver: 'سائق الخط',
  customer: 'عميل (تتبع وتقدير سعر)',
};

export const isBranchRole = (role?: string) => role === 'branch_staff' || role === 'branch_manager';
