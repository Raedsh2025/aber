import { useEffect, useState } from 'react';
import { Building2, UserRound, LayoutDashboard, LogOut } from 'lucide-react';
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
    <header
      data-compact={pathname === '/' && compact}
      className="glass-nav relative z-20 mx-auto w-[94%] max-w-[1200px] rounded-xl lg:sticky lg:top-4"
    >
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5 lg:py-3 lg:px-7">
        <Link to="/" className="flex items-center" aria-label="عابر الرئيسية">
          <Logo />
        </Link>
        <nav
          aria-label="خدمات الشحن"
          className="flex items-center gap-1 text-sm font-bold text-navy-900 max-lg:order-last max-lg:w-full max-lg:justify-center max-sm:text-xs max-sm:justify-between lg:gap-3 lg:text-base"
        >
          {[
            ['/', 'تتبّع شحنة'],
            ['/estimate', 'احسب سعر الشحن'],
            ['/#guide', 'دليل العميل'],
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
        ) : user ? (
          <Link
            to="/dashboard"
            className="flex items-center gap-2 rounded-md bg-navy-900 px-3 py-3 text-sm font-bold text-white hover:bg-navy-700"
          >
            <LayoutDashboard size={18} />
            لوحة التحكم
          </Link>
        ) : (
          <div className="flex items-center gap-1 text-xs font-bold sm:gap-3 sm:text-sm">
            <Link
              to="/login?portal=team"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-navy-700 transition hover:bg-white/70 sm:px-3"
            >
              <Building2 size={17} className="max-sm:hidden" />
              دخول الإدارة
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-900 px-2 text-white shadow-card transition hover:bg-navy-700 sm:px-4"
            >
              <UserRound size={17} className="text-[#ffce73] max-sm:hidden" />
              دخول العملاء
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
