import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { createCompany, changeCompanyStatus, companyRepository } from '@/app/container';
import { createCompanySchema, type CreateCompanyForm } from '@/application/useCases/createCompany';
import type { Company, CompanyStatus } from '@/domain/entities/Company';
import { ListState } from '@/presentation/features/admin/ListState';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { CompanyStatusBadge } from '@/presentation/components/ui/CompanyStatusBadge';
import { useRemoteList } from '@/presentation/hooks/useRemoteList';
import { useSubmit } from '@/presentation/hooks/useSubmit';

const loadCompanies = () => companyRepository.list();
interface Action { status: CompanyStatus; label: string; variant: 'primary' | 'secondary'; }
const actionsFor = (status: CompanyStatus): Action[] => status === 'approved'
  ? [{ status: 'suspended', label: 'إيقاف', variant: 'secondary' }]
  : [{ status: 'approved', label: status === 'pending' ? 'اعتماد' : 'إعادة تفعيل', variant: 'primary' }];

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
    const message = action.status === 'suspended'
      ? `هل أنت متأكد من إيقاف شركة "${company.name}"؟ لن يتمكن مستخدموها من تسجيل الدخول.`
      : `هل تريد اعتماد/إعادة تفعيل شركة "${company.name}"؟`;
    if (window.confirm(message)) void change.run(company, action.status).catch(() => undefined);
  };
  return <Card interactive className="flex flex-wrap items-center justify-between gap-3">
    <div><p className="font-bold text-navy-900">{company.name}</p>
      {company.phone && <p dir="ltr" className="text-start text-small text-muted">{company.phone}</p>}</div>
    <div className="flex items-center gap-3"><CompanyStatusBadge status={company.status} />
      <Button size="sm" variant={action.variant} loading={change.loading} onClick={confirmChange}>{action.label}</Button></div>
    {change.error && <p role="alert" className="w-full rounded-md bg-danger/10 px-3 py-2 text-danger">{change.error}</p>}
  </Card>;
}

export function CompaniesPage(): JSX.Element {
  const { items, loading, error, refresh } = useRemoteList(loadCompanies, 'تعذّر تحميل الشركات');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const save = useSubmit(createCompany, 'تم إنشاء الشركة وحساب مديرها بنجاح', refresh);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateCompanyForm>({
    resolver: zodResolver(createCompanySchema), defaultValues: { status: 'pending' },
  });
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter((c) => (!q || c.name.toLocaleLowerCase().includes(q) || (c.phone ?? '').includes(q))
      && (status === 'all' || c.status === status));
  }, [items, query, status]);
  const onSubmit = (form: CreateCompanyForm): Promise<void> =>
    save.run(form).then(() => reset({ status: 'pending' })).catch(() => undefined);

  return <div className="flex flex-col gap-4">
    <div><h2 className="text-[20px] font-bold text-navy-900">إدارة الشركات</h2>
      <p className="mt-1 text-small text-muted">إضافة شركة جديدة وإنشاء حساب مديرها ومراجعة حالة الشركات.</p></div>
    <Card variant="highlight"><h3 className="mb-4 font-bold text-navy-900">إضافة شركة ومديرها</h3>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <Input label="اسم الشركة" error={errors.name?.message} {...register('name')} />
        <Input label="هاتف الشركة (اختياري)" dir="ltr" className="text-start" error={errors.phone?.message} {...register('phone')} />
        <Select label="حالة الشركة عند الإنشاء" error={errors.status?.message} {...register('status')}>
          <option value="pending">بانتظار الاعتماد</option><option value="approved">معتمدة</option><option value="suspended">موقوفة</option>
        </Select><div className="hidden sm:block" />
        <div className="sm:col-span-2 border-t border-line pt-4"><h4 className="mb-3 font-semibold text-navy-900">بيانات مدير الشركة</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="اسم المدير الكامل" error={errors.admin?.fullName?.message} {...register('admin.fullName')} />
            <Input label="البريد الإلكتروني" type="email" dir="ltr" className="text-start" error={errors.admin?.email?.message} {...register('admin.email')} />
            <Input label="هاتف المدير (اختياري)" dir="ltr" className="text-start" error={errors.admin?.phone?.message} {...register('admin.phone')} />
            <Input label="كلمة مرور المدير" type="password" dir="ltr" autoComplete="new-password" className="text-start" error={errors.admin?.password?.message} {...register('admin.password')} />
          </div></div>
        {save.error && <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-danger sm:col-span-2">{save.error}</p>}
        <Button type="submit" loading={save.loading} className="sm:col-span-2">إنشاء الشركة وحساب المدير</Button>
      </form>
    </Card>
    <div><h3 className="mb-3 font-bold text-navy-900">الشركات المسجلة</h3>
      <Card><div className="grid gap-3 sm:grid-cols-2">
        <Input label="بحث عن شركة" placeholder="اسم الشركة أو الهاتف" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select label="حالة الشركة" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">كل الحالات</option><option value="pending">بانتظار الاعتماد</option>
          <option value="approved">معتمدة</option><option value="suspended">موقوفة</option>
        </Select></div></Card>
      <p className="my-2 text-sm text-muted">النتائج: {filtered.length} من {items.length}</p>
      <ListState loading={loading} error={error} isEmpty={filtered.length === 0} emptyTitle="لا توجد شركات مطابقة" onRetry={refresh}>
        <div className="flex flex-col gap-3">{filtered.map((company) =>
          <CompanyRow key={company.id} company={company} onDone={refresh} />)}</div>
      </ListState>
    </div>
  </div>;
}
