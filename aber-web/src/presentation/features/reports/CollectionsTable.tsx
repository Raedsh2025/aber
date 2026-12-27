import { Banknote } from 'lucide-react';
import { FormDialog } from '@/presentation/components/ui/Directory';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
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
  pendingOnly?: boolean;
  rows: CollectionEntry[];
  canSettle: boolean;
  onSaved: () => void;
}

export function CollectionsTable({ rows, canSettle, onSaved, pendingOnly }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(pendingOnly ? 'pending' : '');
  const matches = (row: CollectionEntry) =>
    (!status || row.settled === (status === 'settled')) &&
    row.trackingNumber.toUpperCase().includes(search.trim().toUpperCase());
  const visible = rows.filter(matches);
  const sumAmounts = (entries: CollectionEntry[]) =>
    entries.reduce((sum, row) => sum + Math.round(row.amount * 100), 0) / 100;
  const total = sumAmounts(visible);
  const fullTotal = sumAmounts(rows);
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
      <h3 className="flex items-center gap-2 text-lg font-bold text-navy-900">
        <Banknote size={20} aria-hidden="true" />
        كشف التحصيل عند التسليم
      </h3>
      <p className="mb-3 text-sm text-muted">
        حسب يوم التحصيل · المبالغ المعلّقة أولاً · {rows.length} عملية
        <strong className="mt-2 block text-navy-900">
          إجمالي تحصيلات الفترة · {money.format(fullTotal)} ل.س
        </strong>
      </p>
      <div className="no-print mb-4 grid items-end gap-3 sm:grid-cols-2">
        <Input
          type="search"
          label="بحث برقم التتبع"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select label="حالة التسوية" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل التحصيلات</option>
          <option value="pending">قيد التسوية</option>
          <option value="settled">تمت التسوية</option>
        </Select>
        <p
          role="status"
          className="col-span-full rounded-lg border-s-4 border-navy-700 bg-tint p-3 font-bold text-navy-900 tabular-nums"
        >
          {visible.length ? (
            <>
              إجمالي النتائج ({visible.length}) · {money.format(total)} ل.س
            </>
          ) : status === 'pending' && !search && !rows.some((row) => !row.settled) ? (
            'تمت تسوية جميع تحصيلات الفترة.'
          ) : (
            'لا توجد تحصيلات مطابقة'
          )}
        </p>
      </div>
      {selected && canSettle && (
        <div className="no-print">
          <FormDialog title="مراجعة التسوية" busy={busy} onDismiss={() => setSelected(null)}>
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
            <div className="flex flex-wrap gap-2">
              <Button loading={busy} onClick={confirm}>
                تأكيد التسوية
              </Button>
              <Button disabled={busy} variant="secondary" onClick={() => setSelected(null)}>
                إلغاء
              </Button>
            </div>
          </FormDialog>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="report-table w-full text-start text-sm">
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
              <tr
                key={row.id}
                className={matches(row) ? 'border-t border-line' : 'hidden print:table-row'}
              >
                <td className="p-3 font-semibold">
                  <bdi>{row.trackingNumber}</bdi>
                </td>
                <td className="p-3 font-bold tabular-nums">
                  {money.format(row.amount)} <span className="md:hidden print:hidden">ل.س</span>
                </td>
                <td className="p-3">
                  <span className={row.settled ? 'text-success' : 'font-bold text-navy-900'}>
                    {row.settled ? 'تمت التسوية' : 'قيد التسوية'}
                  </span>
                </td>
                <td className="p-3">
                  {row.settledBy ? (
                    <>
                      <span className="md:hidden print:hidden">سجّلها </span>
                      {row.settledBy}
                    </>
                  ) : (
                    <span className="hidden md:inline print:inline">—</span>
                  )}
                </td>
                <td className="p-3">
                  {row.settledAt ? (
                    time.format(new Date(row.settledAt))
                  ) : (
                    <span className="hidden md:inline print:inline">—</span>
                  )}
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
