import { useEffect, useState, type ReactNode } from 'react';
import { read } from '@/infrastructure/repositories/Workspace';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { ErrorState } from './ErrorState';
export function Resource<T>({
  path,
  poll = false,
  children,
}: {
  path: string;
  poll?: boolean;
  children: (data: T, reload: () => void) => ReactNode;
}) {
  const [state, setState] = useState<{ data: T } | { error: string }>();
  const [version, setVersion] = useState(0);
  function refresh() {
    setState(undefined);
    setVersion((v) => v + 1);
  }
  useEffect(() => {
    let active = true;
    let pending = false;
    const load = () => {
      if (pending) return;
      pending = true;
      void read<T>(path)
        .then((data) => {
          if (active) setState({ data });
        })
        .catch((e: Error) => {
          if (active) setState((old) => (old && 'data' in old ? old : { error: e.message }));
        })
        .finally(() => {
          pending = false;
        });
    };
    load();
    const timer = poll
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') load();
        }, 15000)
      : undefined;
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [path, version, poll]);
  if (!state) return <Spinner />;
  if ('error' in state) return <ErrorState message={state.error} onRetry={refresh} />;
  return <>{children(state.data, refresh)}</>;
}
export function WorkspaceForm({
  label,
  children,
  submit,
  done,
  className = 'grid gap-3',
  message = 'تم الحفظ',
  variant = 'primary',
}: {
  label: string;
  children?: ReactNode;
  submit: (data: FormData) => Promise<unknown>;
  done: () => void;
  className?: string;
  message?: string;
  variant?: 'primary' | 'secondary';
}) {
  const request = useSubmit(submit, message, done);
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (!request.loading)
          void request.run(new FormData(e.currentTarget)).catch(() => undefined);
      }}
    >
      {children}
      <Button variant={variant} type="submit" loading={request.loading}>
        {label}
      </Button>
      {request.error && (
        <p role="alert" className="col-span-full text-danger">
          {request.error}
        </p>
      )}
    </form>
  );
}
