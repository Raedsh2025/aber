import { QuickDispatch } from './QuickDispatch';
import { useCallback, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { tripRepository } from '@/app/container';
import type { Shipment } from '@/domain/entities/Shipment';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { useRemoteList } from '@/presentation/hooks/useRemoteList';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { dateTimeFormatter } from '../trips/tripFormat';

export function TripAssignment({
  shipment,
  onAssignment,
}: {
  shipment: Shipment;
  onAssignment: (tripId: string | null) => void;
}): JSX.Element {
  const role = useAuthStore((s) => s.user?.role);
  const { id, tripId, originBranchId, destBranchId, weightKg } = shipment;
  const load = useCallback(
    async () =>
      tripId
        ? [(await tripRepository.getManifest(tripId)).trip]
        : tripRepository.suggest(originBranchId, destBranchId, weightKg),
    [tripId, originBranchId, destBranchId, weightKg],
  );
  const list = useRemoteList(load, 'تعذر تحميل الرحلات');
  const save = useSubmit(
    async (target: string) => {
      await tripRepository.setAssignment(target, id, !tripId);
      onAssignment(tripId ? null : target);
    },
    tripId ? 'تم فك الإسناد' : 'تم إسناد الشحنة',
    () => undefined,
  );
  return (
    <Card className="no-print flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-navy-900">
          {tripId ? 'الرحلة المسندة' : 'إسناد الشحنة · ' + weightKg + ' كغ'}
        </h3>
        <Button variant="secondary" size="sm" onClick={list.refresh}>
          تحديث الرحلات
        </Button>
      </div>
      {tripId && (
        <div className="grid gap-2">
          <p>أُضيفت الشحنة إلى كشف الرحلة. يبدأ التحميل بعد قبول السائق وتأكيد جاهزيته.</p>
          <Link
            className="rounded-md bg-navy-900 p-3 text-center font-bold text-white"
            to={(role === 'system_admin' ? '/admin/trips/' : '/branch/trips/') + tripId}
          >
            {role === 'branch_staff' ? 'فتح كشف الرحلة' : 'فتح كشف الرحلة والتحميل'}
          </Link>
        </div>
      )}
      {list.loading ? (
        <p>جارٍ تحميل الرحلات…</p>
      ) : list.error ? (
        <p role="alert">{list.error}</p>
      ) : list.items.length === 0 ? (
        role === 'branch_manager' || role === 'system_admin' ? (
          <QuickDispatch id={id} admin={role === 'system_admin'} assigned={onAssignment} />
        ) : (
          <p>
            الشحنة محفوظة ضمن مهام الإسناد. يستطيع مدير فرع الإرسال أو الإدارة العامة إنشاء رحلة لها
            من هذه الصفحة.
          </p>
        )
      ) : (
        list.items.map((t) => (
          <div
            key={t.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-tint p-3"
          >
            <div>
              <p className="font-bold">{dateTimeFormatter.format(new Date(t.departureAt))}</p>
              {'driverName' in t && (
                <p>
                  {t.driverName} · {t.plateNumber}
                </p>
              )}
              <p className="text-small">
                {!tripId && ('ready' in t && t.ready ? 'جاهزة · ' : 'بانتظار الجاهزية · ')}السعة
                المتبقية {t.freeKg} كغ · وزن الشحنة {weightKg} كغ
              </p>
            </div>
            <Button
              disabled={save.loading}
              variant={tripId ? 'secondary' : 'primary'}
              onClick={() => {
                if (tripId && !window.confirm('فك إسناد الشحنة لتتمكن من نقلها إلى رحلة أخرى؟'))
                  return;
                void save.run(t.id).catch(() => list.refresh());
              }}
            >
              {tripId ? 'فك الإسناد' : 'إسناد الشحنة'}
            </Button>
          </div>
        ))
      )}
      {save.error && (
        <p role="alert" className="text-danger">
          {save.error}
        </p>
      )}
    </Card>
  );
}
