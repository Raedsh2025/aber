import { fireEvent, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/domain/entities/User';

vi.mock('@/app/container', () => ({ authRepository: {} }));

const { AppLayout } = await import('./AppLayout');
const { useAuthStore } = await import('@/presentation/stores/authStore');

const asRole = (role: User['role']): void => {
  useAuthStore.setState({
    user: {
      id: 'u',
      fullName: 'اختبار',
      email: 'a@example.test',
      role,
      companyId: 'c',
      branchId: null,
    },
  });
  render(
    <MemoryRouter>
      <AppLayout />
    </MemoryRouter>,
  );
};

const has = (text: string): boolean => screen.queryByRole('link', { name: text }) !== null;

afterEach(cleanup);

describe('AppLayout navigation by role', () => {
  it('toggles mobile navigation and closes it with Escape', () => {
    asRole('system_admin');
    const toggle = screen.getByRole('button', { name: 'القائمة' });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
  it('shows company admin links only to a company admin', () => {
    asRole('system_admin');
    expect(has('الفروع')).toBe(true);
    expect(has('المركبات')).toBe(true);
    expect(has('الشحنات')).toBe(true);
    expect(has('الشركات')).toBe(false);
  });

  it('combines operational and oversight links without company onboarding', () => {
    asRole('system_admin');
    expect(has('الشركات')).toBe(false);
    expect(has('المستخدمون')).toBe(true);
    expect(has('الإحصاءات')).toBe(true);
    expect(has('الفروع')).toBe(true);
    expect(has('الشحنات')).toBe(true);
  });

  it('keeps trip work and personal tools for the driver', () => {
    asRole('line_driver');
    expect(has('الملف الشخصي')).toBe(true);
    expect(has('طلبات الشحن')).toBe(false);
    expect(has('رحلاتي')).toBe(true);
    expect(has('سجل الرحلات')).toBe(true);
    expect(has('الشحنات')).toBe(false);
    expect(has('الفروع')).toBe(false);
  });

  it('shows shipments and the daily report to branch staff', () => {
    asRole('branch_staff');
    expect(has('الإحصاءات')).toBe(false);
    expect(has('طلبات الشحن')).toBe(true);
    expect(has('الشحنات')).toBe(true);
    expect(has('التقرير اليومي')).toBe(true);
    expect(has('الشركات')).toBe(false);
  });
});

it.each(['system_admin', 'branch_staff', 'line_driver'] as const)(
  'keeps the public customer shortcut out of the %s workspace',
  (role) => {
    asRole(role);
    expect(screen.queryByText('واجهة العميل')).toBeNull();
    expect(has('الرئيسية')).toBe(true);
  },
);

it('shows branch team management without company controls', () => {
  asRole('branch_manager');
  expect(has('فريق الفرع')).toBe(true);
  expect(has('المستخدمون')).toBe(false);
  expect(has('المركبات')).toBe(false);
});
it('keeps customer orders separate from operations', () => {
  asRole('customer');
  expect(has('طلبات الشحن')).toBe(true);
  expect(has('الإشعارات')).toBe(true);
  expect(has('الشحنات')).toBe(false);
  expect(has('المستخدمون')).toBe(false);
});

it('groups administrative links and keeps profile navigation separate', () => {
  asRole('system_admin');
  expect(
    screen.getByRole('link', { name: 'المركبات' }).closest('section')?.getAttribute('aria-label'),
  ).toBe('إدارة الموارد');
  expect(
    screen
      .getByRole('link', { name: 'الملف الشخصي' })
      .closest('section')
      ?.getAttribute('aria-label'),
  ).toBe('حسابي');
});
it('offers public tools to the customer without internal reporting links', () => {
  asRole('customer');
  expect(has('تتبّع شحنة')).toBe(true);
  expect(has('احسب سعر الشحن')).toBe(true);
  expect(has('التقرير اليومي')).toBe(false);
});
