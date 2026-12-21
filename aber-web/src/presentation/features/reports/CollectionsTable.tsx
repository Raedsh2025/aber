import { useState } from 'react';
import { reportRepository } from '@/app/container';
import type { CollectionEntry } from '@/domain/entities/BranchDailyReport';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';

const money = new Intl.NumberFormat('en-US');
const time = new Intl.DateTimeFormat('ar-SY', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Damascus',
});

interface Props {
  rows: CollectionEntry[];
  canSettle: boolean;
  onSaved: () => void;
}

export function CollectionsTable({ rows, canSettle, onSaved }: Props) {
  const [selected, setSelected] = useState<CollectionEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function confirm() {
    if (!selected || busy) return;
    setBusy(true);
    setError('');
    try {
      await reportRepository.settle(selected.id);
      onSaved();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'تعذّر تسجيل التسوية. حدّث التقرير قبل المحاولة مجدداً.',
      );
      setBusy(false);
    }
  }
  return (
    <Card>
      <h3 className="text-lg font-bold text-navy-900">كشف التحصيل عند التسليم</h3>
      <p className="mb-3 text-sm text-muted">
        حسب يوم التحصيل · المبالغ المعلّقة أولاً · {rows.length} عملية
      </p>
      {selected && canSettle && (
        <div
          className="no-print mb-3 rounded-lg bg-tint p-4"
          role="group"
          aria-label="تأكيد التسوية"
        >
          <p className="font-bold">
            هل تمت تسوية مبلغ {money.format(selected.amount)} ل.س للشحنة{' '}
            <bdi>{selected.trackingNumber}</bdi>؟
          </p>
          <p className="mb-3 text-sm">
            أكّد فقط بعد تسوية المبلغ خارج المنصة. سيُحفظ اسمك ووقت التأكيد ولا يمكن التراجع من هنا.
          </p>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button loading={busy} onClick={confirm}>
              تأكيد التسوية
            </Button>
            <Button disabled={busy} variant="secondary" onClick={() => setSelected(null)}>
              إلغاء
            </Button>
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-start text-sm">
          <thead className="bg-tint text-navy-900">
            <tr>
              {['رقم التتبع', 'المبلغ (ل.س)', 'الحالة', 'سجّل التسوية', 'وقت التسوية'].map((h) => (
                <th key={h} className="p-3 text-start">
                  {h}
                </th>
              ))}
              {canSettle && <th className="no-print p-3 text-start">الإجراء</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className="p-3 font-semibold">
                  <bdi>{row.trackingNumber}</bdi>
                </td>
                <td className="p-3 font-bold tabular-nums">{money.format(row.amount)}</td>
                <td className="p-3">
                  <span className={row.settled ? 'text-success' : 'font-bold text-navy-900'}>
                    {row.settled ? 'تمت التسوية' : 'قيد التسوية'}
                  </span>
                </td>
                <td className="p-3">{row.settledBy ?? '—'}</td>
                <td className="p-3">
                  {row.settledAt ? time.format(new Date(row.settledAt)) : '—'}
                </td>
                {canSettle && (
                  <td className="no-print p-2">
                    {!row.settled && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!!selected}
                        onClick={() => {
                          setError('');
                          setSelected(row);
                        }}
                      >
                        تسجيل التسوية
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
