import { useCallback, type JSX } from 'react';
import { tripRepository } from '@/app/container';
import type { Shipment } from '@/domain/entities/Shipment';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { useRemoteList } from '@/presentation/hooks/useRemoteList';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { dateTimeFormatter } from '../trips/tripFormat';

export function TripAssignment({
  shipment,
  reload,
}: {
  shipment: Shipment;
  reload: () => void;
}): JSX.Element {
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
    (target: string) => tripRepository.setAssignment(target, id, !tripId),
    tripId ? 'تم فك الإسناد' : 'تم إسناد الشحنة',
    reload,
  );
  return (
    <Card className="no-print flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-navy-900">
          {tripId ? 'الرحلة المسندة' : 'الرحلات المقترحة'}
        </h3>
        <Button variant="secondary" size="sm" onClick={list.refresh}>
          تحديث الرحلات
        </Button>
      </div>
      {!tripId && (
        <p className="text-sm text-muted">
          تظهر الرحلات المزوّدة بسائق ومركبة وبسعة كافية. الأولوية للجاهزية ثم أقرب موعد ثم السعة
          الأنسب.
        </p>
      )}
      {list.loading ? (
        <p>جارٍ تحميل الرحلات…</p>
      ) : list.error ? (
        <p role="alert">{list.error}</p>
      ) : list.items.length === 0 ? (
        <p>لا توجد رحلة قادمة تطابق المسار وتتسع للشحنة. راجع الإدارة العامة.</p>
      ) : (
        list.items.map((t) => (
          <div
            key={t.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-tint p-3"
          >
            <div>
              <p className="font-bold">{dateTimeFormatter.format(new Date(t.departureAt))}</p>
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
