import { useEffect, useRef, useState } from 'react';
import { TriangleAlert, ShieldCheck } from 'lucide-react';
import { FormDialog } from '../components/ui/Directory';
import { Button } from '../components/ui/Button';

interface Question {
  action: string;
  message: string;
  danger: boolean;
}

export function useConfirmation() {
  const [question, setQuestion] = useState<Question | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);

  useEffect(
    () => () => {
      pending.current?.(false);
      pending.current = null;
    },
    [],
  );

  function ask(action: string, message: string, danger = false): Promise<boolean> {
    if (pending.current) return Promise.resolve(false);
    return new Promise((resolve) => {
      pending.current = resolve;
      setQuestion({ action, message, danger });
    });
  }

  function answer(value: boolean) {
    pending.current?.(value);
    pending.current = null;
    setQuestion(null);
  }

  const confirmation = question && (
    <FormDialog compact title={question.action} busy={false} onDismiss={() => answer(false)}>
      <p className="mb-5 flex items-start gap-3 text-base leading-7">
        {question.danger ? (
          <TriangleAlert className="shrink-0 text-danger" aria-hidden="true" />
        ) : (
          <ShieldCheck className="shrink-0 text-navy-700" aria-hidden="true" />
        )}
        <span className="min-w-0 wrap-anywhere">{question.message}</span>
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant={question.danger ? 'danger' : 'primary'}
          onClick={() => answer(true)}
        >
          {question.action}
        </Button>
        <Button type="button" variant="secondary" onClick={() => answer(false)}>
          إلغاء
        </Button>
      </div>
    </FormDialog>
  );

  return { ask, confirmation };
}
