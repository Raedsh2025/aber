import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicLayout } from './PublicLayout';
import { Logo } from '../components/shared/Logo';

export function AuthLayout() {
  const { pathname } = useLocation();
  if (pathname === '/register')
    return (
      <PublicLayout
        login
        title="حساب العميل"
        description="أنشئ حسابك لتقديم طلب شحن ومتابعة الطرود حتى التسليم."
      >
        <Outlet />
      </PublicLayout>
    );
  return (
    <div className="bg-page min-h-dvh px-4 py-4 sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:py-2">
        <Link to="/" aria-label="عابر الرئيسية">
          <Logo />
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy-700 hover:underline"
        >
          <ArrowRight size={17} />
          العودة إلى الرئيسية
        </Link>
      </header>
      <main className="mx-auto grid min-h-[calc(100dvh-7rem)] max-w-[1080px] items-center py-5">
        <Outlet />
      </main>
    </div>
  );
}
