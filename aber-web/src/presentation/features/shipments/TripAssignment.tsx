import { AssignedParcel } from './AssignedParcel';
import { QuickDispatch } from './QuickDispatch';
import { useCallback, type JSX } from 'react';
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
  onLoaded,
}: {
  shipment: Shipment;
  onLoaded?: () => void;
  onAssignment: (tripId: string | null) => void;
}): JSX.Element {
  const role = useAuthStore((s) => s.user?.role);
  if (shipment.tripId)
    return (
      <AssignedParcel
        id={shipment.id}
        tripId={shipment.tripId}
        admin={role === 'system_admin'}
        onAssignment={onAssignment}
        onLoaded={onLoaded}
      />
    );
  return (
    <ChooseTrip shipment={shipment} admin={role === 'system_admin'} onAssignment={onAssignment} />
  );
}
function ChooseTrip({
  shipment,
  admin,
  onAssignment,
}: {
  shipment: Shipment;
  admin: boolean;
  onAssignment: (target: string | null) => void;
}) {
  const { id, originBranchId, destBranchId, weightKg } = shipment;
  const load = useCallback(
    () => tripRepository.suggest(originBranchId, destBranchId, weightKg),
    [originBranchId, destBranchId, weightKg],
  );
  const list = useRemoteList(load, 'تعذر تحميل الرحلات');
  const save = useSubmit(
    async (target: string) => {
      await tripRepository.setAssignment(target, id, true);
      onAssignment(target);
    },
    'تم إسناد الشحنة',
    () => undefined,
  );
  return (
    <Card className="no-print flex min-w-0 flex-col gap-3 max-sm:!rounded-none max-sm:!border-0 max-sm:!p-0 max-sm:!shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-navy-900">
          {'الخطوة التالية · إسناد الشحنة · ' + weightKg + ' كغ'}
        </h3>
        <Button variant="secondary" size="sm" onClick={list.refresh}>
          تحديث الرحلات
        </Button>
      </div>
      {list.loading ? (
        <p>جارٍ تحميل الرحلات…</p>
      ) : list.error ? (
        <p role="alert">{list.error}</p>
      ) : list.items.length === 0 ? (
        <QuickDispatch id={id} admin={admin} assigned={onAssignment} />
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
                {t.ready ? 'جاهزة · ' : 'بانتظار الجاهزية · '}السعة المتبقية {t.freeKg} كغ · وزن
                الشحنة {weightKg} كغ
              </p>
            </div>
            <Button
              disabled={save.loading}
              onClick={() => {
                void save.run(t.id).catch(() => list.refresh());
              }}
            >
              إسناد الشحنة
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
