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
  accepted: 'صدرت البوليصة',
  trip: 'تكليف رحلة',
};
type Alert = {
  key: string;
  title: string;
  kind: keyof typeof labels;
  progress: string;
  link: string;
  seen: boolean;
};
export function AlertsPage() {
  const user = useAuthStore((s) => s.user);
  return (
    <Resource<Alert[]> path="/support" key={user?.id}>
      {(items, reload) => (
        <div className="grid gap-3">
          <div className="flex justify-between">
            <h1 className="text-2xl font-bold">
              الإشعارات · {items.filter((x) => !x.seen).length} جديدة
            </h1>
            <button onClick={reload}>تحديث</button>
          </div>
          {!items.length && <Card>لا توجد إشعارات حالياً</Card>}
          {items.map((x) => (
            <Card
              key={x.key}
              variant={x.seen ? 'default' : 'highlight'}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <Link to={x.link} className="hover:underline">
                <strong>
                  {labels[x.kind]} · {x.title}
                </strong>
                <p>
                  {x.kind === 'trip'
                    ? TRIP_STATUS_LABEL[x.progress as TripStatus]
                    : SHIPMENT_STATUS_LABEL[x.progress as ShipmentStatus]}
                </p>
              </Link>
              {x.seen ? (
                <span className="text-muted">مقروء</span>
              ) : (
                <WorkspaceForm
                  label="تحديد كمقروء"
                  submit={() => save('/support/read', { key: x.key })}
                  done={reload}
                />
              )}
            </Card>
          ))}
        </div>
      )}
    </Resource>
  );
}
