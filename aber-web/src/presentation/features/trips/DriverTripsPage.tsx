import { useListState } from '../../hooks/useListState';
import { sortTrips } from '../trips/tripOrder';
import { TripOrder } from '../trips/TripOrderSelect';
import { ArrowLeft, CalendarClock, Package, Weight, Truck, CalendarDays } from 'lucide-react';
import { Input } from '../../components/ui/Input';
import { type JSX } from 'react';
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

function tripAction(trip: Trip, branch: boolean): string {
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

function TripCard({
  trip,
  branches,
  branch,
  slot,
}: {
  slot?: 'current' | 'upcoming';
  branch: boolean;
  trip: Trip;
  branches: Branch[];
}): JSX.Element {
  const usedPercent =
    trip.capacityKg > 0 ? Math.min(100, (trip.loadedKg / trip.capacityKg) * 100) : 0;
  return (
    <Link
      to={`/${branch ? 'branch' : 'driver'}/trips/${trip.id}`}
      className="block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
    >
      <Card
        interactive
        variant={slot === 'current' ? 'highlight' : 'default'}
        className="flex h-full flex-col gap-4"
      >
        {slot && (
          <h3 className="flex items-center gap-2 border-b border-line pb-3 font-bold text-navy-700">
            {slot === 'current' ? (
              <>
                <Truck size={20} />
                الرحلة الحالية
              </>
            ) : (
              <>
                <CalendarDays size={20} />
                التكليف القادم
              </>
            )}
          </h3>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex flex-wrap items-center gap-2 text-[17px] font-bold text-navy-900">
            {branchName(branches, trip.fromBranchId)}
            <ArrowLeft size={18} aria-hidden="true" className="text-gold-500" />
            {branchName(branches, trip.toBranchId)}
          </p>
          <TripStatusBadge status={trip.status} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-small text-muted">
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <CalendarClock size={16} aria-hidden="true" />
            {trip.createdAt && (
              <span className="text-xs text-muted">
                الإنشاء · {dateTimeFormatter.format(new Date(trip.createdAt))}
              </span>
            )}
            <span>الانطلاق · {dateTimeFormatter.format(new Date(trip.departureAt))}</span>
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
        <p className="grid gap-1 text-sm text-muted">
          {trip.plateNumber ? 'المركبة · ' + trip.plateNumber : 'لم تُعيّن مركبة'}{' '}
          {trip.estimatedArrivalAt && (
            <span>
              الوصول المتوقع · {dateTimeFormatter.format(new Date(trip.estimatedArrivalAt))}
            </span>
          )}
        </p>
        {trip.dispatchAlert && (
          <p className="rounded-md bg-gold-100 p-2 text-sm text-danger break-words">
            بلاغ مفتوح · {trip.dispatchAlert}
          </p>
        )}
        <div className="mt-auto h-2 overflow-hidden rounded-full bg-tint" aria-hidden="true">
          <div
            className="h-full rounded-full bg-gradient-to-l from-gold-500 to-navy-700 transition-[width] duration-[240ms]"
            style={{ width: `${usedPercent}%` }}
          />
        </div>
        {slot === 'upcoming' &&
          ['scheduled', 'loading'].includes(trip.status) &&
          trip.blockedBy &&
          !trip.dispatchAlert && (
            <p className="text-sm leading-6 text-muted">
              {trip.driverAcceptedAt ? 'تم قبول التكليف.' : 'يمكنك قبول التكليف الآن.'}{' '}
              {trip.blockedBy === 'vehicle'
                ? 'أكّد الجاهزية بعد تفرّغ المركبة.'
                : 'أكّد الجاهزية بعد تسليم عهدة الرحلة الجارية.'}
            </p>
          )}
        <span
          className={
            'rounded-md px-2 py-3 text-center font-bold ' +
            (slot === 'current' ? 'bg-navy-900 text-white' : 'bg-tint text-navy-700')
          }
        >
          {tripAction(trip, branch)}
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
  const { trips, loading, error, refresh } = useTrips(overview);
  const { branches, error: branchError } = useBranches();
  const [{ openOnly, alerts, query, order, limit }, change] = useListState({
    openOnly: false,
    alerts: false,
    query: '',
    limit: 50,
    order: 'newest',
  });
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
        (branch
          ? Number(a.status === 'closed') - Number(b.status === 'closed')
          : rank(a) - rank(b)) || Date.parse(a.departureAt) - Date.parse(b.departureAt),
    );
  const current = ordered.find((t) => rank(t) === 1);
  const upcoming = ordered
    .filter((t) => t !== current && rank(t) < 4)
    .sort((a, b) => Date.parse(a.departureAt) - Date.parse(b.departureAt))[0];
  const availability = current?.dispatchAlert
    ? 'متوقف بانتظار معالجة البلاغ'
    : current?.status === 'arrived'
      ? 'وصلت الرحلة · تابع تسليم العهدة'
      : current?.status === 'in_transit'
        ? current.driverReadyAt
          ? 'عند الوصول، افتح الرحلة وسجّل وصول المركبة.'
          : 'افتح الرحلة لتأكيد تسلّم العهدة.'
        : current?.status === 'scheduled'
          ? 'جاهز للتحميل'
          : current
            ? 'جارٍ التحميل'
            : upcoming
              ? upcoming.blockedBy
                ? upcoming.blockedBy === 'vehicle'
                  ? 'بانتظار تفرّغ المركبة'
                  : 'بانتظار انتهاء الرحلة السابقة'
                : 'لديك رحلة مجدولة'
              : 'لا توجد رحلة نشطة';
  const visible = overview
    ? [current, upcoming].filter((t): t is Trip => !!t)
    : sortTrips(
        ordered.filter((t) =>
          [
            t.id,
            t.plateNumber,
            branchName(branches, t.fromBranchId),
            branchName(branches, t.toBranchId),
          ]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        ),
        order,
      );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!overview && (
          <h2 className="text-2xl font-bold text-navy-900">{branch ? 'رحلات الفرع' : 'رحلاتي'}</h2>
        )}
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
          <Link
            className="inline-flex min-h-11 items-center gap-2 font-bold text-navy-700 underline"
            to="/driver/trips"
          >
            عرض كل الرحلات
          </Link>
        ) : (
          <>
            <button
              aria-pressed={alerts}
              className="rounded-md border border-line px-3 py-2 aria-pressed:bg-navy-900 aria-pressed:text-white"
              onClick={() => change({ alerts: !alerts })}
            >
              البلاغات المفتوحة ({trips.filter((t) => t.dispatchAlert).length})
            </button>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                className="size-4 accent-navy-900"
                type="checkbox"
                checked={openOnly}
                onChange={(e) => change({ openOnly: e.target.checked })}
              />
              إخفاء الرحلات المغلقة
            </label>
          </>
        )}
      </div>
      {!overview && (
        <Card className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Input
            type="search"
            label="البحث في الرحلات"
            placeholder="الفرع، رقم المركبة أو الرحلة"
            value={query}
            onChange={(e) => change({ query: e.target.value })}
          />
          <TripOrder value={order} change={(order) => change({ order })} />
        </Card>
      )}
      {branchError && (
        <p role="alert" className="text-danger">
          تعذّر تحميل أسماء الفروع. أعد تحميل الصفحة.
        </p>
      )}
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : !visible.length ? (
        <Card>
          <EmptyState
            title={
              query.trim()
                ? 'لا توجد رحلات مطابقة'
                : alerts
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
          {visible.slice(0, limit).map((trip) => (
            <TripCard
              slot={overview ? (trip === current ? 'current' : 'upcoming') : undefined}
              branch={branch}
              key={trip.id}
              trip={trip}
              branches={branches}
            />
          ))}
        </div>
      )}
      {visible.length > limit && (
        <button
          className="min-h-11 w-full rounded-md bg-tint font-bold text-navy-700"
          onClick={() => change({ limit: limit + 50 })}
        >
          عرض المزيد من الرحلات ({visible.length - limit})
        </button>
      )}{' '}
    </div>
  );
}
