import { fireEvent, waitFor, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Shipment } from '@/domain/entities/Shipment';

const list = vi.fn();
vi.mock('@/app/container', () => ({
  shipmentRepository: { list: (...a: unknown[]) => list(...a) },
}));

const { ShipmentsPage } = await import('./ShipmentsPage');
const { useShipmentStore } = await import('@/presentation/stores/shipmentStore');

const item: Shipment = {
  id: 's1',
  trackingNumber: 'AB260000001',
  companyId: 'c',
  originBranchId: 'o',
  destBranchId: 'd',
  tripId: null,
  senderName: 'a',
  senderPhone: '1',
  receiverName: 'مستلم',
  receiverPhone: '2',
  goodsType: 'fragile',
  weightKg: 5,
  price: 15000,
  codAmount: 0,
  status: 'arrived',
  createdAt: '2026-11-24T10:00:00Z',
};

const renderPage = (): void => {
  render(
    <MemoryRouter>
      <ShipmentsPage />
    </MemoryRouter>,
  );
};

describe('ShipmentsPage', () => {
  afterEach(cleanup);
  beforeEach(() => {
    list.mockReset();
    useShipmentStore.setState({ items: [], loading: false, error: null });
  });

  it('uses the extra row only to enable next page and resets offset after sorting', async () => {
    const rows = Array.from({ length: 51 }, (_, index) => ({
      ...item,
      id: String(index),
      trackingNumber: 'AB' + index,
    }));
    list.mockResolvedValueOnce(rows).mockResolvedValueOnce([rows[50]]).mockResolvedValue([]);
    renderPage();
    fireEvent.click(await screen.findByText('التالي'));
    expect(await screen.findByText('AB50')).toBeTruthy();
    expect(list).toHaveBeenLastCalledWith({ limit: 51, offset: 50, order: 'newest' });
    fireEvent.change(screen.getByLabelText('ترتيب الشحنات'), { target: { value: 'oldest' } });
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({ limit: 51, offset: 0, order: 'oldest' }),
    );
  });
  it('shows rows with a status badge', async () => {
    list.mockResolvedValue([item]);
    renderPage();
    expect(await screen.findByText('AB260000001')).toBeTruthy();
    expect(screen.getAllByText('وصلت الفرع').length).toBeGreaterThan(0);
  });

  it('restores a status filter and clears it on demand', async () => {
    list.mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={['/branch/shipments?status=arrived']}>
        <ShipmentsPage />
      </MemoryRouter>,
    );
    await screen.findByText('لا توجد شحنات');
    expect(list).toHaveBeenCalledWith({ limit: 51, offset: 0, order: 'newest', status: 'arrived' });
    fireEvent.click(screen.getByText('مسح الفلاتر'));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({ limit: 51, offset: 0, order: 'newest' }),
    );
  });

  it('keeps the most recent response when an older search finishes late', async () => {
    let finish!: (items: Shipment[]) => void;
    list
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce([item]);
    const fetch = useShipmentStore.getState().fetch;
    const pending = fetch({ search: 'old' });
    await fetch({ search: 'new' });
    finish([]);
    await pending;
    expect(useShipmentStore.getState().items).toEqual([item]);
  });

  it('shows the empty state', async () => {
    list.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('لا توجد شحنات')).toBeTruthy();
  });

  it('shows an error with a retry button', async () => {
    list.mockRejectedValue(new Error('تعذّر الاتصال بالخادم'));
    renderPage();
    expect(await screen.findByText('تعذّر الاتصال بالخادم')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeTruthy();
  });
});
it('opens the operational route with shipment creation', async () => {
  list.mockResolvedValue([item]);
  render(
    <MemoryRouter>
      <ShipmentsPage />
    </MemoryRouter>,
  );
  await screen.findByText(item.trackingNumber);
  expect(screen.queryByText('شحنة جديدة')).toBeTruthy();
  expect(screen.getByText(item.trackingNumber).getAttribute('href')).toBe(
    '/branch/shipments/' + item.trackingNumber,
  );
  cleanup();
});
it('discards late list results from the previous session', async () => {
  let finish!: (items: Shipment[]) => void;
  list.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = useShipmentStore.getState().fetch();
  const { useAuthStore } = await import('@/presentation/stores/authStore');
  useAuthStore.getState().logout();
  finish([item]);
  await pending;
  expect(useShipmentStore.getState().items).toEqual([]);
});

it('separates incoming custody checks from shipments ready for delivery', async () => {
  const { useAuthStore } = await import('@/presentation/stores/authStore');
  useAuthStore.setState({
    user: {
      id: 'u',
      fullName: 'موظف',
      email: 'u@example.test',
      role: 'branch_staff',
      companyId: 'c',
      branchId: 'd',
    },
  });
  list.mockResolvedValue([]);
  try {
    render(
      <MemoryRouter initialEntries={['/branch/shipments?direction=ready']}>
        <ShipmentsPage />
      </MemoryRouter>,
    );
    await screen.findByText('لا توجد شحنات');
    expect(list).toHaveBeenLastCalledWith({
      limit: 51,
      offset: 0,
      order: 'queue',
      direction: 'ready',
    });
    fireEvent.click(screen.getByRole('button', { name: 'بانتظار العهدة' }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        limit: 51,
        offset: 0,
        order: 'queue',
        direction: 'pending',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'الصادر' }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        limit: 51,
        offset: 0,
        order: 'newest',
        direction: 'outgoing',
        stage: 'active',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'سجل الشحنات' }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        limit: 51,
        offset: 0,
        order: 'newest',
        direction: 'outgoing',
        stage: 'finished',
      }),
    );
    expect(screen.queryByRole('button', { name: 'بانتظار العهدة' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'جميع الشحنات' }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        limit: 51,
        offset: 0,
        order: 'newest',
        direction: 'outgoing',
      }),
    );
  } finally {
    cleanup();
    useAuthStore.setState({ user: null });
  }
});
