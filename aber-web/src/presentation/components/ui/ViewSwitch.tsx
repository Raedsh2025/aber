import type { ReactNode } from 'react';

interface Props<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
}

export function ViewSwitch<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="no-print flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-11 flex-1 basis-28 rounded-lg px-2 py-1 text-sm font-bold text-navy-700 transition-colors duration-150 aria-[pressed=false]:hover:bg-tint aria-pressed:shadow-card aria-pressed:bg-navy-900 aria-pressed:text-white"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
