import { Link } from 'react-router-dom';
import { ROLE_LABEL } from '@/domain/entities/User';
import { TRIP_STATUS_LABEL, type TripStatus } from '@/domain/entities/Trip';
import { save } from '@/infrastructure/repositories/Workspace';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Resource, WorkspaceForm } from '../components/ui/WorkspaceForm';
import { useAuthStore } from '../stores/authStore';

type License = { license: string | null; expiry: string | null };
type Account = License & {
  name: string;
  email: string;
  company: string | null;
  branch: string | null;
  phone: string | null;
  remaining: number | null;
  trips: {
    id: string;
    origin: string;
    destination: string;
    status: TripStatus;
    plate: string | null;
    departure: string;
    parcels: number;
    ready: boolean;
    accepted: boolean;
  }[];
};
export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  if (!user) return null;
  return (
    <Resource<Account> key={user.id} path="/profile">
      {(data, reload) => (
        <div className="grid gap-5">
          <h1 className="text-2xl font-extrabold text-navy-900">الملف الشخصي</h1>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card className="grid gap-4">
              <div className="flex items-center gap-4">
                <span className="grid size-16 place-items-center rounded-xl bg-navy-900 text-3xl font-bold text-gold-100">
                  {data.name[0]}
                </span>
                <div>
                  <h2 className="text-xl font-bold">{data.name}</h2>
                  <p>
                    {ROLE_LABEL[user.role]} · {data.branch ?? data.company ?? 'عابر'}
                  </p>
                  <bdi className="text-muted">{data.email}</bdi>
                </div>
              </div>
              {user.role === 'line_driver' && (
                <div className="rounded-lg bg-tint p-4">
                  <strong>رخصة القيادة</strong>
                  <p>
                    {data.license ? (
                      <>
                        <bdi>{data.license}</bdi> · صالحة حتى <bdi>{data.expiry}</bdi>
                      </>
                    ) : (
                      'لم تسجّل الإدارة الرخصة بعد'
                    )}
                  </p>
                  {data.remaining !== null && data.remaining <= 30 && (
                    <p className="text-danger">
                      {data.remaining < 0
                        ? 'الرخصة منتهية'
                        : 'متبقّي ' + data.remaining + ' يوم للتجديد'}{' '}
                      · راجع الإدارة العامة
                    </p>
                  )}
                </div>
              )}
              <WorkspaceForm
                label="حفظ الهاتف"
                submit={(form) =>
                  save('/profile', { phone: String(form.get('phone')).trim() || null }, 'patch')
                }
                done={reload}
              >
                <Input
                  label="رقم الهاتف"
                  name="phone"
                  type="tel"
                  dir="ltr"
                  defaultValue={data.phone ?? ''}
                  pattern="[+]?[0-9]{9,15}"
                  hint="من 9 إلى 15 رقماً"
                />
              </WorkspaceForm>
            </Card>
            <Card>
              <h2 className="mb-3 text-lg font-bold">تغيير كلمة المرور</h2>
              <WorkspaceForm
                label="تغيير كلمة المرور"
                message="تم التغيير. سجّل الدخول من جديد"
                submit={async (form) => {
                  if (form.get('next') !== form.get('confirm'))
                    throw new Error('كلمتا المرور غير متطابقتين');
                  await save('/profile/password', {
                    current: form.get('current'),
                    next: form.get('next'),
                  });
                }}
                done={logout}
              >
                <Input
                  required
                  type="password"
                  autoComplete="current-password"
                  name="current"
                  label="كلمة المرور الحالية"
                />
                <Input
                  required
                  type="password"
                  autoComplete="new-password"
                  name="next"
                  label="كلمة المرور الجديدة"
                  minLength={8}
                  hint="8 أحرف على الأقل. سيُطلب تسجيل الدخول من جديد على جميع الأجهزة."
                />
                <Input
                  required
                  type="password"
                  autoComplete="new-password"
                  name="confirm"
                  label="تأكيد كلمة المرور"
                />
              </WorkspaceForm>
            </Card>
          </div>
          {user.role === 'line_driver' && (
            <Card>
              <h2 className="mb-3 text-lg font-bold">
                سجل التكليفات · {data.trips.filter((t) => t.status === 'closed').length} رحلة مغلقة
              </h2>
              {data.trips.length === 0 && <p>لم تسند إليك أي رحلة بعد</p>}
              {data.trips.map((t) => (
                <Link
                  className="grid gap-2 border-t border-line py-4 hover:bg-tint lg:grid-cols-5"
                  key={t.id}
                  to={'/driver/trips/' + t.id}
                >
                  <strong>
                    {t.origin} ← {t.destination}
                  </strong>
                  <bdi>
                    {new Date(t.departure).toLocaleString('ar-SY', { timeZone: 'Asia/Damascus' })}
                  </bdi>
                  <span>
                    {t.plate ?? 'دون مركبة'} · {t.parcels} شحنة
                  </span>
                  <span>{TRIP_STATUS_LABEL[t.status]}</span>
                  <span>
                    {t.status === 'closed'
                      ? 'عرض البيان'
                      : t.ready
                        ? 'تم تأكيد الجاهزية'
                        : t.accepted
                          ? 'بانتظار الجاهزية'
                          : 'بانتظار القبول'}
                  </span>
                </Link>
              ))}
            </Card>
          )}
        </div>
      )}
    </Resource>
  );
}
export function DriverLicenses() {
  return (
    <Card>
      <h2 className="font-bold text-navy-900">متابعة صلاحية الرخص</h2>
      <p className="text-sm text-muted">اختر اسم السائق لتحديث رقم الرخصة وتاريخ انتهائها.</p>
      <Resource<(License & { name: string; id: string })[]> path="/profile/drivers">
        {(rows, reload) => (
          <>
            {!rows.length && <p>أضف حساب سائق أولاً</p>}
            {rows.map((d) => (
              <details key={d.id} className="mt-3 border-t border-line pt-3">
                <summary className="min-h-11 cursor-pointer py-2 font-bold">
                  {d.name}
                  <span className="ms-3 inline-block text-sm font-normal text-muted">
                    {d.expiry ? (
                      <>
                        تنتهي في <bdi>{d.expiry}</bdi>
                      </>
                    ) : (
                      'بيانات الرخصة غير مكتملة'
                    )}
                  </span>
                </summary>
                <WorkspaceForm
                  className="grid items-end gap-3 pt-3 md:grid-cols-3"
                  label="حفظ الرخصة"
                  submit={(f) => save('/profile/drivers/' + d.id, Object.fromEntries(f), 'patch')}
                  done={reload}
                >
                  <Input
                    required
                    name="license"
                    label="رقم الرخصة"
                    minLength={3}
                    defaultValue={d.license ?? ''}
                  />
                  <Input
                    required
                    name="expiry"
                    label="تاريخ الانتهاء"
                    type="date"
                    defaultValue={d.expiry ?? ''}
                  />
                </WorkspaceForm>
              </details>
            ))}
          </>
        )}
      </Resource>
    </Card>
  );
}
