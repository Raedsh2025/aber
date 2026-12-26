import { useAuthStore } from '@/presentation/stores/authStore';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BranchesPage } from './BranchesPage';
import { StaffPage } from './StaffPage';

vi.mock('@/app/container', () => ({
  branchRepository: {
    list: async () => [
      { id: '1', name: 'المركز', governorateCode: 'DAM', governorateName: 'دمشق' },
      { id: '2', name: 'المدينة', governorateCode: 'ALP', governorateName: 'حلب' },
    ],
  },
  staffRepository: {
    list: async () => [
      {
        id: 's',
        fullName: 'عامل الفرع',
        role: 'branch_staff',
        branchId: '1',
        email: 'worker@test.com',
        isActive: true,
      },
      {
        id: 's2',
        fullName: 'حساب قديم',
        role: 'branch_staff',
        branchId: '1',
        email: 'old@test.com',
        isActive: false,
      },
    ],
  },
  createStaff: vi.fn(),
  createBranch: vi.fn(),
}));

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null });
});

it('combines branch search with governorate and clears both filters', async () => {
  render(<BranchesPage />);
  await screen.findByText('المركز');
  fireEvent.change(screen.getByLabelText('تصفية حسب المحافظة'), { target: { value: 'ALP' } });
  expect(screen.queryByText('المركز')).toBeNull();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'المركز' } });
  expect(screen.getByText('لا توجد فروع مطابقة')).toBeTruthy();
  fireEvent.click(screen.getByText('مسح الفلاتر'));
  expect(screen.getByText('المركز')).toBeTruthy();
  expect(screen.getByText('المدينة')).toBeTruthy();
});

it('hides branch for drivers and resets the role on dismissal', async () => {
  render(<StaffPage />);
  const open = () => {
    fireEvent.click(screen.getByRole('button', { name: 'إضافة حساب' }));
    return within(screen.getByRole('dialog'));
  };
  const form = open();
  await form.findByText('المركز');
  fireEvent.change(form.getByLabelText('الدور'), { target: { value: 'line_driver' } });
  expect(form.queryByLabelText('الفرع')).toBeNull();
  fireEvent.click(form.getByLabelText('إغلاق'));
  expect(open().getByLabelText('الفرع')).toBeTruthy();
});

it('restricts the manager directory to branch tools and combines status with search', async () => {
  useAuthStore.setState({
    user: {
      id: 'm',
      email: 'manager@test.com',
      fullName: 'مدير',
      role: 'branch_manager',
      companyId: 'c',
      branchId: '1',
    },
  });
  render(<StaffPage />);
  await screen.findByText('عامل الفرع');
  expect(screen.queryByText('رخص السائقين')).toBeNull();
  expect(screen.queryByLabelText('تصفية حسب الفرع')).toBeNull();
  fireEvent.change(screen.getByLabelText('حالة الحساب'), { target: { value: 'disabled' } });
  expect(screen.queryByText('عامل الفرع')).toBeNull();
  expect(screen.getByText('حساب قديم')).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'worker' } });
  expect(screen.getByText('لا توجد حسابات مطابقة')).toBeTruthy();
  fireEvent.click(screen.getByText('مسح الفلاتر'));
  expect(screen.getByText('عامل الفرع')).toBeTruthy();
});
