import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate } from 'react-router-dom';

import { loginSchema, type LoginForm } from '@/application/useCases/login';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { useAuthStore } from '@/presentation/stores/authStore';

import { DEFAULT_LANDING_PATH, useLogin } from './hooks/useLogin';

export function LoginPage(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const { run, loading, error } = useLogin();

  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  if (user) {
    return <Navigate to={DEFAULT_LANDING_PATH} replace />;
  }

  const onSubmit = (form: LoginForm): Promise<void> => run(form).catch(() => undefined);

  return (
    <Card className="w-full border-white/80 bg-white/95 p-6 shadow-[0_20px_55px_-30px_rgba(20,48,79,0.28)] backdrop-blur sm:p-7">
      <div className="mb-6">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-gold-100 px-3 py-1 text-xs font-bold text-navy-900">
          <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
          مساحة عملك في عابر
        </span>

        <h2 className="text-2xl font-extrabold tracking-tight text-navy-900">مرحباً بعودتك</h2>

        <p className="mt-2 text-sm leading-6 text-muted">
          سجّل الدخول إلى حسابك لمتابعة الشحنات وإدارة عملياتك.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-4"
        autoComplete="on"
      >
        <Input
          label="البريد الإلكتروني"
          type="email"
          dir="ltr"
          autoComplete="username"
          placeholder="name@company.com"
          className="h-11 rounded-xl border-line bg-[#FBFCFE] px-4 text-left placeholder:text-slate-400 focus:border-gold-500 focus:bg-white"
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="relative">
          <Input
            label="كلمة المرور"
            type={showPassword ? 'text' : 'password'}
            dir="rtl"
            autoComplete="current-password"
            placeholder="أدخل كلمة المرور"
            className="h-11 rounded-xl border-line bg-[#FBFCFE] px-4 pe-14 text-right placeholder:text-slate-400 focus:border-gold-500 focus:bg-white"
            error={errors.password?.message}
            {...register('password')}
          />

          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            aria-pressed={showPassword}
            className="absolute start-2 bottom-1 inline-flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold text-muted transition hover:bg-tint hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-gold-500"
          >
            {showPassword ? 'إخفاء' : 'عرض'}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-xl border border-danger/15 bg-danger/5 px-4 py-3 text-sm leading-6 text-danger"
          >
            {error}
          </p>
        )}

        <Button
          type="submit"
          loading={loading}
          size="lg"
          className="mt-1 h-12 w-full rounded-xl bg-gradient-to-l from-navy-900 to-navy-700 text-base shadow-[0_10px_22px_-12px_rgba(20,48,79,0.65)] hover:brightness-110"
        >
          تسجيل الدخول
        </Button>
      </form>
      <Link className="block p-3 text-center font-bold text-navy-700" to="/register">
        إنشاء حساب عميل
      </Link>

      <div className="mt-6 flex items-center justify-center gap-2 border-t border-line/70 pt-4 text-xs text-muted">
        <span className="text-gold-500" aria-hidden="true">
          ◆
        </span>
        اتصال آمن ومحمي ببيانات حسابك
      </div>
    </Card>
  );
}
