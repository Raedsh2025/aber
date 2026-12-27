import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/domain/entities/User';

const branchDaily = vi.fn();
const settle = vi.fn();
const getByTracking = vi.fn();
vi.mock('@/app/container', () => ({
  authRepository: {},
  reportRepository: {
    settle: (id: string) => settle(id),
    branchDaily: (...a: unknown[]) => branchDaily(...a),
  },
  shipmentRepository: { getByTrackingNumber: (...a: unknown[]) => getByTracking(...a) },
  branchRepository: {
    list: () =>
      Promise.resolve([
        {
          id: 'b1',
          name: 'فرع حلب',
          governorateCode: 'ALP',
          governorateName: 'حلب',
          address: null,
        },
      ]),
  },
}));

const { BranchDailyReportPage, BranchReportRoute } = await import('./BranchDailyReportPage');
const { ShipmentLabelPage } = await import('../shipments/ShipmentLabelPage');
const { useAuthStore } = await import('@/presentation/stores/authStore');

const user = (role: User['role']): User => ({
  id: 'u',
  fullName: 'اختبار',
  email: 'a@example.test',
  role,
  companyId: 'c',
  branchId: null,
});

const report = {
  date: '2026-11-25',
  branchId: 'b1',
  branchName: 'فرع حلب',
  shipmentsCount: 3,
  totalWeightKg: 40,
  totalPrice: 90000,
  totalCod: 5000,
  collectedCod: 3000,
  settledCod: 2000,
  pendingCod: 1000,
  collections: [
    {
      id: 'p1',
      trackingNumber: 'AB123456',
      amount: 1000,
      settled: false,
      settledAt: null,
      settledBy: null,
    },
  ],
  byStatus: { received: 3 },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BranchDailyReportPage', () => {
  it('loads the own-branch report for branch staff without choosing a branch', async () => {
    useAuthStore.setState({ user: user('branch_staff') });
    branchDaily.mockResolvedValue(report);
    render(<BranchDailyReportPage />);
    expect(await screen.findByText('90,000')).toBeTruthy();
    fireEvent.click(screen.getByText('التحصيل والتسويات'));
    expect(screen.getByText('AB123456')).toBeTruthy();
    expect(screen.queryByText('تسجيل التسوية')).toBeNull();
    fireEvent.click(screen.getByText('الملخص'));
    expect(screen.getByText('المطلوب عند التسليم')).toBeTruthy();
    expect(screen.getByText('المبلغ المحصّل')).toBeTruthy();
    expect(screen.getByText('المبلغ المُسوّى')).toBeTruthy();
    expect(screen.getByText('المتبقي للتسوية')).toBeTruthy();
    expect(branchDaily).toHaveBeenCalledWith({ date: undefined, branchId: undefined });
    expect(screen.queryByText('اختر فرعًا لعرض تقريره')).toBeNull();
  });

  it('shows COD collections even when no new shipments were created that day', async () => {
    useAuthStore.setState({ user: user('branch_staff') });
    branchDaily.mockResolvedValueOnce({
      ...report,
      shipmentsCount: 0,
      totalCod: 0,
      totalWeightKg: 0,
      totalPrice: 0,
      byStatus: {},
    });
    render(<BranchDailyReportPage />);
    expect(await screen.findByText('المبلغ المحصّل')).toBeTruthy();
    expect(screen.queryByText('لا توجد شحنات في هذا اليوم')).toBeNull();
  });

  it('asks a company admin to choose a branch, then loads it', async () => {
    useAuthStore.setState({ user: user('system_admin') });
    branchDaily.mockResolvedValue(report);
    render(<BranchDailyReportPage />);
    expect(await screen.findByText('اختر فرعًا لعرض تقريره')).toBeTruthy();
    expect(branchDaily).not.toHaveBeenCalled();
    await screen.findByText('فرع حلب');
    fireEvent.change(screen.getByLabelText('الفرع'), { target: { value: 'b1' } });
    await waitFor(() =>
      expect(branchDaily).toHaveBeenCalledWith({ date: undefined, branchId: 'b1' }),
    );
  });

  it('shows an empty state for a day without shipments and an error with retry', async () => {
    useAuthStore.setState({ user: user('branch_staff') });
    branchDaily.mockResolvedValueOnce({
      ...report,
      shipmentsCount: 0,
      collectedCod: 0,
      settledCod: 0,
      pendingCod: 0,
      byStatus: {},
    });
    render(<BranchDailyReportPage />);
    expect(await screen.findByText('لا توجد شحنات في هذا اليوم')).toBeTruthy();
    cleanup();
    branchDaily.mockRejectedValueOnce(new Error('تعذّر تحميل التقرير'));
    render(<BranchDailyReportPage />);
    expect(await screen.findByText('تعذّر تحميل التقرير')).toBeTruthy();
  });
});

