import clsx from 'clsx';
import {
  CircleUserRound,
  Coins,
  Bell,
  LayoutDashboard,
  Package,
  Truck,
  Building2,
  Users,
  CarFront,
  ClipboardList,
  ChartColumn,
  LogOut,
  Menu,
  X,
  Search,
  Route,
} from 'lucide-react';
import { useEffect, useRef, useState, type JSX } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { ROLE_LABEL, type Role } from '@/domain/entities/User';
import { Logo } from '@/presentation/components/shared/Logo';
import { useAuthStore } from '@/presentation/stores/authStore';

const shipments = [
  { to: '/branch/shipments', label: 'الشحنات', icon: Package },
  { to: '/branch/report', label: 'التقرير اليومي', icon: ClipboardList },
];
const links = {
  system_admin: [
    { to: '/alerts', label: 'الإشعارات', icon: Bell },
    { to: '/requests', label: 'طلبات الشحن', icon: ClipboardList },
    { to: '/admin/pricing', label: 'الأسعار والمسارات', icon: Coins },
    { to: '/profile', label: 'الملف الشخصي', icon: CircleUserRound },
    { to: '/system/stats', label: 'الإحصاءات', icon: ChartColumn },
    shipments[0],
    { to: '/admin/trips', label: 'الرحلات', icon: Route },
    shipments[1],
    { to: '/admin/branches', label: 'الفروع', icon: Building2 },
    { to: '/admin/staff', label: 'الموظفون', icon: Users },
    { to: '/system/users', label: 'المستخدمون', icon: Users },
    { to: '/admin/vehicles', label: 'المركبات', icon: CarFront },
  ],
  branch_manager: [
    { to: '/alerts', label: 'الإشعارات', icon: Bell },
    { to: '/requests', label: 'طلبات الشحن', icon: ClipboardList },
    { to: '/profile', label: 'الملف الشخصي', icon: CircleUserRound },
    shipments[0],
    { to: '/branch/trips', label: 'رحلات الفرع', icon: Route },
    shipments[1],
    { to: '/branch/team', label: 'فريق الفرع', icon: Users },
  ],
  branch_staff: [
    { to: '/alerts', label: 'الإشعارات', icon: Bell },
    { to: '/requests', label: 'طلبات الشحن', icon: ClipboardList },
    { to: '/profile', label: 'الملف الشخصي', icon: CircleUserRound },
    { to: '/system/stats', label: 'الإحصاءات', icon: ChartColumn },
    shipments[0],
    { to: '/branch/trips', label: 'رحلات الفرع', icon: Route },
    shipments[1],
  ],
  line_driver: [
    { to: '/alerts', label: 'الإشعارات', icon: Bell },
    { to: '/profile', label: 'الملف الشخصي', icon: CircleUserRound },
    { to: '/driver/trips', label: 'رحلاتي', icon: Truck },
  ],
  customer: [
    { to: '/alerts', label: 'الإشعارات', icon: Bell },
    { to: '/profile', label: 'الملف الشخصي', icon: CircleUserRound },
    { to: '/requests', label: 'طلبات الشحن', icon: ClipboardList },
  ],
} satisfies Record<Role, typeof shipments>;

function Navigation({ role }: { role: Role }): JSX.Element {
  const logout = useAuthStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="no-print sticky top-0 z-30 bg-navy-900 text-white lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-y-auto"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 lg:px-6 lg:py-6">
        <Link to="/dashboard" aria-label="عابر" onClick={() => setOpen(false)}>
          <Logo tone="light" />
        </Link>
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
          'max-lg:max-h-[65dvh] max-lg:overflow-auto px-3 py-4 lg:block',
          !open && 'hidden',
        )}
      >
        <p className="mb-3 hidden px-4 text-xs font-bold text-slate-300 lg:block">مساحة العمل</p>
        {(role === 'customer'
          ? links[role]
          : [{ to: '/dashboard', label: 'الرئيسية', icon: LayoutDashboard }, ...links[role]]
        ).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              clsx(
                'mb-0.5 flex min-h-12 lg:min-h-10 lg:text-sm items-center gap-3 rounded-md border-s-4 px-3 font-semibold transition',
                isActive
                  ? 'border-[#efc56b] bg-white/12 text-white'
                  : 'border-transparent text-slate-200 hover:bg-white/8',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={20} aria-hidden="true" className={isActive ? 'text-[#efc56b]' : ''} />
                {label}
              </>
            )}
          </NavLink>
        ))}
        <button onClick={logout} className="flex min-h-11 items-center gap-3 px-4 sm:hidden">
          <LogOut size={18} /> خروج
        </button>
      </nav>
    </div>
  );
}

export function AppLayout(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [pathname]);
  if (!user) return <></>;
  const search =
    ['branch_manager', 'branch_staff', 'system_admin'].includes(user.role) &&
    pathname !== '/branch/shipments';
  const section = links[user.role].find(
    (link) => pathname === link.to || pathname.startsWith(link.to + '/'),
  );
  return (
    <div className="min-h-screen bg-tint lg:flex print:block print:bg-white">
      <Navigation key={pathname} role={user.role} />
      <div className="min-w-0 flex-1">
        <header
          className={clsx('no-print border-b border-line bg-white', !search && 'max-sm:hidden')}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-7">
            {!search && (
              <p className="hidden items-center gap-2 text-sm text-muted sm:flex">
                مساحة العمل <span aria-hidden="true">/</span>{' '}
                <strong className="text-navy-900">{section?.label ?? 'الرئيسية'}</strong>
              </p>
            )}
            {search && (
              <form
                key={pathname}
                role="search"
                className="flex min-h-11 w-full items-center gap-2 rounded-md border border-line bg-tint px-3 focus-within:border-navy-700 sm:max-w-xs xl:max-w-md"
                onSubmit={(e) => {
                  e.preventDefault();
                  const search = String(new FormData(e.currentTarget).get('search') || '').trim();
                  if (search) navigate('/branch/shipments', { state: { search } });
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
                <button aria-label="بحث" className="grid size-10 place-items-center text-navy-700">
                  <Search size={19} />
                </button>
              </form>
            )}
            <div className="ms-auto hidden items-center gap-3 sm:flex">
              <span
                aria-hidden="true"
                className="grid size-10 place-items-center rounded-full bg-gold-100 font-bold text-navy-900"
              >
                {user.fullName.charAt(0)}
              </span>
              <div>
                <p className="font-bold text-navy-900">{user.fullName}</p>
                <p className="text-xs text-muted">{ROLE_LABEL[user.role]}</p>
              </div>
              <button
                className="ms-2 flex min-h-11 items-center gap-2 border-s border-line ps-4 text-muted hover:text-danger"
                onClick={logout}
              >
                <LogOut size={17} /> خروج
              </button>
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
