import type { Manifest, Trip } from '@/domain/entities/Trip';

export function crewReady(trip: Trip) {
  return !!(
    trip.driverId &&
    trip.vehicleId &&
    trip.driverAcceptedAt &&
    trip.driverReadyAt &&
    !trip.dispatchAlert &&
    !trip.blockedBy
  );
}

export function departureReview({ trip, shipments, summary }: Manifest) {
  // A return keeps its historical scan but cannot count towards departure.
  const loaded = shipments.filter((row) => row.loaded && row.status !== 'returned');
  const pending = summary.notLoaded.length;
  const problems = shipments.filter(
    (row) =>
      row.status === 'issue' ||
      (row.loaded && row.status !== 'returned' && row.status !== 'loaded'),
  ).length;
  const actions: string[] = [];
  if (trip.dispatchAlert) actions.push('الإدارة · معالجة بلاغ الرحلة المفتوح.');
  if (!trip.driverId) actions.push('الإدارة · تعيين سائق للرحلة.');
  if (!trip.vehicleId) actions.push('الإدارة · تحديد مركبة للرحلة.');
  if (trip.blockedBy)
    actions.push(
      trip.blockedBy === 'driver'
        ? 'السائق مشغول · انتظر انتهاء ارتباطه أو اطلب بديلاً.'
        : 'المركبة مشغولة · انتظر تفرّغها أو اطلب مركبة بديلة.',
    );
  if (trip.driverId && !trip.driverAcceptedAt) actions.push('السائق · قبول التكليف.');
  else if (trip.driverId && trip.vehicleId && !trip.driverReadyAt)
    actions.push('بانتظار تأكيد السائق جاهزيته في فرع الإرسال.');
  if (problems) actions.push('الفرع والإدارة · مراجعة مشكلات الشحنات (' + problems + ').');
  if (pending) actions.push('الفرع أو السائق · مسح الطرود المتبقية عند التحميل (' + pending + ').');
  else if (!loaded.length) actions.push('فرع الإرسال · إسناد شحنة واحدة على الأقل وتحميلها.');
  return {
    loaded: loaded.length,
    actions,
    canDepart: trip.status === 'loading' && actions.length === 0,
  };
}
