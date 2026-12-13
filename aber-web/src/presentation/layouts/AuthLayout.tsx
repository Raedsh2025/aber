import type { JSX } from 'react';
import { Outlet } from 'react-router-dom';
import { Logo } from '@/presentation/components/shared/Logo';

const HIGHLIGHTS = [
  'تتبّع لحظي للشحنات',
  'مانيفست ورحلات منظّمة',
  'تحصيل عند التسليم بأمان',
];

function LogisticsIllustration(): JSX.Element {
  return (
    <div
      className="relative mx-auto mt-5 hidden w-full max-w-[360px] sm:block"
      aria-hidden="true"
    >
      <div className="absolute inset-8 rounded-full bg-gold-500/10 blur-3xl" />

      <svg
        viewBox="0 0 440 250"
        fill="none"
        className="relative w-full drop-shadow-xl"
      >
        <path
          d="M44 178C94 178 93 76 164 76S235 184 294 145 345 54 396 54"
          stroke="#D8B96E"
          strokeWidth="2.5"
          strokeDasharray="7 8"
        />

        <path
          d="M44 178C94 178 93 76 164 76S235 184 294 145 345 54 396 54"
          stroke="white"
          strokeOpacity=".22"
          strokeWidth="14"
        />

        <circle cx="44" cy="178" r="13" fill="#D8B96E" fillOpacity=".18" stroke="#E3C77F" strokeWidth="2" />
        <circle cx="164" cy="76" r="13" fill="#D8B96E" fillOpacity=".18" stroke="#E3C77F" strokeWidth="2" />
        <circle cx="294" cy="145" r="13" fill="#D8B96E" fillOpacity=".18" stroke="#E3C77F" strokeWidth="2" />
        <circle cx="396" cy="54" r="13" fill="#D8B96E" fillOpacity=".18" stroke="#E3C77F" strokeWidth="2" />

        <g transform="translate(165 104)">
          <rect x="0" y="12" width="118" height="82" rx="14" fill="#F8F5EC" />
          <path d="M0 29h118" stroke="#D9D3C5" strokeWidth="2" />
          <path d="M19 12V0h80v12" stroke="#E3C77F" strokeWidth="5" strokeLinecap="round" />
          <path d="M24 50h70M24 65h48" stroke="#14304F" strokeOpacity=".18" strokeWidth="5" strokeLinecap="round" />
          <path d="M59 12v82" stroke="#D9D3C5" strokeWidth="2" />
        </g>

        <g transform="translate(26 18)">
          <rect width="72" height="42" rx="12" fill="white" fillOpacity=".12" stroke="white" strokeOpacity=".22" />
          <path d="M17 21h38M36 10v22" stroke="#E3C77F" strokeWidth="3" strokeLinecap="round" />
        </g>

        <g transform="translate(326 174)">
          <rect width="86" height="44" rx="12" fill="white" fillOpacity=".1" stroke="white" strokeOpacity=".2" />
          <path d="M18 22h50M57 12l11 10-11 10" stroke="#E3C77F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>

      <div className="absolute -bottom-1 start-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] text-white/75 backdrop-blur">
        من الاستلام إلى التسليم، كل شيء في مكان واحد
      </div>
    </div>
  );
}

export function AuthLayout(): JSX.Element {
  return (
    <main className="grid min-h-screen bg-page lg:grid-cols-2">

      {/* الجانب التعريفي */}
      <section className="bg-brand relative flex min-h-[300px] flex-col justify-between gap-6 overflow-hidden px-6 py-6 text-white sm:px-9 sm:py-8 lg:min-h-screen lg:px-10 lg:py-8">

        <span
          aria-hidden="true"
          className="absolute -end-24 -top-28 h-80 w-80 rounded-full border border-white/10"
        />

        <span
          aria-hidden="true"
          className="absolute -bottom-28 -start-24 h-80 w-80 rounded-full border-[30px] border-gold-500/10"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Logo tone="light" size="lg" />

          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/75">
            منصة إدارة الشحن
          </span>
        </div>

        <div className="relative z-10 mx-auto my-auto w-full max-w-lg py-5">

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-[#E8D39D]">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
            حلول أذكى لعمليات الشحن
          </div>

          <h1 className="text-3xl leading-[1.4] font-extrabold sm:text-4xl lg:text-[36px]">
            شحنك بين المحافظات،
            <span className="text-gold-grad block">
              تحت السيطرة.
            </span>
          </h1>

          <p className="mt-3 max-w-md text-sm leading-7 text-white/75">
            عابر تجمع إدارة الشحنات والرحلات والفروع في منصة واحدة،
            لتتابع أعمالك بثقة ووضوح.
          </p>

          <LogisticsIllustration />

          <ul className="mt-6 grid gap-2.5 text-sm text-white/85 sm:grid-cols-3 lg:grid-cols-1">
            {HIGHLIGHTS.map((text) => (
              <li key={text} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold-500/15 text-[#E8D39D]">
                  ✓
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 hidden text-xs text-white/45 lg:block">
          عابر — إدارة أوضح، وشحن أكثر كفاءة.
        </p>
      </section>

      {/* جانب تسجيل الدخول */}
      <section className="relative flex min-h-[520px] items-center justify-center overflow-hidden px-5 py-10 sm:px-8 lg:min-h-screen lg:px-8">

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-24 top-1/4 h-64 w-64 rounded-full bg-gold-500/10 blur-3xl"
        />

        <div className="relative z-10 w-full max-w-[400px]">
          <Outlet />

          <p className="mt-6 text-center text-xs text-muted">
            © {new Date().getFullYear()} عابر. جميع الحقوق محفوظة.
          </p>
        </div>
      </section>

    </main>
  );
}