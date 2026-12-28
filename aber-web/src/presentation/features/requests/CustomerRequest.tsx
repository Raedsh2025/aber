import { useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import {
  PackagePlus,
  ChevronDown,
  CircleHelp,
  X,
  Store,
  ScanBarcode,
  MessageCircle,
} from 'lucide-react';
import { GOODS_TYPE_LABEL } from '@/domain/entities/Shipment';
import { save } from '@/infrastructure/repositories/Workspace';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { WorkspaceForm } from '../../components/ui/WorkspaceForm';

export function CustomerRequest({
  branches,
  fullName,
  firstRequest,
  done,
}: {
  branches: { id: string; name: string }[];
  fullName: string;
  firstRequest: boolean;
  done: () => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState(false);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  return (
    <>
      <section className="customer-hero relative isolate overflow-hidden rounded-xl bg-navy-900 p-5 text-white shadow-lift sm:p-8">
        <div className="relative z-10 sm:w-2/3">
          <p className="mb-1 text-sm font-bold text-[#ffda87]">
            أهلاً، {fullName.trim().split(/\s+/)[0]}
          </p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">طلبات الشحن الخاصة بي</h1>
          <p className="mt-2 text-sm leading-7 text-slate-100">
            {firstRequest
              ? 'ابدأ باختيار فرعي الإرسال والاستلام، ثم أدخل بيانات المرسل والمستلم والطرد.'
              : 'تابع حالة كل طلب والخطوة التالية، أو ابدأ شحنة جديدة.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={open}
              aria-controls="customer-request"
              onClick={() => setOpen(!open)}
              className="flex min-h-12 items-center gap-2 rounded-lg bg-[#ffcf72] px-4 font-extrabold text-navy-900 shadow-card transition hover:-translate-y-0.5 hover:bg-[#ffdc96]"
            >
              {open ? (
                <>
                  <X size={19} />
                  إخفاء النموذج
                </>
              ) : (
                <>
                  <PackagePlus size={20} />
                  طلب شحن جديد
                </>
              )}
            </button>
            <button
              type="button"
              aria-expanded={guide}
              aria-controls="shipping-help"
              onClick={() => setGuide(!guide)}
              className="flex min-h-12 items-center gap-2 rounded-lg px-3 text-sm font-bold transition hover:bg-white/10"
            >
              <CircleHelp size={18} />
              كيف أشحن؟
              <ChevronDown
                size={16}
                className={'transition-transform ' + (guide ? 'rotate-180' : '')}
              />
            </button>
          </div>
        </div>
      </section>
      <div id="shipping-help" hidden={!guide}>
        <ol className="grid gap-4 rounded-xl border border-line bg-white/80 p-5 shadow-card sm:grid-cols-3">
          {[
            {
              icon: Store,
              title: '١. سلّم الطرد للفرع',
              text: 'أرسل الطلب ثم أحضر الطرد إلى فرع الإرسال لتأكيد الوزن والسعر وإصدار البوليصة.',
            },
            {
              icon: ScanBarcode,
              title: '٢. تابع الشحنة',
              text: 'افتح سجل الحركة في طلبك، أو شارك رقم البوليصة مع المستلم ليتتبّع الشحنة.',
            },
            {
              icon: MessageCircle,
              title: '٣. احصل على المساعدة',
              text: 'بعد إصدار البوليصة يمكنك تقديم شكوى من بطاقة الطلب ومتابعة الرد، وتقييم الخدمة بعد التسليم.',
            },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <strong className="flex items-center gap-2 text-navy-900">
                <Icon size={20} className="text-gold-500" />
                {title}
              </strong>
              <p className="mt-1 text-sm leading-7 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
      <div hidden={!open} id="customer-request">
        <Card>
          <h2 className="mb-2 text-xl font-extrabold text-navy-900">طلب شحن جديد</h2>
          <p className="mb-5 leading-7 text-muted">
            بعد إرسال الطلب، أحضر الطرد إلى فرع الإرسال لتثبيت الوزن والأجرة.{' '}
            <Link
              to="/estimate"
              target="_blank"
              rel="noopener"
              className="font-bold text-navy-700 underline"
            >
              احسب السعر التقريبي في نافذة جديدة
            </Link>
          </p>
          <WorkspaceForm
            label="إرسال الطلب للفرع"
            className="grid gap-5 sm:[&>button]:justify-self-start"
            submit={(f) => save('/requests', Object.fromEntries(f))}
            done={done}
            message="أُرسل الطلب إلى الفرع"
          >
            <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
              <legend className="mb-2 font-bold text-navy-900">مسار الشحنة</legend>
              <Select
                name="originBranchId"
                required
                label="فرع الإرسال"
                value={origin}
                onChange={(e) => {
                  setOrigin(e.target.value);
                  if (e.target.value === destination) setDestination('');
                }}
              >
                <option value="">اختر الفرع</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Select
                name="destBranchId"
                required
                label="فرع الاستلام"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              >
                <option value="">اختر الفرع</option>
                {branches
                  .filter((b) => b.id !== origin)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </Select>
            </fieldset>
            <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
              <legend className="mb-2 font-bold text-navy-900">المرسل والمستلم</legend>
              <Input
                name="senderName"
                label="اسم المرسل"
                required
                minLength={2}
                maxLength={100}
                defaultValue={fullName}
              />
              <Input
                name="senderPhone"
                label="هاتف المرسل"
                required
                type="tel"
                dir="ltr"
                pattern="[+]?[0-9]{9,15}"
                placeholder="09XXXXXXXX"
              />
              <Input
                name="receiverName"
                label="اسم المستلم"
                required
                minLength={2}
                maxLength={100}
              />
              <Input
                name="receiverPhone"
                label="هاتف المستلم"
                required
                type="tel"
                dir="ltr"
                pattern="[+]?[0-9]{9,15}"
                placeholder="09XXXXXXXX"
              />
            </fieldset>
            <fieldset className="grid min-w-0 gap-3 md:grid-cols-3">
              <legend className="mb-2 font-bold text-navy-900">تفاصيل الطرد</legend>
              <Select label="البضاعة" name="goodsType">
                {Object.entries(GOODS_TYPE_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
              <Input
                name="weightKg"
                label="الوزن التقريبي (كغ)"
                type="number"
                required
                min=".01"
                max="20000"
                step=".01"
              />
              <Input
                name="codAmount"
                label="التحصيل عند التسليم (ل.س)"
                type="number"
                required
                min="0"
                max="999999999"
                step=".01"
                defaultValue="0"
                hint="اتركه صفرًا إذا لم تطلب تحصيل مبلغ من المستلم."
              />
            </fieldset>
          </WorkspaceForm>
        </Card>
      </div>
      {firstRequest && !open && (
        <p className="rounded-xl border border-dashed border-control/50 bg-white/60 p-6 text-center text-muted">
          لا توجد طلبات بعد. سيظهر طلبك هنا فور إرساله إلى الفرع.
        </p>
      )}
    </>
  );
}
