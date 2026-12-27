import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { tripRepository } from '@/app/container';
import type { Trip } from '@/domain/entities/Trip';
import { Button } from '@/presentation/components/ui/Button';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { FormDialog } from '@/presentation/components/ui/Directory';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { dateTimeFormatter } from './tripFormat';

const titles = {
  decline: 'الاعتذار عن الرحلة',
  report: 'بلاغ عن الرحلة',
  resolve: 'معالجة البلاغ',
};
type Dialog = keyof typeof titles;
type Action = Parameters<typeof tripRepository.dispatch>[1];

export function DispatchPanel({
  trip,
  manager,
  origin,
  reload,
}: {
  trip: Trip;
  manager: boolean;
  origin: string;
  reload: () => void;
}) {
  const { ask, confirmation } = useConfirmation();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const navigate = useNavigate();
  const save = useSubmit(
    (action: Action) => tripRepository.dispatch(trip.id, action),
    'تم تحديث الرحلة',
    () => {
      if (dialog === 'decline') navigate('/driver/trips', { replace: true });
      else reload();
      setDialog(null);
    },
  );
  function run(action: Action) {
    void save.run(action).catch(() => reload());
  }
  const moving = ['in_transit', 'arrived'].includes(trip.status);
  const readyText = moving ? 'تأكيد تسلم العهدة' : 'تأكيد الجاهزية';
  const label = trip.dispatchAlert
    ? 'الرحلة متوقفة لحين معالجة البلاغ'
    : !trip.driverId
      ? 'عيّن سائقاً للرحلة'
      : trip.blockedBy
        ? trip.blockedBy === 'driver'
          ? manager
            ? 'السائق مرتبط برحلة جارية'
            : 'لديك رحلة أخرى قيد التنفيذ'
          : 'المركبة مشغولة برحلة أخرى'
        : moving
          ? !trip.vehicleId
            ? 'بانتظار تعيين المركبة'
            : !trip.driverReadyAt
              ? 'بانتظار تأكيد تسلّم العهدة'
              : trip.status === 'arrived'
                ? 'الرحلة وصلت · تابع تسليم العهدة'
                : 'الرحلة في الطريق'
          : !trip.driverAcceptedAt
            ? 'بانتظار قبول السائق'
            : !trip.vehicleId
              ? 'بانتظار تعيين المركبة'
              : !trip.driverReadyAt
                ? 'بانتظار تأكيد الجاهزية'
                : 'أكّد السائق جاهزيته';
  return (
    <div className="grid gap-2 rounded-lg border border-line bg-white p-3 text-sm">
      {confirmation}
      <div className="flex flex-wrap justify-between gap-2">
        <strong className={trip.dispatchAlert ? 'text-danger' : 'text-navy-900'}>{label}</strong>
        {trip.plateNumber && (
          <span>
            لوحة المركبة · <bdi>{trip.plateNumber}</bdi>
          </span>
        )}
      </div>
      {trip.blockedBy && !manager && (
        <div className="rounded-md bg-gold-100 p-3">
          <p>
            {trip.blockedBy === 'vehicle'
              ? 'انتظر تفرغ المركبة أو اطلب من الإدارة تغييرها.'
              : 'راجع الرحلة الجارية أولًا. بعد الوصول، امسح الطرود وانتظر تأكيد الفرع استلامها.'}
          </p>
          {!moving && (
            <p>
              {trip.driverAcceptedAt
                ? 'تم قبول التكليف. ستتاح الجاهزية تلقائيًا عند زوال التعارض.'
                : 'يمكنك قبول التكليف الآن وتأكيد الجاهزية لاحقًا.'}
            </p>
          )}
          {trip.blockingTripId && (
            <Link className="font-bold underline" to={'/driver/trips/' + trip.blockingTripId}>
              فتح الرحلة الجارية
            </Link>
          )}
        </div>
      )}
      {trip.declineReason && (
        <p className="break-words text-danger">سبب الاعتذار · {trip.declineReason}</p>
      )}
      {trip.dispatchAlert && <p className="break-words text-danger">{trip.dispatchAlert}</p>}
      {trip.departedAt && (
        <p>الانطلاق الفعلي · {dateTimeFormatter.format(new Date(trip.departedAt))}</p>
      )}
      {trip.arrivedAt && (
        <p>الوصول الفعلي · {dateTimeFormatter.format(new Date(trip.arrivedAt))}</p>
      )}
      <div className="no-print flex flex-wrap gap-2">
        {manager ? (
          trip.dispatchAlert && (
            <Button size="sm" onClick={() => setDialog('resolve')}>
              معالجة البلاغ
            </Button>
          )
        ) : (
          <>
            {!moving && !trip.driverAcceptedAt ? (
              <Button size="sm" loading={save.loading} onClick={() => run({ action: 'accept' })}>
                قبول الرحلة
              </Button>
            ) : (
              !trip.blockedBy &&
              !trip.dispatchAlert &&
              !trip.driverReadyAt &&
              trip.vehicleId && (
                <Button
                  size="sm"
                  loading={save.loading}
                  onClick={async () => {
                    if (
                      await ask(
                        readyText,
                        moving
                          ? 'هل المركبة والشحنات في عهدتك فعلياً لهذه الرحلة الجارية؟'
                          : 'هل أنت حاضر في ' +
                              origin +
                              ' وتحققت من جاهزية المركبة ' +
                              (trip.plateNumber ?? '') +
                              '؟',
                      )
                    )
                      run(
                        moving
                          ? { action: 'handover' }
                          : { action: 'ready', branchId: trip.fromBranchId },
                      );
                  }}
                >
                  {readyText}
                </Button>
              )
            )}
            {!trip.dispatchAlert && trip.status === 'scheduled' && (
              <Button
                size="sm"
                variant="secondary"
                disabled={save.loading}
                onClick={() => setDialog('decline')}
              >
                اعتذار
              </Button>
            )}
            {!trip.dispatchAlert && (
              <Button
                size="sm"
                variant="ghost"
                disabled={save.loading}
                onClick={() => setDialog('report')}
              >
                بلاغ عن الرحلة
              </Button>
            )}
          </>
        )}
      </div>
      {!dialog && save.error && (
        <p role="alert" className="text-danger">
          {save.error}
        </p>
      )}
      {dialog && (
        <FormDialog
          title={titles[dialog]}
          busy={save.loading}
          onDismiss={() => {
            save.clearError();
            setDialog(null);
          }}
        >
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const note = String(data.get('note')).trim();
              run(
                dialog === 'report'
                  ? { action: dialog, note, category: String(data.get('category')) }
                  : { action: dialog, note },
              );
            }}
          >
            <p>
              {dialog === 'report'
                ? 'يتوقف تشغيل الرحلة حتى يعالج المدير البلاغ.'
                : dialog === 'decline'
                  ? 'سيعود التكليف إلى المدير لتعيين سائق آخر.'
                  : trip.dispatchAlert}
            </p>
            {dialog === 'report' && (
              <Select label="نوع البلاغ" name="category" required defaultValue="">
                <option value="">اختر النوع</option>
                <option value="breakdown">عطل المركبة</option>
                <option value="delay">تأخير</option>
                <option value="accident">حادث</option>
                <option value="other">أخرى</option>
              </Select>
            )}
            <Input
              label={
                dialog === 'report'
                  ? 'تفاصيل البلاغ'
                  : dialog === 'resolve'
                    ? 'الإجراء المتخذ'
                    : 'سبب الاعتذار'
              }
              name="note"
              minLength={3}
              maxLength={240}
              required
            />
            {save.error && (
              <p role="alert" className="text-danger">
                {save.error}
              </p>
            )}
            <Button type="submit" loading={save.loading}>
              {dialog === 'resolve'
                ? 'إغلاق البلاغ'
                : dialog === 'decline'
                  ? 'تأكيد الاعتذار'
                  : 'إرسال البلاغ'}
            </Button>
          </form>
        </FormDialog>
      )}
    </div>
  );
}
