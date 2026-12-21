import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calculator, ArrowLeft, Search, ScanBarcode, MapPinned } from 'lucide-react';
import { PublicHeader } from '@/presentation/layouts/PublicHeader';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { Timeline } from '@/presentation/components/ui/Timeline';
import { useTrackShipment } from './hooks/useTrackShipment';
import { CustomerGuide } from './CustomerGuide';

export function TrackPage() {
  const [number, setNumber] = useState('');
  const { track, result, loading, error, reset } = useTrackShipment();
  const location = useLocation();
  useEffect(() => {
    if (location.hash === '#guide') document.getElementById('guide')?.scrollIntoView?.();
    else document.documentElement.scrollTop = 0;
  }, [location]);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) panel.current?.scrollIntoView?.({ block: 'center' });
  }, [result]);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (number.trim() && !loading) void track(number.trim().toUpperCase()).catch(() => undefined);
  };
  return (
    <div className="min-h-screen bg-white">
      <PublicHeader />
      <main>
        <section className="relative isolate overflow-hidden bg-[#f8f6ef]">
          <img
            className="bottom-0 left-0 -z-10 hidden h-full w-[56%] lg:absolute lg:block"
            alt=""
            src="/journey.svg"
            style={{
              objectFit: 'cover',
              objectPosition: '60% center',
              maskImage: 'linear-gradient(to right,black 80%,transparent 99%)',
            }}
          />
          <div className="mx-auto flex max-w-[1240px] items-center px-5 py-10 lg:min-h-[clamp(490px,39vw,620px)] lg:px-10">
            <div className="w-full lg:w-[47%]">
              <p className="flex items-center gap-2 font-bold text-[#8b5b13]">
                <MapPinned size={20} />
                الشحن بين المحافظات السورية
              </p>
              <h1 className="mt-4 text-4xl leading-[1.4] font-extrabold text-navy-900 sm:text-5xl lg:text-[clamp(42px,4.2vw,66px)]">
                شحنتك مع عابر،
                <br />
                <span className="text-[#a16a17]">خطوة بخطوة.</span>
              </h1>
              <p className="mt-4 text-base leading-8 text-[#425871] lg:text-lg">
                أدخل رقم البوليصة لتعرف آخر حالة لشحنتك، من فرع الإرسال حتى التسليم.
              </p>
              <form
                onSubmit={onSubmit}
                className="mt-6 flex items-center gap-2 rounded-lg border border-navy-900/15 bg-white p-2 shadow-[0_8px_24px_#19365212] focus-within:ring-2 focus-within:ring-gold-500"
              >
                <ScanBarcode
                  aria-hidden="true"
                  size={26}
                  className="ms-2 shrink-0 text-muted max-sm:hidden"
                />
                <input
                  aria-label="رقم البوليصة"
                  placeholder="أدخل رقم البوليصة"
                  dir={number ? 'ltr' : 'rtl'}
                  required
                  pattern=".*\S.*"
                  title="أدخل رقم البوليصة"
                  className="h-12 min-w-0 flex-1 px-2 text-right font-semibold text-navy-900 outline-none"
                  autoComplete="off"
                  maxLength={30}
                  value={number}
                  readOnly={loading}
                  onChange={(e) => {
                    setNumber(e.target.value);
                    reset();
                  }}
                />
                <Button type="submit" className="gap-2" size="lg" loading={loading}>
                  <Search size={19} />
                  تتبّع
                </Button>
              </form>
              {error && (
                <p role="alert" className="mt-3 font-semibold text-danger">
                  {error}
                </p>
              )}
              <Link
                className="mt-5 inline-flex items-center gap-2 font-bold text-navy-700 hover:underline"
                to="/estimate"
              >
                <Calculator size={19} />
                احسب تكلفة شحنتك <ArrowLeft size={17} />
              </Link>
            </div>
          </div>
          <img src="/journey.svg" alt="" className="block w-full lg:hidden" />
        </section>
        {result && (
          <div ref={panel} className="mx-auto mt-6 max-w-4xl px-5">
            <Card role="status">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-navy-900">سجل الشحنة</h2>
                <bdi className="font-bold">{result.trackingNumber}</bdi>
                <StatusBadge status={result.status} />
              </div>
              <p className="my-4 font-semibold text-navy-700">
                {result.originGovernorate} ← {result.destGovernorate} · توقيت دمشق
              </p>
              <p className="mb-5 rounded-md bg-tint p-3 font-semibold text-navy-900">
                {
                  {
                    received: 'سجّل الفرع شحنتك وتنتظر التحميل.',
                    loaded: 'تم تحميل الشحنة بانتظار انطلاق الرحلة.',
                    in_transit: 'غادرت الشحنة فرع الإرسال. سيظهر التحديث التالي بعد تسجيل الوصول.',
                    arrived:
                      'سُجّل الوصول. تأكّد من جاهزية الشحنة لدى فرع الوجهة قبل التوجّه للاستلام.',
                    delivered: 'اكتمل التسليم للمستلم.',
                    issue: 'هناك مشكلة قيد المتابعة. تواصل مع فرع الإرسال واذكر رقم البوليصة.',
                    returned: 'سُجّل إرجاع الشحنة. راجع فرع الإرسال لمعرفة التفاصيل.',
                  }[result.status]
                }
              </p>
              <Timeline items={result.history} />
            </Card>
          </div>
        )}
        <CustomerGuide />
      </main>
    </div>
  );
}
