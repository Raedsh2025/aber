import { ArrowLeft, CalendarClock, Package, Weight } from 'lucide-react';
import { useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import type { Branch } from '@/domain/entities/Branch';
import type { Trip } from '@/domain/entities/Trip';
import { Card } from '@/presentation/components/ui/Card';
import { EmptyState } from '@/presentation/components/ui/EmptyState';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { TripStatusBadge } from '@/presentation/components/ui/TripStatusBadge';
import { useBranches } from '../shipments/hooks/useBranches';
import { useTrips } from './hooks/useTrips';
import { branchName, dateTimeFormatter } from './tripFormat';

function TripCard({
  trip,
  branches,
  branch,
}: {
  branch: boolean;
  trip: Trip;
  branches: Branch[];
}): JSX.Element {
  const usedPercent =
    trip.capacityKg > 0 ? Math.min(100, (trip.loadedKg / trip.capacityKg) * 100) : 0;
  return (
    <Link
      to={`/${branch ? 'branch' : 'driver'}/trips/${trip.id}`}
      className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
    >
      <Card interactive className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[17px] font-bold text-navy-900">
            {branchName(branches, trip.fromBranchId)}
            <ArrowLeft size={18} aria-hidden="true" className="text-gold-500" />
            {branchName(branches, trip.toBranchId)}
          </p>
          <TripStatusBadge status={trip.status} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-small text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock size={16} aria-hidden="true" />
            <span dir="ltr">{dateTimeFormatter.format(new Date(trip.departureAt))}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Package size={16} aria-hidden="true" />
            <span dir="ltr">{trip.shipmentsCount}</span> شحنة
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Weight size={16} aria-hidden="true" />
            <span dir="ltr">
              {trip.loadedKg} / {trip.capacityKg} kg
            </span>
          </span>
        </div>
        <p className="text-sm text-muted">
          {trip.plateNumber ? 'المركبة · ' + trip.plateNumber : 'لم تُعيّن مركبة'}{' '}
          {trip.estimatedArrivalAt &&
            ' · الوصول المتوقع ' + dateTimeFormatter.format(new Date(trip.estimatedArrivalAt))}
        </p>
        {trip.dispatchAlert && (
          <p className="rounded-md bg-gold-100 p-2 text-sm text-danger break-words">
            بلاغ مفتوح · {trip.dispatchAlert}
          </p>
        )}
        <div className="h-2 overflow-hidden rounded-full bg-tint" aria-hidden="true">
          <div
            className="h-full rounded-full bg-gradient-to-l from-gold-500 to-navy-700 transition-all duration-700"
            style={{ width: `${usedPercent}%` }}
          />
        </div>
        <span className="rounded-md bg-tint py-2 text-center font-bold text-navy-700">
          {trip.status === 'closed' || trip.custodyComplete
            ? 'مراجعة البيان'
            : !branch && trip.dispatchAlert
              ? 'متابعة البلاغ'
              : !branch && trip.blockedBy
                ? !trip.driverAcceptedAt && ['scheduled', 'loading'].includes(trip.status)
                  ? 'مراجعة التكليف القادم'
                  : 'بانتظار انتهاء الرحلة السابقة'
                : !branch && ['in_transit', 'arrived'].includes(trip.status)
                  ? !trip.driverReadyAt
                    ? 'تأكيد تسلم العهدة'
                    : trip.status === 'arrived'
                      ? 'فتح بيان الوصول'
                      : 'متابعة الرحلة'
                  : !branch && !trip.driverAcceptedAt
                    ? 'مراجعة التكليف'
                    : !branch && !trip.vehicleId
                      ? 'بانتظار المركبة'
                      : !branch && !trip.driverReadyAt
                        ? 'تأكيد الجاهزية'
                        : trip.status === 'in_transit'
                          ? 'متابعة الرحلة'
                          : trip.status === 'loading' || trip.status === 'scheduled'
                            ? 'فتح بيان التحميل'
                            : 'فتح بيان الوصول'}
        </span>
      </Card>
    </Link>
  );
}

export function DriverTripsPage({
  branch = false,
  overview = false,
}: {
  branch?: boolean;
  overview?: boolean;
}): JSX.Element {
  const { trips, loading, error, refresh } = useTrips();
  const { branches } = useBranches();
  const [openOnly, setOpenOnly] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const rank = (t: Trip) =>
    t.status === 'closed' || t.custodyComplete
      ? 4
      : t.blockedBy
        ? 2
        : t.status === 'scheduled' && !t.driverReadyAt
          ? 3
          : 1;
  const ordered = trips
    .filter((t) => (!openOnly || t.status !== 'closed') && (!alerts || !!t.dispatchAlert))
    .sort(
      (a, b) =>
        (branch ? 0 : rank(a) - rank(b)) || Date.parse(a.departureAt) - Date.parse(b.departureAt),
    );
  const current = ordered.find((t) => rank(t) === 1);
  const upcoming = ordered.find((t) => t !== current && rank(t) < 4);
  const availability = current?.dispatchAlert
    ? 'متوقف بانتظار معالجة البلاغ'
    : current?.status === 'arrived'
      ? 'بانتظار استلام الفرع'
      : current?.status === 'in_transit'
        ? 'في الطريق'
        : current?.status === 'scheduled'
          ? 'جاهز للتحميل'
          : current
            ? 'جارٍ التحميل'
            : upcoming
              ? upcoming.blockedBy
                ? 'بانتظار انتهاء الرحلة السابقة'
                : 'لديك رحلة مجدولة'
              : 'لا توجد رحلة نشطة';
  const visible = overview ? [current, upcoming].filter((t): t is Trip => !!t) : ordered;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-navy-900">
          {overview ? 'الرحلة الحالية والقادمة' : branch ? 'رحلات الفرع' : 'رحلاتي'}
        </h2>
        {!overview && (
          <button className="font-bold text-navy-700" onClick={refresh}>
            تحديث الرحلات
          </button>
        )}
        {overview && !loading && !error && (
          <span className="rounded-full bg-gold-100 px-4 py-1 text-sm font-bold text-navy-900">
            {availability}
          </span>
        )}
        {overview ? (
          <Link className="font-bold text-navy-700 underline" to="/driver/trips">
            عرض كل الرحلات
          </Link>
        ) : (
          <>
            <button
              aria-pressed={alerts}
              className="rounded-md border border-line px-3 py-2 aria-pressed:bg-navy-900 aria-pressed:text-white"
              onClick={() => setAlerts(!alerts)}
            >
              البلاغات المفتوحة ({trips.filter((t) => t.dispatchAlert).length})
            </button>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                className="size-4 accent-navy-900"
                type="checkbox"
                checked={openOnly}
                onChange={(e) => setOpenOnly(e.target.checked)}
              />
              إخفاء الرحلات المغلقة
            </label>
          </>
        )}
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : !visible.length ? (
        <Card>
          <EmptyState
            title={
              alerts
                ? 'لا توجد بلاغات مفتوحة'
                : overview
                  ? 'لا توجد رحلة جارية أو قادمة'
                  : trips.length
                    ? 'جميع الرحلات مغلقة'
                    : branch
                      ? 'لا توجد رحلات مرتبطة بفرعك'
                      : 'لا توجد رحلات مسندة إليك'
            }
          >
            {alerts
              ? 'يمكنك فتح بيان الرحلة لمراجعة التفاصيل.'
              : branch
                ? 'تظهر هنا رحلات الإرسال والاستلام.'
                : 'ستظهر هنا عند إسناد رحلة لك.'}
          </EmptyState>
        </Card>
      ) : (
        <div
          className={overview && visible.length === 1 ? 'grid gap-4' : 'grid gap-4 md:grid-cols-2'}
        >
          {visible.map((trip) => (
            <TripCard branch={branch} key={trip.id} trip={trip} branches={branches} />
          ))}
        </div>
      )}
    </div>
  );
}
