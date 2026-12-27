import { TripAssignment } from './TripAssignment';
import { isBranchRole } from '@/domain/entities/User';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type JSX } from 'react';
import { Package, Printer, ReceiptText, Route, Users } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  createShipmentSchema,
  type CreateShipmentForm,
} from '@/application/useCases/createShipment';
import { GOODS_TYPE_LABEL, type GoodsType, type Shipment } from '@/domain/entities/Shipment';
import { QrLabel } from '@/presentation/components/shared/QrLabel';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { useAuthStore } from '@/presentation/stores/authStore';
import { useLivePrice } from '@/presentation/features/estimate/hooks';
import { useBranches } from './hooks/useBranches';
import { useCreateShipment } from './hooks/useCreateShipment';

const MAX_PREVIEW_WEIGHT_KG = 20_000;
const money = new Intl.NumberFormat('en-US');
const GOODS = Object.keys(GOODS_TYPE_LABEL) as GoodsType[];

export function NewShipmentPage(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const { branches, loading, error } = useBranches();
  const { run, loading: saving, error: saveError } = useCreateShipment();
  const [created, setCreated] = useState<Shipment | null>(null);

  // A branch employee can only send from their own branch.
  const lockedOrigin = isBranchRole(user?.role) ? (user?.branchId ?? '') : '';

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<CreateShipmentForm>({
    resolver: zodResolver(createShipmentSchema),
    defaultValues: { originBranchId: lockedOrigin, goodsType: 'normal', codAmount: 0 },
  });

  // Live price preview from the server's price endpoint. The official price is still set on creation.
  const [originId, destId, goodsType, weight, cod] = useWatch({
    control,
    name: ['originBranchId', 'destBranchId', 'goodsType', 'weightKg', 'codAmount'],
  });
  const origin = branches.find((b) => b.id === originId);
  const destination = branches.find((b) => b.id === destId);
  const from = origin?.governorateCode;
  const to = destination?.governorateCode;
  const weightKg = Number(weight);
  const previewQuery =
    from && to && from !== to && weightKg > 0 && weightKg <= MAX_PREVIEW_WEIGHT_KG
      ? { from, to, weightKg, goodsType: goodsType as GoodsType }
      : null;
  const preview = useLivePrice(previewQuery);

  const onSubmit = async (form: CreateShipmentForm): Promise<void> => {
    try {
      setCreated(await run(form));
      window.scrollTo(0, 0);
    } catch {
      // The error is already stored by useAsyncAction and shown below.
    }
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} />;

  if (created) {
    const path = '/branch/shipments/' + encodeURIComponent(created.trackingNumber);
    return (
      <div className="mx-auto grid max-w-4xl gap-5">
        <Card variant="highlight" className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
          <div className="grid gap-3">
            <h1 className="text-2xl font-extrabold text-navy-900">تم إنشاء الشحنة</h1>
            <p className="font-bold">
              {origin?.name} ← {destination?.name}
            </p>
            <p>
              أجرة الشحن <strong>{money.format(created.price)} ل.س</strong> · التحصيل عند الاستلام{' '}
              <strong>{money.format(created.codAmount)} ل.س</strong>
            </p>
            {created.deliveryOtp && (
              <div className="no-print rounded-lg bg-gold-100 p-4">
                <p className="font-bold">رمز التسليم · يظهر مرة واحدة</p>
                <p className="text-sm">
                  سلّمه للمرسل بأمان قبل مغادرة الصفحة. الرمز لا يُطبع على الملصق.
                </p>
                <p className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <bdi dir="ltr" className="font-mono text-2xl font-bold tracking-widest">
                    {created.deliveryOtp}
                  </bdi>
                  <Button
                    variant="secondary"
                    onClick={() => setCreated({ ...created, deliveryOtp: undefined })}
                  >
                    إخفاء الرمز نهائيًا
                  </Button>
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-col items-center gap-2">
            <QrLabel trackingNumber={created.trackingNumber} />
            <Link
              to={path + '/label'}
              target="_blank"
              rel="noopener noreferrer"
              className="no-print inline-flex min-h-11 items-center gap-2 rounded-md bg-navy-900 px-4 font-bold text-white"
            >
              <Printer size={18} aria-hidden="true" />
              طباعة الملصق
            </Link>
          </div>
        </Card>
        <div
          className={
            created.tripId
              ? 'no-print'
              : 'no-print min-w-0 max-sm:rounded-xl max-sm:border max-sm:border-line max-sm:bg-surface max-sm:p-4 max-sm:shadow-card'
          }
        >
          <TripAssignment
            key={created.id + (created.tripId ?? '')}
            shipment={created}
            onAssignment={(tripId) =>
              setCreated((current) =>
                current?.id === created.id ? { ...current, tripId } : current,
              )
            }
          />
        </div>
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link to={path} className="min-h-11 py-2 font-bold text-navy-700 underline">
            فتح الشحنة
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              reset();
              setCreated(null);
              window.scrollTo(0, 0);
            }}
          >
            شحنة أخرى
          </Button>
        </div>
      </div>
    );
  }

  const options = (exclude?: string) =>
    branches.map((b) => (
      <option key={b.id} value={b.id} disabled={b.id === exclude}>
        {b.governorateName} - {b.name}
      </option>
    ));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold text-navy-900">شحنة جديدة</h1>
        <Link to="/branch/shipments" className="font-bold text-navy-700 hover:underline">
          العودة إلى الشحنات
        </Link>
      </div>
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        noValidate
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(285px,0.5fr)]"
      >
        <Card className="grid min-w-0 gap-4 sm:grid-cols-2">
          <h2 className="flex items-center gap-2 font-bold text-navy-700 sm:col-span-2">
            <Route size={19} aria-hidden="true" />١ · مسار الشحنة
          </h2>
          <Select
            label="فرع الانطلاق"
            disabled={Boolean(lockedOrigin)}
            error={errors.originBranchId?.message}
            {...register('originBranchId', {
              onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                if (e.target.value === destId)
                  setValue('destBranchId', '', { shouldValidate: true });
              },
            })}
          >
            <option value="">اختر الفرع</option>
            {options()}
          </Select>
          <Select
            label="فرع الوجهة"
            error={errors.destBranchId?.message}
            {...register('destBranchId')}
          >
            <option value="">اختر الفرع</option>
            {options(originId)}
          </Select>
          <h2 className="border-t border-line pt-4 flex items-center gap-2 font-bold text-navy-700 sm:col-span-2">
            <Users size={19} aria-hidden="true" />٢ · بيانات التواصل
          </h2>
          <Input
            label="اسم المرسل"
            error={errors.senderName?.message}
            {...register('senderName')}
          />
          <Input
            type="tel"
            label="هاتف المرسل"
            dir="ltr"
            className="text-start"
            error={errors.senderPhone?.message}
            {...register('senderPhone')}
          />
          <Input
            label="اسم المستلم"
            error={errors.receiverName?.message}
            {...register('receiverName')}
          />
          <Input
            type="tel"
            label="هاتف المستلم"
            dir="ltr"
            className="text-start"
            error={errors.receiverPhone?.message}
            {...register('receiverPhone')}
          />
          <h2 className="border-t border-line pt-4 flex items-center gap-2 font-bold text-navy-700 sm:col-span-2">
            <Package size={19} aria-hidden="true" />٣ · البضاعة والتحصيل
          </h2>
          <Select label="نوع البضاعة" error={errors.goodsType?.message} {...register('goodsType')}>
            {GOODS.map((g) => (
              <option key={g} value={g}>
                {GOODS_TYPE_LABEL[g]}
              </option>
            ))}
          </Select>
          <Input
            label="الوزن (كغ)"
            type="number"
            step="0.01"
            dir="ltr"
            className="text-start"
            error={errors.weightKg?.message}
            {...register('weightKg')}
          />
          <div className="sm:col-span-2">
            <Input
              label="مبلغ الدفع عند الاستلام"
              type="number"
              dir="ltr"
              className="text-start"
              hint="بالليرة السورية، اتركه صفرًا عند عدم وجود تحصيل"
              error={errors.codAmount?.message}
              {...register('codAmount')}
            />
          </div>
        </Card>
        <Card variant="highlight" className="grid min-w-0 gap-4 lg:sticky lg:top-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
            <ReceiptText size={20} aria-hidden="true" />
            مراجعة الشحنة
          </h2>
          <dl className="grid gap-3 text-sm">
            {[
              ['من', origin?.name ?? 'اختر فرع الانطلاق أولًا'],
              ['إلى', destination?.name ?? 'اختر فرع الوجهة أولًا'],
              ['البضاعة', GOODS_TYPE_LABEL[goodsType]],
              ['الوزن', weightKg > 0 ? weightKg + ' كغ' : '—'],
              [
                'التحصيل عند الاستلام',
                Number(cod) > 0
                  ? money.format(Number(cod)) + ' ل.س'
                  : Number(cod) < 0
                    ? 'راجع المبلغ'
                    : 'بدون تحصيل',
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-2 border-b border-line pb-3"
              >
                <dt className="text-muted">{label}</dt>
                <dd className="font-bold text-navy-900">{value}</dd>
              </div>
            ))}
          </dl>
          <div
            aria-live="polite"
            className="rounded-lg border-s-4 border-navy-700 bg-tint p-4 text-sm text-navy-700 tabular-nums"
          >
            {!previewQuery &&
              (from && from === to
                ? 'التسعير المسبق متاح بين محافظتين مختلفتين.'
                : 'حدّد المسار والوزن لمعرفة أجرة الشحن.')}
            {preview.loading && 'جارٍ حساب السعر...'}
            {preview.estimate && (
              <>
                <p>أجرة الشحن المتوقعة</p>
                <p className="text-xl font-bold text-navy-900">
                  <strong dir="ltr">{money.format(preview.estimate.price)}</strong> ل.س
                </p>
                {preview.estimate.estHours > 0 && (
                  <p>المدة التقديرية · {preview.estimate.estHours} ساعة</p>
                )}
              </>
            )}
            {preview.error && <p className="text-danger">{preview.error}</p>}
          </div>
          <p className="text-sm text-muted">
            راجع بيانات الطرفين. بعد الإنشاء سيظهر رمز التسليم مرة واحدة.
          </p>
          {saveError && (
            <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-danger">
              {saveError}
            </p>
          )}
          <Button type="submit" loading={saving} className="w-full">
            إنشاء الشحنة
          </Button>
        </Card>
      </form>
    </div>
  );
}
