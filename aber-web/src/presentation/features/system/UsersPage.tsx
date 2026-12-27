import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { useMemo, useState, type JSX } from 'react';
import { systemUserRepository } from '@/app/container';
import { SYSTEM_USER_ROLE_LABEL, type SystemUser } from '@/domain/entities/SystemUser';
import {
  AccountBadge,
  DirectoryHeader,
  DirectoryFilters,
} from '@/presentation/components/ui/Directory';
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
  const { ask, confirmation } = useConfirmation();
  const currentUser = useAuthStore((s) => s.user);
  const { items, loading, error, refresh } = useRemoteList(loadUsers, 'تعذّر تحميل المستخدمين');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const clear = () => {
    setRole('all');
    setStatus('all');
    setQuery('');
  };
  const change = useSubmit(
    ({ user, active }: { user: SystemUser; active: boolean }) =>
      systemUserRepository.setActive(user.id, active),
    'تم تحديث حالة الحساب',
    refresh,
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter(
      (u) =>
        (!q ||
          [u.fullName, u.email, u.phone ?? '', u.companyName ?? '', u.branchName ?? ''].some((v) =>
            v.toLocaleLowerCase().includes(q),
          )) &&
        (role === 'all' || u.role === role) &&
        (status === 'all' || (status === 'active' ? u.isActive : !u.isActive)),
    );
  }, [items, query, role, status]);
  const toggle = async (user: SystemUser) => {
    const active = !user.isActive;
    const message = active
      ? `هل تريد تفعيل حساب "${user.fullName}"؟`
      : `هل تريد تعطيل حساب "${user.fullName}"؟`;
    if (!(await ask(active ? 'تفعيل الحساب' : 'تعطيل الحساب', message, !active))) return;
    setPendingId(user.id);
    try {
      await change.run({ user, active });
    } catch {
      /* useSubmit exposes the API error */
    } finally {
      setPendingId(null);
    }
  };
  const activeAdmins = items.filter((x) => x.role === 'system_admin' && x.isActive).length;
  return (
    <div className="flex flex-col gap-4">
      {confirmation}
      <DirectoryHeader title="إدارة المستخدمين" total={items.length} />
      <DirectoryFilters total={items.length} count={filtered.length} reset={clear}>
        <Input
          type="search"
          label="بحث"
          placeholder="الاسم أو الهاتف أو البريد أو الشركة أو الفرع"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select label="الدور" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="all">كل الأدوار</option>
          {Object.entries(SYSTEM_USER_ROLE_LABEL).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
        <Select label="حالة الحساب" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="inactive">معطّل</option>
        </Select>
      </DirectoryFilters>
      {change.error && (
        <p role="alert" className="rounded-md bg-danger/10 p-3 text-danger">
          {change.error}
        </p>
      )}
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <>
          {filtered.length === 0 ? (
            <Card>
              <p className="text-muted">لا توجد حسابات مطابقة لبحثك.</p>
            </Card>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
              {filtered.map((user) => {
                const isSelf = user.id === currentUser?.id;
                const isLastAdmin =
                  user.role === 'system_admin' && user.isActive && activeAdmins <= 1;
                return (
                  <li
                    key={user.id}
                    className="grid items-center gap-3 border-b border-line px-5 py-3 last:border-0 md:grid-cols-[1.4fr_1fr_0.7fr_auto]"
                  >
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-bold text-navy-900">
                        {user.fullName}
                        {isSelf ? ' (حسابك)' : ''}
                      </p>
                      <bdi dir="ltr" className="text-sm text-muted">
                        {user.email}
                      </bdi>
                    </div>
                    <div className="wrap-anywhere">
                      <p className="font-semibold">
                        {user.companyName ??
                          (user.role === 'system_admin' ? 'الإدارة العامة' : '—')}
                      </p>
                      <p className="text-sm text-muted">{user.branchName ?? user.phone ?? ''}</p>
                    </div>
                    <span className="text-sm text-muted">{SYSTEM_USER_ROLE_LABEL[user.role]}</span>
                    <div className="flex items-center gap-3">
                      <AccountBadge active={user.isActive} />
                      <Button
                        size="sm"
                        variant={user.isActive ? 'secondary' : 'primary'}
                        loading={pendingId === user.id}
                        title={
                          isSelf
                            ? 'لا يمكنك تعطيل حسابك'
                            : isLastAdmin
                              ? 'آخر حساب نشط للإدارة العامة'
                              : undefined
                        }
                        disabled={change.loading || Boolean(isSelf && user.isActive) || isLastAdmin}
                        onClick={() => void toggle(user)}
                      >
                        {user.isActive ? 'تعطيل' : 'تفعيل'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
