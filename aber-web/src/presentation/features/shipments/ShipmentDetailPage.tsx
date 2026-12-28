import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { useTripRefresh } from '../trips/hooks/useTripRefresh';
import { isBranchRole } from '@/domain/entities/User';
import { AcceptShipment, ReissueCode } from './Handover';
import { ShipmentProgress } from './ShipmentProgress';
import { ArrowLeft, Phone, Banknote } from 'lucide-react';
import type { JSX } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { shipmentRepository } from '@/app/container';
import { otpSchema } from '@/application/useCases/deliverShipment';
import {
  GOODS_TYPE_LABEL,
  SHIPMENT_STATUS_LABEL,
  type ShipmentDetail,
} from '@/domain/entities/Shipment';
import { nextStatuses } from '@/domain/services/shipmentStatus';
import { QrLabel } from '@/presentation/components/shared/QrLabel';
import { Button } from '@/presentation/components/ui/Button';
import { PrintButton } from '@/presentation/components/ui/PrintButton';
import { Card } from '@/presentation/components/ui/Card';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Input } from '@/presentation/components/ui/Input';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { Timeline } from '@/presentation/components/ui/Timeline';
import { useAdvanceStatus } from './hooks/useAdvanceStatus';
import { useDeliver } from './hooks/useDeliver';

import { TripAssignment } from './TripAssignment';
import { useAuthStore } from '@/presentation/stores/authStore';

