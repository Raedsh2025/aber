import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import type { JSX } from 'react';
import { tripRepository } from '@/app/container';
import type { Trip } from '@/domain/entities/Trip';
import type { TripResources } from '@/domain/repositories/TripRepository';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Select } from '@/presentation/components/ui/Select';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { useStaffList, useVehicleList } from '../admin/hooks';

export function TripResourcesForm({
  trip,
  loaded,
  reload,
}: {
  trip: Trip;
  loaded: boolean;
  reload: () => void;
}): JSX.Element {
  const { ask, confirmation } = useConfirmation();
  const moving = trip.status === 'in_transit' || trip.status === 'arrived';
  const staff = useStaffList(),
    vehicles = useVehicleList();
  const save = useSubmit(
    (body: TripResources) => tripRepository.updateResources(trip.id, body),
    'تم تحديث الرحلة',
    reload,
  );
  if (staff.loading || vehicles.loading) return <p>جارٍ تحميل السائقين والمركبات…</p>;
  return (
    <Card className="no-print">
      {confirmation}
      <form
        className="grid items-end gap-3 sm:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const driverId = String(data.get('driver') || '') || undefined;
          const vehicleId = String(data.get('vehicle') || '') || undefined;
          if (
            driverId &&
            driverId !== trip.driverId &&
            trip.driverId &&
            !(await ask(
              'تغيير السائق',
              moving
                ? 'سيُسحب الوصول من السائق الحالي فوراً. على البديل تأكيد تسلّم العهدة بعد المطابقة الفعلية.'
                : 'سيُسحب الوصول من السائق الحالي فوراً. على البديل قبول الرحلة وتأكيد الجاهزية.',
            ))
          )
            return;
          if (driverId || vehicleId) void save.run({ driverId, vehicleId }).catch(() => undefined);
        }}
      >
        <Select name="driver" label="السائق" defaultValue={trip.driverId ?? ''}>
          <option value="">دون تغيير</option>
          {staff.items
            .filter((s) => s.role === 'line_driver' && s.isActive)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
        </Select>
        <Select
          name="vehicle"
          label={loaded ? 'المركبة (بدأ التحميل)' : 'المركبة'}
          disabled={!!trip.vehicleId && (moving || loaded)}
          defaultValue={trip.vehicleId ?? ''}
        >
          <option value="">دون تغيير</option>
          {vehicles.items
            .filter((v) => v.isActive)
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNumber} · {v.capacityKg} كغ
              </option>
            ))}
        </Select>
        <Button type="submit" loading={save.loading}>
          {moving ? 'تعيين البديل' : 'تحديث الرحلة'}
        </Button>
        {(save.error || staff.error || vehicles.error) && (
          <p role="alert" className="text-danger sm:col-span-3">
            {save.error || staff.error || vehicles.error}
          </p>
        )}
      </form>
    </Card>
  );
}
