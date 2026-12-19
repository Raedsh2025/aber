import { useMemo, useState, type JSX } from 'react';
import { systemUserRepository } from '@/app/container';
import { SYSTEM_USER_ROLE_LABEL, type SystemUser } from '@/domain/entities/SystemUser';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { useRemoteList } from '@/presentation/hooks/useRemoteList';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { useAuthStore } from '@/presentation/stores/authStore';

const loadUsers = () => systemUserRepository.list();
export function UsersPage(): JSX.Element {
  const currentUser = useAuthStore((s) => s.user);
  const { items, loading, error, refresh } = useRemoteList(loadUsers, 'تعذّر تحميل المستخدمين');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const change = useSubmit(({ user, active }: { user: SystemUser; active: boolean }) =>
    systemUserRepository.setActive(user.id, active), 'تم تحديث حالة الحساب', refresh);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter((u) =>
      (!q || [u.fullName, u.email, u.companyName ?? '', u.branchName ?? ''].some((v) => v.toLocaleLowerCase().includes(q))) &&
      (role === 'all' || u.role === role) &&
      (status === 'all' || (status === 'active' ? u.isActive : !u.isActive))
    );
  }, [items, query, role, status]);
  const toggle = async (user: SystemUser) => {
    const active = !user.isActive;
    const message = active ? `هل تريد تفعيل حساب "${user.fullName}"؟` : `هل تريد تعطيل حساب "${user.fullName}"؟`;
    if (!window.confirm(message)) return;
    try { await change.run({ user, active }); } catch { /* useSubmit exposes the API error */ }
  };
  const activeAdmins = items.filter((x) => x.role === 'system_admin' && x.isActive).length;
  return <div className="flex flex-col gap-4">
    <div><h2 className="text-[20px] font-bold text-navy-900">إدارة المستخدمين</h2>
      <p className="mt-1 text-small text-muted">عرض حسابات المنصة والبحث عنها وإدارة حالة تفعيلها.</p></div>
    <Card><div className="grid gap-3 sm:grid-cols-3">
      <Input label="بحث" placeholder="الاسم أو البريد أو الشركة أو الفرع" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Select label="الدور" value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="all">كل الأدوار</option>{Object.entries(SYSTEM_USER_ROLE_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select>
      <Select label="حالة الحساب" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="all">كل الحالات</option><option value="active">نشط</option><option value="inactive">معطّل</option>
      </Select>
    </div></Card>
    {change.error && <p role="alert" className="rounded-md bg-danger/10 p-3 text-danger">{change.error}</p>}
    {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={refresh} /> :
      <><p className="text-sm text-muted">النتائج: {filtered.length} من {items.length}</p>
      {filtered.length === 0 ? <Card><p className="text-muted">لا توجد حسابات مطابقة لبحثك.</p></Card> :
      <div className="flex flex-col gap-3">{filtered.map((user) => {
        const isSelf = user.id === currentUser?.id;
        const isLastAdmin = user.role === 'system_admin' && user.isActive && activeAdmins <= 1;
        return <Card key={user.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="font-bold text-navy-900">{user.fullName}{isSelf ? ' (حسابك)' : ''}</p>
              <p dir="ltr" className="text-start text-sm text-muted">{user.email}</p>
              <p className="mt-1 text-sm text-muted">{SYSTEM_USER_ROLE_LABEL[user.role]} · {user.companyName ?? '—'} · {user.branchName ?? '—'}</p></div>
            <div className="flex items-center gap-3"><span className={user.isActive ? 'text-sm font-semibold text-success' : 'text-sm font-semibold text-danger'}>{user.isActive ? 'نشط' : 'معطّل'}</span>
              <Button size="sm" variant={user.isActive ? 'secondary' : 'primary'} loading={change.loading}
                disabled={Boolean(isSelf && user.isActive) || isLastAdmin}
                onClick={() => void toggle(user)}>{user.isActive ? 'تعطيل' : 'تفعيل'}</Button>
            </div>
          </div>
        </Card>;
      })}</div>}</>}
  </div>;
}
