import { fireEvent, waitFor, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/presentation/stores/authStore';
import type { ShipmentDetail, ShipmentStatus } from '@/domain/entities/Shipment';

const getManifest = vi.fn(),
  scan = vi.fn();
const suggest = vi.fn();
const setAssignment = vi.fn();
const getByTracking = vi.fn();
const deliver = vi.fn();
vi.mock('@/app/container', () => ({
  tripRepository: {
    getManifest: (...args: unknown[]) => getManifest(...args),
    scan: (...args: unknown[]) => scan(...args),
    suggest: (...args: unknown[]) => suggest(...args),
    setAssignment: (...args: unknown[]) => setAssignment(...args),
  },
  advanceShipmentStatus: vi.fn(),
  deliverShipment: (...args: unknown[]) => deliver(...args),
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

const renderPage = (branchId: string | null = 'd'): void => {
  useAuthStore.setState({
    user: {
      id: '1',
      fullName: 'test',
      email: 'test@example.test',
      role: branchId ? 'branch_staff' : 'system_admin',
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

  it('confirms physical loading from the origin employee detail page', async () => {
    getByTracking
      .mockResolvedValueOnce({ ...shipment('received'), tripId: 't1' })
      .mockResolvedValue(shipment('loaded'));
    getManifest.mockResolvedValue({
      trip: {
        id: 't1',
        status: 'scheduled',
        driverId: 'd',
        vehicleId: 'v',
        driverReadyAt: 'now',
        driverAcceptedAt: 'now',
        departureAt: '2026-04-04T10:00:00Z',
      },
      shipments: [shipment('received')],
    });
    scan.mockResolvedValue({ duplicate: false });
    renderPage('o');
    const load = await screen.findByText('تأكيد تحميل الشحنة');
    fireEvent.click(load);
    fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(scan).not.toHaveBeenCalled();
    fireEvent.click(load);
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد التحميل' }));
    await screen.findByText(/تم التحميل. يؤكد السائق/);
    expect(scan).toHaveBeenCalledWith('t1', 'AB260000001', 'load');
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
    await screen.findByText('تسجيل مشكلة أو إرجاع');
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
    expect(buttons()).toContain('مراجعة التسليم');
    expect(screen.getByText('الوصول').closest('li')?.getAttribute('aria-current')).toBe('step');
    expect(screen.getByText('التسليم').closest('li')?.hasAttribute('aria-current')).toBe(false);
  });

  it('hides destination actions at the origin after arrival', async () => {
    getByTracking.mockResolvedValue(shipment('arrived'));
    renderPage('o');
    await screen.findByText('تسجيل مشكلة');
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
    expect(screen.queryByText('تسجيل مشكلة')).toBeNull();
    expect(screen.queryByText('التسليم برمز التحقق')).toBeNull();
  });
});
it('gives head office the operational shipment view', async () => {
  getByTracking.mockResolvedValue(shipment('arrived'));
  renderPage(null);
  await screen.findByText('سجل الحالات');
  expect(screen.getByText('مراجعة التسليم')).toBeTruthy();
  expect(screen.getByText('صفحة الطباعة')).toBeTruthy();
  expect(screen.getByText('العودة إلى القائمة').getAttribute('href')).toBe('/branch/shipments');
});

it('holds delivery until the destination accepts custody', async () => {
  getByTracking.mockResolvedValue({ ...shipment('arrived'), acceptedAt: null });
  renderPage();
  await screen.findByText('تأكيد استلام العهدة');
  expect(screen.queryByText('التسليم برمز التحقق')).toBeNull();
  expect(buttons()).not.toContain('مرتجعة');
});
it('reviews the COD without freight, accepts Arabic digits, and only submits after confirmation', async () => {
  const row = { ...shipment('arrived'), codAmount: 45000 };
  getByTracking.mockResolvedValue(row);
  renderPage();
  const field = (await screen.findByLabelText('رمز المستلم (6 أرقام)')) as HTMLInputElement;
  fireEvent.change(field, { target: { value: '١٢٣' } });
  fireEvent.click(screen.getByText('مراجعة التسليم'));
  expect(screen.getByText('أدخل رمزاً من 6 أرقام.')).toBeTruthy();
  fireEvent.change(field, { target: { value: '١٢٣ ٤٥٦' } });
  fireEvent.click(screen.getByText('مراجعة التسليم'));
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toContain('45,000');
  expect(dialog.textContent).not.toContain('46,000');
  expect(dialog.textContent).not.toContain('123456');
  fireEvent.click(screen.getByText('رجوع'));
  expect(deliver).not.toHaveBeenCalled();
  deliver.mockRejectedValueOnce(new Error('رمز التحقق غير صحيح'));
  fireEvent.click(screen.getByText('مراجعة التسليم'));
  fireEvent.click(screen.getByText('تأكيد التسليم'));
  await screen.findByText('رمز التحقق غير صحيح');
  expect(deliver).toHaveBeenCalledWith(row, '123456');
  expect(field.value).toBe('');
});
it.each([true, false])('displays the actual collection settlement flag %s', async (settled) => {
  getByTracking.mockResolvedValue({
    ...shipment('delivered'),
    codAmount: 45000,
    collection: {
      amount: 45000,
      collectedAt: '2026-02-01',
      settled,
      settledAt: settled ? '2026-02-02' : null,
    },
  });
  renderPage();
  expect(await screen.findByText(settled ? /تمت التسوية/ : /بانتظار التسوية/)).toBeTruthy();
  expect(screen.queryByText('مراجعة التسليم')).toBeNull();
});
it('does not infer settlement when a collection is unavailable', async () => {
  getByTracking.mockResolvedValue({ ...shipment('delivered'), codAmount: 45000, collection: null });
  renderPage();
  expect(await screen.findByText(/بيانات التحصيل غير متاحة/)).toBeTruthy();
  expect(screen.queryByText('بانتظار التسوية')).toBeNull();
});
