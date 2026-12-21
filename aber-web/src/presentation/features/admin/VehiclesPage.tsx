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
  const [query, setQuery] = useState('');
  const filtered = items.filter((v) =>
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
        setQuery('');
        reset();
      })
      .catch(() => undefined);

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-[20px] font-bold text-navy-900">المركبات</h2>
      <div className="grid items-start gap-5 lg:grid-cols-[300px_1fr]">
        <Card variant="highlight">
          <h3 className="mb-4 text-lg font-bold text-navy-900">تسجيل مركبة</h3>
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1"
          >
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
                className="rounded-md bg-danger/10 px-3 py-2 text-danger sm:col-span-2 lg:col-span-1"
              >
                {save.error}
              </p>
            )}
            <Button type="submit" loading={save.loading} className="sm:col-span-2 lg:col-span-1">
              إضافة مركبة
            </Button>
          </form>
        </Card>

        <div className="grid min-w-0 gap-4">
          <Input
            type="search"
            label="البحث برقم اللوحة"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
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
                      السعة: <span dir="ltr">{v.capacityKg} kg</span>
                    </p>
                  </div>
                  <span
                    className={
                      v.isActive ? 'ms-auto text-sm text-success' : 'ms-auto text-sm text-muted'
                    }
                  >
                    {v.isActive ? 'نشطة' : 'متوقفة'}
                  </span>
                  <EditRecord kind="vehicle" item={v} refresh={refresh} />
                </Card>
              ))}
            </div>
          </ListState>
        </div>
      </div>
    </div>
  );
}
