import { Select } from '../../components/ui/Select';
export function TripOrder({ value, change }: { value: string; change: (value: string) => void }) {
  return (
    <Select label="ترتيب الرحلات" value={value} onChange={(e) => change(e.target.value)}>
      <option value="newest">الأحدث إنشاءً</option>
      <option value="oldest">الأقدم إنشاءً</option>
      <option value="next">أقرب انطلاق قادم</option>
      <option value="departure">الأحدث بموعد الانطلاق</option>
    </Select>
  );
}
