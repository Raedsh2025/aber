import type { BranchDailyReport } from '@/domain/entities/BranchDailyReport';
import { save } from '@/infrastructure/repositories/Workspace';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { WorkspaceForm } from '../../components/ui/WorkspaceForm';
export function Ledger({
  report: r,
  today,
  reload,
}: {
  report: BranchDailyReport;
  today: string;
  reload: () => void;
}) {
  const l = r.ledger!;
  const expenses = l.expenses.reduce((total, x) => total + Math.round(x.amount * 100), 0) / 100;
  const custody = [
    ['عهدة أول الفترة', l.opening],
    ['المقبوض خلالها', r.collectedCod],
    ['تسويات خلالها', l.paid],
    ['عهدة آخر الفترة', l.closing],
  ] as const;
  const fees = [
    ['أجور البوالص', r.totalPrice],
    ['المصروفات', expenses],
    ['الأجور ناقص المصروفات', r.totalPrice - expenses],
  ] as const;
  return (
    <Card className="grid gap-4">
      <h2 className="text-xl font-bold">حركة العهدة ومصروفات الفرع</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {custody.map(([title, value]) => (
          <div key={title} className="rounded-lg bg-tint p-3">
            <p className="text-sm">{title}</p>
            <strong dir="ltr" className="wrap-anywhere text-lg text-navy-900">
              {value.toLocaleString('en-US')}
            </strong>
          </div>
        ))}
      </div>
      <h3 className="font-bold text-navy-900">أجور الشحن والمصروفات</h3>
      <dl className="grid gap-2 sm:grid-cols-3">
        {fees.map(([title, value]) => (
          <div
            key={title}
            className="flex flex-wrap justify-between gap-1 rounded-lg border border-line p-3 sm:flex-col"
          >
            <dt className="text-sm">{title}</dt>
            <dd dir="ltr" className="text-right text-lg font-bold text-navy-900">
              {value.toLocaleString('en-US')}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">
        تُحسب التسويات هنا بتاريخ السداد، وتشمل تحصيلات سابقة. أجور البوالص مسجّلة عند الإصدار ولا
        تثبت القبض. تبقى العهدة منفصلة عن الأجور والمصروفات.
      </p>
      {(r.fromDate ?? r.date) <= today && (
        <details className="no-print">
          <summary className="min-h-11 cursor-pointer rounded-lg bg-gold-100 p-3 font-bold text-navy-900">
            تسجيل مصروف بسند
          </summary>
          <WorkspaceForm
            className="mt-4 grid items-end gap-3 sm:grid-cols-2"
            label="تسجيل السند"
            submit={(f) => save('/expenses', { ...Object.fromEntries(f), branchId: r.branchId })}
            done={reload}
          >
            <Input
              required
              type="date"
              name="date"
              label="تاريخ السند"
              min={r.fromDate ?? r.date}
              max={r.date > today ? today : r.date}
              defaultValue={r.date > today ? today : r.date}
            />
            <Input required name="voucher" label="رقم السند" maxLength={60} />
            <Input required name="description" label="البيان" minLength={3} maxLength={250} />
            <Input
              required
              type="number"
              step=".01"
              min=".01"
              max="999999999"
              name="amount"
              label="المبلغ (ل.س)"
            />
          </WorkspaceForm>
        </details>
      )}
      <h3 className="font-bold text-navy-900">سندات المصروفات ({l.expenses.length})</h3>
      {!l.expenses.length && (
        <p className="text-sm text-muted">لا توجد مصروفات مسجّلة خلال الفترة.</p>
      )}
      {l.expenses.map((x) => (
        <div
          key={x.voucher}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"
        >
          <div className="min-w-0 wrap-anywhere">
            <p className="font-bold">{x.description}</p>
            <p className="text-sm text-muted">
              سند <bdi>{x.voucher}</bdi> · <bdi>{x.date}</bdi> · {x.actor}
            </p>
          </div>
          <strong>{x.amount.toLocaleString('en-US')} ل.س</strong>
        </div>
      ))}
    </Card>
  );
}
