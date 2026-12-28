import { ArrivalReview, type ParcelGroup } from './ArrivalReview';
import { crewReady, departureReview } from './departure';
import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { ViewSwitch } from '@/presentation/components/ui/ViewSwitch';
import { isBranchRole } from '@/domain/entities/User';
import { CheckCircle2, Circle, ScanLine, TriangleAlert } from 'lucide-react';
import type { JSX } from 'react';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { finished } from './driverAssignments';
import { Link, useParams, useLocation } from 'react-router-dom';
import type { Trip, ManifestRow } from '@/domain/entities/Trip';
import { useAuthStore } from '@/presentation/stores/authStore';
import { AcceptShipment } from '../shipments/Handover';
import { IncidentReport } from './IncidentReport';
import { PrintButton } from '@/presentation/components/ui/PrintButton';
import { DispatchPanel } from './DispatchPanel';
import { TripResourcesForm } from './TripResourcesForm';
import {
  nextTripStatus,
  nextDriverStatus,
  scanTypeFor,
  TRIP_ACTION_LABEL,
} from '@/domain/services/tripStatus';
import { QrScanner } from '@/presentation/components/shared/QrScanner';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { EmptyState } from '@/presentation/components/ui/EmptyState';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Input } from '@/presentation/components/ui/Input';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { TripStatusBadge } from '@/presentation/components/ui/TripStatusBadge';
import { useBranches } from '../shipments/hooks/useBranches';
import { useManifest } from './hooks/useManifest';
import { useAdvanceTrip, useScan } from './hooks/useTripActions';
import { branchName, dateTimeFormatter } from './tripFormat';

const needsCustody = (row: ManifestRow) =>
  row.arrived && row.status === 'arrived' && !row.acceptedAt;
const accepted = (row: ManifestRow) =>
  row.status !== 'returned' && (!!row.acceptedAt || row.status === 'delivered');

const SCAN_TITLE = { load: 'مسح التحميل', arrive: 'مسح الوصول' } as const;

