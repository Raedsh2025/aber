import { useState } from 'react';
import { Copy } from 'lucide-react';

export function Reference({
  value,
  label,
  display = value,
}: {
  value: string;
  label: string;
  display?: string;
}) {
  const [feedback, setFeedback] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback('تم النسخ');
    } catch {
      setFeedback('تعذّر النسخ. حدّد الرقم يدوياً.');
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <strong>
        {label}{' '}
        <bdi dir="ltr" className="select-all font-mono">
          {display}
        </bdi>
      </strong>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-navy-700"
        aria-label={'نسخ ' + label}
        onClick={copy}
      >
        <Copy size={15} />
        نسخ
      </button>
      <span role="status" className="text-xs">
        {feedback}
      </span>
    </div>
  );
}
