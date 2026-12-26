import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useShipmentStore } from '@/presentation/stores/shipmentStore';
import type { User } from '@/domain/entities/User';

vi.mock('./TripAssignment', () => ({ TripAssignment: () => null }));
const estimate = vi.fn();
const create = vi.fn();
vi.mock('@/app/container', () => ({
  authRepository: {},
  estimateRepository: { estimate: (...a: unknown[]) => estimate(...a) },
  branchRepository: {
    list: () =>
      Promise.resolve([
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'فرع حلب',
          governorateCode: 'ALP',
          governorateName: 'حلب',
          address: null,
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'فرع دمشق',
          governorateCode: 'DAM',
          governorateName: 'دمشق',
          address: null,
        },
      ]),
  },
  createShipment: (...a: unknown[]) => create(...a),
}));

const { NewShipmentPage } = await import('./NewShipmentPage');
const { useAuthStore } = await import('@/presentation/stores/authStore');

const admin: User = {
  id: 'u',
  fullName: 'مدير',
  email: 'a@example.test',
  role: 'system_admin',
  companyId: 'c',
  branchId: null,
};

const renderPage = (): void => {
  render(
    <MemoryRouter>
      <NewShipmentPage />
    </MemoryRouter>,
  );
};

beforeEach(() => useAuthStore.setState({ user: admin }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  useShipmentStore.getState().clear();
});

describe('NewShipmentPage', () => {
  it('shows Arabic validation errors and does not create anything', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('إنشاء الشحنة'));
    expect(await screen.findByText('اختر فرع الانطلاق')).toBeTruthy();
    expect(screen.getAllByText('رقم هاتف غير صالح').length).toBe(2);
    expect(create).not.toHaveBeenCalled();
  });

  it('shows a live price from the server once route and weight are filled', async () => {
    estimate.mockResolvedValue({ from: 'ALP', to: 'DAM', price: 25_000, estHours: 6 });
    renderPage();
    await screen.findByText('إنشاء الشحنة');
    fireEvent.change(screen.getByLabelText('فرع الانطلاق'), {
      target: { value: '11111111-1111-4111-8111-111111111111' },
    });
    fireEvent.change(screen.getByLabelText('فرع الوجهة'), {
      target: { value: '22222222-2222-4222-8222-222222222222' },
    });
    fireEvent.change(screen.getByLabelText('الوزن (كغ)'), { target: { value: '10' } });
    expect(await screen.findByText('25,000', {}, { timeout: 3000 })).toBeTruthy();
    expect(estimate).toHaveBeenCalledWith({
      from: 'ALP',
      to: 'DAM',
      weightKg: 10,
      goodsType: 'normal',
    });
  });

  it('shows no preview before the form has a route', async () => {
    renderPage();
    await screen.findByText('إنشاء الشحنة');
    expect(estimate).not.toHaveBeenCalled();
    expect(screen.queryByText('أجرة الشحن المتوقعة')).toBeNull();
  });
});

it('clears a destination if the selected origin changes to the same branch', async () => {
  renderPage();
  const dest = (await screen.findByLabelText('فرع الوجهة')) as HTMLSelectElement;
  const id = '22222222-2222-4222-8222-222222222222';
  fireEvent.change(dest, { target: { value: id } });
  fireEvent.change(screen.getByLabelText('فرع الانطلاق'), { target: { value: id } });
  expect(dest.value).toBe('');
  expect(dest.options[2].disabled).toBe(true);
});

it('separates COD from the shipping fee, locks the branch and keeps the code off the label and global list', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const branchId = '11111111-1111-4111-8111-111111111111';
  useAuthStore.setState({ user: { ...admin, role: 'branch_staff', branchId } });
  create.mockResolvedValue({
    id: 's',
    trackingNumber: 'AB100',
    deliveryOtp: '781924',
    price: 25000,
    codAmount: 36000,
  });
  renderPage();
  const origin = (await screen.findByLabelText('فرع الانطلاق')) as HTMLSelectElement;
  expect(origin.disabled).toBe(true);
  expect(origin.value).toBe(branchId);
  for (const [label, value] of Object.entries({
    'فرع الوجهة': '22222222-2222-4222-8222-222222222222',
    'اسم المرسل': 'مرسل',
    'اسم المستلم': 'مستلم',
    'هاتف المرسل': '0992222222',
    'هاتف المستلم': '0993333333',
    'الوزن (كغ)': '5',
    'مبلغ الدفع عند الاستلام': '36000',
  })) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  expect(screen.getByText('36,000 ل.س')).toBeTruthy();
  fireEvent.click(screen.getByText('إنشاء الشحنة'));
  expect((await screen.findByText('781924')).closest('.no-print')).toBeTruthy();
  expect(useShipmentStore.getState().items[0].deliveryOtp).toBeUndefined();
  expect(screen.getByText('طباعة الملصق').getAttribute('href')).toBe(
    '/branch/shipments/AB100/label',
  );
  fireEvent.click(screen.getByText('إخفاء الرمز نهائيًا'));
  expect(screen.queryByText('781924')).toBeNull();
  fireEvent.click(screen.getByText('شحنة أخرى'));
  expect((screen.getByLabelText('فرع الانطلاق') as HTMLSelectElement).value).toBe(branchId);
  expect((screen.getByLabelText('اسم المرسل') as HTMLInputElement).value).toBe('');
});
