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
  staffRepository: { list: async () => [] },
  createStaff: vi.fn(),
  createBranch: vi.fn(),
}));

afterEach(cleanup);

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
