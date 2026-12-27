import { it, expect } from 'vitest';
import type { Trip } from '@/domain/entities/Trip';
import { sortTrips } from './tripOrder';
it('keeps creation order separate from departure and skips past departures for next', () => {
  const rows = [
    ['A', '2026-01-03', '2026-02-01'],
    ['B', '2026-01-02', '2026-03-01'],
    ['C', '2026-01-01', '2026-01-12'],
  ].map(
    ([id, createdAt, departureAt]) => ({ id, createdAt, departureAt, status: 'scheduled' }) as Trip,
  );
  const ids = (order: string) =>
    sortTrips(rows, order, Date.parse('2026-01-15'))
      .map((x) => x.id)
      .join('');
  expect(ids('newest')).toBe('ABC');
  expect(ids('oldest')).toBe('CBA');
  expect(ids('departure')).toBe('BAC');
  expect(ids('next')).toBe('ABC');
});
