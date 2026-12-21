import type { JSX } from 'react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { shipmentRepository } from '@/app/container';
import { GOODS_TYPE_LABEL, type ShipmentDetail } from '@/domain/entities/Shipment';
import { Logo } from '@/presentation/components/shared/Logo';
import { ArrowLeft } from 'lucide-react';
import { QrLabel } from '@/presentation/components/shared/QrLabel';
import { PrintButton } from '@/presentation/components/ui/PrintButton';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Spinner } from '@/presentation/components/ui/Spinner';

/** A print-friendly shipping label. The layout header and nav are hidden when printing. */
export function ShipmentLabelPage({ receipt = false }: { receipt?: boolean }): JSX.Element {
  const { trackingNumber = '' } = useParams();
  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    shipmentRepository
      .getByTrackingNumber(trackingNumber)
      .then((s) => {
        if (!cancelled) setShipment(s);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل الشحنة');
      });
    return () => {
      cancelled = true;
    };
  }, [trackingNumber]);

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!shipment || shipment.trackingNumber !== trackingNumber) return <Spinner />;
  if (receipt && shipment.status !== 'delivered')
    return (
      <div>
        يتوفر الإيصال بعد التسليم فقط.{' '}
        <Link className="underline" to={'/branch/shipments/' + trackingNumber}>
          رجوع للشحنة
        </Link>
      </div>
    );
  const deliveredAt =
    shipment.deliveredAt ??
    shipment.tracking?.history.find((e) => e.status === 'delivered')?.changedAt;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Link
          to={`/branch/shipments/${shipment.trackingNumber}`}
          className="inline-flex min-h-11 items-center text-navy-900 underline"
        >
          رجوع للشحنة
        </Link>
        <PrintButton />
      </div>
      {receipt ? (
        <section className="rounded-xl border-2 border-navy-900 bg-white p-7 text-navy-900">
          <header className="flex items-center justify-between border-b border-line pb-5">
            <Logo />
            <h1 className="text-xl font-bold">إيصال تسليم شحنة</h1>
            <bdi className="font-mono">{shipment.trackingNumber}</bdi>
          </header>
          <dl>
            {[
              ['المستلم', shipment.receiverName],
              [
                'المسار',
                shipment.tracking.originGovernorate + ' ← ' + shipment.tracking.destGovernorate,
              ],
              [
                'تاريخ التسليم بتوقيت دمشق',
                deliveredAt
                  ? new Date(deliveredAt).toLocaleString('ar-SY', { timeZone: 'Asia/Damascus' })
                  : 'غير متاح',
              ],
              ['الوزن', shipment.weightKg + ' كغ'],
              ['المبلغ المحصّل عند التسليم', shipment.codAmount.toLocaleString('en-US') + ' ل.س'],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-5 border-b border-line py-4">
                <dt>{label}</dt>
                <dd className="font-bold wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
          <footer className="mt-10 flex justify-between pb-3">
            <span>توقيع المستلم ______________</span>
            <span>ختم الفرع ______________</span>
          </footer>
        </section>
      ) : (
        <section
          aria-label="ملصق الشحنة"
          className="overflow-hidden rounded-xl border-2 border-navy-900 bg-white text-navy-900"
        >
          <header className="flex items-center justify-between border-b border-line px-6 py-4">
            <Logo />
            <h1 className="text-xl font-extrabold">بوليصة شحن</h1>
            {shipment.createdAt && (
              <time dir="ltr" className="text-sm">
                {new Date(shipment.createdAt).toLocaleDateString('ar-SY-u-nu-latn', {
                  timeZone: 'Asia/Damascus',
                })}
              </time>
            )}
          </header>
          {shipment.tracking && (
            <div className="flex items-center justify-center gap-8 bg-tint p-5 text-2xl font-extrabold">
              {shipment.tracking.originGovernorate}
              <ArrowLeft aria-hidden="true" className="text-gold-500" />
              {shipment.tracking.destGovernorate}
            </div>
          )}
          <div className="grid items-center gap-6 p-6 sm:grid-cols-[1fr_auto] print:grid-cols-[1fr_auto]">
            <dl className="grid min-w-0 gap-4">
              <div className="border-b border-line pb-4">
                <dt className="text-sm text-muted">المستلم</dt>
                <dd className="wrap-anywhere text-2xl font-extrabold">{shipment.receiverName}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">هاتف المستلم</dt>
                <dd className="text-xl font-bold">
                  <bdi dir="ltr">{shipment.receiverPhone}</bdi>
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-sm text-muted">نوع البضاعة</dt>
                  <dd className="font-bold">{GOODS_TYPE_LABEL[shipment.goodsType]}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">الوزن</dt>
                  <dd className="font-bold">{shipment.weightKg} كغ</dd>
                </div>
              </div>
            </dl>
            <div className="text-center">
              <QrLabel trackingNumber={shipment.trackingNumber} />
              <p className="mt-1 text-sm text-muted">رقم البوليصة</p>
            </div>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-navy-900 p-5 font-bold">
            <span>الدفع عند الاستلام</span>
            <strong className="text-xl">
              {shipment.codAmount > 0
                ? shipment.codAmount.toLocaleString('en-US') + ' ل.س'
                : 'لا يوجد مبلغ للتحصيل'}
            </strong>
          </footer>
        </section>
      )}
    </div>
  );
}
