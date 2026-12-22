import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { QuickDispatch } from './QuickDispatch';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/infrastructure/http/httpClient', () => ({ http: { get, post } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function showPlan(data: object, admin = false) {
  get.mockResolvedValue({ data: { data } });
  const assigned = vi.fn();
  render(
    <MemoryRouter>
      <QuickDispatch id="shipment" admin={admin} assigned={assigned} />
    </MemoryRouter>,
  );
  return assigned;
}
it('shows the proposal before booking and only submits the confirmed slot and crew', async () => {
  const slot = {
    driverId: 'd',
    vehicleId: 'v',
    departureAt: '2026-03-04T10:00:00Z',
    arrivalAt: '2026-03-04T14:00:00Z',
  };
  const assigned = showPlan({
    option: { ...slot, driverName: 'سائق الاختبار', plate: 'AB123', capacity: 900, busy: true },
  });
  await screen.findByText('سائق الاختبار');
  expect(screen.getByText(/يوجد تكليف جار/)).toBeTruthy();
  expect(post).not.toHaveBeenCalled();
  post.mockResolvedValue({ data: { data: { id: 'trip' } } });
  fireEvent.click(screen.getByRole('button', { name: 'إنشاء الرحلة وإسناد الشحنة' }));
  await waitFor(() => expect(assigned).toHaveBeenCalledWith('trip'));
  expect(post).toHaveBeenCalledWith('/quick-dispatch/shipment', slot);
});
it('keeps fleet controls out of the branch when capacity is insufficient', async () => {
  showPlan({ reason: 'vehicle' });
  await screen.findByText(/لا توجد مركبة نشطة/);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});
it('directs head office to missing resources', async () => {
  showPlan({ reason: 'driver' }, true);
  expect((await screen.findByRole('link')).getAttribute('href')).toBe('/admin/staff');
});
