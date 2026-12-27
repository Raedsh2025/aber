import { Plus, RotateCcw, X } from 'lucide-react';
import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { Button } from './Button';
import { Card } from './Card';

export function DirectoryHeader({
  title,
  total,
  action,
  onAdd,
}: {
  title: string;
  total: number;
  action?: string;
  onAdd?: () => void;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900">{title}</h1>
        <span className="rounded-full bg-navy-900/10 px-3 py-1 text-sm font-bold text-navy-700">
          {total}
        </span>
      </div>
      {onAdd && (
        <Button onClick={onAdd}>
          <Plus size={18} aria-hidden="true" />
          {action}
        </Button>
      )}
    </div>
  );
}

export function DirectoryFilters({
  children,
  count,
  total,
  reset,
}: {
  children: ReactNode;
  count: number;
  total: number;
  reset: () => void;
}): JSX.Element {
  return (
    <>
      <Card className="no-print flex flex-wrap items-end gap-3 [&>div]:min-w-40 [&>div]:flex-1 [&>div:first-child]:grow-[2]">
        {children}
        <Button variant="secondary" onClick={reset}>
          <RotateCcw size={16} />
          مسح الفلاتر
        </Button>
      </Card>
      <p role="status" className="text-sm text-muted">
        النتائج · {count} من {total}
      </p>
    </>
  );
}

export function FormDialog({
  compact = false,
  title,
  busy,
  onDismiss,
  children,
}: {
  title: string;
  compact?: boolean;
  busy: boolean;
  onDismiss: () => void;
  children: ReactNode;
}): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (typeof dialog.showModal !== 'function') {
      dialog.open = true;
      return;
    }
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      style={compact ? { maxWidth: '28rem' } : undefined}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onDismiss();
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,700px)] rounded-xl border border-line bg-white p-6 text-ink shadow-lift backdrop:bg-navy-900/50"
    >
      <div className="mb-5 flex items-center justify-between border-b border-line pb-3">
        <h2 id={id} className="text-xl font-bold text-navy-900">
          {title}
        </h2>
        <button
          aria-label="إغلاق"
          type="button"
          disabled={busy}
          className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-tint"
          onClick={onDismiss}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function AccountBadge({ active }: { active: boolean }): JSX.Element {
  return (
    <span
      className={
        'inline-flex rounded-full px-3 py-1 text-sm font-bold ' +
        (active ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')
      }
    >
      {active ? 'نشط' : 'معطّل'}
    </span>
  );
}
