import { useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { save } from '@/infrastructure/repositories/Workspace';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import { Resource, WorkspaceForm } from '../components/ui/WorkspaceForm';
type Price = { from: string; to: string; base: number; kg: number; hours: number };
type Book = { places: { code: string; name: string }[]; prices: Price[] };
export function PricingPage() {
  const [from, start] = useState('ALP'),
    [to, end] = useState('DAM');
  const [filter, setFilter] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <Resource<Book> path="/pricing">
      {({ places, prices }, reload) => {
        const p = prices.find((x) => x.from === from && x.to === to);
        const names = new Map(places.map((x) => [x.code, x.name]));
        const routes = new Map(prices.filter((x) => x.from === from).map((x) => [x.to, x]));
        const destinations = places
          .filter(
            (x) => x.code !== from && (!filter || routes.has(x.code) === (filter === 'priced')),
          )
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        const options = (except?: string) =>
          places.map((x) => (
            <option key={x.code} value={x.code} disabled={x.code === except}>
              {x.name}
            </option>
          ));
        return (
          <div className="grid gap-5">
            <h1 className="text-2xl font-bold">الأسعار والمسارات</h1>
            <Card className="grid gap-4">
              <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
                <Select
                  label="من محافظة"
                  value={from}
                  onChange={(e) => {
                    if (e.target.value === to) end(from);
                    start(e.target.value);
                  }}
                >
                  {options()}
                </Select>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    start(to);
                    end(from);
                  }}
                >
                  <ArrowLeftRight size={18} aria-hidden="true" />
                  عكس الاتجاه
                </Button>
                <Select label="إلى محافظة" value={to} onChange={(e) => end(e.target.value)}>
                  {options(from)}
                </Select>
              </div>
              <h2
                tabIndex={-1}
                ref={heading}
                className="scroll-mt-24 rounded-md bg-tint p-3 font-bold text-navy-900"
              >
                {names.get(from)} ← {names.get(to)} ·{' '}
                {p ? 'تعديل التعرفة الحالية' : 'مسار دون تعرفة'}
              </h2>
              {from === to ? (
                <p role="alert">اختر محافظتين مختلفتين</p>
              ) : (
                <WorkspaceForm
                  key={from + to}
                  className="grid items-end gap-3 lg:grid-cols-4"
                  label={p ? 'تحديث التعرفة' : 'إضافة تعرفة'}
                  submit={(f) =>
                    save(
                      '/pricing',
                      {
                        from,
                        to,
                        base: Number(f.get('base')),
                        kg: Number(f.get('kg')),
                        hours: Number(f.get('hours')),
                      },
                      'put',
                    )
                  }
                  done={reload}
                >
                  <Input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    max="999999999"
                    name="base"
                    label="السعر الأساسي (ل.س)"
                    defaultValue={p?.base}
                  />
                  <Input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    max="250000"
                    name="kg"
                    label="لكل كيلوغرام (ل.س)"
                    defaultValue={p?.kg}
                  />
                  <Input
                    required
                    type="number"
                    min="0.1"
                    max="999"
                    step="0.1"
                    name="hours"
                    label="المدة بالساعات"
                    defaultValue={p?.hours}
                  />
                </WorkspaceForm>
              )}
              <p className="text-sm text-muted">
                تسري التعرفة على البوالص الجديدة في الاتجاه المختار فقط. تضاف ٢٥٪ للهشّة و٥٠٪
                للمبرّدة.
              </p>
            </Card>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-lg font-bold">
                الوجهات من {names.get(from)} ({destinations.length})
              </h2>
              <p className="text-sm text-muted">
                دون تعرفة · {places.filter((x) => x.code !== from && !routes.has(x.code)).length}
              </p>
              <Select
                label="حالة التعرفة"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">كل الوجهات</option>
                <option value="missing">دون تعرفة</option>
                <option value="priced">بتعرفة محددة</option>
              </Select>
            </div>
            {!destinations.length && <Card>لا توجد وجهات ضمن هذا التصنيف.</Card>}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {destinations.map((x) => {
                const row = routes.get(x.code);
                return (
                  <button
                    key={x.code}
                    aria-pressed={x.code === to}
                    onClick={() => {
                      end(x.code);
                      heading.current?.focus({ preventScroll: true });
                      heading.current?.scrollIntoView({ block: 'start' });
                    }}
                    className="rounded-xl border border-line bg-white p-4 text-start hover:border-gold-500 aria-pressed:bg-navy-900 aria-pressed:text-white"
                  >
                    <strong>{x.name}</strong>
                    <p className="mt-2 text-sm">
                      {row
                        ? row.base.toLocaleString('en-US') +
                          ' + ' +
                          row.kg.toLocaleString('en-US') +
                          ' ل.س/كغ · ' +
                          row.hours +
                          ' ساعة'
                        : 'لم تحدد التعرفة'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }}
    </Resource>
  );
}
