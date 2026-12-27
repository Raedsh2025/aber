import { useEffect, useState } from 'react';
import { LogIn, LayoutDashboard, LogOut } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Logo } from '@/presentation/components/shared/Logo';
import { useAuthStore } from '@/presentation/stores/authStore';

export function PublicHeader({ login = false }: { login?: boolean }) {
  const { pathname, hash } = useLocation();
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (pathname !== '/') return;
    const update = () => setCompact(window.scrollY > 64);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname]);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  return (
    <header data-compact={pathname === '/' && compact} className="glass-nav relative z-20 mx-auto w-[94%] max-w-[1200px] rounded-xl lg:sticky lg:top-4">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5 lg:py-3 lg:px-7">
        <Link to="/" className="flex items-center" aria-label="عابر الرئيسية">
          <Logo />
        </Link>
        <nav
          aria-label="خدمات الشحن"
          className="flex items-center gap-1 text-sm font-bold text-navy-900 max-lg:order-last max-lg:w-full max-lg:justify-center max-sm:grid max-sm:grid-cols-2 lg:gap-3 lg:text-base"
        >
          {[
            ['/', 'تتبّع شحنة'],
            ['/estimate', 'احسب سعر الشحن'],
            ['/#guide', 'دليل العميل'],
            ...(!user && !login ? [['/register', 'طلب شحن']] : []),
          ].map(([to, label]) => (
            <Link key={to} to={to} aria-current={pathname + hash === to ? 'page' : undefined}>
              {label}
            </Link>
          ))}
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
            className="flex items-center gap-2 rounded-md bg-navy-900 px-3 py-3 sm:px-5 text-sm font-bold text-white hover:bg-navy-700"
          >
            {user ? <LayoutDashboard size={18} /> : <LogIn size={18} />}
            {user ? 'لوحة التحكم' : 'تسجيل الدخول'}
          </Link>
        )}
      </div>
    </header>
  );
}
