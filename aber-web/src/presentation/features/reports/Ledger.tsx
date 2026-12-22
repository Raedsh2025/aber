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
  const lines = [
    ['عهدة أول الفترة', l.opening],
    ['المقبوض خلالها', r.collectedCod],
    ['تسويات خلالها', l.paid],
    ['عهدة آخر الفترة', l.closing],
    ['أجور البوالص', r.totalPrice],
    ['المصروفات', expenses],
    ['الأجور ناقص المصروفات', r.totalPrice - expenses],
  ] as const;
  return (
    <Card className="grid gap-4">
      <h2 className="text-xl font-bold">حركة العهدة ومصروفات الفرع</h2>
      <div className="grid gap-2 sm:grid-cols-4">
        {lines.map(([title, value]) => (
          <div key={title} className="rounded-lg bg-tint p-3">
            <p className="text-sm">{title}</p>
            <strong dir="ltr">{value.toLocaleString('ar-SY')}</strong>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted">
        تُحسب التسويات هنا بتاريخ السداد، وتشمل تحصيلات سابقة. أجور البوالص مسجّلة عند الإصدار ولا
        تثبت القبض. تبقى العهدة منفصلة عن الأجور والمصروفات.
      </p>
      {l.expenses.map((x) => (
        <div
          key={x.voucher}
          className="grid grid-cols-5 gap-2 break-words border-t border-line pt-2"
        >
          <span>{x.date}</span>
          <b>{x.voucher}</b>
          <span>{x.description}</span>
          <span>{x.actor}</span>
          <strong>{x.amount.toLocaleString()}</strong>
        </div>
      ))}
      {(r.fromDate ?? r.date) <= today && (
        <details className="no-print">
          <summary className="cursor-pointer font-bold">تسجيل مصروف بسند</summary>
          <WorkspaceForm
            className="mt-4 grid items-end gap-3 lg:grid-cols-4"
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
    </Card>
  );
}
