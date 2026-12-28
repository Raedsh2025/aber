import { LogOut } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import type { User } from '@/domain/entities/User';
import { Logo } from '../components/shared/Logo';
import { useAuthStore } from '../stores/authStore';
import { account, navigation } from './navigation';
import './customer.css';

export function CustomerHeader({ user }: { user: User }) {
  const logout = useAuthStore((s) => s.logout);
  return (
    <header className="customer-bar glass-nav no-print sticky top-2 z-30 mx-auto flex w-[94%] max-w-[1200px] flex-wrap items-center justify-between gap-1 rounded-xl p-2 text-sm font-bold text-navy-900 sm:px-5 lg:top-4 lg:py-3">
      <Link to="/requests" aria-label="عابر" className="flex min-h-11 items-center">
        <Logo />
      </Link>
      <nav
        aria-label="خدمات الشحن"
        className="customer-services flex gap-1 max-lg:order-last max-lg:w-full"
      >
        {navigation.customer
          .flatMap((group) => group.items)
          .map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end className="gap-2">
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
      </nav>
      <nav aria-label="حسابي" className="flex items-center">
        {account.items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} aria-label={label} title={label} className="min-w-11 gap-2">
            <Icon size={20} aria-hidden="true" />
            {to === '/profile' && (
              <span className="hidden max-w-28 truncate sm:block">{user.fullName}</span>
            )}
          </NavLink>
        ))}
        <button
          onClick={logout}
          aria-label="خروج"
          title="خروج"
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg hover:bg-white/80 hover:text-danger sm:px-3"
        >
          <LogOut size={18} />
          <span className="hidden sm:inline">خروج</span>
        </button>
      </nav>
    </header>
  );
}
