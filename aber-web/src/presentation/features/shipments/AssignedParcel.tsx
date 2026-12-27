import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { Link } from 'react-router-dom';
import { tripRepository } from '@/app/container';
import { SHIPMENT_STATUS_LABEL } from '@/domain/entities/Shipment';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { useSubmit } from '../../hooks/useSubmit';
import { useManifest } from '../trips/hooks/useManifest';
import { dateTimeFormatter } from '../trips/tripFormat';

export function AssignedParcel({
  id,
  tripId,
  admin,
  onAssignment,
  onLoaded,
}: {
  id: string;
  tripId: string;
  admin: boolean;
  onAssignment: (target: string | null) => void;
  onLoaded?: () => void;
}) {
  const { ask, confirmation } = useConfirmation();
  const { manifest, error, reload } = useManifest(tripId);
  const row = manifest?.shipments.find((s) => s.id === id);
  const trip = manifest?.trip;
  const load = useSubmit(
    (code: string) => tripRepository.scan(tripId, code, 'load'),
    'تم تسجيل التحميل',
    () => {
      reload();
      onLoaded?.();
    },
  );
  const detach = useSubmit(
    () => tripRepository.setAssignment(tripId, id, false),
    'تم فك الإسناد',
    () => onAssignment(null),
  );
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!trip) return <p>جارٍ تحديث الرحلة…</p>;
  const open = trip.status === 'scheduled' || trip.status === 'loading';
  const pending = open && row?.status === 'received' && !row.loaded;
  const wait = trip.dispatchAlert
    ? 'التحميل متوقف إلى أن تعالج الإدارة بلاغ الرحلة.'
    : !trip.driverId || !trip.vehicleId
      ? 'تحتاج الرحلة إلى سائق ومركبة من الإدارة.'
      : trip.blockedBy
        ? 'بانتظار تفرغ السائق والمركبة من الرحلة السابقة وتأكيد استلام العهدة.'
        : !trip.driverAcceptedAt
          ? 'بانتظار قبول السائق للرحلة من «رحلاتي».'
          : !trip.driverReadyAt
            ? 'على السائق تأكيد الجاهزية في فرع الإرسال من «رحلاتي».'
            : null;
  const busy = load.loading || detach.loading;
  return (
    <Card variant="highlight" className="no-print grid gap-3">
      {confirmation}
      <div className="flex items-center justify-between">
        <strong>الرحلة المسندة</strong>
        <button onClick={reload}>تحديث</button>
      </div>
      <p>
        {dateTimeFormatter.format(new Date(trip.departureAt))} · {trip.plateNumber ?? 'دون مركبة'}
      </p>
      {!row ? (
        <Link className="underline" to={'/branch/shipments'}>
          تغيّر الإسناد. راجع قائمة الشحنات
        </Link>
      ) : pending ? (
        <>
          {wait ? (
            <p role="status" className="rounded-md bg-gold-100 p-3">
              {wait} تتحدّث الصفحة تلقائيًا.
            </p>
          ) : (
            <>
              <p className="rounded-md bg-tint p-3">
                السائق جاهز. طابق رقم البوليصة <bdi>{row.trackingNumber}</bdi> مع الطرد قبل تسجيل
                تحميله.
              </p>
              <Button
                loading={load.loading}
                disabled={busy}
                onClick={async () => {
                  if (
                    await ask(
                      'تأكيد التحميل',
                      'هل حُمّل الطرد ' + row.trackingNumber + ' فعليًا على المركبة؟',
                    )
                  )
                    void load.run(row.trackingNumber).catch(reload);
                }}
              >
                تأكيد تحميل الشحنة
              </Button>
            </>
          )}
          <button
            disabled={busy}
            className="justify-self-start text-sm text-muted underline"
            onClick={async () => {
              if (
                await ask(
                  'تأكيد فك الإسناد',
                  'فك إسناد الشحنة ' + row.trackingNumber + ' لاختيار رحلة أخرى؟',
                )
              )
                void detach.run().catch(reload);
            }}
          >
            فك الإسناد
          </button>
        </>
      ) : (
        <strong className="text-success">
          {row.status === 'loaded'
            ? 'تم تحميل الشحنة · بانتظار انطلاق السائق'
            : SHIPMENT_STATUS_LABEL[row.status]}
        </strong>
      )}
      {(load.error || detach.error) && (
        <p role="alert" className="text-danger">
          {load.error || detach.error}
        </p>
      )}
      <Link
        className="rounded-md border border-line p-3 text-center font-bold text-navy-900"
        to={(admin ? '/admin/trips/' : '/branch/trips/') + tripId}
      >
        فتح كشف الرحلة والتحميل
      </Link>
    </Card>
  );
}
