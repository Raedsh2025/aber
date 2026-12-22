import { Link } from 'react-router-dom';
import { http } from '@/infrastructure/http/httpClient';
import { Resource } from '../../components/ui/WorkspaceForm';
import { Button } from '../../components/ui/Button';
import { useSubmit } from '../../hooks/useSubmit';
import { dateTimeFormatter } from '../trips/tripFormat';

const reasons = {
  driver: 'لا يوجد سائق مؤهل حاليًا. تحقّق من نشاط الحسابات وصلاحية الرخص.',
  vehicle: 'لا توجد مركبة نشطة تتسع لوزن الشحنة.',
  route: 'تحقّق من نشاط الفرعين وتعرفة المسار.',
  schedule: 'لا يتوفر سائق ومركبة معاً خلال اليومين المقبلين.',
  existing: 'أصبحت هناك رحلة مناسبة. حدّث الرحلات لاختيارها.',
};
type Option = {
  driverName: string;
  driverId: string;
  vehicleId: string;
  plate: string;
  capacity: number;
  departureAt: string;
  arrivalAt: string;
  busy: boolean;
};
type Plan = { option: Option } | { reason: keyof typeof reasons };

export function QuickDispatch({
  id,
  admin,
  assigned,
}: {
  id: string;
  admin: boolean;
  assigned: (tripId: string) => void;
}) {
  const path = '/quick-dispatch/' + id;
  const action = useSubmit(
    async ({ driverId, vehicleId, departureAt, arrivalAt }: Option) => {
      const response = await http.post<{ data: { id: string } }>(path, {
        driverId,
        vehicleId,
        departureAt,
        arrivalAt,
      });
      assigned(response.data.data.id);
    },
    'أُنشئت الرحلة وأُضيفت الشحنة إلى كشف السائق',
    () => {},
  );
  return (
    <Resource<Plan> key={id} path={path}>
      {(plan) => {
        if ('reason' in plan)
          return (
            <div className="grid gap-2 rounded-lg bg-tint p-4">
              <strong>{reasons[plan.reason]}</strong>
              {plan.reason !== 'existing' && (
                <>
                  <p>الشحنة محفوظة ضمن مهام الإسناد لدى الإدارة العامة.</p>
                  {admin && (
                    <Link
                      className="font-bold underline"
                      to={
                        {
                          driver: '/admin/staff',
                          vehicle: '/admin/vehicles',
                          route: '/admin/pricing',
                          schedule: '/admin/trips',
                        }[plan.reason]
                      }
                    >
                      مراجعة الإعدادات
                    </Link>
                  )}
                </>
              )}
            </div>
          );
        const o = plan.option;
        return (
          <div className="grid gap-3 rounded-xl border border-line bg-tint p-4">
            <div>
              <strong className="text-lg text-navy-900">رحلة جديدة مقترحة</strong>
              <p className="text-sm text-muted">بنفس فرعي الإرسال والاستلام</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted">السائق</p>
                <strong>{o.driverName}</strong>
              </div>
              <div>
                <p className="text-sm text-muted">المركبة والسعة</p>
                <strong>
                  <bdi>{o.plate}</bdi> · {o.capacity} كغ
                </strong>
              </div>
              <div>
                <p className="text-sm text-muted">الانطلاق</p>
                <strong>{dateTimeFormatter.format(new Date(o.departureAt))}</strong>
              </div>
              <div>
                <p className="text-sm text-muted">الوصول المتوقع</p>
                <strong>{dateTimeFormatter.format(new Date(o.arrivalAt))}</strong>
              </div>
            </div>
            {o.busy && (
              <p className="rounded-md bg-gold-100 p-2 text-sm">
                يوجد تكليف جارٍ للسائق أو المركبة. يبدأ التحميل بعد إنهائه وتأكيد الجاهزية.
              </p>
            )}
            <Button
              loading={action.loading}
              onClick={() => void action.run(o).catch(() => undefined)}
            >
              إنشاء الرحلة وإسناد الشحنة
            </Button>
            {action.error && (
              <p role="alert" className="text-danger">
                {action.error}
              </p>
            )}
          </div>
        );
      }}
    </Resource>
  );
}
