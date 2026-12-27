import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StatCard } from './StatCard';
import { StatsLoading } from './StatsLoading';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('preserves the final count and skips animation when motion is reduced', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { container } = render(<StatCard label="الشحنات" value={1250} icon={null} />);
  expect(screen.getByText('1,250')).toBeTruthy();
  expect(container.querySelector('[data-count]')).toBeNull();
});

it('animates only numeric counts and cancels pending frames on unmount', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const cancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', () => 42);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  vi.stubGlobal('IntersectionObserver', class {
    callback: (entries: { isIntersecting: boolean }[]) => void;
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      this.callback = callback;
    }
    observe() {
      this.callback([{ isIntersecting: true }]);
    }
    disconnect() {}
  });
  const { container, unmount } = render(
    <>
      <StatCard label="الرحلات" value={12} icon={null} />
      <StatCard label="الأجور" value="12,000" icon={null} />
    </>,
  );
  expect(container.querySelectorAll('[data-count]')).toHaveLength(1);
  expect(screen.getByText('12,000')).toBeTruthy();
  unmount();
  expect(cancel).toHaveBeenCalledWith(42);
});

it('announces loading without displaying fictitious totals', () => {
  render(<StatsLoading cards={4} />);
  expect(screen.getByRole('status').textContent).toBe('جارٍ تحميل الإحصاءات…');
});
