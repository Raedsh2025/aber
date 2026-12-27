import type { Trip } from '@/domain/entities/Trip';
export function sortTrips(rows: Trip[], order: string, now = Date.now()) {
  const upcoming = (t: Trip) =>
    !t.departedAt &&
    ['scheduled', 'loading'].includes(t.status) &&
    Date.parse(t.departureAt) >= now;
  return [...rows].sort((a, b) => {
    const departure = Date.parse(a.departureAt) - Date.parse(b.departureAt);
    if (order === 'departure') return -departure;
    if (order === 'next') {
      const first = upcoming(a),
        second = upcoming(b);
      if (first !== second) return first ? -1 : 1;
      return first ? departure : -departure;
    }
    if (!a.createdAt || !b.createdAt) return Number(!!b.createdAt) - Number(!!a.createdAt);
    return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * (order === 'oldest' ? 1 : -1);
  });
}
