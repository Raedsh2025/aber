import { ArrowUp, Calculator, CircleHelp, MessagesSquare, ScanBarcode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '@/presentation/components/shared/Logo';
import { useAuthStore } from '@/presentation/stores/authStore';

export function LandingFooter() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <footer className="bg-brand border-t-2 border-gold-500 text-white">
      <div className="mx-auto max-w-[1240px] px-5 lg:px-10">
        <div className="grid gap-7 py-9 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1.2fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo tone="light" />
            <p className="mt-3 max-w-xs leading-7 text-slate-100">
              من فرع الإرسال إلى فرع الوجهة، تابع شحنتك بين المحافظات السورية.
            </p>
          </div>
          <nav aria-label="روابط التذييل">
            <h2 className="mb-2 font-bold text-gold-100">خدمات عابر</h2>
            <Link to="/#tracking">
              <ScanBarcode size={18} />
              تتبّع بوليصة
            </Link>
            <Link to="/estimate">
              <Calculator size={18} />
              حاسبة التكلفة
            </Link>
            <Link to="/#faq">
              <CircleHelp size={18} />
              الأسئلة الشائعة
            </Link>
          </nav>
          <div>
            <h2 className="mb-2 font-bold text-gold-100">تحتاج مساعدة؟</h2>
            <p className="leading-7 text-slate-100">
              تواصل مع فرع الإرسال واذكر رقم البوليصة. احتفظ برمز التسليم للمستلم فقط.
            </p>
            {(!role || role === 'customer') && (
              <Link className="mt-2 font-bold" to={role ? '/requests' : '/login'}>
                <MessagesSquare size={18} />
                {role ? 'متابعة الشكاوى من طلباتي' : 'تسجيل الدخول لمتابعة طلباتي'}
              </Link>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-white/20 py-3 text-sm">
          <span>© {new Date().getFullYear()} عابر</span>
          <Link to="/">العودة للأعلى <ArrowUp size={16} /></Link>
        </div>
      </div>
    </footer>
  );
}
