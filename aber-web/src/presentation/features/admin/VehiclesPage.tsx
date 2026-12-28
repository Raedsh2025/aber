import { ResourceTrips } from './ResourceTrips';
import { DirectoryHeader, DirectoryFilters, FormDialog } from '../../components/ui/Directory';
import { Select } from '../../components/ui/Select';
import { EditRecord } from './EditRecord';
import { zodResolver } from '@hookform/resolvers/zod';
import { Truck } from 'lucide-react';
import { useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { createVehicle } from '@/app/container';
import { createVehicleSchema, type CreateVehicleForm } from '@/application/useCases/createVehicle';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { useVehicleList } from './hooks';
import { ListState } from './ListState';

export function VehiclesPage(): JSX.Element {
  const { items, loading, error, refresh } = useVehicleList();
  const [adding, setAdding] = useState(false);
  const [state, setState] = useState('');
  const [capacity, setCapacity] = useState('');
  const clear = () => {
    setQuery('');
    setState('');
    setCapacity('');
  };
  const [query, setQuery] = useState('');
  const filtered = items.filter(
    (v) =>
      (state === 'available'
        ? v.isActive && v.committed === false
        : state === 'committed'
          ? v.committed === true
          : !state || v.isActive === (state === 'active')) &&
      v.capacityKg >= Number(capacity) &&
      v.plateNumber.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const save = useSubmit(createVehicle, 'تمت إضافة المركبة', refresh);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateVehicleForm>({ resolver: zodResolver(createVehicleSchema) });

  const onSubmit = (form: CreateVehicleForm): Promise<void> =>
    save
      .run(form)
      .then(() => {
        clear();
        setAdding(false);
        reset();
      })
      .catch(() => undefined);

  return (
    <div className="flex flex-col gap-4">
      <DirectoryHeader
        title="المركبات"
        total={items.length}
        action="تسجيل مركبة"
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <FormDialog
          title="تسجيل مركبة"
          busy={save.loading}
          onDismiss={() => {
            reset();
            save.clearError();
            setAdding(false);
          }}
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Input
              label="رقم اللوحة"
              dir="ltr"
              className="text-start"
              error={errors.plateNumber?.message}
              {...register('plateNumber')}
            />
            <Input
              label="السعة (كغ)"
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
              إضافة مركبة
            </Button>
          </form>
        </FormDialog>
      )}
      <DirectoryFilters total={items.length} count={filtered.length} reset={clear}>
        <Input
          type="search"
          label="البحث برقم اللوحة"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select label="حالة المركبة" value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">كل الحالات</option>
          <option value="active">نشطة</option>
          <option value="available">متاحة دون ارتباط</option>
          <option value="committed">مرتبطة برحلة</option>
          <option value="inactive">متوقفة</option>
        </Select>
        <Input
          type="number"
          min="0"
          label="أقل سعة (كغ)"
          placeholder="جميع السعات"
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
        />
      </DirectoryFilters>
      <ListState
        loading={loading}
        error={error}
        isEmpty={!filtered.length}
        emptyTitle={items.length ? 'لا توجد مركبات مطابقة' : 'لا توجد مركبات بعد'}
        onRetry={refresh}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((v) => (
            <Card key={v.id} className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-900/10 text-navy-900"
              >
                <Truck />
              </span>
              <div>
                <p dir="ltr" className="text-start font-mono font-bold text-navy-900">
                  {v.plateNumber}
                </p>
                <p className="text-small text-muted">
                  السعة · <bdi>{v.capacityKg}</bdi> كغ
                </p>
              </div>
              <span
                className={
                  v.isActive ? 'ms-auto text-sm text-success' : 'ms-auto text-sm text-muted'
                }
              >
                {v.isActive ? 'نشطة' : 'متوقفة'}
              </span>
              <ResourceTrips resource={{ field: 'vehicleId', id: v.id, label: v.plateNumber }} />
              {v.committed ? (
                <span className="rounded-md bg-gold-100 px-2 py-1 text-sm font-bold">
                  مرتبطة برحلة · التعديل بعد انتهاء الارتباط
                </span>
              ) : (
                <>
                  {v.isActive && v.committed === false && (
                    <span className="text-sm font-bold text-success">متاحة دون ارتباط</span>
                  )}
                  <EditRecord kind="vehicle" item={v} refresh={refresh} />
                </>
              )}
            </Card>
          ))}
        </div>
      </ListState>
    </div>
  );
}
