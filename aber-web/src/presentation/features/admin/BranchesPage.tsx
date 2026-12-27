import { EditRecord } from './EditRecord';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin } from 'lucide-react';
import {
  DirectoryHeader,
  DirectoryFilters,
  FormDialog,
} from '@/presentation/components/ui/Directory';
import { useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { createBranch } from '@/app/container';
import { createBranchSchema, type CreateBranchForm } from '@/application/useCases/createBranch';
import { GOVERNORATES } from '@/domain/entities/Governorate';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { useBranchList } from './hooks';
import { ListState } from './ListState';

export function BranchesPage(): JSX.Element {
  const { items, loading, error, refresh } = useBranchList();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [missing, setMissing] = useState(false);
  const [filter, setFilter] = useState('');

  const clear = () => {
    setMissing(false);
    setQuery('');
    setFilter('');
  };
  const save = useSubmit(createBranch, 'تمت إضافة الفرع', refresh);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateBranchForm>({ resolver: zodResolver(createBranchSchema) });

  const onSubmit = (form: CreateBranchForm): Promise<void> =>
    save
      .run(form)
      .then(() => {
        reset();
        setAdding(false);
        clear();
      })
      .catch(() => undefined);

  const visible = items.filter(
    (b) =>
      (!missing || !b.address?.trim()) &&
      (!filter || b.governorateCode === filter) &&
      [b.name, b.address, b.governorateName]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="flex flex-col gap-4">
      <DirectoryHeader
        title="الفروع"
        total={items.length}
        action="إضافة فرع"
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <FormDialog
          title="إضافة فرع"
          busy={save.loading}
          onDismiss={() => {
            save.clearError();
            reset();
            setAdding(false);
          }}
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Select
              label="المحافظة"
              error={errors.governorateCode?.message}
              {...register('governorateCode')}
            >
              <option value="">اختر...</option>
              {GOVERNORATES.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Input label="اسم الفرع" error={errors.name?.message} {...register('name')} />
            <Input
              label="العنوان (اختياري)"
              error={errors.address?.message}
              {...register('address')}
            />
            <Input
              label="الهاتف (اختياري)"
              dir="ltr"
              className="text-start"
              error={errors.phone?.message}
              {...register('phone')}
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
              إضافة فرع
            </Button>
          </form>
        </FormDialog>
      )}
      <DirectoryFilters total={items.length} count={visible.length} reset={clear}>
        <Input
          type="search"
          label="البحث في الفروع"
          placeholder="اسم الفرع أو العنوان"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select
          label="تصفية حسب المحافظة"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">كل المحافظات</option>
          {GOVERNORATES.filter((g) => items.some((b) => b.governorateCode === g.code)).map((g) => (
            <option key={g.code} value={g.code}>
              {g.name}
            </option>
          ))}
        </Select>
        <label className="inline-flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} />
          دون عنوان ({items.filter((b) => !b.address?.trim()).length})
        </label>
      </DirectoryFilters>
      <ListState
        loading={loading}
        error={error}
        isEmpty={visible.length === 0}
        emptyTitle={items.length ? 'لا توجد فروع مطابقة' : 'لا توجد فروع بعد'}
        onRetry={refresh}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map((b) => (
            <Card key={b.id} className="flex items-center gap-3 wrap-anywhere">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"
              >
                <MapPin />
              </span>
              <div className="flex-1">
                <p className="font-bold text-navy-900">{b.name}</p>
                <p className="text-small text-muted">
                  {b.governorateName}
                  {b.address ? `، ${b.address}` : ''}
                </p>
              </div>
              <EditRecord kind="branch" item={b} refresh={refresh} />
            </Card>
          ))}
        </div>
      </ListState>
    </div>
  );
}
