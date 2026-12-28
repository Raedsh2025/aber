import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, PackageCheck } from 'lucide-react';
import type { ShipmentDetail } from '@/domain/entities/Shipment';
import { otpSchema } from '@/application/useCases/deliverShipment';
import { FormDialog } from '../../components/ui/Directory';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { dateTimeFormatter } from '../trips/tripFormat';
import { ReissueCode } from './Handover';
import { useDeliver } from './hooks/useDeliver';

const money = (amount: number) => amount.toLocaleString('en-US') + ' ل.س';
function digits(value: string) {
  return value
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(/[\s-]/g, '');
}

export function DeliveryPanel({
  shipment,
  manager,
  reload,
}: {
  shipment: ShipmentDetail;
  manager: boolean;
  reload: () => void;
}) {
  const [otp, setOtp] = useState('');
  const [review, setReview] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string>();
  const deliver = useDeliver();
  const { codAmount, receiverName, receiverPhone, trackingNumber } = shipment;
  const amount = codAmount > 0 ? money(codAmount) : 'دون تحصيل';
  const update = (value: string) => {
    setOtp(digits(value));
    setError(undefined);
    deliver.clearError();
  };
  async function confirm() {
    if (deliver.loading || complete) return;
    try {
      await deliver.run(shipment, otp);
      setComplete(true);
      reload();
    } catch {
      // Keep the API error visible while the operator retries.
    } finally {
      setOtp('');
      setReview(false);
    }
  }
  if (complete) return <Card role="status">تم التسليم. جارٍ تحديث سجل الشحنة…</Card>;
  return (
    <Card variant="highlight" className="no-print grid gap-3">
      <h3 className="flex items-center gap-2 font-bold text-navy-900">
        <PackageCheck size={20} />
        التسليم برمز التحقق
      </h3>
      <div className="rounded-lg bg-gold-100 p-3 text-navy-900">
        <p className="text-sm">المطلوب من المستلم</p>
        <strong className="block text-xl tabular-nums">{amount}</strong>
        <p className="mt-1 text-sm">أجرة الشحن منفصلة عن مبلغ التحصيل.</p>
      </div>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const result = otpSchema.safeParse({ otp });
          if (!result.success) {
            setError('أدخل رمزاً من 6 أرقام.');
            return;
          }
          setReview(true);
        }}
      >
        <Input
          label="رمز المستلم (6 أرقام)"
          type="password"
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          className="min-w-0 w-full text-center text-xl tracking-[0.3em]"
          value={otp}
          error={error}
          onChange={(e) => update(e.target.value)}
          hint="تحقّق من هوية المستلم قبل تسليم الطرد."
        />
        {deliver.error && (
          <p role="alert" className="text-danger">
            {deliver.error}
          </p>
        )}
        <Button type="submit" disabled={deliver.loading}>
          مراجعة التسليم
        </Button>
      </form>
      {manager && (
        <ReissueCode
          shipment={shipment}
          reload={() => {
            update('');
            reload();
          }}
        />
      )}
      {review && (
        <FormDialog
          compact
          busy={deliver.loading}
          title="مراجعة التسليم"
          onDismiss={() => setReview(false)}
        >
          <dl className="grid gap-3 text-navy-900">
            {Object.entries({
              البوليصة: trackingNumber,
              المستلم: receiverName,
              الهاتف: receiverPhone,
              'المطلوب من المستلم': amount,
            }).map(([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-2 border-b border-line pb-2"
              >
                <dt className="text-muted">{label}</dt>
                <dd className="font-bold wrap-anywhere">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <p className="my-4 text-sm leading-6">
            {codAmount > 0
              ? 'أكّد فقط بعد قبض المبلغ من المستلم. سيُسجّل التحصيل باسم فرع الوجهة.'
              : 'لن يُسجّل أي تحصيل لهذه الشحنة.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button loading={deliver.loading} onClick={() => void confirm()}>
              تأكيد التسليم
            </Button>
            <Button variant="secondary" disabled={deliver.loading} onClick={() => setReview(false)}>
              رجوع
            </Button>
          </div>
        </FormDialog>
      )}
    </Card>
  );
}

export function CollectionSummary({
  shipment,
  destination,
}: {
  shipment: ShipmentDetail;
  destination: boolean;
}) {
  const { collection, codAmount } = shipment;
  return (
    <Card className="grid gap-2 wrap-anywhere">
      <h3 className="flex items-center gap-2 font-bold text-navy-900">
        <Banknote size={20} />
        سجل التحصيل
      </h3>
      {codAmount === 0 ? (
        <p>تم التسليم دون تحصيل.</p>
      ) : !collection ? (
        <p className="text-warning-ink">بيانات التحصيل غير متاحة. راجع تقرير الفرع.</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            المبلغ المحصّل · {dateTimeFormatter.format(new Date(collection.collectedAt))}
          </p>
          <strong className="text-xl text-navy-900">{money(collection.amount)}</strong>
          <p
            className={collection.settled ? 'font-bold text-success' : 'font-bold text-warning-ink'}
          >
            {collection.settled ? 'تمت التسوية' : 'بانتظار التسوية'}
            {collection.settled &&
              collection.settledAt &&
              ' · ' + dateTimeFormatter.format(new Date(collection.settledAt))}
          </p>
        </>
      )}
      {destination && (
        <Link
          className="no-print py-2 text-sm font-bold text-navy-700 underline"
          to="/branch/shipments?direction=ready"
        >
          متابعة الشحنات الجاهزة للتسليم
        </Link>
      )}
    </Card>
  );
}
