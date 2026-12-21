import type { JSX } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { PublicLayout } from './PublicLayout';

export function AuthLayout(): JSX.Element {
  return (
    <PublicLayout
      login
      title="مساحة عمل الفريق"
      description="ادخل إلى حسابك لإدارة الشحنات ومتابعة الرحلات والتقارير حسب صلاحياتك."
    >
      <Outlet />
      <Link to="/" className="text-center font-bold text-navy-700 hover:underline">
        العودة إلى تتبّع الشحنات
      </Link>
    </PublicLayout>
  );
}
