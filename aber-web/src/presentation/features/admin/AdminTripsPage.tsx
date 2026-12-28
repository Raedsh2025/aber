import { crewReady } from '../trips/departure';
import type { TripResource } from './ResourceTrips';
import { useListState } from '../../hooks/useListState';
import { sortTrips } from '../trips/tripOrder';
import { TripOrder } from '../trips/TripOrderSelect';
import { DirectoryHeader, FormDialog } from '../../components/ui/Directory';
import { ViewSwitch } from '../../components/ui/ViewSwitch';
import { RouteMap } from './RouteMap';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { TRIP_STATUS_LABEL } from '@/domain/entities/Trip';
import { useState, type JSX } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createTrip } from '@/app/container';
import { createTripSchema, type CreateTripForm } from '@/application/useCases/createTrip';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { TripStatusBadge } from '@/presentation/components/ui/TripStatusBadge';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { branchName, dateTimeFormatter } from '../trips/tripFormat';
import { useBranchList, useStaffList, useTripList, useVehicleList } from './hooks';
import { ListState } from './ListState';

export function AdminTripsPage(): JSX.Element {
  const [list, change] = useListState({
    resource: undefined as TripResource | undefined,
    view: 'open' as 'all' | 'open' | 'attention' | 'closed',
    query: '',
    filter: '',
    limit: 50,
    order: 'newest',
  });
  const { view, query, filter, order, limit, resource } = list;
  const [created, setCreated] = useState<string>();
  const [creating, setCreating] = useState(false);

  const trips = useTripList();
  const branches = useBranchList();
  const vehicles = useVehicleList();
  const staff = useStaffList();
  const save = useSubmit(createTrip, 'تم إنشاء الرحلة', trips.refresh);
  const {
    register,
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTripForm>({ resolver: zodResolver(createTripSchema) });

  const [origin, destination, vehicle] = useWatch({
    control,
    name: ['fromBranchId', 'toBranchId', 'vehicleId'],
  });
  const drivers = staff.items.filter((m) => m.role === 'line_driver' && m.isActive);
  const names = new Map(staff.items.map((m) => [m.id, m.fullName]));
  const plates = new Map(vehicles.items.map((v) => [v.id, v.plateNumber]));
  const scoped = resource
    ? trips.items.filter((t) => t[resource.field] === resource.id)
    : trips.items;
  const open = scoped.filter((t) => t.status !== 'closed');
  const attention = open.filter(
    (t) =>
      t.blockedBy ||
      t.dispatchAlert ||
      t.custodyComplete ||
      !t.driverId ||
      !t.vehicleId ||
      t.declineReason,
  );
  const rows =
    view === 'open'
      ? open
      : view === 'attention'
        ? attention
        : view === 'closed'
          ? scoped.filter((t) => t.status === 'closed')
          : scoped;
  const visible = sortTrips(
    rows.filter(
      (t) =>
        (!filter ||
          t.status === filter ||
          (filter === 'busy' && !!t.blockedBy && t.status !== 'closed') ||
          (filter === 'crew' && ['scheduled', 'loading'].includes(t.status) && crewReady(t)) ||
          (filter === 'waiting' && ['scheduled', 'loading'].includes(t.status) && !crewReady(t)) ||
          (filter === 'alert' && !!t.dispatchAlert) ||
          (filter === 'declined' && !!t.declineReason)) &&
        [
          branchName(branches.items, t.fromBranchId),
          branchName(branches.items, t.toBranchId),
          names.get(t.driverId ?? ''),
          plates.get(t.vehicleId ?? ''),
          t.id,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ),
    order,
  );
  const onSubmit = (form: CreateTripForm): Promise<void> =>
    save
      .run(form)
      .then((trip) => {
        setCreated(trip?.id);
        reset();
        setCreating(false);
        change({ resource: undefined, view: 'open', filter: '', query: '', order: 'newest' });
      })
      .catch(() => undefined);

  const branchOptions = (exclude?: string) =>
    branches.items.map((b) => (
      <option key={b.id} value={b.id} disabled={b.id === exclude}>
        {b.name}
      </option>
    ));

  return (
    <div className="flex flex-col gap-4">
      <DirectoryHeader
        title="إدارة الرحلات"
        total={trips.items.length}
        action="رحلة جديدة"
        onAdd={() => setCreating(true)}
      />
      {creating && (
        <FormDialog
          title="جدولة رحلة"
          busy={save.loading}
          onDismiss={() => {
            reset();
            save.clearError();
            setCreating(false);
          }}
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Select
              label="من فرع"
              error={errors.fromBranchId?.message}
              {...register('fromBranchId', {
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                  if (destination === e.target.value) setValue('toBranchId', '');
                },
              })}
            >
              <option value="">اختر...</option>
              {branchOptions()}
            </Select>
            <Select label="إلى فرع" error={errors.toBranchId?.message} {...register('toBranchId')}>
              <option value="">اختر...</option>
              {branchOptions(origin)}
            </Select>
            <Select label="السائق (اختياري)" {...register('driverId')}>
              <option value="">بدون</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                </option>
              ))}
            </Select>
            <Select
              label="المركبة"
              {...register('vehicleId', {
                onChange: () => setValue('capacityKg', '', { shouldValidate: true }),
              })}
            >
              <option value="">بدون</option>
              {vehicles.items
                .filter((v) => v.isActive)
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plateNumber} ({v.capacityKg} kg)
                  </option>
                ))}
            </Select>
            <Input
              label="موعد الانطلاق"
              type="datetime-local"
              dir="ltr"
              className="text-start"
              error={errors.departureAt?.message}
              {...register('departureAt')}
            />
            <Input
              label="الوصول المتوقع (اختياري)"
              type="datetime-local"
              dir="ltr"
              error={errors.estimatedArrivalAt?.message}
              {...register('estimatedArrivalAt')}
            />
            <p className="text-sm text-muted self-center">
              يمكن جدولة رحلة قبل تعيين السائق والمركبة. عند ترك الوصول فارغاً تُستخدم مدة المسار أو
              ساعة عند غيابها.
            </p>
            {vehicle ? (
              <p className="self-center rounded-lg bg-tint p-3 font-bold">
                سعة المركبة · {vehicles.items.find((v) => v.id === vehicle)?.capacityKg} كغ
              </p>
            ) : (
              <Input
                label="السعة (كغ) إن لم تُحدَّد مركبة"
                type="number"
                dir="ltr"
                className="text-start"
                error={errors.capacityKg?.message}
                {...register('capacityKg')}
              />
            )}
            {save.error && (
              <p
                role="alert"
                className="rounded-md bg-danger/10 px-3 py-2 text-danger sm:col-span-2"
              >
                {save.error}
              </p>
            )}
            <Button type="submit" loading={save.loading} className="sm:col-span-2">
              إنشاء رحلة
            </Button>
          </form>
        </FormDialog>
      )}
      {resource && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-tint px-4 font-bold text-navy-900">
          <p className="wrap-anywhere">
            {resource.field === 'driverId' ? 'رحلات السائق' : 'رحلات المركبة'} ·{' '}
            <bdi>{resource.label}</bdi>
          </p>
          <button
            className="min-h-11 text-sm text-navy-700 underline"
            onClick={() => change({ resource: undefined })}
          >
            إزالة التحديد
          </button>
        </div>
      )}
      <ViewSwitch
        label="عرض الرحلات"
        value={view}
        onChange={(v) => {
          change({ view: v, filter: '' });
        }}
        options={[
          { value: 'open', label: 'غير المغلقة (' + open.length + ')' },
          { value: 'attention', label: 'تحتاج متابعة (' + attention.length + ')' },
          { value: 'closed', label: 'المغلقة (' + (scoped.length - open.length) + ')' },
          { value: 'all', label: 'الكل (' + scoped.length + ')' },
        ]}
      />
      <Card className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
        <Input
          type="search"
          label="البحث في الرحلات"
          placeholder="الفرع، السائق، رقم المركبة أو الرحلة"
          value={query}
          onChange={(e) => change({ query: e.target.value })}
        />
        <TripOrder value={order} change={(order) => change({ order })} />
        {view !== 'closed' && (
          <Select
            label="حالة الرحلة"
            value={filter}
            onChange={(e) => change({ filter: e.target.value })}
          >
            <option value="">كل الحالات</option>
            <option value="busy">تعارض السائق أو المركبة</option>
            <option value="waiting">الطاقم غير جاهز</option>
            <option value="crew">الطاقم جاهز للتحميل</option>
            <option value="alert">بلاغات مفتوحة</option>
            <option value="declined">اعتذارات السائقين</option>
            {Object.entries(TRIP_STATUS_LABEL)
              .filter(([id]) => id !== 'closed' || view === 'all')
              .map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
          </Select>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            change({ resource: undefined, filter: '', query: '' });
          }}
        >
          مسح الفلاتر
        </Button>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted">
          النتائج · {visible.length} من {rows.length}
        </p>
        <button
          type="button"
          className="min-h-11 font-bold text-navy-700"
          onClick={() => {
            trips.refresh();
            vehicles.refresh();
            staff.refresh();
            branches.refresh();
          }}
        >
          تحديث الرحلات
        </button>
      </div>
      {created && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-4 font-bold text-navy-900"
        >
          <span>
            أُضيفت الرحلة <bdi>{created.slice(0, 8)}</bdi>
          </span>
          <Link className="py-3 underline" to={'/admin/trips/' + created}>
            فتح الكشف
          </Link>
          <button className="min-h-11" onClick={() => setCreated(undefined)}>
            إغلاق
          </button>
        </div>
      )}
      <RouteMap trips={visible} branches={branches.items} />
      <ListState
        loading={trips.loading}
        error={trips.error}
        isEmpty={!visible.length}
        emptyTitle={trips.items.length ? 'لا توجد رحلات مطابقة' : 'لا توجد رحلات بعد'}
        onRetry={trips.refresh}
      >
        <Card flush>
          <ul>
            {visible.slice(0, limit).map((t) => (
              <li
                key={t.id}
                className="grid items-center gap-3 wrap-anywhere lg:grid-cols-[1.4fr_0.85fr_1.25fr] border-b border-line/70 px-4 py-3 last:border-b-0"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-bold text-navy-900">
                    {branchName(branches.items, t.fromBranchId)}
                    <ArrowLeft size={16} aria-hidden="true" className="text-gold-500" />
                    {branchName(branches.items, t.toBranchId)}
                  </p>
                  <p className="flex flex-wrap gap-x-3 text-small text-muted">
                    {t.createdAt && (
                      <span className="text-xs text-muted">
                        الإنشاء · {dateTimeFormatter.format(new Date(t.createdAt))}
                      </span>
                    )}
                    <span>الانطلاق · {dateTimeFormatter.format(new Date(t.departureAt))}</span>
                    <span>
                      المتبقي {t.freeKg} من {t.capacityKg} كغ
                    </span>
                    <span>{t.shipmentsCount} شحنة</span>
                  </p>
                </div>
                <div className="text-sm">
                  <p className="font-bold text-navy-900">
                    {names.get(t.driverId ?? '') ?? 'دون سائق'}
                  </p>
                  <p className="text-muted">
                    {plates.get(t.vehicleId ?? '') ?? 'دون مركبة'} · <bdi>{t.id.slice(0, 8)}</bdi>
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <TripStatusBadge status={t.status} />
                    {t.status !== 'closed' && (
                      <p
                        className={
                          t.dispatchAlert || t.declineReason
                            ? 'text-sm text-danger'
                            : 'text-sm text-muted'
                        }
                      >
                        {t.dispatchAlert
                          ? 'بلاغ مفتوح'
                          : t.custodyComplete
                            ? 'اكتمل الاستلام'
                            : t.declineReason
                              ? 'اعتذر السائق'
                              : !t.driverId
                                ? 'يلزم سائق'
                                : !t.vehicleId
                                  ? 'تلزم مركبة'
                                  : t.blockedBy
                                    ? t.blockedBy === 'driver'
                                      ? 'السائق مشغول'
                                      : 'المركبة مشغولة'
                                    : ['arrived', 'in_transit'].includes(t.status)
                                      ? !t.driverReadyAt
                                        ? 'بانتظار تسلم العهدة'
                                        : t.status === 'arrived'
                                          ? 'بانتظار استلام الفرع'
                                          : 'في الطريق'
                                      : !t.driverAcceptedAt
                                        ? 'بانتظار القبول'
                                        : !t.driverReadyAt
                                          ? 'بانتظار الجاهزية'
                                          : 'الطاقم جاهز · راجع التحميل'}
                      </p>
                    )}
                  </div>
                  <Link
                    className="inline-flex min-h-11 items-center rounded-md bg-tint px-3 py-2 font-bold text-navy-700 hover:bg-navy-900 hover:text-white"
                    state={{ archiveFilters: list }}
                    to={'/admin/trips/' + t.id}
                  >
                    {t.dispatchAlert
                      ? 'معالجة البلاغ'
                      : t.status === 'closed'
                        ? 'عرض البيان'
                        : t.custodyComplete
                          ? 'مراجعة الإغلاق'
                          : !t.driverId || !t.vehicleId
                            ? 'تحديد الطاقم'
                            : 'بيان الرحلة'}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </ListState>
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
