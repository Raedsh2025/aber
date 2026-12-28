import { useListState } from '../hooks/useListState';
import { dateTimeFormatter } from './trips/tripFormat';
import { ViewSwitch } from '../components/ui/ViewSwitch';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { EmptyState } from '../components/ui/EmptyState';
import { Link } from 'react-router-dom';
import { save } from '@/infrastructure/repositories/Workspace';
import { Card } from '../components/ui/Card';
import { Resource, WorkspaceForm } from '../components/ui/WorkspaceForm';
import { useAuthStore } from '../stores/authStore';
import { SHIPMENT_STATUS_LABEL, type ShipmentStatus } from '@/domain/entities/Shipment';
import { TRIP_STATUS_LABEL, type TripStatus } from '@/domain/entities/Trip';
const labels = {
  complaint: 'شكوى جديدة',
  reply: 'رد الإدارة على الشكوى',
  pending: 'طلب بانتظار الفرع',
  cancelled: 'طلب ملغى',
  rejected: 'طلب مرفوض',
  accepted: 'تحديث الشحنة',
  ready: 'جاهزة للاستلام من فرع الوجهة',
  trip: 'تكليف رحلة',
};
type Alert = {
  key: string;
  title: string;
  kind: keyof typeof labels;
  progress: string | null;
  link: string;
  seen: boolean;
  stamp?: string | null;
};
export function AlertsPage() {
  const user = useAuthStore((s) => s.user);
  const [{ view, group }, change] = useListState({
    view: 'all' as 'all' | 'new' | 'seen',
    group: '',
  });
  return (
    <Resource<Alert[]> path="/support" poll key={user?.id}>
      {(items, reload) => {
        const relevant = items.filter(
          (x) => !group || (group === 'support') === ['complaint', 'reply'].includes(x.kind),
        );
        const count = relevant.filter((x) => !x.seen).length;
        const visible = relevant.filter((x) => view === 'all' || x.seen === (view === 'seen'));
        return (
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-navy-900">الإشعارات</h1>
                {user?.role === 'customer' && (
                  <p className="mt-1 text-sm leading-6 text-muted">
                    اختر «جديدة» لقراءة آخر التنبيهات، أو حدّد نوع الإشعار لمتابعة طلباتك وردود
                    الشكاوى.
                  </p>
                )}
              </div>
              <Button variant="secondary" onClick={reload}>
                تحديث
              </Button>
            </div>
            <div className="grid items-end gap-3 md:grid-cols-[1fr_auto] [&_button[aria-pressed]]:basis-20">
              <ViewSwitch
                label="حالة القراءة"
                value={view}
                onChange={(view) => change({ view })}
                options={[
                  { value: 'all', label: 'الكل (' + relevant.length + ')' },
                  { value: 'new', label: 'جديدة (' + count + ')' },
                  { value: 'seen', label: 'مقروءة (' + (relevant.length - count) + ')' },
                ]}
              />
              {(user?.role === 'customer' || user?.role === 'system_admin') && (
                <Select
                  label="نوع الإشعار"
                  value={group}
                  onChange={(e) => change({ group: e.target.value })}
                >
                  <option value="">كل الأنواع</option>
                  <option value="request">طلبات الشحن</option>
                  <option value="support">الشكاوى والردود</option>
                </Select>
              )}
            </div>
            {!visible.length ? (
              <Card>
                <EmptyState
                  title={
                    !items.length
                      ? 'لا توجد إشعارات حالياً'
                      : view === 'new'
                        ? 'لا توجد إشعارات جديدة'
                        : 'لا توجد إشعارات مطابقة'
                  }
                />
              </Card>
            ) : (
              <Card flush>
                <ul>
                  {visible.map((x) => (
                    <li
                      key={x.key}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 last:border-b-0 transition-colors hover:bg-tint"
                    >
                      <Link
                        to={x.link}
                        className="min-w-0 flex-1 basis-60 rounded-md text-navy-900 hover:underline"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {!x.seen && (
                            <span className="rounded-full bg-gold-100 px-3 py-1 text-sm font-bold">
                              جديد
                            </span>
                          )}
                          <strong>{labels[x.kind]}</strong>
                          {x.stamp && (
                            <time className="text-xs text-muted" dateTime={x.stamp}>
                              {x.kind === 'trip' && x.progress === 'scheduled'
                                ? 'إنشاء أو تحديث التكليف · '
                                : ''}
                              {dateTimeFormatter.format(new Date(x.stamp))}
                            </time>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          <bdi>{x.title}</bdi>
                          {x.progress && x.kind !== 'ready' && (
                            <>
                              {' '}
                              ·{' '}
                              {x.kind === 'trip'
                                ? TRIP_STATUS_LABEL[x.progress as TripStatus]
                                : SHIPMENT_STATUS_LABEL[x.progress as ShipmentStatus]}
                            </>
                          )}
                        </p>
                        <p className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-navy-700 underline underline-offset-4">
                          {x.kind === 'trip'
                            ? 'فتح الرحلة'
                            : x.kind === 'complaint'
                              ? 'مراجعة الشكوى'
                              : x.kind === 'reply'
                                ? 'قراءة الرد'
                                : 'فتح الطلب'}
                        </p>
                      </Link>
                      {x.seen ? (
                        <span className="text-sm text-muted">مقروء</span>
                      ) : (
                        <WorkspaceForm
                          variant="secondary"
                          label="تحديد كمقروء"
                          submit={() => save('/support/read', { key: x.key })}
                          done={reload}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        );
      }}
    </Resource>
  );
}