describe('ShipmentLabelPage', () => {
  const renderLabel = (receipt = false): void => {
    render(
      <MemoryRouter initialEntries={['/branch/shipments/AB260000001/label']}>
        <Routes>
          <Route
            path="/branch/shipments/:trackingNumber/label"
            element={<ShipmentLabelPage receipt={receipt} />}
          />
        </Routes>
      </MemoryRouter>,
    );
  };

  it('prints only a delivered shipment and omits private history', async () => {
    getByTracking.mockResolvedValue({
      trackingNumber: 'AB260000001',
      receiverName: 'مريم',
      status: 'delivered',
      codAmount: 75000,
      weightKg: 8,
      tracking: {
        originGovernorate: 'حلب',
        destGovernorate: 'دمشق',
        history: [{ status: 'delivered', changedAt: '2026-01-01T12:00:00Z', note: 'internal' }],
      },
    });
    renderLabel(true);
    expect(await screen.findByText('إيصال تسليم شحنة')).toBeTruthy();
    expect(screen.getByText('75,000 ل.س')).toBeTruthy();
    expect(screen.queryByText('internal')).toBeNull();
  });
  it('does not offer a receipt before delivery', async () => {
    getByTracking.mockResolvedValue({ trackingNumber: 'AB260000001', status: 'arrived' });
    renderLabel(true);
    await screen.findByText(/يتوفر الإيصال بعد التسليم/);
    expect(screen.queryByText('طباعة / حفظ PDF')).toBeNull();
  });
  it('shows the tracking number and receiver on the label', async () => {
    getByTracking.mockResolvedValue({
      trackingNumber: 'AB260000001',
      receiverName: 'مستلم',
      receiverPhone: '0944000000',
      goodsType: 'normal',
      weightKg: 5,
      codAmount: 0,
    });
    renderLabel();
    expect(await screen.findByText('AB260000001')).toBeTruthy();
    expect(screen.getByText('مستلم')).toBeTruthy();
    expect(getByTracking).toHaveBeenCalledWith('AB260000001');
  });

  it('shows an error when the shipment cannot be loaded', async () => {
    getByTracking.mockRejectedValue(new Error('الشحنة غير موجودة'));
    renderLabel();
    expect(await screen.findByText('الشحنة غير موجودة')).toBeTruthy();
  });
});

it('requires confirmation before settling and reloads the branch report', async () => {
  useAuthStore.setState({ user: user('system_admin') });
  branchDaily.mockResolvedValue(report);
  settle.mockResolvedValue(undefined);
  render(<BranchDailyReportPage />);
  await screen.findByText('فرع حلب');
  fireEvent.change(screen.getByLabelText('الفرع'), { target: { value: 'b1' } });
  fireEvent.click(await screen.findByText('التحصيل والتسويات'));
  fireEvent.click(await screen.findByText('تسجيل التسوية'));
  fireEvent.click(screen.getByText('إلغاء'));
  expect(settle).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('تسجيل التسوية'));
  branchDaily.mockResolvedValueOnce({
    ...report,
    pendingCod: 0,
    settledCod: 3000,
    collections: [{ ...report.collections[0], settled: true, settledBy: 'مدير عابر' }],
  });
  fireEvent.click(screen.getByText('تأكيد التسوية'));
  expect(await screen.findByText('مدير عابر')).toBeTruthy();
  expect(settle).toHaveBeenCalledWith('p1');
  expect(screen.queryByText('تسجيل التسوية')).toBeNull();
});

it('includes the end date in weekly totals and filters operational history', async () => {
  useAuthStore.setState({ user: user('branch_staff') });
  branchDaily.mockResolvedValue({
    ...report,
    activity: [
      {
        at: '2026-11-25T05:30:00Z',
        actor: 'منفذ العملية',
        category: 'trip',
        action: 'accept',
        reference: 'حلب',
      },
    ],
  });
  render(<BranchDailyReportPage />);
  fireEvent.click(await screen.findByText('سجل العمليات'));
  await screen.findByText('منفذ العملية');
  fireEvent.change(screen.getByLabelText(/التاريخ/), { target: { value: '2026-11-25' } });
  fireEvent.change(screen.getByLabelText('الفترة'), { target: { value: '7' } });
  await screen.findByText('منفذ العملية');
  expect(branchDaily).toHaveBeenLastCalledWith(
    expect.objectContaining({ fromDate: '2026-11-19', date: '2026-11-25' }),
  );
  fireEvent.change(screen.getByLabelText('نوع العملية'), { target: { value: 'settlement' } });
  expect(screen.getByText('لا توجد عمليات مطابقة')).toBeTruthy();
});

