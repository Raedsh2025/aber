import {
  type LucideIcon,
  ArrowLeft,
  CalendarClock,
  Check,
  CircleAlert,
  History,
  Package,
  Truck,
  Weight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { tripRepository } from '@/app/container';
import type { Branch } from '@/domain/entities/Branch';
import type { Trip } from '@/domain/entities/Trip';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TripStatusBadge } from '../../components/ui/TripStatusBadge';
import { useConfirmation } from '../../hooks/useConfirmation';
import { useSubmit } from '../../hooks/useSubmit';
import { branchName, dateTimeFormatter } from './tripFormat';

import { tripAction } from './driverAssignments';
import { useState } from 'react';
type Props = { trip: Trip; branches: Branch[] };
function route({ trip, branches }: Props) {
  return branchName(branches, trip.fromBranchId) + ' ← ' + branchName(branches, trip.toBranchId);
}
function Notice({ trip }: { trip: Trip }) {
  if (!trip.dispatchAlert) return null;
  return (
    <p className="flex items-start gap-2 rounded-md bg-gold-100 p-3 text-sm font-bold text-danger wrap-anywhere">
      <CircleAlert className="shrink-0" size={18} />
      بلاغ مفتوح · {trip.dispatchAlert}
    </p>
  );
}

function Progress({ trip }: { trip: Trip }) {
  const labels = ['القبول', 'التحميل', 'الانطلاق', 'الوصول', 'تسليم العهدة'];
  const [detail, show] = useState<number | null>(null);
  const index =
    trip.status === 'arrived'
      ? 4
      : trip.status === 'in_transit'
        ? 2
        : trip.driverAcceptedAt
          ? 1
          : 0;
  const descriptions = [
    trip.driverAcceptedAt
      ? 'تم قبول التكليف في ' + dateTimeFormatter.format(new Date(trip.driverAcceptedAt))
      : 'لم يُسجّل قبولك لهذا التكليف بعد.',
    'راجع بيان التحميل للتأكد من مطابقة الطرود قبل الانطلاق.',
    trip.departedAt
      ? 'الانطلاق الفعلي · ' + dateTimeFormatter.format(new Date(trip.departedAt))
      : 'يُسجّل الانطلاق من بيان الرحلة بعد اكتمال التحميل.',
    trip.arrivedAt
      ? 'الوصول الفعلي · ' + dateTimeFormatter.format(new Date(trip.arrivedAt))
      : 'عند الوصول سجّل وصول المركبة ثم طابق الطرود.',
    'يؤكد فرع الوجهة استلام الطرود قبل تحرير عهدتك.',
  ];
  return (
    <div>
      <ol aria-label="مراحل الرحلة" className="flex py-2">
        {labels.map((label, i) => {
          const done = i === 0 ? !!trip.driverAcceptedAt : i < index;
          return (
            <li
              key={label}
              aria-current={i === index ? 'step' : undefined}
              className="relative min-w-0 flex-1"
            >
              {i > 0 && (
                <span
                  className={
                    'absolute top-4 end-1/2 h-0.5 w-full motion-safe:transition-colors ' +
                    (i <= index ? 'bg-success' : 'bg-line')
                  }
                />
              )}
              <button
                type="button"
                aria-expanded={detail === i}
                onClick={() => show(detail === i ? null : i)}
                className="flex w-full flex-col items-center gap-2 rounded-md text-center focus-visible:outline-gold-500"
              >
                <span
                  className={
                    'relative grid size-8 place-items-center rounded-full text-sm font-bold ring-4 ring-white ' +
                    (done
                      ? 'bg-success text-white'
                      : i === index
                        ? 'bg-navy-900 text-white'
                        : 'bg-tint text-muted')
                  }
                >
                  {done ? <Check size={17} aria-label="مكتمل" /> : i + 1}
                </span>
                <span
                  className={
                    'text-xs sm:text-sm ' + (i === index ? 'font-bold text-navy-900' : 'text-muted')
                  }
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {detail !== null && (
        <p className="rounded-md bg-tint p-3 text-sm text-navy-700">{descriptions[detail]}</p>
      )}
    </div>
  );
}

function Accept({ trip, branches, refresh }: Props & { refresh: () => void }) {
  const { ask, confirmation } = useConfirmation();
  const save = useSubmit(
    () => tripRepository.dispatch(trip.id, { action: 'accept' }),
    'تم قبول التكليف',
    refresh,
  );
  return (
    <>
      {confirmation}
      <Button
        size="sm"
        loading={save.loading}
        onClick={async () => {
          if (
            await ask(
              'قبول التكليف',
              route({ trip, branches }) +
                ' · ' +
                dateTimeFormatter.format(new Date(trip.departureAt)) +
                ' · ستؤكد الجاهزية عند حضورك إلى الفرع.',
            )
          )
            await save.run().catch(() => undefined);
        }}
      >
        قبول التكليف
      </Button>
      {save.error && (
        <p role="alert" className="text-sm text-danger">
          {save.error}
        </p>
      )}
    </>
  );
}

function Assignment({ trip, branches, refresh }: Props & { refresh: () => void }) {
  const canAccept =
    !trip.driverAcceptedAt && !trip.dispatchAlert && ['scheduled', 'loading'].includes(trip.status);
  return (
    <li className="grid gap-3 border-b border-line p-4 last:border-0 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="grid min-w-0 gap-1">
        <strong className="text-navy-900">{route({ trip, branches })}</strong>
        <p className="text-sm text-muted">
          الانطلاق · {dateTimeFormatter.format(new Date(trip.departureAt))} ·{' '}
          {trip.plateNumber ?? 'دون مركبة'}
        </p>
        <Notice trip={trip} />
        {!trip.dispatchAlert && (
          <p className="text-sm text-navy-700">
            {trip.driverAcceptedAt
              ? 'تم قبول التكليف'
              : canAccept
                ? 'بانتظار قبولك'
                : 'راجع بيان الرحلة'}
            {trip.blockedBy === 'vehicle'
              ? ' · بانتظار تفرّغ المركبة'
              : trip.blockedBy
                ? ' · بانتظار إنهاء الرحلة السابقة'
                : ''}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline"
          to={'/driver/trips/' + trip.id}
        >
          {trip.dispatchAlert
            ? 'متابعة البلاغ'
            : canAccept
              ? 'التفاصيل'
              : trip.driverAcceptedAt &&
                  trip.vehicleId &&
                  !trip.blockedBy &&
                  !trip.driverReadyAt &&
                  trip.status === 'scheduled'
                ? 'تأكيد الجاهزية'
                : 'فتح البيان'}
        </Link>
        {canAccept && <Accept trip={trip} branches={branches} refresh={refresh} />}
      </div>
    </li>
  );
}

export function DriverSchedule({
  current,
  remaining,
  branches,
  refresh,
}: {
  current?: Trip;
  remaining: Trip[];
  branches: Branch[];
  refresh: () => void;
}) {
  const next = remaining.filter((t) => t.status === 'scheduled' && !t.driverReadyAt);
  const other = remaining.filter((t) => t.status !== 'scheduled' || t.driverReadyAt);
  const sections = [
    { title: 'رحلات تحتاج متابعة', rows: other },
    { title: 'التكليفات القادمة', rows: next },
  ];
  return (
    <>
      {current && (
        <Card variant="highlight" className="grid min-w-0 gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-navy-700">
              <Truck size={21} />
              الرحلة الحالية
            </h2>
            <TripStatusBadge status={current.status} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xl font-extrabold text-navy-900 sm:text-2xl">
              {route({ trip: current, branches })}
            </p>
            <p className="flex items-center gap-2 text-sm text-muted">
              <CalendarClock size={17} />
              {current.arrivedAt
                ? 'الوصول الفعلي'
                : current.departedAt
                  ? 'الانطلاق الفعلي'
                  : 'موعد الانطلاق'}{' '}
              ·{' '}
              {dateTimeFormatter.format(
                new Date(current.arrivedAt ?? current.departedAt ?? current.departureAt),
              )}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-1 rounded-xl bg-tint py-4 text-center text-sm text-navy-900">
            {(
              [
                [Truck, 'المركبة', current.plateNumber ?? 'غير محددة'],
                [Package, 'الشحنات', current.shipmentsCount],
                [Weight, 'الوزن', current.loadedKg + ' كغ'],
              ] as [LucideIcon, string, string | number][]
            ).map(([Icon, label, value]) => (
              <div key={String(label)} className="grid gap-1 wrap-anywhere">
                <dt className="flex items-center justify-center gap-1 text-xs text-muted sm:text-sm">
                  <Icon size={16} />
                  {String(label)}
                </dt>
                <dd className="font-bold sm:text-lg">
                  <bdi>{String(value)}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <Progress key={current.id} trip={current} />
          <Notice trip={current} />
          <Link
            className="flex min-h-12 items-center justify-center gap-3 rounded-lg bg-navy-900 px-4 font-bold text-white transition-colors hover:bg-navy-700"
            to={'/driver/trips/' + current.id}
          >
            {tripAction(current, false)}
            <ArrowLeft size={18} />
          </Link>
        </Card>
      )}
      {!current && !remaining.length && (
        <Card className="grid justify-items-center gap-3 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-tint text-navy-700">
            <Truck size={32} />
          </span>
          <h2 className="text-lg font-bold text-navy-900">لا توجد لديك رحلات نشطة حالياً</h2>
          <p className="text-sm text-muted">ستظهر تكليفاتك الجديدة هنا فور إسنادها إليك.</p>
          <Link
            to="/driver/history"
            className="flex min-h-11 items-center gap-2 font-bold text-navy-700"
          >
            <History size={17} />
            عرض سجل الرحلات
          </Link>
        </Card>
      )}
      {sections.map(
        ({ title, rows }) =>
          rows.length > 0 && (
            <section key={title} className="grid gap-3">
              <h2 className="text-lg font-bold text-navy-900">
                {title} ({rows.length})
              </h2>
              <Card flush>
                <ul>
                  {rows.map((trip) => (
                    <Assignment key={trip.id} trip={trip} branches={branches} refresh={refresh} />
                  ))}
                </ul>
              </Card>
            </section>
          ),
      )}
    </>
  );
}
