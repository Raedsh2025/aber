import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/presentation/stores/authStore';
import { TripManifestPage } from './TripManifestPage';

const getManifest = vi.fn(),
  advance = vi.fn();
vi.mock('@/app/container', () => ({
  tripRepository: { getManifest: () => getManifest() },
  branchRepository: { list: async () => [] },
  advanceTripStatus: (...args: unknown[]) => advance(...args),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
function show(role: 'company_admin' | 'line_driver', missing: string[]) {
  useAuthStore.setState({
    user: {
      role,
      companyId: 'c',
      branchId: null,
      id: 'u',
      email: 'u@example.test',
      fullName: 'user',
    },
  });
  getManifest.mockResolvedValue({
    trip: {
      id: 'trip',
      status: 'arrived',
      departureAt: '2026-01-01T10:00:00Z',
      loadedKg: 10,
      capacityKg: 100,
      freeKg: 90,
    },
    shipments: [],
    summary: { assigned: 1, loaded: 1, arrived: 1 - missing.length, missing, notLoaded: [] },
  });
  render(
    <MemoryRouter>
      <TripManifestPage />
    </MemoryRouter>,
  );
}
it('blocks closure while a scan is missing', async () => {
  show('company_admin', ['AB01']);
  const close = await screen.findByRole('button', { name: 'إغلاق الرحلة' });
  expect(close.hasAttribute('disabled')).toBe(true);
  expect(screen.getByText('AB01')).toBeTruthy();
});
it('allows a manager to confirm closure after reconciliation', async () => {
  show('company_admin', []);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  advance.mockResolvedValue({});
  fireEvent.click(await screen.findByRole('button', { name: 'إغلاق الرحلة' }));
  expect(advance).toHaveBeenCalledWith(expect.objectContaining({ id: 'trip' }));
});
it('never offers closure to the driver', async () => {
  show('line_driver', []);
  await screen.findByText('بيان الشحنات');
  expect(screen.queryByText('إغلاق الرحلة')).toBeNull();
});
