import { useAuthStore } from '../../stores/authStore';
import { ShipmentProgress } from '../shipments/ShipmentProgress';
import { dateTimeFormatter } from '../trips/tripFormat';
import { customerStep } from './customerStep';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calculator, ArrowLeft, PackagePlus, Search, ScanBarcode, MapPinned } from 'lucide-react';
import { PublicHeader } from '@/presentation/layouts/PublicHeader';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { Timeline } from '@/presentation/components/ui/Timeline';
import { useTrackShipment } from './hooks/useTrackShipment';
import { LandingFooter } from './LandingFooter';
import { CustomerGuide } from './CustomerGuide';

export function TrackPage() {
  const role = useAuthStore((s) => s.user?.role);
  const [number, setNumber] = useState('');
  const { track, result, loading, error, reset } = useTrackShipment();
  const events = result?.journey?.length ? result.journey : (result?.history ?? []);
  const latest = events.at(-1);
  const location = useLocation();
  useEffect(() => {
    if (location.hash === '#tracking') {
      document.getElementById('tracking')?.focus();
    } else if (location.hash === '#guide' || location.hash === '#faq') {
      document.getElementById(location.hash.slice(1))?.scrollIntoView?.();
    } else document.documentElement.scrollTop = 0;
  }, [location]);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result?.trackingNumber) panel.current?.scrollIntoView?.({ block: 'center' });
  }, [result?.trackingNumber]);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (number.trim() && !loading) void track(number.trim().toUpperCase()).catch(() => undefined);
  };
  return (
    <div className="min-h-screen bg-page pt-3 lg:pt-5">
      <PublicHeader />
      <main>
        <section className="tracking-hero relative isolate overflow-hidden lg:-mt-[90px] lg:pt-[90px]">
          <img
            className="bottom-0 left-0 -z-10 hidden h-[calc(100%-68px)] w-[56%] max-w-[910px] lg:absolute lg:block"
            alt=""
            src="/journey.svg"
            style={{
              objectFit: 'cover',
              objectPosition: '54% top',
              maskImage:
                'linear-gradient(to right,black 68%,transparent 99%),linear-gradient(to bottom,transparent,black 8%,black 89%,transparent)',
              maskComposite: 'intersect',
            }}
          />
          <div className="mx-auto flex max-w-[1240px] items-center px-5 py-7 lg:py-10 lg:min-h-[clamp(490px,39vw,620px)] lg:px-10">
            <div className="hero-copy w-full lg:w-[47%]">
              <p className="inline-flex items-center gap-2 rounded-full border border-white bg-white/70 px-4 py-1.5 text-sm font-bold text-[#84540e]">
                <MapPinned size={20} />
                الشحن بين المحافظات السورية
              </p>
              <h1 className="mt-4 text-4xl leading-[1.4] font-extrabold text-navy-900 sm:text-5xl lg:text-[clamp(42px,4.2vw,66px)]">
                تتبّع شحنتك
                <br />
                <span className="text-[#895912]">خطوة بخطوة.</span>
              </h1>
              <p className="mt-4 text-base leading-8 text-[#425871] lg:text-lg">
                أدخل رقم البوليصة لمعرفة آخر تحديث لشحنتك، من فرع الإرسال حتى التسليم.
              </p>
              <form
                onSubmit={onSubmit}
                className="mt-6 flex items-center gap-2 rounded-xl border border-white bg-white/95 p-2 shadow-[0_12px_36px_-10px_#19365242] focus-within:ring-2 focus-within:ring-gold-500"
              >
                <ScanBarcode
                  aria-hidden="true"
                  size={26}
                  className="ms-2 shrink-0 text-muted max-sm:hidden"
                />
                <input
                  id="tracking"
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
                <Button
                  type="submit"
                  className="gap-2 !rounded-lg max-sm:!px-4"
                  size="lg"
                  loading={loading}
                >
                  <Search size={19} />
                  تتبّع
                </Button>
              </form>
              {error && (
                <p role="alert" className="mt-3 font-semibold text-danger">
                  {error}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm font-bold text-navy-700 sm:text-base">
                {(!role || role === 'customer') && (
                  <Link
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#dcb46b] bg-[#fff6dd] px-3 transition hover:shadow-lift"
                    to={role ? '/requests' : '/register'}
                  >
                    <PackagePlus size={19} />
                    {role ? 'طلباتي' : 'طلب شحن جديد'}
                  </Link>
                )}
                <Link
                  className="inline-flex min-h-11 items-center gap-2 hover:underline"
                  to="/estimate"
                >
                  <Calculator size={19} />
                  احسب التكلفة <ArrowLeft size={16} />
                </Link>
              </div>
            </div>
          </div>
          <img
            src="/journey.svg"
            alt=""
            className="block w-full lg:hidden mask-b-from-85% mask-t-from-90%"
          />
        </section>
        {result && (
          <div ref={panel} className="mx-auto mt-6 max-w-4xl scroll-mt-12 px-5">
            <Card role="status">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-navy-900">سجل الشحنة</h2>
                <bdi className="font-bold">{result.trackingNumber}</bdi>
                {result.status === 'arrived' && result.readyForPickup ? (
                  <span className="rounded-full bg-success/10 px-3 py-1 text-sm font-bold text-success">
                    جاهزة للاستلام
                  </span>
                ) : (
                  <StatusBadge status={result.status} />
                )}
              </div>
              <p className="my-4 font-semibold text-navy-700">
                {result.originGovernorate} ← {result.destGovernorate}
              </p>
              {latest && (
                <p className="mb-3 text-sm text-muted">
                  آخر حركة · {dateTimeFormatter.format(new Date(latest.changedAt))} · توقيت دمشق
                </p>
              )}
              <p className="mb-5 rounded-md bg-tint p-3 font-semibold text-navy-900">
                {customerStep(
                  result.status,
                  result.assigned,
                  result.readyForPickup,
                  result.journey?.some((x) => x.event === 'vehicle'),
                )}
              </p>
              <div className="mb-6">
                <ShipmentProgress shipment={{ status: result.status, tracking: result }} />
              </div>
              {events.length > 0 && (
                <>
                  <h3 className="mb-4 font-bold text-navy-900">سجل الحركة بالكامل</h3>
                  <Timeline items={events} />
                </>
              )}
            </Card>
          </div>
        )}
        <CustomerGuide />
      </main>
      <LandingFooter />
    </div>
  );
}
