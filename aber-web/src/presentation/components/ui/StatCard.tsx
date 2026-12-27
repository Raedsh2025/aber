import clsx from 'clsx';
import { useLayoutEffect, useRef, type JSX, type ReactNode } from 'react';

interface StatCardProps {
  label: string;
  // Numeric counts animate. Formatted amounts and measurements stay static.
  value: string | number;
  icon: ReactNode;
  accent?: 'navy' | 'gold' | 'success' | 'warning';
}

const accents = {
  navy: 'bg-gradient-to-br from-sky-100 to-slate-100 text-navy-700',
  gold: 'bg-gradient-to-br from-amber-100 to-gold-100 text-[#755511]',
  success: 'bg-gradient-to-br from-emerald-100 to-emerald-50 text-[#176640]',
  warning: 'bg-gradient-to-br from-orange-100 to-amber-50 text-warning-ink',
};

const integer = new Intl.NumberFormat('en-US');

function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (
      !node ||
      !('IntersectionObserver' in window) ||
      value < 2 ||
      !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches
    )
      return;

    let frame: number | undefined;
    const start = () => {
      const startTime = performance.now();
      const tick = (time: number) => {
        const progress = Math.max(0, Math.min(1, (time - startTime) / 480));
        if (progress === 1) {
          delete node.dataset.count;
          return;
        }
        node.dataset.count = integer.format(Math.floor(value * (1 - (1 - progress) ** 3)));
        frame = requestAnimationFrame(tick);
      };
      tick(startTime);
    };

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        start();
      }
    });
    node.dataset.count = '0';
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      delete node.dataset.count;
    };
  }, [value]);

  return (
    <span className="stat-count relative block">
      <span>{integer.format(value)}</span>
      <span ref={ref} aria-hidden="true" className="absolute inset-0" />
    </span>
  );
}

export function StatCard({ label, value, icon, accent = 'navy' }: StatCardProps): JSX.Element {
  return (
    <div className="stat-tile animate-rise flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3 rounded-xl border border-line/80 bg-surface p-4 shadow-card">
      <span
        aria-hidden="true"
        className={clsx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
          accents[accent],
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 max-w-full">
        <p className="text-sm text-muted">{label}</p>
        <p
          dir="ltr"
          className="tabular-nums text-right text-xl sm:text-2xl wrap-anywhere leading-tight font-extrabold text-navy-900"
        >
          {typeof value === 'number' ? <Count value={value} /> : value}
        </p>
      </div>
    </div>
  );
}
