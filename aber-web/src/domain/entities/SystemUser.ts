export type SystemUserRole = 'system_admin' | 'company_admin' | 'branch_staff' | 'line_driver' | 'customer';
export interface SystemUser {
  id: string; fullName: string; email: string; phone: string | null;
  role: SystemUserRole; companyId: string | null; companyName: string | null;
  branchId: string | null; branchName: string | null; isActive: boolean; createdAt: string;
}
export const SYSTEM_USER_ROLE_LABEL: Record<SystemUserRole, string> = {
  system_admin: 'مدير النظام', company_admin: 'مدير الشركة',
  branch_staff: 'موظف فرع', line_driver: 'سائق', customer: 'عميل',
};
