import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Building2, Eye, EyeOff, Package, ShieldCheck, UserRound } from 'lucide-react';
import { loginSchema, type LoginForm } from '@/application/useCases/login';
import type { LoginPortal } from '@/domain/repositories/AuthRepository';
import { Input } from '@/presentation/components/ui/Input';
import { useAuthStore } from '@/presentation/stores/authStore';
import { DEFAULT_LANDING_PATH, useLogin } from './hooks/useLogin';
import './portals.css';

export function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const busy = useAuthStore((s) => s.loading);
  const [params, setParams] = useSearchParams();
  const team = params.get('portal') === 'team';
  if (user)
    return <Navigate to={user.role === 'customer' ? '/requests' : DEFAULT_LANDING_PATH} replace />;
  return (
    <div className="portal-layout" data-team={team}>
      <div className="min-w-0">
        <div role="group" aria-label="اختر بوابة الدخول" className="portal-picker">
          <button
            type="button"
            disabled={busy}
            aria-pressed={!team}
            onClick={() => setParams({}, { replace: true })}
          >
            <UserRound size={18} />
            دخول العملاء
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={team}
            onClick={() => setParams({ portal: 'team' }, { replace: true })}
          >
            <Building2 size={18} />
            دخول الإدارة
          </button>
        </div>
        <div className="portal-stage">
          <div className="portal-turn">
            <Face key={'customer' + team} portal="customer" active={!team} />
            <Face key={'team' + team} portal="team" active={team} />
          </div>
        </div>
      </div>
      <aside className="portal-scene hidden lg:flex">
        <div key={String(team)} className="animate-rise px-9 pt-10">
          <h2 className="text-[32px] font-extrabold leading-snug">
            {team ? 'فريق واحد، رحلة متكاملة.' : 'شحنتك معك في كل خطوة.'}
          </h2>
          <p className="mt-3 max-w-sm leading-8">
            {team
              ? 'من تحميل الطرود إلى تأكيد التسليم، تابع مهامك في عابر.'
              : 'قدّم طلب الشحن، ثم تابع مسار الطرد حتى يصل إلى المستلم.'}
          </p>
        </div>
        <img src="/journey.svg" alt="" className="w-full" />
      </aside>
    </div>
  );
}

function Face({ portal, active }: { portal: LoginPortal; active: boolean }) {
  const team = portal === 'team';
  const { run, loading, error } = useLogin(portal);
  const [visible, show] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const Icon = team ? ShieldCheck : Package;
  return (
    <section
      className={'portal-face ' + (team ? 'portal-team' : 'portal-client')}
      aria-hidden={!active}
      ref={(node) => {
        if (node) node.inert = !active;
      }}
    >
      <div className="mb-5">
        <span className="portal-icon">
          <Icon size={27} />
        </span>
        <h1 className="mt-3 text-2xl font-extrabold">
          {team ? 'بوابة الإدارة والموظفين' : 'مرحباً بك في عابر'}
        </h1>
        <p className="portal-note mt-1 text-sm">
          {team ? 'للإدارة وفرق الفروع والسائقين.' : 'سجّل الدخول لمتابعة طلباتك وشحناتك.'}
        </p>
      </div>
      <form
        noValidate
        onSubmit={handleSubmit((form) =>
          active && !loading ? run(form).catch(() => undefined) : undefined,
        )}
      >
        <fieldset disabled={!active || loading} className="grid min-w-0 gap-4">
          <Input
            label={team ? 'البريد الوظيفي' : 'البريد الإلكتروني'}
            type="email"
            dir="ltr"
            autoComplete="username"
            placeholder={team ? 'name@company.com' : 'name@example.com'}
            className="w-full text-left"
            error={errors.email?.message}
            {...register('email')}
          />
          <div className="relative">
            <Input
              label={team ? 'كلمة مرور العمل' : 'كلمة المرور'}
              type={visible ? 'text' : 'password'}
              dir="ltr"
              autoComplete="current-password"
              placeholder="أدخل كلمة المرور"
              className="w-full pl-12 text-right"
              error={errors.password?.message}
              {...register('password')}
            />
            <button
              type="button"
              className="absolute left-0 top-[28px] grid size-11 place-items-center text-muted hover:text-navy-900"
              aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              aria-pressed={visible}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <button className="portal-submit" type="submit">
            {loading ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}
            <ArrowLeft size={18} />
          </button>
        </fieldset>
      </form>
      {team ? (
        <p className="portal-note mt-4 text-center text-sm">
          للحصول على حساب، تواصل مع مسؤول الفرع.
        </p>
      ) : (
        <Link
          to="/register"
          className="mt-4 block text-center text-sm font-bold text-navy-700 underline underline-offset-4"
        >
          إنشاء حساب عميل
        </Link>
      )}
    </section>
  );
}
