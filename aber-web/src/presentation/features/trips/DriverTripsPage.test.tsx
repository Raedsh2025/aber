import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Trip } from '@/domain/entities/Trip';

const listTrips = vi.fn();
vi.mock('@/app/container', () => ({
  tripRepository: { list: (...a: unknown[]) => listTrips(...a) },
  branchRepository: {
    list: () =>
      Promise.resolve([
        {
          id: 'a',
          name: 'فرع دمشق',
          governorateCode: 'DAM',
          governorateName: 'دمشق',
          address: null,
        },
        { id: 'b', name: 'فرع حلب', governorateCode: 'ALP', governorateName: 'حلب', address: null },
      ]),
  },
}));

const { DriverTripsPage } = await import('./DriverTripsPage');

const trip: Trip = {
  id: 't1',
  companyId: 'c',
  fromBranchId: 'a',
  toBranchId: 'b',
  driverId: 'd',
  vehicleId: null,
  departureAt: '2026-11-25T08:00:00Z',
  estimatedArrivalAt: null,
  capacityKg: 1000,
  status: 'loading',
  loadedKg: 250,
  freeKg: 750,
  shipmentsCount: 3,
};

const renderPage = (): void => {
  render(
    <MemoryRouter>
      <DriverTripsPage />
    </MemoryRouter>,
  );
};

describe('DriverTripsPage', () => {
  afterEach(() => {
    cleanup();
    listTrips.mockReset();
  });

  it('shows the assigned trips with branch names and status', async () => {
    listTrips.mockResolvedValue([trip]);
    renderPage();
    expect(await screen.findByText('قيد التحميل')).toBeTruthy();
    expect(await screen.findByText(/فرع دمشق/)).toBeTruthy();
  });

  it('shows an empty state when no trip is assigned', async () => {
    listTrips.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('لا توجد لديك رحلات نشطة حالياً')).toBeTruthy();
  });

  it('shows an error with retry when loading fails', async () => {
    listTrips.mockRejectedValue(new Error('تعذّر تحميل الرحلات'));
    renderPage();
    expect(await screen.findByText('تعذّر تحميل الرحلات')).toBeTruthy();
    expect(screen.getByText('إعادة المحاولة')).toBeTruthy();
  });
});

it('shows only the current and nearest scheduled trip on the dashboard', async () => {
  listTrips.mockResolvedValue([
    trip,
    { ...trip, id: 'next', status: 'scheduled' },
    { ...trip, id: 'closed', status: 'closed' },
  ]);
  render(
    <MemoryRouter>
      <DriverTripsPage overview />
    </MemoryRouter>,
  );
  await screen.findByText('جارٍ التحميل');
  expect(screen.getAllByText('مراجعة التكليف')).toHaveLength(2);
  expect(screen.queryByText('مراجعة البيان')).toBeNull();
  expect(screen.getByText('الرحلة الحالية').closest('a')?.getAttribute('href')).toBe(
    '/driver/trips/t1',
  );
  expect(screen.getByText('التكليف القادم').closest('a')?.getAttribute('href')).toBe(
    '/driver/trips/next',
  );
  cleanup();
});
describe('driver workspace', () => {
  afterEach(() => {
    cleanup();
    listTrips.mockReset();
  });
  const closed = { ...trip, id: 'old', status: 'closed', plateNumber: 'OLD' };
  const handed = {
    ...trip,
    id: 'done',
    status: 'arrived',
    custodyComplete: true,
    plateNumber: 'DONE',
  };
  it('keeps completed work and filters out of the active page', async () => {
    listTrips.mockResolvedValue([closed, handed]);
    renderPage();
    expect((await screen.findByText('عرض سجل الرحلات')).getAttribute('href')).toBe(
      '/driver/history',
    );
    expect(listTrips).toHaveBeenCalledWith(undefined, true);
    expect(screen.queryByLabelText('البحث في الرحلات')).toBeNull();
    expect(screen.queryByText(/OLD|DONE|إخفاء الرحلات|البلاغات المفتوحة/)).toBeNull();
  });
  it('shows the current run first and schedules by nearest departure with inline alerts', async () => {
    const later = {
      ...trip,
      id: 'later',
      status: 'scheduled',
      departureAt: '2026-12-01T10:00:00Z',
      dispatchAlert: 'عطل المركبة',
    };
    const earlier = {
      ...later,
      id: 'early',
      departureAt: '2026-11-25T10:00:00Z',
      dispatchAlert: null,
      blockedBy: 'driver',
    };
    listTrips.mockResolvedValue([
      later,
      closed,
      earlier,
      {
        ...trip,
        status: 'in_transit',
        driverReadyAt: '2026-11-25T08:00:00Z',
        driverAcceptedAt: '2026-11-25T07:00:00Z',
      },
    ]);
    renderPage();
    await screen.findByText('الرحلة الحالية');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/driver/trips/t1',
      '/driver/trips/early',
      '/driver/trips/later',
    ]);
    expect(screen.getByText(/عطل المركبة/)).toBeTruthy();
    expect(screen.getAllByText('قبول التكليف')).toHaveLength(1);
    fireEvent.click(screen.getByText('تسليم العهدة'));
    expect(screen.getByText(/يؤكد فرع الوجهة/)).toBeTruthy();
  });
  it('filters history by closure and Damascus date without showing active work', async () => {
    listTrips.mockResolvedValue([closed, { ...handed, departureAt: '2026-11-26T22:00:00Z' }, trip]);
    render(
      <MemoryRouter>
        <DriverTripsPage archive />
      </MemoryRouter>,
    );
    await screen.findByText(/OLD/);
    expect(screen.getAllByRole('link')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('حالة الإغلاق'), { target: { value: 'closed' } });
    expect(screen.queryByText(/DONE/)).toBeNull();
    fireEvent.click(screen.getByText('مسح الفلاتر'));
    fireEvent.change(screen.getByLabelText('تاريخ الانطلاق المقرر'), {
      target: { value: '2026-11-27' },
    });
    expect(screen.getByText(/DONE/)).toBeTruthy();
    expect(screen.queryByText(/OLD/)).toBeNull();
  });
  it('keeps the branch archive separate from open trips', async () => {
    listTrips.mockResolvedValue([trip, closed]);
    render(
      <MemoryRouter>
        <DriverTripsPage branch />
      </MemoryRouter>,
    );
    await screen.findByText('قيد التحميل');
    expect(screen.queryByText(/OLD/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /سجل الرحلات/ }));
    expect(screen.getByText(/OLD/)).toBeTruthy();
    expect(screen.queryByText('قيد التحميل')).toBeNull();
  });
});
