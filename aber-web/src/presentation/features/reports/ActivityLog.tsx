import { useState } from 'react';
import type { Activity } from '@/domain/entities/BranchDailyReport';
import { SHIPMENT_STATUS_LABEL } from '@/domain/entities/Shipment';
import { Card } from '@/presentation/components/ui/Card';
import { Select } from '@/presentation/components/ui/Select';
import { Input } from '@/presentation/components/ui/Input';

const actions: Record<string, string> = {
  ...SHIPMENT_STATUS_LABEL,
  accept: 'قبول التكليف',
  ready: 'تأكيد الجاهزية أو العهدة',
  report: 'بلاغ رحلة',
  resolve: 'حل بلاغ الرحلة',
  decline: 'رفض التكليف',
  replace: 'تغيير السائق',
  settle: 'تسوية التحصيل',
  handover: 'استلام العهدة',
  reissue: 'إعادة إصدار الرمز',
};
const clock = new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
  timeZone: 'Asia/Damascus',
  dateStyle: 'short',
  timeStyle: 'short',
});
export function ActivityLog({ rows }: { rows: Activity[] }) {
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const filtered = rows.filter(
    (row) =>
      (!category || row.category === category) &&
      [row.actor, row.reference, actions[row.action]].some((value) =>
        value?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  return (
    <Card className="no-print">
      <div className="flex flex-wrap items-end gap-3 [&>div]:min-w-0 [&>div]:max-w-full max-sm:[&>div]:w-full">
        <div className="me-auto">
          <h3 className="text-lg font-bold text-navy-900">سجل العمليات ({filtered.length})</h3>
          <p className="text-sm text-muted">
            عمليات الشحن والرحلات المرتبطة بالفرع والتسويات المسجّلة خلال الفترة
          </p>
        </div>
        <Select label="نوع العملية" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">الكل</option>
          <option value="shipment">الشحنات</option>
          <option value="trip">تكليفات الرحلات</option>
          <option value="settlement">التسويات</option>
        </Select>
        <Input
          label="بحث في السجل"
          value={search}
          placeholder="المنفّذ أو المرجع أو الإجراء"
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="mt-4 max-h-96 overflow-auto">
        <table className="report-table w-full text-sm">
          <thead className="sticky top-0 bg-tint text-navy-900">
            <tr>
              {['توقيت دمشق', 'المرجع', 'الإجراء أو الحالة', 'المنفّذ'].map((h) => (
                <th className="p-3 text-start" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row, i) => (
              <tr className="border-b border-line" key={i}>
                <td className="p-3">{clock.format(new Date(row.at))}</td>
                <td className="p-3">
                  <bdi>{row.reference}</bdi>
                </td>
                <td className="p-3 font-semibold">{actions[row.action] ?? row.action}</td>
                <td className="p-3">{row.actor ?? 'غير مسجّل'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="p-4 text-muted">لا توجد عمليات مطابقة</p>}
      </div>
    </Card>
  );
}
