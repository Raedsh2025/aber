import type { Trip } from '@/domain/entities/Trip';
export const finished = (t: Trip) => t.status === 'closed' || !!t.custodyComplete;
export function driverSchedule(trips: Trip[]) {
  const open = trips
    .filter((t) => !finished(t))
    .sort((a, b) => Date.parse(a.departureAt) - Date.parse(b.departureAt));
  // Keep actual work ahead of scheduled assignments even when a departure is overdue.
  const current = ['arrived', 'in_transit', 'loading', 'scheduled']
    .map((status) =>
      open.find(
        (t) => t.status === status && !t.blockedBy && (status !== 'scheduled' || t.driverReadyAt),
      ),
    )
    .find(Boolean);
  return { current, remaining: open.filter((t) => t !== current) };
}

export function tripAction(trip: Trip, branch: boolean): string {
  if (trip.status === 'closed' || trip.custodyComplete) return 'مراجعة البيان';
  if (trip.dispatchAlert) return 'متابعة البلاغ';
  const moving = trip.status === 'in_transit' || trip.status === 'arrived';
  if (!branch) {
    if (trip.blockedBy) {
      if (!moving && !trip.driverAcceptedAt) return 'مراجعة التكليف القادم';
      return trip.blockedBy === 'vehicle'
        ? 'بانتظار تفرّغ المركبة'
        : 'بانتظار انتهاء الرحلة السابقة';
    }
    if (moving && !trip.driverReadyAt) return 'تأكيد تسلم العهدة';
    if (!moving && !trip.driverAcceptedAt) return 'مراجعة التكليف';
    if (!trip.vehicleId) return 'بانتظار المركبة';
    if (!trip.driverReadyAt) return 'تأكيد الجاهزية';
  }
  if (trip.status === 'in_transit') return 'متابعة الرحلة';
  return trip.status === 'arrived' ? 'فتح بيان الوصول' : 'فتح بيان التحميل';
}