export function ShipmentDetailPage(): JSX.Element {
  const { ask, confirmation } = useConfirmation();
  const { state } = useLocation();
  const { trackingNumber = '' } = useParams();
  const user = useAuthStore((state) => state.user);
  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const advance = useAdvanceStatus();
  const deliver = useDeliver();

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useTripRefresh(reload);
  useEffect(() => {
    let cancelled = false;
    shipmentRepository
      .getByTrackingNumber(trackingNumber)
      .then((result) => {
        if (cancelled) return;
        setShipment(result);
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'تعذّر تحميل الشحنة');
      });
    return () => {
      cancelled = true;
    };
  }, [trackingNumber, version]);

  if (loadError) return <ErrorState message={loadError} onRetry={() => reload()} />;
  if (!shipment || shipment.trackingNumber !== trackingNumber) return <Spinner />;
  const { tracking } = shipment;
  const manager = user?.role === 'system_admin';
  const destination = isBranchRole(user?.role) && user?.branchId === shipment.destBranchId;
  const origin = isBranchRole(user?.role) && user?.branchId === shipment.originBranchId;
  const operator = user?.companyId === shipment.companyId && (manager || origin || destination);
  const canDeliver =
    !!shipment.acceptedAt && operator && (manager || destination) && shipment.status === 'arrived';
  const previous = tracking.history
    .slice()
    .reverse()
    .find((item) => item.status !== 'issue')?.status;
  const options = nextStatuses(shipment.status).filter((status) => {
    if (!operator) return false;
    if (shipment.status === 'issue') return status === previous;
    if (status === 'returned')
      return shipment.status === 'received'
        ? manager || origin
        : !!shipment.acceptedAt && (manager || destination);
    return status === 'issue' || status === 'received';
  });

  const onAdvance = async (next: (typeof options)[number]): Promise<void> => {
    try {
      await advance.run(shipment, next, note.trim() || undefined);
      setNote('');
      reload();
    } catch {
      // Shown through advance.error.
    }
  };

  const onDeliver = async (): Promise<void> => {
    const parsed = otpSchema.safeParse({ otp });
    if (!parsed.success) {
      setOtpError(parsed.error.issues[0]?.message ?? 'رمز غير صالح');
      return;
    }
    setOtpError(null);
    try {
      await deliver.run(shipment, parsed.data.otp);
      setOtp('');
      reload();
    } catch {
      // Shown through deliver.error.
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {confirmation}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to={
            state?.manifest && operator && shipment.tripId === state.manifest
              ? (manager ? '/admin/trips/' : '/branch/trips/') + shipment.tripId
              : state?.dashboard
                ? '/dashboard'
                : {
                    pathname: '/branch/shipments',
                    search: state?.filter ?? '',
                  }
          }
          state={
            state?.manifest && operator && shipment.tripId === state.manifest
              ? state.manifestState
              : { search: state?.search, list: state?.taskFilters }
          }
          className="inline-flex min-h-11 items-center text-navy-700 underline"
        >
          {state?.manifest && operator && shipment.tripId === state.manifest
            ? 'العودة إلى بيان الرحلة'
            : state?.dashboard
              ? 'العودة إلى الرئيسية'
              : 'العودة إلى القائمة'}
        </Link>
        <PrintButton />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)] print:block">
        <div className="grid min-w-0 gap-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span dir="ltr" className="font-mono text-[20px] font-bold text-navy-900">
                {shipment.trackingNumber}
              </span>
              <StatusBadge status={shipment.status} />
            </div>
            <h1 className="mt-3 flex items-center gap-3 text-xl font-extrabold text-navy-900">
              {tracking.originGovernorate}
              <ArrowLeft className="text-gold-500" size={20} />
              {tracking.destGovernorate}
            </h1>
            <ShipmentProgress shipment={shipment} />
            {(shipment.status === 'issue' || shipment.status === 'returned') && (
              <div className="mt-4 rounded-lg border-s-4 border-gold-500 bg-tint p-4">
                <strong>{shipment.status === 'issue' ? 'سبب التعثّر' : 'سبب الإرجاع'}</strong>
                <p className="wrap-anywhere">
                  {tracking.history
                    .slice()
                    .reverse()
                    .find((item) => item.status === shipment.status && item.note)?.note ||
                    'لم يُسجّل سبب في السجل السابق'}
                </p>
                <p className="mt-2 text-sm text-muted">
                  {shipment.status === 'returned'
                    ? 'انتهت معالجة هذه البوليصة ولا يمكن تسليمها.'
                    : previous
                      ? 'بعد توثيق الحل تعود الشحنة إلى مرحلة ' +
                        SHIPMENT_STATUS_LABEL[previous] +
                        ' فقط.'
                      : 'تعذّر تحديد المرحلة السابقة. راجع الإدارة العامة.'}
                </p>
              </div>
            )}
            <dl className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
              {(
                [
                  ['المرسل', shipment.senderName, shipment.senderPhone],
                  ['المستلم', shipment.receiverName, shipment.receiverPhone],
                ] as const
              ).map(([label, name, phone]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="wrap-anywhere font-bold text-navy-900">{name}</dd>
                  <dd>
                    <a
                      href={'tel:' + phone}
                      className="inline-flex items-center gap-2 text-sm text-navy-700 hover:underline"
                    >
                      <Phone size={14} />
                      <bdi dir="ltr">{phone}</bdi>
                    </a>
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-sm text-muted">البضاعة</dt>
                <dd className="font-bold">
                  {GOODS_TYPE_LABEL[shipment.goodsType]} · {shipment.weightKg} كغ
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">أجرة الشحن</dt>
                <dd className="font-bold">{shipment.price.toLocaleString('en-US')} ل.س</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md bg-tint p-3 text-navy-900">
              <Banknote size={19} />
              مبلغ التحصيل عند التسليم
              <strong className="ms-auto">{shipment.codAmount.toLocaleString('en-US')} ل.س</strong>
            </div>
          </Card>
        </div>
        <div className="grid min-w-0 gap-4 lg:row-span-2">
          {operator && (manager || origin) && shipment.status === 'received' && (
            <TripAssignment
              key={shipment.id + (shipment.tripId ?? '')}
              shipment={shipment}
              onAssignment={reload}
              onLoaded={reload}
            />
          )}
          {operator &&
            ['received', 'loaded', 'in_transit'].includes(shipment.status) &&
            (shipment.status !== 'received' || (!origin && !manager)) && (
              <Card variant="highlight" className="grid gap-3">
                <strong>الخطوة التالية</strong>
                <p>
                  {shipment.status === 'loaded'
                    ? 'تم التحميل. يؤكد السائق الانطلاق من كشف الرحلة بعد اكتمال تحميل الطرود.'
                    : shipment.status === 'in_transit'
                      ? 'في الطريق. يؤكد السائق وصول الرحلة ويمسح الطرد، ثم يستلم فرع الوجهة العهدة.'
                      : 'بانتظار تحميل الطرد في فرع الإرسال.'}
                </p>
                {shipment.tripId && (
                  <Link
                    className="font-bold underline"
                    to={(manager ? '/admin/trips/' : '/branch/trips/') + shipment.tripId}
                  >
                    فتح كشف الرحلة
                  </Link>
                )}
              </Card>
            )}
          {operator && shipment.status === 'arrived' && !shipment.acceptedAt && (
            <Card variant="highlight" className="grid gap-3">
              <h3 className="font-bold text-navy-900">بانتظار استلام فرع الوجهة</h3>
              <p>سُجّل وصول الشحنة. يتطلب التسليم تأكيد الاستلام الفعلي من موظف الوجهة.</p>
              {destination && <AcceptShipment shipment={shipment} reload={reload} />}
            </Card>
          )}
          {shipment.acceptedAt && (
            <Card>
              <strong className="text-success">تسلّم الفرع العهدة</strong>
              <p>
                {shipment.acceptedByName} ·{' '}
                {new Date(shipment.acceptedAt).toLocaleString('ar-SY', {
                  timeZone: 'Asia/Damascus',
                })}
              </p>
            </Card>
          )}
          {operator && shipment.status === 'delivered' && (
            <Link
              className="no-print rounded-lg bg-navy-900 p-3 text-center font-bold text-white"
              to={'/branch/shipments/' + shipment.trackingNumber + '/receipt'}
            >
              طباعة إيصال التسليم
            </Link>
          )}
          {canDeliver && (
            <Card className="no-print">
              <h3 className="mb-3 font-bold text-navy-900">التسليم برمز التحقق</h3>
              <p className="mb-3 rounded-md bg-gold-100 p-3 text-sm text-navy-900">
                {shipment.codAmount > 0
                  ? 'حصّل ' +
                    shipment.codAmount.toLocaleString('en-US') +
                    ' ل.س من المستلم قبل تأكيد التسليم.'
                  : 'تحقّق من هوية المستلم قبل تأكيد التسليم.'}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onDeliver();
                }}
                className="grid gap-3"
              >
                <Input
                  label="رمز المستلم (6 أرقام)"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  className="text-center text-xl tracking-[0.3em]"
                  value={otp}
                  error={otpError ?? undefined}
                  onChange={(e) => setOtp(e.target.value)}
                />
                <Button loading={deliver.loading} type="submit">
                  تسليم
                </Button>
              </form>
              {manager && (
                <ReissueCode
                  key={shipment.id}
                  shipment={shipment}
                  reload={() => {
                    setOtp('');
                    deliver.clearError();
                    reload();
                  }}
                />
              )}
              {deliver.error && (
                <p role="alert" className="mt-3 text-danger">
                  {deliver.error}
                </p>
              )}
            </Card>
          )}

          {options.length > 0 && (
            <Card className="no-print">
              <h3 className="mb-3 font-bold text-navy-900">
                {shipment.status === 'issue'
                  ? 'معالجة المشكلة'
                  : options.includes('returned')
                    ? 'تسجيل مشكلة أو إرجاع'
                    : 'تسجيل مشكلة'}
              </h3>
              <div className="mb-3">
                <Input
                  label={
                    shipment.status === 'issue'
                      ? 'تفاصيل معالجة المشكلة'
                      : 'سبب المشكلة أو الإرجاع (مطلوب)'
                  }
                  hint={'اكتب 3 أحرف على الأقل لتفعيل الإجراء'}
                  value={note}
                  maxLength={300}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                {options.map((next) => (
                  <Button
                    key={next}
                    disabled={
                      (shipment.status === 'issue' || next === 'returned' || next === 'issue') &&
                      note.trim().length < 3
                    }
                    variant={next === 'issue' ? 'danger' : 'secondary'}
                    loading={advance.loading}
                    onClick={async () => {
                      if (
                        next === 'returned' &&
                        !(await ask(
                          'تأكيد الإرجاع',
                          'تأكيد إرجاع الشحنة ' +
                            shipment.trackingNumber +
                            '؟ لن تتمكن من تسليمها بعد الإرجاع.',
                          true,
                        ))
                      )
                        return;
                      void onAdvance(next);
                    }}
                  >
                    {shipment.status === 'issue' ? 'حل المشكلة والعودة إلى ' : ''}
                    {SHIPMENT_STATUS_LABEL[next]}
                  </Button>
                ))}
              </div>
              {advance.error && (
                <p role="alert" className="mt-3 text-danger">
                  {advance.error}
                </p>
              )}
            </Card>
          )}

          {operator && (
            <Card className="flex flex-wrap items-center justify-evenly gap-3">
              <QrLabel trackingNumber={shipment.trackingNumber} />
              <Link
                to={`/branch/shipments/${shipment.trackingNumber}/label`}
                className="no-print inline-flex min-h-11 items-center text-navy-900 underline"
              >
                صفحة الطباعة
              </Link>
            </Card>
          )}
        </div>
        <Card>
          <h3 className="mb-3 font-bold text-navy-900">سجل الحالات</h3>
          {tracking.journey?.length ? (
            <>
              <Timeline items={tracking.journey} />
              <details>
                <summary className="min-h-11 cursor-pointer py-2 font-bold text-navy-700">
                  سجل الموظفين والملاحظات
                </summary>
                <Timeline items={tracking.history} showNotes />
              </details>
            </>
          ) : (
            <Timeline items={tracking.history} showNotes />
          )}
        </Card>
      </div>
    </div>
  );
}
