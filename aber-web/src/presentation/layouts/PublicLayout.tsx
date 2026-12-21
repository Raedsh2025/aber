import { Calculator, LogIn, PackageSearch } from 'lucide-react';
import type { JSX, ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from '@/presentation/components/shared/Logo';

function RouteGraphic(): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 252"
      fill="none"
      className="hidden w-full max-w-[410px] lg:block"
    >
      <circle cx="105" cy="82" r="52" fill="#efc56b" />
      <path d="M1 168 86 99l53 36 57-55 125 86" fill="#36597a" />
      <path
        d="M2 183v-30h46v-20h19v-8h8v8h22v24h30V99h32v56h20v-38h26v28h17v-18h46v30h28v-49h14v-7h9v7h17v48h23v-27h29v54Z"
        fill="#7194af"
      />
      <path d="M7 184H410M47 225H366" stroke="#92afc6" strokeWidth="2" strokeLinecap="round" />
      <path d="M56 206H362" stroke="#efc56b" strokeWidth="3" strokeDasharray="18 15" />
      <g stroke="#14304f" strokeWidth="5" strokeLinejoin="round">
        <path d="M124 176v-50l34-36h45v86Z" fill="#efc56b" />
        <path d="m138 125 25-25h20v25Z" fill="#23496c" />
        <rect x="198" y="59" width="147" height="117" rx="8" fill="#fffefb" />
        <path d="M124 169h221v12H124z" fill="#d2dfeb" />
        <circle cx="163" cy="177" r="19" fill="#14304f" />
        <circle cx="305" cy="177" r="19" fill="#14304f" />
        <circle cx="163" cy="177" r="11" fill="white" />
        <circle cx="305" cy="177" r="11" fill="white" />
      </g>
      <path
        d="M309 95c-45 0-30 41-74 41m14-14-14 14 14 14"
        stroke="#b08d3c"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="309" cy="95" r="8" fill="#14304f" />
      <path
        d="M357 87h30m-30 15h49m-49 15h17"
        stroke="white"
        opacity=".7"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PublicLayout({
  login = false,
  title,
  description,
  children,
}: {
  login?: boolean;
  title: string;
  description: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="min-h-dvh bg-tint">
      <header className="bg-white border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/">
            <Logo />
          </Link>
          {!login && (
            <Link
              to="/login"
              className="flex items-center gap-2 rounded-md border border-line px-4 py-2 font-semibold text-navy-900 hover:bg-tint"
            >
              <LogIn size={17} />
              دخول الموظفين
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl items-start gap-5 p-4 sm:p-8 lg:grid-cols-[1fr_1.15fr] lg:gap-10 lg:pt-14">
        <section className="flex flex-col items-center rounded-xl bg-navy-900 px-5 py-7 text-center text-white lg:gap-5 lg:px-10 lg:py-12">
          <RouteGraphic />
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
            <p className="mt-3 leading-7 text-slate-200">{description}</p>
          </div>
        </section>
        <div className="grid min-w-0 gap-4 lg:self-center">
          {!login && (
            <nav
              aria-label="خدمات الشحن"
              className="grid grid-cols-2 rounded-lg border border-line bg-white p-1.5"
            >
              {[
                { to: '/', label: 'تتبّع شحنة', icon: PackageSearch },
                { to: '/estimate', label: 'احسب سعر الشحن', icon: Calculator },
              ].map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) =>
                    'flex min-h-12 items-center justify-center gap-2 rounded-md text-sm font-bold ' +
                    (isActive ? 'bg-navy-900 text-white' : 'text-navy-700 hover:bg-tint')
                  }
                >
                  <Icon size={18} className="max-[370px]:hidden" />
                  {label}
                </NavLink>
              ))}
            </nav>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