function ScanPanel({
  trip,
  onDone,
  remaining,
}: {
  trip: Trip;
  onDone: () => void;
  remaining: number;
}): JSX.Element | null {
  const [code, setCode] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const { run, loading, error } = useScan(trip, onDone);
  const submit = useCallback(
    (text: string) => {
      void run(text.trim().toUpperCase(), true).catch(() => undefined);
    },
    [run],
  );
  const type = scanTypeFor(trip.status);
  if (!type) return null;

  const onManual = (event: FormEvent): void => {
    event.preventDefault();
    if (loading || !code.trim()) return;
    void run(code.trim().toUpperCase())
      .then((result) => {
        if (result) setCode((current) => (current === code ? '' : current));
      })
      .catch(() => undefined);
  };

  return (
    <Card variant="highlight" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[17px] font-bold text-navy-900">
          <ScanLine size={20} aria-hidden="true" className="text-gold-500" />
          {SCAN_TITLE[type]}
        </h3>
        <Button variant="secondary" size="sm" onClick={() => setShowCamera((v) => !v)}>
          {showCamera ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}
        </Button>
      </div>
      <p role="status" className="text-sm font-bold text-navy-700">
        {remaining ? 'المتبقي للمسح · ' + remaining : 'لا توجد طرود بانتظار المسح.'}
      </p>
      {showCamera && <QrScanner onScan={submit} />}
      <form onSubmit={onManual} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            label="أو أدخل رقم البوليصة يدويًا"
            dir="ltr"
            className="text-start"
            maxLength={30}
            autoComplete="off"
            placeholder="AB26..."
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!code.trim()} loading={loading}>
          تسجيل
        </Button>
      </form>
      {error && (
        <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}

export function TripManifestPage(): JSX.Element {
  const { tripId = '' } = useParams();
  return <ManifestView key={tripId} tripId={tripId} />;
}

function ManifestView({ tripId }: { tripId: string }): JSX.Element {
  const location = useLocation();
  const { ask, confirmation } = useConfirmation();
  const listHeading = useRef<HTMLHeadingElement>(null);
  const showParcels = (kind: ParcelGroup) => {
    setQuery('');
    setFilter(kind);
    listHeading.current?.focus({ preventScroll: true });
    listHeading.current?.scrollIntoView?.({ block: 'start' });
  };
  const [filter, setFilter] = useState<'all' | ParcelGroup>(location.state?.parcelFilter ?? 'all');
  const [query, setQuery] = useState<string>(location.state?.parcelQuery ?? '');
  const user = useAuthStore((s) => s.user);
  const branch = isBranchRole(user?.role);
  const manager = user?.role === 'system_admin';
  const { manifest, loading, error, reload } = useManifest(tripId);
  const { branches } = useBranches();
  const advance = useAdvanceTrip(reload);

  if (loading) return <Spinner />;
  if (error || !manifest)
    return <ErrorState message={error ?? 'الرحلة غير موجودة'} onRetry={reload} />;

  const { trip, shipments, summary } = manifest;
  const dashboard = manager && location.state?.dashboard;
  const archive = !branch && !manager && finished(trip);
  const destination = branch && user?.branchId === trip.toBranchId;
  const confirmed = shipments.filter(accepted).length;
  const waiting = shipments.filter(needsCustody).length;
  const issues = shipments.filter((s) => s.status === 'issue').length;
  const next = branch
    ? null
    : manager
      ? nextTripStatus(trip.status)
      : nextDriverStatus(trip.status);
  const review = departureReview(manifest);
  const blocked =
    next === 'in_transit'
      ? !review.canDepart
      : next === 'closed' &&
        (summary.notLoaded.length > 0 || summary.missing.length > 0 || waiting > 0 || issues > 0);
  const scanType = scanTypeFor(trip.status);
  const branchLoad = branch && user?.branchId === trip.fromBranchId && scanType === 'load';
  const ready = crewReady(trip);
  const canProceed = next === 'closed' ? !trip.dispatchAlert : ready;
  const arrival = scanType === 'arrive' || trip.status === 'closed';
  const outstanding = arrival ? summary.missing : summary.notLoaded;
  const pending = new Set(outstanding);
  const options: { value: typeof filter; label: string }[] = [
    { value: 'all', label: 'الكل (' + shipments.length + ')' },
  ];
  if (scanType) options.push({ value: 'scan', label: 'غير الممسوحة (' + pending.size + ')' });
  if (trip.status === 'arrived')
    options.push({ value: 'custody', label: 'بانتظار الاستلام (' + waiting + ')' });
  if (trip.status === 'arrived' && confirmed)
    options.push({ value: 'accepted', label: 'استلمها الفرع (' + confirmed + ')' });
  if (issues) options.push({ value: 'issues', label: 'المشكلات (' + issues + ')' });
  const active = options.some((o) => o.value === filter) ? filter : 'all';
  const matches = (row: ManifestRow) =>
    row.trackingNumber.toUpperCase().includes(query.trim().toUpperCase()) &&
    (active === 'all' ||
      (active === 'scan' && pending.has(row.trackingNumber)) ||
      (active === 'custody' && needsCustody(row)) ||
      (active === 'accepted' && accepted(row)) ||
      (active === 'issues' && row.status === 'issue'));
  const count = shipments.filter(matches).length;
  const done = arrival ? summary.arrived : scanType === 'load' ? review.loaded : summary.loaded;
  const expected = done + outstanding.length;
  const percent = expected > 0 ? (done / expected) * 100 : 0;

  return (
    <div className="flex flex-col gap-4">
      {confirmation}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          state={
            dashboard
              ? { list: location.state.taskFilters }
              : archive || branch || manager
                ? { list: location.state?.archiveFilters }
                : undefined
          }
          to={
            dashboard
              ? '/dashboard'
              : branch
                ? '/branch/trips'
                : manager
                  ? '/admin/trips'
                  : archive
                    ? '/driver/history'
                    : '/driver/trips'
          }
          className="no-print text-navy-700 underline-offset-4 hover:underline"
        >
          {dashboard
            ? 'العودة إلى الرئيسية'
            : archive
              ? 'العودة إلى سجل الرحلات'
              : 'العودة إلى الرحلات'}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          {branch && !destination && !branchLoad && (
            <span className="text-sm text-muted">للاطلاع فقط</span>
          )}
          <h2 className="font-bold">كشف الرحلة · {trip.id.slice(0, 8)}</h2>
          <Button className="no-print" variant="secondary" onClick={reload}>
            تحديث البيان
          </Button>
          <PrintButton />
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(325px,0.82fr)_minmax(0,1.18fr)] print:block">
        <div className="grid min-w-0 gap-4">
          <Card variant="highlight" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-bold text-navy-900">
                {branchName(branches, trip.fromBranchId)} ← {branchName(branches, trip.toBranchId)}
              </h2>
              <TripStatusBadge status={trip.status} />
            </div>
            <p className="text-small text-muted">
              موعد الانطلاق · {dateTimeFormatter.format(new Date(trip.departureAt))}
            </p>
            <div>
              <div className="mb-1 flex justify-between text-small text-muted">
                <span>{arrival ? 'تم مسح الوصول' : 'تم التحميل'}</span>
                <span dir="ltr">
                  {done} / {expected}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-tint">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-gold-500 to-navy-700 transition-[width] duration-[240ms]"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
            <p>
              الوزن المسند {trip.loadedKg} كغ · المتبقي {trip.freeKg} كغ · السعة {trip.capacityKg}{' '}
              كغ
            </p>
            {destination && !arrival && (
              <p className="rounded-lg bg-tint p-3 text-sm text-navy-700">
                عند وصول الرحلة، سيظهر إجراء الاستلام بعد مسح كل طرد.
              </p>
            )}
            {trip.status === 'arrived' && (
              <ArrivalReview
                trip={trip}
                destination={destination}
                manager={manager}
                driver={user?.role === 'line_driver'}
                ready={ready}
                show={showParcels}
                blockedScans={
                  shipments.filter(
                    (row) => row.status === 'issue' && pending.has(row.trackingNumber),
                  ).length
                }
                counts={{ scan: pending.size, custody: waiting, accepted: confirmed, issues }}
                deliverable={shipments.some((row) => row.status === 'arrived' && !!row.acceptedAt)}
              />
            )}
            {scanType === 'load' && !destination && (
              <section
                aria-label="مراجعة الانطلاق"
                className={`no-print rounded-lg p-3 text-sm leading-6 ${review.canDepart ? 'bg-success/10 text-success' : 'bg-tint text-navy-900'}`}
              >
                <h3 className="flex items-center gap-2 font-bold">
                  {review.canDepart ? <CheckCircle2 size={18} /> : <ScanLine size={18} />}
                  {review.canDepart ? 'اكتملت متطلبات الانطلاق' : 'المتبقي قبل الانطلاق'}
                </h3>
                {review.actions.length ? (
                  <ul className="mt-1 list-disc space-y-1 ps-4 marker:text-gold-500">
                    {review.actions.map((action) => (
                      <li key={action}>{action}</li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {review.canDepart
                      ? 'يتولى السائق أو الإدارة تسجيل الانطلاق.'
                      : 'بانتظار بدء التحميل.'}
                  </p>
                )}
                {(issues > 0 || pending.size > 0) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {issues > 0 && (
                      <button
                        className="min-h-11 flex-1 rounded-md bg-surface px-2 font-bold text-danger shadow-sm hover:underline"
                        onClick={() => showParcels('issues')}
                      >
                        عرض المشكلات
                      </button>
                    )}
                    {pending.size > 0 && (
                      <button
                        className="min-h-11 flex-1 rounded-md bg-surface px-2 font-bold text-navy-700 shadow-sm hover:underline"
                        onClick={() => showParcels('scan')}
                      >
                        غير المحمّلة ({pending.size})
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}
            {!branch && trip.status !== 'closed' && !trip.custodyComplete && (
              <DispatchPanel
                trip={trip}
                manager={manager}
                origin={branchName(branches, trip.fromBranchId)}
                reload={reload}
              />
            )}
            {blocked && next === 'closed' && (
              <p role="alert">
                {issues
                  ? 'عالج بلاغات الشحنات قبل الإغلاق'
                  : waiting
                    ? 'بانتظار تأكيد استلام الفرع'
                    : 'أكمل مطابقة البيان قبل الإغلاق'}
              </p>
            )}
            {next && (
              <Button
                className="no-print"
                disabled={blocked || !canProceed}
                size="lg"
                loading={advance.loading}
                onClick={async () => {
                  if (
                    next === 'closed' &&
                    !(await ask(
                      'تأكيد الإغلاق',
                      'تأكيد إغلاق الرحلة ' + trip.id.slice(0, 8) + ' بعد مطابقة البيان؟',
                    ))
                  )
                    return;
                  void advance.run(trip).catch(() => undefined);
                }}
              >
                {TRIP_ACTION_LABEL[trip.status]}
              </Button>
            )}
            {advance.error && (
              <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-danger">
                {advance.error}
              </p>
            )}
          </Card>

          {(!branch || branchLoad) && ready && scanType && !trip.custodyComplete && (
            <div className="no-print">
              <ScanPanel key={scanType} trip={trip} remaining={pending.size} onDone={reload} />
            </div>
          )}

          {manager && trip.status !== 'closed' && !trip.custodyComplete && (
            <TripResourcesForm
              key={trip.id + trip.driverId + trip.vehicleId}
              trip={trip}
              loaded={summary.loaded > 0}
              reload={reload}
            />
          )}
        </div>
        <div className="grid min-w-0 gap-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              ['المسندة', summary.assigned],
              ['المحمّلة', scanType === 'load' ? review.loaded : summary.loaded],
              ['الواصلة', summary.arrived],
            ].map(([label, count]) => (
              <div
                key={label}
                className="rounded-lg border border-line bg-white px-3 py-3 text-center"
              >
                <p className="text-sm text-muted">{label}</p>
                <strong className="text-2xl text-navy-900">{count}</strong>
              </div>
            ))}
          </div>
          {scanType === 'arrive' && summary.missing.length > 0 && (
            <Card className="flex gap-3 border-warning/40 bg-gold-100!">
              <TriangleAlert aria-hidden="true" className="shrink-0 text-warning-ink" />
              <div>
                <p className="font-bold text-warning-ink">
                  شحنات لم تُمسح عند الوصول ({summary.missing.length})
                </p>
                <p dir="ltr" className="text-start text-small wrap-anywhere">
                  {summary.missing.slice(0, 4).join(' ، ')}
                  {summary.missing.length > 4 ? ' …' : ''}
                </p>
              </div>
            </Card>
          )}

          <Card flush>
            <div className="grid gap-3 border-b border-line p-4">
              <h3
                ref={listHeading}
                tabIndex={-1}
                className="scroll-mt-24 text-[17px] font-bold text-navy-900"
              >
                بيان الشحنات
              </h3>
              {!!shipments.length && (
                <div className="no-print grid gap-3">
                  <Input
                    type="search"
                    label="بحث برقم البوليصة"
                    dir="ltr"
                    placeholder="AB26..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {options.length > 1 && (
                    <ViewSwitch
                      label="تصفية بيان الشحنات"
                      options={options}
                      value={active}
                      onChange={setFilter}
                    />
                  )}
                  {(query || active !== 'all') && (
                    <div className="flex items-center justify-between text-sm">
                      <p role="status">
                        {count} من {shipments.length}
                      </p>
                      <button
                        className="min-h-11 font-bold text-navy-700 underline"
                        type="button"
                        onClick={() => {
                          setFilter('all');
                          setQuery('');
                        }}
                      >
                        مسح الفلاتر
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            {shipments.length === 0 ? (
              <EmptyState title="لا توجد شحنات مسندة لهذه الرحلة" />
            ) : (
              <ul className="flex flex-col print:block">
                {!count && (
                  <li className="no-print p-5 text-muted">
                    {!query && active === 'scan'
                      ? 'لا توجد شحنات بانتظار المسح.'
                      : !query && active === 'custody'
                        ? 'لا توجد شحنات بانتظار الاستلام.'
                        : 'لا توجد شحنات مطابقة'}
                  </li>
                )}
                {shipments.map((row) => (
                  <li
                    key={row.id}
                    className={
                      (row.status === 'issue' ||
                      pending.has(row.trackingNumber) ||
                      needsCustody(row)
                        ? 'order-first '
                        : '') +
                      (matches(row) ? 'flex ' : 'hidden print:flex ') +
                      'min-h-14 flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3 last:border-b-0'
                    }
                  >
                    <span className="flex items-center gap-3">
                      {(arrival ? row.arrived : row.loaded) ? (
                        <CheckCircle2
                          aria-label={arrival ? 'مسح الوصول مكتمل' : 'تم التحميل'}
                          className="text-success"
                          size={20}
                        />
                      ) : (
                        <Circle
                          aria-label={arrival ? 'بانتظار الوصول' : 'لم يُحمّل'}
                          className="text-muted"
                          size={20}
                        />
                      )}
                      <span dir="ltr" className="font-mono font-bold text-navy-900">
                        {row.trackingNumber}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-3">
                      <span dir="ltr" className="text-small text-muted">
                        {row.weightKg} kg
                      </span>

                      <StatusBadge status={row.status} />
                      {scanType && pending.has(row.trackingNumber) && (
                        <span className="text-sm font-bold text-warning-ink">
                          {arrival ? 'لم يُمسح عند التفريغ' : 'لم يُمسح عند التحميل'}
                        </span>
                      )}
                      {needsCustody(row) && !destination && (
                        <span className="text-sm text-navy-700">بانتظار تأكيد الفرع</span>
                      )}
                      {accepted(row) && <span className="text-sm text-success">استلمها الفرع</span>}
                      {destination && needsCustody(row) && (
                        <AcceptShipment shipment={row} reload={reload} />
                      )}
                      {user?.role === 'line_driver' &&
                        trip.status !== 'closed' &&
                        !row.acceptedAt &&
                        ['received', 'loaded', 'in_transit', 'arrived'].includes(row.status) && (
                          <IncidentReport trip={trip.id} row={row} reload={reload} />
                        )}
                      {(manager || branch) && (
                        <Link
                          className="no-print underline"
                          state={{
                            manifest: trip.id,
                            manifestState: {
                              ...location.state,
                              parcelQuery: query,
                              parcelFilter: active,
                            },
                          }}
                          to={'/branch/shipments/' + row.trackingNumber}
                        >
                          التفاصيل
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
