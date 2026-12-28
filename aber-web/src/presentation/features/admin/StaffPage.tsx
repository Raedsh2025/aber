import { ResourceTrips } from './ResourceTrips';
import { ViewSwitch } from '@/presentation/components/ui/ViewSwitch';
import { DriverLicenses } from '../ProfilePage';
import { useAuthStore } from '@/presentation/stores/authStore';
import { EditRecord } from './EditRecord';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  DirectoryHeader,
  DirectoryFilters,
  FormDialog,
  AccountBadge,
} from '@/presentation/components/ui/Directory';
import { useState, type JSX } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createStaff } from '@/app/container';
import { createStaffSchema, type CreateStaffForm } from '@/application/useCases/createStaff';
import { STAFF_ROLE_LABEL } from '@/domain/entities/Staff';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { useBranchList, useStaffList } from './hooks';
import { ListState } from './ListState';

export function StaffPage(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const local = user?.role === 'branch_manager';
  const staff = useStaffList();
  const branches = useBranchList();
  const [view, setView] = useState<'accounts' | 'licenses'>('accounts');
  const [status, setStatus] = useState('');
  const licenses = !local && view === 'licenses';
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [scope, setScope] = useState('');
  const clear = () => {
    setStatus('');
    setQuery('');
    setFilter('');
    setScope('');
  };
  const save = useSubmit(createStaff, 'تمت إضافة الحساب', staff.refresh);
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<CreateStaffForm>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { role: 'branch_staff', branchId: local ? (user?.branchId ?? '') : undefined },
  });
  const role = useWatch({ control, name: 'role' });

  const onSubmit = (form: CreateStaffForm): Promise<void> =>
    save
      .run(form)
      .then(() => {
        reset();
        setView('accounts');
        setAdding(false);
        clear();
      })
      .catch(() => undefined);

  const branchName = (id: string | null): string =>
    branches.items.find((b) => b.id === id)?.name ?? '-';

  const visible = staff.items.filter(
    (m) =>
      (status === 'missing' ? !m.phone?.trim() : !status || m.isActive === (status === 'active')) &&
      (!filter || m.role === filter) &&
      (!scope || m.branchId === scope) &&
      [m.fullName, m.email, m.phone, branchName(m.branchId)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="flex flex-col gap-4">
      <DirectoryHeader
        title={local ? 'فريق الفرع' : 'الموظفون والسائقون'}
        total={staff.items.length}
        action="إضافة حساب"
        onAdd={licenses ? undefined : () => setAdding(true)}
      />
      {!local ? (
        <ViewSwitch
          label="إدارة الفريق"
          value={view}
          onChange={setView}
          options={[
            { value: 'accounts', label: 'حسابات الفريق' },
            { value: 'licenses', label: 'رخص السائقين' },
          ]}
        />
      ) : (
        <p className="text-muted">إضافة موظفي فرعك وتعديل بياناتهم ومتابعة حالة حساباتهم.</p>
      )}
      {licenses ? (
        <DriverLicenses />
      ) : (
        <>
          {adding && (
            <FormDialog
              title="إضافة حساب"
              busy={save.loading}
              onDismiss={() => {
                save.clearError();
                reset();
                setAdding(false);
              }}
            >
              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="grid gap-4 sm:grid-cols-2"
              >
                <Input
                  label="الاسم الكامل"
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
                <Select label="الدور" {...register('role')}>
                  <option value="branch_staff">{STAFF_ROLE_LABEL.branch_staff}</option>
                  {!local && (
                    <>
                      <option value="branch_manager">مدير الفرع</option>
                      <option value="line_driver">{STAFF_ROLE_LABEL.line_driver}</option>
                    </>
                  )}
                </Select>
                <Input
                  label="البريد الإلكتروني"
                  type="email"
                  dir="ltr"
                  className="text-start"
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Input
                  label="كلمة المرور"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  className="text-start"
                  error={errors.password?.message}
                  {...register('password')}
                />
                <Input
                  label="الهاتف (اختياري)"
                  dir="ltr"
                  className="text-start"
                  error={errors.phone?.message}
                  {...register('phone')}
                />
                {branches.error && role !== 'line_driver' && (
                  <p role="alert" className="text-danger">
                    {branches.error}{' '}
                    <button type="button" onClick={branches.refresh}>
                      إعادة المحاولة
                    </button>
                  </p>
                )}
                {role !== 'line_driver' && (
                  <Select label="الفرع" error={errors.branchId?.message} {...register('branchId')}>
                    <option value="">اختر...</option>
                    {branches.items
                      .filter((b) => !local || b.id === user?.branchId)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </Select>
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
                  إضافة حساب
                </Button>
              </form>
            </FormDialog>
          )}
          <DirectoryFilters total={staff.items.length} count={visible.length} reset={clear}>
            <Input
              type="search"
              label="بحث عن موظف"
              placeholder="الاسم أو البريد أو الهاتف"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!local && (
              <>
                <Select
                  label="نوع الحساب"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    if (e.target.value === 'line_driver') setScope('');
                  }}
                >
                  <option value="">كل الأدوار</option>
                  {Object.entries(STAFF_ROLE_LABEL).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Select
                  label="تصفية حسب الفرع"
                  disabled={filter === 'line_driver'}
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                >
                  <option value="">كل الفروع</option>
                  {branches.items
                    .filter((b) => !local || b.id === user?.branchId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </Select>
              </>
            )}
            <Select label="حالة الحساب" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">كل الحالات</option>
              <option value="active">نشط</option>
              <option value="disabled">معطّل</option>
              <option value="missing">دون رقم هاتف</option>
            </Select>
          </DirectoryFilters>
          <ListState
            loading={staff.loading}
            error={staff.error}
            isEmpty={visible.length === 0}
            emptyTitle={staff.items.length ? 'لا توجد حسابات مطابقة' : 'لا يوجد موظفون بعد'}
            onRetry={staff.refresh}
          >
            <Card flush>
              <div
                aria-hidden="true"
                className="hidden grid-cols-[2fr_1fr_1fr_6rem_6rem] gap-3 bg-tint px-4 py-3 text-sm font-bold text-navy-700 lg:grid"
              >
                <span>الاسم والبريد</span>
                <span>الهاتف</span>
                <span>الدور والفرع</span>
                <span>الحالة</span>
                <span>الإجراء</span>
              </div>
              <ul>
                {visible.map((m) => (
                  <li
                    key={m.id}
                    className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-line/70 px-4 py-4 last:border-b-0 lg:grid-cols-[2fr_1fr_1fr_6rem_6rem]"
                  >
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-bold text-navy-900">{m.fullName}</p>
                      <p dir="ltr" className="text-right text-small text-muted">
                        {m.email}
                      </p>
                    </div>
                    <div className="col-start-1 row-start-2 text-sm text-navy-700 lg:col-auto lg:row-auto">
                      {m.phone ? (
                        <a
                          href={'tel:' + m.phone}
                          dir="ltr"
                          className="inline-block hover:underline"
                        >
                          {m.phone}
                        </a>
                      ) : (
                        <span className="text-muted">بدون هاتف</span>
                      )}
                    </div>
                    <div className="col-start-1 row-start-3 text-sm lg:col-auto lg:row-auto">
                      <p className="font-semibold text-navy-700">{STAFF_ROLE_LABEL[m.role]}</p>
                      {!local && m.role === 'line_driver' && (
                        <ResourceTrips
                          resource={{ field: 'driverId', id: m.id, label: m.fullName }}
                        />
                      )}
                      {m.role !== 'line_driver' && (
                        <p className="text-muted">{branchName(m.branchId)}</p>
                      )}
                    </div>
                    <div className="col-start-2 row-start-1 lg:col-auto lg:row-auto">
                      <AccountBadge active={m.isActive} />
                    </div>
                    <EditRecord kind="staff" item={m} refresh={staff.refresh} />
                  </li>
                ))}
              </ul>
            </Card>
          </ListState>
        </>
      )}
    </div>
  );
}
