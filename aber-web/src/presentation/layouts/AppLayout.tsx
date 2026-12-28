import { CustomerHeader } from './CustomerHeader';
import clsx from 'clsx';
import { LogOut, Menu, X, Search } from 'lucide-react';
import { useEffect, useRef, useState, type JSX } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { ROLE_LABEL, isBranchRole, type User } from '@/domain/entities/User';
import { Logo } from '@/presentation/components/shared/Logo';
import { useAuthStore } from '@/presentation/stores/authStore';
import { account, navigation } from './navigation';

function Navigation({ user }: { user: User }): JSX.Element {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const { role } = user;
  function close() {
    setOpen(false);
    toggle.current?.focus();
  }
  return (
    <div
      className="no-print sticky top-0 z-30 bg-navy-900 text-white lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col"
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') close();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="flex min-h-16 items-center justify-between gap-2 border-b border-white/10 px-4 lg:min-h-[68px] lg:px-5">
        <Link
          to="/dashboard"
          aria-label="عابر"
          className="flex min-h-11 items-center"
          onClick={() => setOpen(false)}
        >
          <Logo tone="light" />
        </Link>
        <span className="text-xs font-semibold text-gold-100">{ROLE_LABEL[role]}</span>
        <button
          ref={toggle}
          type="button"
          className="flex min-h-11 items-center gap-2 rounded-md px-2 lg:hidden"
          aria-controls="sections"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />} {open ? 'إغلاق' : 'القائمة'}
        </button>
      </div>
      <nav
        id="sections"
        aria-label="التنقل الرئيسي"
        className={clsx(
          'overflow-y-auto bg-navy-900 px-3 pb-4 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:max-h-[75dvh] max-lg:shadow-xl lg:block lg:flex-1',
          !open && 'hidden',
        )}
      >
        {[...navigation[role], account].map(({ title, items }) => (
          <section
            key={title}
            aria-label={title}
            className="mt-2 border-white/10 not-first:border-t not-first:pt-2"
          >
            <h2 className="px-4 text-xs font-bold text-slate-300">{title}</h2>
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex min-h-11 items-center gap-3 rounded-md border-s-4 px-3 text-sm font-semibold transition',
                    isActive
                      ? 'border-[#efc56b] bg-white/12 text-white'
                      : 'border-transparent text-slate-200 hover:bg-white/8',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={19}
                      aria-hidden="true"
                      className={isActive ? 'text-[#efc56b]' : ''}
                    />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </section>
        ))}
        <div className="mt-3 border-t border-white/10 pt-2 lg:hidden">
          <Account user={user} />
        </div>
      </nav>
    </div>
  );
}

function Account({ user }: { user: User }): JSX.Element {
  const logout = useAuthStore((s) => s.logout);
  return (
    <div className="ms-auto flex items-center gap-2 text-sm sm:gap-4">
      <span className="flex min-h-11 min-w-0 items-center gap-2 font-bold">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-100 font-bold text-navy-900"
        >
          {user.fullName.charAt(0)}
        </span>
        <span className="max-w-40 truncate">{user.fullName}</span>
      </span>
      <button
        className="flex min-h-11 shrink-0 items-center gap-2 border-s border-line/40 ps-3 hover:underline"
        onClick={logout}
      >
        <LogOut size={17} /> خروج
      </button>
    </div>
  );
}

function ShipmentSearch(): JSX.Element {
  const branch = useAuthStore((s) => isBranchRole(s.user?.role));
  const navigate = useNavigate();
  return (
    <form
      role="search"
      className="flex min-h-11 w-full items-center gap-2 rounded-md border border-line bg-tint ps-3 focus-within:border-navy-700 lg:max-w-xs xl:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const search = String(new FormData(e.currentTarget).get('search') || '').trim();
        if (search)
          navigate(branch ? '/branch/shipments?stage=all' : '/branch/shipments', {
            state: { search },
          });
      }}
    >
      <input
        type="search"
        aria-label="بحث سريع في الشحنات"
        name="search"
        maxLength={50}
        placeholder="ابحث برقم البوليصة أو اسم المستلم"
        className="min-w-0 flex-1 bg-transparent outline-none"
      />
      <button aria-label="بحث" className="grid size-11 place-items-center text-navy-700">
        <Search size={19} />
      </button>
    </form>
  );
}

export function AppLayout(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [pathname]);
  if (!user) return <></>;
  if (user.role === 'customer')
    return (
      <div className="min-h-dvh bg-page pt-3 lg:pt-5">
        <CustomerHeader user={user} />
        <main className="workspace-main mx-auto w-[94%] max-w-[1120px] py-5 sm:py-8 print:w-full print:p-0">
          <Outlet />
        </main>
      </div>
    );
  const search =
    (isBranchRole(user.role) || user.role === 'system_admin') && pathname !== '/branch/shipments';
  const section = navigation[user.role]
    .flatMap((g) => g.items)
    .find((link) => pathname === link.to || pathname.startsWith(link.to + '/'));
  return (
    <div className="min-h-screen bg-page lg:flex print:block print:bg-white">
      <Navigation key={pathname} user={user} />
      <div className="min-w-0 flex-1">
        <header
          className={clsx(
            'no-print border-b border-line bg-white/80 text-navy-900',
            !search && 'max-lg:hidden',
          )}
        >
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-7 lg:min-h-[68px]">
            {search ? (
              <ShipmentSearch key={pathname} />
            ) : (
              <strong>
                {section?.label ?? (pathname === '/alerts' ? 'الإشعارات' : 'الملف الشخصي')}
              </strong>
            )}
            <div className="ms-auto hidden lg:block">
              <Account user={user} />
            </div>
          </div>
        </header>
        <main className="workspace-main mx-auto max-w-7xl p-4 sm:p-7 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
