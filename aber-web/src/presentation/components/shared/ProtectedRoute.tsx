import type { JSX } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from '@/domain/entities/User';
import { useAuthStore } from '@/presentation/stores/authStore';

export function ProtectedRoute({ roles }: { roles?: Role[] }): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const team = /^\/(admin|branch|driver|system|dashboard)(\/|$)/.test(pathname);
  if (!user) return <Navigate to={team ? '/login?portal=team' : '/login'} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/403" replace />;
  return <Outlet />;
}
