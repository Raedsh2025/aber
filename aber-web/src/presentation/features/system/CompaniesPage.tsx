import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { createCompany, changeCompanyStatus, companyRepository } from '@/app/container';
import { createCompanySchema, type CreateCompanyForm } from '@/application/useCases/createCompany';
import type { Company, CompanyStatus } from '@/domain/entities/Company';
import { ListState } from '@/presentation/features/admin/ListState';
import { Button } from '@/presentation/components/ui/Button';
import {
  DirectoryFilters,
  DirectoryHeader,
  FormDialog,
} from '@/presentation/components/ui/Directory';
import { useSearchParams } from 'react-router-dom';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { CompanyStatusBadge } from '@/presentation/components/ui/CompanyStatusBadge';
import { useRemoteList } from '@/presentation/hooks/useRemoteList';
import { useSubmit } from '@/presentation/hooks/useSubmit';

const loadCompanies = () => companyRepository.list();
interface Action {
  status: CompanyStatus;
  label: string;
  variant: 'primary' | 'secondary';
}

function CompanyRow({ company, onDone }: { company: Company; onDone: () => void }): JSX.Element {
  const change = useSubmit(changeCompanyStatus, 'تم تحديث حالة الشركة', onDone);

  const action: Action =
    company.status === 'approved'
      ? { status: 'suspended', label: 'إيقاف', variant: 'secondary' }
      : {
          status: 'approved',
          label: company.status === 'pending' ? 'اعتماد' : 'إعادة تفعيل',
          variant: 'primary',
        };

  const confirmChange = () => {
    const message =
      action.status === 'suspended'
        ? `هل أنت متأكد من إيقاف شركة "${company.name}"؟ لن يتمكن مستخدموها من تسجيل الدخول.`
        : `هل تريد ${action.label} شركة "${company.name}"؟`;

    if (window.confirm(message)) {
      void change.run(company, action.status).catch(() => undefined);
    }
  };

  return (
    <li className="grid items-center gap-3 border-b border-line px-5 py-3 last:border-0 sm:grid-cols-[1fr_auto_1fr]">
      <div>
        <p className="font-bold text-navy-900">{company.name}</p>
        {company.phone && (
          <p dir="ltr" className="text-right text-small text-muted">
            {company.phone}
          </p>
        )}
      </div>

      <p className="text-sm text-muted">
        تاريخ التسجيل · {new Date(company.createdAt).toLocaleDateString('ar-SY-u-nu-latn')}
      </p>
      <div className="flex items-center justify-end gap-3">
        <CompanyStatusBadge status={company.status} />
        <Button size="sm" variant={action.variant} loading={change.loading} onClick={confirmChange}>
          {action.label}
        </Button>
      </div>

      {change.error && (
        <p
          role="alert"
          className="sm:col-span-3 w-full rounded-md bg-danger/10 px-3 py-2 text-danger"
        >
          {change.error}
        </p>
      )}
    </li>
  );
}

export function CompaniesPage(): JSX.Element {
  const { items, loading, error, refresh } = useRemoteList(loadCompanies, 'تعذّر تحميل الشركات');
  const [query, setQuery] = useState('');
  const [params, setParams] = useSearchParams();
  const raw = params.get('status') ?? '';
  const status = ['pending', 'approved', 'suspended'].includes(raw) ? raw : 'all';
  const setStatus = (value: string) =>
    setParams(value === 'all' ? {} : { status: value }, { replace: true });
  const [adding, setAdding] = useState(false);
  const clear = () => {
    setStatus('all');
    setQuery('');
  };
  const save = useSubmit(createCompany, 'تم إنشاء الشركة وحساب مديرها بنجاح', refresh);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateCompanyForm>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: { status: 'pending' },
  });
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter(
      (c) =>
        (!q || c.name.toLocaleLowerCase().includes(q) || (c.phone ?? '').includes(q)) &&
        (status === 'all' || c.status === status),
    );
  }, [items, query, status]);
  const onSubmit = (form: CreateCompanyForm): Promise<void> =>
    save
      .run(form)
      .then(() => {
        reset({ status: 'pending' });
        setAdding(false);
        clear();
      })
      .catch(() => undefined);

  return (
    <div className="flex flex-col gap-4">
      <DirectoryHeader
        title="إدارة الشركات"
        total={items.length}
        action="إضافة شركة ومديرها"
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <FormDialog
          title="إضافة شركة ومديرها"
          busy={save.loading}
          onDismiss={() => {
            save.clearError();
            reset();
            setAdding(false);
          }}
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Input label="اسم الشركة" error={errors.name?.message} {...register('name')} />
            <Input
              label="هاتف الشركة (اختياري)"
              dir="ltr"
              className="text-start"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Select
              label="حالة الشركة عند الإنشاء"
              error={errors.status?.message}
              {...register('status')}
            >
              <option value="pending">بانتظار الاعتماد</option>
              <option value="approved">معتمدة</option>
              <option value="suspended">موقوفة</option>
            </Select>
            <p className="self-end rounded-md bg-tint p-3 text-sm text-muted">
              يحتاج مدير الشركة إلى اعتماد الشركة قبل تسجيل الدخول.
            </p>
            <div className="sm:col-span-2 border-t border-line pt-4">
              <h4 className="mb-3 font-semibold text-navy-900">بيانات مدير الشركة</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="اسم المدير الكامل"
                  error={errors.admin?.fullName?.message}
                  {...register('admin.fullName')}
                />
                <Input
                  label="البريد الإلكتروني"
                  type="email"
                  dir="ltr"
                  className="text-start"
                  error={errors.admin?.email?.message}
                  {...register('admin.email')}
                />
                <Input
                  label="هاتف المدير (اختياري)"
                  dir="ltr"
                  className="text-start"
                  error={errors.admin?.phone?.message}
                  {...register('admin.phone')}
                />
                <Input
                  label="كلمة مرور المدير"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  className="text-start"
                  error={errors.admin?.password?.message}
                  {...register('admin.password')}
                />
              </div>
            </div>
            {save.error && (
              <p
                role="alert"
                className="rounded-md bg-danger/10 px-3 py-2 text-danger sm:col-span-2"
              >
                {save.error}
              </p>
            )}
            <Button type="submit" loading={save.loading} className="sm:col-span-2">
              إنشاء الشركة وحساب المدير
            </Button>
          </form>
        </FormDialog>
      )}
      <DirectoryFilters total={items.length} count={filtered.length} reset={clear}>
        <Input
          label="بحث عن شركة"
          placeholder="اسم الشركة أو الهاتف"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select label="حالة الشركة" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">كل الحالات</option>
          <option value="pending">بانتظار الاعتماد</option>
          <option value="approved">معتمدة</option>
          <option value="suspended">موقوفة</option>
        </Select>
      </DirectoryFilters>
      <ListState
        loading={loading}
        error={error}
        isEmpty={filtered.length === 0}
        emptyTitle="لا توجد شركات مطابقة"
        onRetry={refresh}
      >
        <ul className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
          {filtered.map((company) => (
            <CompanyRow key={company.id} company={company} onDone={refresh} />
          ))}
        </ul>
      </ListState>
    </div>
  );
}
