import { RouteMap } from './RouteMap';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { TRIP_STATUS_LABEL } from '@/domain/entities/Trip';
import { useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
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
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const trips = useTripList();
  const branches = useBranchList();
  const vehicles = useVehicleList();
  const staff = useStaffList();
  const save = useSubmit(createTrip, 'تم إنشاء الرحلة', trips.refresh);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTripForm>({ resolver: zodResolver(createTripSchema) });

  const drivers = staff.items.filter((m) => m.role === 'line_driver' && m.isActive);
  const names = new Map(staff.items.map((m) => [m.id, m.fullName]));
  const plates = new Map(vehicles.items.map((v) => [v.id, v.plateNumber]));
  const visible = trips.items.filter(
    (t) =>
      (!filter ||
        t.status === filter ||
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
  );
  const onSubmit = (form: CreateTripForm): Promise<void> =>
    save
      .run(form)
      .then(() => {
        reset();
        setCreating(false);
        setFilter('');
        setQuery('');
      })
      .catch(() => undefined);

  const branchOptions = branches.items.map((b) => (
    <option key={b.id} value={b.id}>
      {b.name}
    </option>
  ));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-navy-900">الرحلات</h1>
        <Button aria-expanded={creating} onClick={() => setCreating(!creating)}>
          {creating ? 'إخفاء النموذج' : '+ رحلة جديدة'}
        </Button>
      </div>
      <RouteMap trips={visible} branches={branches.items} />
      {creating && (
        <Card variant="highlight">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Select
              label="من فرع"
              error={errors.fromBranchId?.message}
              {...register('fromBranchId')}
            >
              <option value="">اختر...</option>
              {branchOptions}
            </Select>
            <Select label="إلى فرع" error={errors.toBranchId?.message} {...register('toBranchId')}>
              <option value="">اختر...</option>
              {branchOptions}
            </Select>
            <Select label="السائق (اختياري)" {...register('driverId')}>
              <option value="">بدون</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                </option>
              ))}
            </Select>
            <Select label="المركبة" {...register('vehicleId')}>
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
            <Input
              label="السعة (كغ) إن لم تُحدَّد مركبة"
              type="number"
              dir="ltr"
              className="text-start"
              error={errors.capacityKg?.message}
              {...register('capacityKg')}
            />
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
        </Card>
      )}
      <Card className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
        <Input
          type="search"
          label="البحث في الرحلات"
          placeholder="الفرع، السائق، رقم المركبة أو الرحلة"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select label="حالة الرحلة" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">كل الحالات</option>
          <option value="alert">بلاغات مفتوحة</option>
          <option value="declined">اعتذارات السائقين</option>
          {Object.entries(TRIP_STATUS_LABEL).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
        <Button
          variant="secondary"
          onClick={() => {
            setFilter('');
            setQuery('');
          }}
        >
          مسح الفلاتر
        </Button>
      </Card>
      <ListState
        loading={trips.loading}
        error={trips.error}
        isEmpty={!visible.length}
        emptyTitle={trips.items.length ? 'لا توجد رحلات مطابقة' : 'لا توجد رحلات بعد'}
        onRetry={trips.refresh}
      >
        <Card flush>
          <ul>
            {visible.map((t) => (
              <li
                key={t.id}
                className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3 last:border-b-0"
              >
                <span>
                  <p className="flex items-center gap-2 font-bold text-navy-900">
                    {branchName(branches.items, t.fromBranchId)}
                    <ArrowLeft size={16} aria-hidden="true" className="text-gold-500" />
                    {branchName(branches.items, t.toBranchId)}
                  </p>
                  <p className="flex flex-wrap gap-x-3 text-small text-muted">
                    <span dir="ltr">{dateTimeFormatter.format(new Date(t.departureAt))}</span>
                    <span>
                      المتبقي {t.freeKg} من {t.capacityKg} كغ
                    </span>
                    <span>{t.shipmentsCount} شحنة</span>
                  </p>
                </span>
                <div className="text-sm">
                  <p className="font-bold text-navy-900">
                    {names.get(t.driverId ?? '') ?? 'دون سائق'}
                  </p>
                  <p className="text-muted">
                    {plates.get(t.vehicleId ?? '') ?? 'دون مركبة'} · <bdi>{t.id.slice(0, 8)}</bdi>
                  </p>
                </div>
                <div className="flex items-center gap-3">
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
                                          : 'تم تأكيد الجاهزية'}
                      </p>
                    )}
                  </div>
                  <Link
                    className="rounded-md bg-tint px-4 py-2 font-bold text-navy-700 hover:bg-navy-900 hover:text-white"
                    to={'/admin/trips/' + t.id}
                  >
                    بيان الرحلة
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </ListState>
    </div>
  );
}
