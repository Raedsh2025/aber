import { waitFor, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DriverTripsPage } from './DriverTripsPage';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/presentation/stores/authStore';
import { TripManifestPage } from './TripManifestPage';

const startCamera = vi.fn();
vi.mock('html5-qrcode', () => ({
  Html5Qrcode: class {
    start = startCamera;
  },
}));

const scan = vi.fn(),
  getManifest = vi.fn(),
  advance = vi.fn();
vi.mock('@/app/container', () => ({
  scanShipment: (...args: unknown[]) => scan(...args),
  tripRepository: {
    list: async () => [(await getManifest()).trip],
    getManifest: () => getManifest(),
  },
  branchRepository: { list: async () => [] },
  staffRepository: { list: async () => [] },
  vehicleRepository: { list: async () => [] },
  advanceTripStatus: (...args: unknown[]) => advance(...args),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
function show(
  role: 'branch_staff' | 'system_admin' | 'line_driver' | 'branch_manager',
  missing: string[],
  branchId: string | null = null,
  status = 'arrived',
  ready = true,
  overrides: Record<string, unknown> = {},
  shipments: Record<string, unknown>[] = [],
) {
  useAuthStore.setState({
    user: {
      role,
      companyId: 'c',
      branchId,
      id: 'u',
      email: 'u@example.test',
      fullName: 'user',
    },
  });
  getManifest.mockResolvedValue({
    trip: {
      id: 'trip',
      driverId: 'u',
      vehicleId: 'v',
      fromBranchId: 'o',
      toBranchId: 'd',
      driverReadyAt: ready ? '2026-01-01' : null,
      driverAcceptedAt: '2026-01-01',
      custodyComplete: !missing.length,
      status,
      departureAt: '2026-01-01T10:00:00Z',
      loadedKg: 10,
      capacityKg: 100,
      freeKg: 90,
      ...overrides,
    },
    shipments,
    summary: { assigned: 1, loaded: 1, arrived: 1 - missing.length, missing, notLoaded: [] },
  });
  render(
    <MemoryRouter>
      <TripManifestPage />
    </MemoryRouter>,
  );
}
it('blocks closure while a scan is missing', async () => {
  show('system_admin', ['AB01']);
  const close = await screen.findByRole('button', { name: 'إغلاق الرحلة' });
  expect(close.hasAttribute('disabled')).toBe(true);
  expect(screen.getByText('AB01')).toBeTruthy();
});
it('allows a manager to confirm closure after reconciliation', async () => {
  show('system_admin', []);
  advance.mockResolvedValue({});
  fireEvent.click(await screen.findByRole('button', { name: 'إغلاق الرحلة' }));
  expect(advance).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإغلاق' }));
  await waitFor(() =>
    expect(advance).toHaveBeenCalledWith(expect.objectContaining({ id: 'trip' })),
  );
});
it('never offers closure to the driver', async () => {
  show('line_driver', []);
  await screen.findByText('بيان الشحنات');
  expect(screen.queryByText('إغلاق الرحلة')).toBeNull();
});

it('keeps a failed manual scan and accepts an immediate retry', async () => {
  scan.mockRejectedValueOnce(new Error('تعذر المسح')).mockResolvedValueOnce({ duplicate: false });
  show('line_driver', ['AB01']);
  const input = (await screen.findByLabelText('أو أدخل رقم البوليصة يدويًا')) as HTMLInputElement;
  fireEvent.change(input, { target: { value: 'ab01' } });
  fireEvent.click(screen.getByText('تسجيل'));
  await screen.findByText('تعذر المسح');
  expect(input.value).toBe('ab01');
  fireEvent.click(screen.getByText('تسجيل'));
  await waitFor(() => expect(input.value).toBe(''));
  expect(scan).toHaveBeenCalledTimes(2);
  expect(scan).toHaveBeenCalledWith(expect.objectContaining({ id: 'trip' }), 'AB01');
});
it('limits branch users to reviewing the manifest', async () => {
  show('branch_staff', []);
  await screen.findByText('للاطلاع فقط');
  expect(screen.queryByText('تشغيل الكاميرا')).toBeNull();
  expect(screen.queryByText('إغلاق الرحلة')).toBeNull();
  expect(screen.getByText('العودة إلى الرحلات').getAttribute('href')).toBe('/branch/trips');
});

it('lets the origin employee scan ready parcels without departing', async () => {
  show('branch_staff', ['AB01'], 'o', 'loading');
  expect(await screen.findByText('تشغيل الكاميرا')).toBeTruthy();
  expect(screen.queryByText('انطلاق الرحلة')).toBeNull();
});
it('lets the origin manager scan loads without starting the trip', async () => {
  show('branch_manager', ['AB01'], 'o', 'scheduled');
  expect(await screen.findByText('تشغيل الكاميرا')).toBeTruthy();
  expect(screen.queryByText('انطلاق الرحلة')).toBeNull();
});
it('waits for the assigned driver to be ready', async () => {
  show('branch_manager', ['AB01'], 'o', 'scheduled', false);
  expect(await screen.findByText(/بانتظار تأكيد السائق/)).toBeTruthy();
  expect(screen.queryByText('تشغيل الكاميرا')).toBeNull();
});
it('keeps loading unavailable to destination managers', async () => {
  show('branch_manager', ['AB01'], 'd', 'loading');
  await screen.findByText('العودة إلى الرحلات');
  expect(screen.queryByText('تشغيل الكاميرا')).toBeNull();
});

it('offers custody confirmation instead of accepting an old moving trip again', async () => {
  show('line_driver', ['AB01'], null, 'in_transit', false, { driverAcceptedAt: null });
  await screen.findByText('تأكيد تسلم العهدة');
  expect(screen.queryByText('قبول الرحلة')).toBeNull();
  expect(screen.getByText('تأكيد الوصول').hasAttribute('disabled')).toBe(true);
});
it('links the assigned driver to the blocking trip without offering readiness', async () => {
  show('line_driver', ['AB01'], null, 'scheduled', false, {
    blockedBy: 'driver',
    blockingTripId: 'old',
  });
  expect((await screen.findByText('فتح الرحلة الجارية')).getAttribute('href')).toBe(
    '/driver/trips/old',
  );
  expect(screen.queryByText('تأكيد الجاهزية')).toBeNull();
});
it('keeps acceptance available while a vehicle is busy without linking another driver', async () => {
  show('line_driver', ['AB01'], null, 'scheduled', false, {
    blockedBy: 'vehicle',
    driverAcceptedAt: null,
  });
  await screen.findByText('قبول الرحلة');
  expect(screen.queryByText('فتح الرحلة الجارية')).toBeNull();
  expect(screen.queryByText('تأكيد الجاهزية')).toBeNull();
});

it('separates awaiting custody from unscanned shipments at the destination, retaining the full print list', async () => {
  show('branch_staff', ['AB02'], 'd', 'arrived', true, {}, [
    { id: 's1', trackingNumber: 'AB01', status: 'arrived', arrived: true, weightKg: 2 },
    { id: 's2', trackingNumber: 'AB02', status: 'in_transit', arrived: false, weightKg: 3 },
  ]);
  fireEvent.click(await screen.findByText('بانتظار الاستلام (1)'));
  expect(screen.getByText('تأكيد استلام العهدة')).toBeTruthy();
  const other = screen
    .getAllByText('AB02')
    .find((el) => el.closest('li'))!
    .closest('li')!;
  expect(other.classList.contains('hidden')).toBe(true);
  expect(other.classList.contains('print:flex')).toBe(true);
  fireEvent.change(screen.getByLabelText('بحث برقم البوليصة'), { target: { value: 'ab02' } });
  expect(screen.getByText('لا توجد شحنات مطابقة')).toBeTruthy();
  fireEvent.click(screen.getByText('غير الممسوحة (1)'));
  expect(other.classList.contains('hidden')).toBe(false);
  expect(screen.queryByText('تشغيل الكاميرا')).toBeNull();
  fireEvent.click(screen.getByText('مسح الفلاتر'));
  expect(screen.queryByText('مسح الفلاتر')).toBeNull();
});

it('keeps manual scanning usable if camera permission is denied', async () => {
  startCamera.mockRejectedValueOnce(new Error('denied'));
  show('line_driver', ['AB01']);
  const button = await screen.findByText('تشغيل الكاميرا');
  expect(startCamera).not.toHaveBeenCalled();
  fireEvent.click(button);
  await screen.findByText(/تعذّر فتح الكاميرا/);
  expect(startCamera).toHaveBeenCalledTimes(1);
  scan.mockResolvedValueOnce({ duplicate: false, shipment: { trackingNumber: 'AB01' } });
  fireEvent.change(screen.getByLabelText('أو أدخل رقم البوليصة يدويًا'), {
    target: { value: 'ab01' },
  });
  fireEvent.click(screen.getByText('تسجيل'));
  await waitFor(() =>
    expect(scan).toHaveBeenCalledWith(expect.objectContaining({ id: 'trip' }), 'AB01'),
  );
});
it('returns from a closed manifest to the filtered driver archive', async () => {
  show('line_driver', [], null, 'closed');
  cleanup();
  render(
    <MemoryRouter initialEntries={['/driver/history']}>
      <Routes>
        <Route path="/driver/history" element={<DriverTripsPage archive />} />
        <Route path="/driver/trips/:tripId" element={<TripManifestPage />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('مراجعة البيان');
  fireEvent.change(screen.getByLabelText('البحث في الرحلات'), { target: { value: 'trip' } });
  fireEvent.change(screen.getByLabelText('حالة الإغلاق'), { target: { value: 'closed' } });
  fireEvent.click(screen.getByText('مراجعة البيان'));
  fireEvent.click(await screen.findByText('العودة إلى سجل الرحلات'));
  await screen.findByText('مراجعة البيان');
  expect((screen.getByLabelText('البحث في الرحلات') as HTMLInputElement).value).toBe('trip');
  expect((screen.getByLabelText('حالة الإغلاق') as HTMLSelectElement).value).toBe('closed');
});
it.each([
  ['loaded', true],
  ['returned', false],
  ['issue', false],
] as const)('checks a scanned %s parcel against departure rules', async (status, enabled) => {
  show('line_driver', [], null, 'loading', true, { custodyComplete: false }, [
    { id: 's', trackingNumber: 'AB01', weightKg: 12, status, loaded: true, arrived: false },
  ]);
  const button = await screen.findByRole('button', { name: 'انطلاق الرحلة' });
  expect(button.hasAttribute('disabled')).toBe(!enabled);
  expect(
    screen.getByText(enabled ? 'اكتملت متطلبات الانطلاق' : 'المتبقي قبل الانطلاق'),
  ).toBeTruthy();
});
it('shows simultaneous blockers and prevents departure even after scanning', async () => {
  show(
    'line_driver',
    [],
    null,
    'loading',
    true,
    { custodyComplete: false, blockedBy: 'vehicle', dispatchAlert: 'عطل' },
    [
      {
        id: 's',
        trackingNumber: 'AB01',
        weightKg: 12,
        status: 'loaded',
        loaded: true,
        arrived: false,
      },
    ],
  );
  expect(
    (await screen.findByRole('button', { name: 'انطلاق الرحلة' })).hasAttribute('disabled'),
  ).toBe(true);
  expect(screen.getByText(/معالجة بلاغ الرحلة المفتوح/)).toBeTruthy();
  expect(screen.getByText(/المركبة مشغولة ·/)).toBeTruthy();
});

const arrivalRows = [
  { id: 'a', trackingNumber: 'PK01', weightKg: 1, status: 'arrived', loaded: true, arrived: true },
  {
    id: 'b',
    trackingNumber: 'PK02',
    weightKg: 1,
    status: 'in_transit',
    loaded: true,
    arrived: false,
  },
  {
    id: 'c',
    trackingNumber: 'PK03',
    weightKg: 1,
    status: 'arrived',
    loaded: true,
    arrived: true,
    acceptedAt: '2026-01-02',
  },
  {
    id: 'd',
    trackingNumber: 'PK04',
    weightKg: 1,
    status: 'returned',
    loaded: true,
    arrived: true,
    acceptedAt: '2026-01-01',
  },
];
it('takes the destination directly to scanned parcels and clears an unrelated query', async () => {
  show('branch_manager', ['PK02'], 'd', 'arrived', true, {}, arrivalRows);
  const search = (await screen.findByLabelText('بحث برقم البوليصة')) as HTMLInputElement;
  fireEvent.change(search, { target: { value: 'PK02' } });
  fireEvent.click(screen.getByRole('button', { name: /بانتظار العهدة 1/ }));
  expect(search.value).toBe('');
  expect(screen.getByText('تأكيد استلام العهدة').closest('li')?.classList.contains('hidden')).toBe(
    false,
  );
  fireEvent.click(screen.getByRole('button', { name: 'استلمها الفرع 1' }));
  expect(screen.getByText('PK03').closest('li')?.classList.contains('hidden')).toBe(false);
  expect(screen.getByText('PK04').closest('li')?.classList.contains('hidden')).toBe(true);
  expect(screen.getByText('شحنات الفرع الجاهزة للتسليم').getAttribute('href')).toBe(
    '/branch/shipments?direction=ready',
  );
  expect(screen.queryByText('تشغيل الكاميرا')).toBeNull();
});
it('keeps acceptance exclusive to the destination and points drivers to outstanding scans', async () => {
  show('line_driver', ['PK02'], null, 'arrived', true, {}, arrivalRows);
  fireEvent.click(await screen.findByRole('button', { name: 'باقي التفريغ 1' }));
  expect(screen.getByText('لم يُمسح عند التفريغ').closest('li')?.classList.contains('hidden')).toBe(
    false,
  );
  expect(screen.getByText('PK01').closest('li')?.classList.contains('hidden')).toBe(true);
  expect(screen.queryByText('تأكيد استلام العهدة')).toBeNull();
  expect(screen.queryByText('شحنات الفرع الجاهزة للتسليم')).toBeNull();
  expect(screen.getByText('المتبقي للمسح · 1')).toBeTruthy();
});