it('filters collection totals without changing the report or offering branch staff settlement or ledger actions', async () => {
  useAuthStore.setState({ user: user('branch_staff') });
  branchDaily.mockResolvedValue({
    ...report,
    ledger: { opening: 0, expenses: [] },
    collections: [
      ...report.collections,
      { ...report.collections[0], id: 'p2', trackingNumber: 'AB789', settled: true, amount: 2000 },
    ],
  });
  render(<BranchDailyReportPage />);
  fireEvent.click(await screen.findByText('التحصيل والتسويات'));
  expect(screen.queryByText('العهدة والمصروفات')).toBeNull();
  expect(screen.queryByText('تسجيل التسوية')).toBeNull();
  fireEvent.change(screen.getByLabelText('حالة التسوية'), { target: { value: 'pending' } });
  expect(screen.getByRole('status').textContent).toContain('1,000');
  expect(screen.getByText('AB789').closest('tr')?.classList.contains('print:table-row')).toBe(true);
  fireEvent.change(screen.getByLabelText('بحث برقم التتبع'), { target: { value: 'ab789' } });
  expect(screen.getByText('لا توجد تحصيلات مطابقة')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('حالة التسوية'), { target: { value: 'settled' } });
  expect(screen.getByRole('status').textContent).toContain('2,000');
  expect(screen.getByText(/إجمالي تحصيلات الفترة/).textContent).toContain('3,000');
  expect(branchDaily).toHaveBeenCalledTimes(1);
});

it('allows branch managers to record expenses even without shipments', async () => {
  useAuthStore.setState({ user: user('branch_manager') });
  branchDaily.mockResolvedValue({
    ...report,
    shipmentsCount: 0,
    collectedCod: 0,
    collections: [],
    date: '2020-01-02',
    ledger: { opening: 500, closing: 500, paid: 0, expenses: [] },
  });
  render(<BranchDailyReportPage />);
  fireEvent.click(await screen.findByText('العهدة والمصروفات'));
  expect(screen.getByText('تسجيل مصروف بسند')).toBeTruthy();
  expect(screen.queryByText('تسجيل التسوية')).toBeNull();
});

const reviewBranch = '11111111-1111-4111-8111-111111111111';
const reviewPath = '/branch/report?branchId=' + reviewBranch + '&date=2026-11-25&view=pending';
it('opens pending collections from a task without automatically settling', async () => {
  useAuthStore.setState({ user: user('system_admin') });
  branchDaily.mockResolvedValue({ ...report, branchId: reviewBranch });
  render(
    <MemoryRouter initialEntries={[reviewPath]}>
      <BranchReportRoute />
    </MemoryRouter>,
  );
  const select = (await screen.findByLabelText('حالة التسوية')) as HTMLSelectElement;
  expect(select.value).toBe('pending');
  expect(screen.getByText('التحصيل والتسويات').getAttribute('aria-pressed')).toBe('true');
  expect(branchDaily).toHaveBeenCalledWith({
    branchId: reviewBranch,
    date: '2026-11-25',
    fromDate: undefined,
  });
  expect(settle).not.toHaveBeenCalled();
});
it('ignores settlement task parameters for a local branch account', async () => {
  useAuthStore.setState({ user: user('branch_staff') });
  branchDaily.mockResolvedValue(report);
  render(
    <MemoryRouter initialEntries={[reviewPath]}>
      <BranchReportRoute />
    </MemoryRouter>,
  );
  await screen.findByText('الملخص');
  expect(branchDaily).toHaveBeenCalledWith({
    branchId: undefined,
    date: undefined,
    fromDate: undefined,
  });
  expect(screen.getByText('الملخص').getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByText('تسجيل التسوية')).toBeNull();
});
it('restores branch, dates and selected section when returning to the report', async () => {
  useAuthStore.setState({ user: user('system_admin') });
  branchDaily.mockResolvedValue(report);
  function Away() {
    const navigate = useNavigate();
    return <button onClick={() => navigate(-1)}>عودة للتقرير</button>;
  }
  render(
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Link to="/away">مغادرة التقرير</Link>
              <BranchReportRoute />
            </>
          }
        />
        <Route path="/away" element={<Away />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('فرع حلب');
  fireEvent.change(screen.getByLabelText('الفرع'), { target: { value: 'b1' } });
  fireEvent.change(screen.getByLabelText(/التاريخ/), { target: { value: '2026-11-25' } });
  fireEvent.change(screen.getByLabelText('الفترة'), { target: { value: '7' } });
  fireEvent.click(await screen.findByText('التحصيل والتسويات'));
  fireEvent.click(screen.getByText('مغادرة التقرير'));
  fireEvent.click(screen.getByText('عودة للتقرير'));
  expect((await screen.findByText('التحصيل والتسويات')).getAttribute('aria-pressed')).toBe('true');
  expect(branchDaily).toHaveBeenLastCalledWith({
    branchId: 'b1',
    date: '2026-11-25',
    fromDate: '2026-11-19',
  });
});
