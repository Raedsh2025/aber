import { fireEvent, waitFor, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/presentation/stores/authStore';
import type { ShipmentDetail, ShipmentStatus } from '@/domain/entities/Shipment';

const suggest = vi.fn();
const setAssignment = vi.fn();
const getByTracking = vi.fn();
vi.mock('@/app/container', () => ({
  tripRepository: {
    suggest: (...args: unknown[]) => suggest(...args),
    setAssignment: (...args: unknown[]) => setAssignment(...args),
  },
  advanceShipmentStatus: vi.fn(),
  deliverShipment: vi.fn(),
  shipmentRepository: {
    getByTrackingNumber: (...a: unknown[]) => getByTracking(...a),
  },
}));

const { ShipmentDetailPage } = await import('./ShipmentDetailPage');

const shipment = (status: ShipmentStatus): ShipmentDetail => ({
  acceptedAt: status === 'arrived' ? new Date().toISOString() : null,
  tracking: {
    trackingNumber: 'AB260000001',
    status,
    originGovernorate: 'حلب',
    destGovernorate: 'دمشق',
    history: [{ status, changedAt: '2026-11-25T00:00:00Z', note: 'private' }],
  },
  id: 's1',
  trackingNumber: 'AB260000001',
  companyId: 'c',
  originBranchId: 'o',
  destBranchId: 'd',
  tripId: null,
  senderName: 'مرسل',
  senderPhone: '0933000000',
  receiverName: 'مستلم',
  receiverPhone: '0944000000',
  goodsType: 'normal',
  weightKg: 5,
  price: 1000,
  codAmount: 0,
  status,
  createdAt: '2026-11-25T00:00:00Z',
});

const renderPage = (branchId: string | null = 'd', system = false): void => {
  useAuthStore.setState({
    user: {
      id: '1',
      fullName: 'test',
      email: 'test@example.test',
      role: system ? 'system_admin' : branchId ? 'branch_staff' : 'company_admin',
      companyId: 'c',
      branchId,
    },
  });
  render(
    <MemoryRouter initialEntries={['/branch/shipments/AB260000001']}>
      <Routes>
        <Route path="/branch/shipments/:trackingNumber" element={<ShipmentDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
};

const buttons = (): string[] => screen.queryAllByRole('button').map((b) => b.textContent ?? '');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ShipmentDetailPage status actions', () => {
  it('loads suitable trips and assigns at the origin', async () => {
    getByTracking.mockResolvedValue(shipment('received'));
    suggest.mockResolvedValue([{ id: 't1', departureAt: '2026-04-04T10:00:00Z', freeKg: 45 }]);
    setAssignment.mockResolvedValue({});
    renderPage('o');
    fireEvent.click(await screen.findByText('إسناد الشحنة'));
    expect(suggest).toHaveBeenCalledWith('o', 'd', 5);
    expect(setAssignment).toHaveBeenCalledWith('t1', 's1', true);
    await waitFor(() => expect(getByTracking).toHaveBeenCalledTimes(2));
  });

  it('offers only the last stage for incident resolution', async () => {
    const s = shipment('issue');
    s.tracking.history.unshift({ status: 'loaded', changedAt: s.createdAt });
    getByTracking.mockResolvedValue(s);
    renderPage('o');
    const button = await screen.findByText('حل المشكلة والعودة إلى محمّلة');
    expect(button.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText(/تفاصيل معالجة المشكلة/), {
      target: { value: 'تم فحص الطرد' },
    });
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(buttons()).not.toContain('مرتجعة');
  });

  it('offers only the allowed next statuses for a received shipment', async () => {
    getByTracking.mockResolvedValue(shipment('received'));
    suggest.mockResolvedValue([]);
    renderPage('o');
    await screen.findByText('تغيير الحالة');
    expect(buttons()).toEqual(expect.arrayContaining(['مرتجعة', 'مشكلة']));

    expect(buttons()).not.toContain('في الطريق');
    expect(buttons()).not.toContain('محمّلة');
    expect(screen.getByText('private')).toBeTruthy();
    expect(buttons()).not.toContain('سُلّمت');
  });

  it('does not offer delivery as a plain button; arrived shows the OTP form instead', async () => {
    getByTracking.mockResolvedValue(shipment('arrived'));
    renderPage();
    await screen.findByText('التسليم برمز التحقق');
    expect(buttons()).not.toContain('سُلّمت');
    expect(buttons()).toContain('تسليم');
    expect(screen.getByText('الوصول').closest('li')?.getAttribute('aria-current')).toBe('step');
    expect(screen.getByText('التسليم').closest('li')?.hasAttribute('aria-current')).toBe(false);
  });

  it('hides destination actions at the origin after arrival', async () => {
    getByTracking.mockResolvedValue(shipment('arrived'));
    renderPage('o');
    await screen.findByText('تغيير الحالة');
    expect(buttons()).not.toContain('مرتجعة');
    expect(screen.queryByText('التسليم برمز التحقق')).toBeNull();
  });

  it('allows company managers to deliver', async () => {
    getByTracking.mockResolvedValue(shipment('arrived'));
    renderPage(null);
    await screen.findByText('التسليم برمز التحقق');
  });

  it('offers no status action for a delivered shipment', async () => {
    getByTracking.mockResolvedValue(shipment('delivered'));
    renderPage();
    await screen.findByText('سجل الحالات');
    expect(screen.queryByText('تغيير الحالة')).toBeNull();
    expect(screen.queryByText('التسليم برمز التحقق')).toBeNull();
  });
});
it('shows system admins the history without shipment actions', async () => {
  getByTracking.mockResolvedValue(shipment('arrived'));
  renderPage(null, true);
  await screen.findByText('سجل الحالات');
  expect(screen.queryByText('تسليم')).toBeNull();
  expect(screen.queryByText('صفحة الطباعة')).toBeNull();
  expect(screen.getByText('العودة إلى القائمة').getAttribute('href')).toBe('/system/shipments');
});

it('holds delivery until the destination accepts custody', async () => {
  getByTracking.mockResolvedValue({ ...shipment('arrived'), acceptedAt: null });
  renderPage();
  await screen.findByText('تأكيد استلام العهدة');
  expect(screen.queryByText('التسليم برمز التحقق')).toBeNull();
  expect(buttons()).not.toContain('مرتجعة');
});
