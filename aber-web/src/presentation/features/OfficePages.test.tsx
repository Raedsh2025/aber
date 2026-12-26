import { cleanup, render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { afterEach, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { AlertsPage } from './AlertsPage';
import { PricingPage } from './PricingPage';
import { AdminTripsPage } from './admin/AdminTripsPage';

const { read, save, createTrip } = vi.hoisted(() => ({
  read: vi.fn(),
  save: vi.fn(),
  createTrip: vi.fn(),
}));
vi.mock('@/infrastructure/repositories/Workspace', () => ({ read, save }));
const branches = [
  { id: 'one', name: 'حلب' },
  { id: 'two', name: 'دمشق' },
];
const trip = {
  fromBranchId: 'one',
  toBranchId: 'two',
  driverId: 'd',
  vehicleId: 'v',
  departureAt: '2026-10-10T12:00Z',
  capacityKg: 1000,
  freeKg: 700,
  shipmentsCount: 1,
};
vi.mock('@/app/container', () => ({
  authRepository: {},
  createTrip,
  staffRepository: { list: async () => [] },
  vehicleRepository: {
    list: async () => [{ id: 'v', plateNumber: '60007', isActive: true, capacityKg: 1000 }],
  },
  branchRepository: { list: async () => branches },
  tripRepository: {
    list: async () => [
      { ...trip, id: 'moving', status: 'in_transit' },
      { ...trip, id: 'prior', status: 'closed' },
      { ...trip, id: 'ready', status: 'arrived', custodyComplete: true },
    ],
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  useAuthStore.setState({ user: null });
});
it('filters by read status and event type and keeps the original link', async () => {
  useAuthStore.setState({
    user: {
      id: 'u',
      companyId: 'c',
      fullName: 'مدير',
      email: 'a@test.dev',
      branchId: null,
      role: 'system_admin',
    },
  });
  read.mockResolvedValue([
    { kind: 'pending', key: 'q', link: '/requests?request=q', title: 'طلب قديم', seen: true },
    { kind: 'complaint', key: 'new', link: '/requests?request=b', title: 'AB01', seen: false },
  ]);
  render(
    <MemoryRouter>
      <AlertsPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByText('جديدة (1)'));
  expect(screen.queryByText('طلب قديم')).toBeNull();
  expect(screen.getByText('مراجعة الشكوى').closest('a')?.getAttribute('href')).toBe(
    '/requests?request=b',
  );
  fireEvent.change(screen.getByLabelText('نوع الإشعار'), { target: { value: 'request' } });
  expect(screen.getByText('لا توجد إشعارات جديدة')).toBeTruthy();
  fireEvent.click(screen.getByText('مقروءة (1)'));
  expect(screen.getByText('طلب قديم')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});
it('reverses a tariff without copying the forward rate or saving it', async () => {
  read.mockResolvedValue({
    places: [
      { code: 'ALP', name: 'حلب' },
      { code: 'DAM', name: 'دمشق' },
      { code: 'HMS', name: 'حمص' },
    ],
    prices: [{ from: 'ALP', to: 'DAM', base: 500, kg: 5, hours: 2 }],
  });
  render(<PricingPage />);
  const input = () => screen.getByLabelText('السعر الأساسي (ل.س)') as HTMLInputElement;
  await screen.findByText('تحديث التعرفة');
  expect(input().value).toBe('500');
  fireEvent.change(screen.getByLabelText('حالة التعرفة'), { target: { value: 'missing' } });
  expect(screen.getByText('لم تحدد التعرفة')).toBeTruthy();
  fireEvent.click(screen.getByText('عكس الاتجاه'));
  expect(input().value).toBe('');
  expect(screen.getByText('إضافة تعرفة')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});
it('prioritizes unfinished trips and lets an admin schedule with vehicle capacity', async () => {
  render(
    <MemoryRouter>
      <AdminTripsPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByText('تحتاج متابعة (1)'));
  expect(screen.getByText('مراجعة الإغلاق').closest('a')?.getAttribute('href')).toBe(
    '/admin/trips/ready',
  );
  expect(screen.queryByText('عرض البيان')).toBeNull();
  fireEvent.click(screen.getByText('المغلقة (1)'));
  expect(screen.getByText('عرض البيان')).toBeTruthy();
  fireEvent.click(screen.getByText('رحلة جديدة'));
  const form = within(screen.getByRole('dialog'));
  for (const [label, value] of Object.entries({
    'من فرع': 'one',
    'إلى فرع': 'two',
    المركبة: 'v',
    'موعد الانطلاق': '2035-02-11T09:00',
  })) {
    fireEvent.change(form.getByLabelText(label), { target: { value } });
  }
  expect(form.getByText(/سعة المركبة/)).toBeTruthy();
  expect(form.queryByLabelText(/السعة/)).toBeNull();
  createTrip.mockResolvedValue({});
  fireEvent.click(form.getByText('إنشاء رحلة'));
  await waitFor(() =>
    expect(createTrip).toHaveBeenCalledWith(
      expect.objectContaining({ vehicleId: 'v', fromBranchId: 'one', toBranchId: 'two' }),
    ),
  );
});
