import { LogIn, LayoutDashboard, LogOut } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from '@/presentation/components/shared/Logo';
import { useAuthStore } from '@/presentation/stores/authStore';

export function PublicHeader({ login = false }: { login?: boolean }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  return (
    <header className="relative z-10 border-b border-navy-900/10 bg-white">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 px-5 py-4 lg:px-10">
        <Link to="/" className="flex items-center" aria-label="عابر الرئيسية">
          <Logo size="lg" />
        </Link>
        <nav
          aria-label="خدمات الشحن"
          className="flex items-center gap-5 text-sm font-bold text-navy-900 max-lg:order-last max-lg:w-full max-lg:justify-center max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-1 max-sm:text-center max-sm:[&>a]:flex max-sm:[&>a]:min-h-11 max-sm:[&>a]:items-center max-sm:[&>a]:justify-center lg:gap-10 lg:text-base"
        >
          {(
            [
              ['/', 'تتبّع شحنة'],
              ['/estimate', 'احسب سعر الشحن'],
            ] as const
          ).map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end
              className="border-b-2 border-transparent py-2 hover:text-navy-700 aria-[current=page]:border-gold-500"
            >
              {label}
            </NavLink>
          ))}
          <Link to="/#guide" className="py-2 hover:text-navy-700">
            دليل العميل
          </Link>
          {!user && !login && <Link to="/register">طلب شحن</Link>}
        </nav>
        {login ? (
          <Link className="font-bold text-navy-700" to="/">
            خدمات العميل
          </Link>
        ) : user?.role === 'customer' ? (
          <div className="flex gap-4">
            <Link className="font-bold" to="/requests">
              طلباتي
            </Link>
            <button className="flex items-center gap-2 font-bold" onClick={logout}>
              <LogOut size={18} />
              خروج
            </button>
          </div>
        ) : (
          <Link
            to={user ? '/dashboard' : '/login'}
            className="flex items-center gap-2 rounded-md bg-navy-900 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
          >
            {user ? <LayoutDashboard size={18} /> : <LogIn size={18} />}
            {user ? 'لوحة التحكم' : 'تسجيل الدخول'}
          </Link>
        )}
      </div>
    </header>
  );
}
