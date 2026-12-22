import { useState } from 'react';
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
  return (
    <Resource<Book> path="/pricing">
      {({ places, prices }, reload) => {
        const p = prices.find((x) => x.from === from && x.to === to);
        const options = places.map((x) => (
          <option key={x.code} value={x.code}>
            {x.name}
          </option>
        ));
        return (
          <div className="grid gap-5">
            <h1 className="text-2xl font-bold">الأسعار والمسارات</h1>
            <Card className="grid gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Select label="من محافظة" value={from} onChange={(e) => start(e.target.value)}>
                  {options}
                </Select>
                <Select label="إلى محافظة" value={to} onChange={(e) => end(e.target.value)}>
                  {options}
                </Select>
              </div>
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
            <h2 className="text-lg font-bold">
              الوجهات من {places.find((x) => x.code === from)?.name}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {places
                .filter((x) => x.code !== from)
                .map((x) => {
                  const row = prices.find((y) => y.from === from && y.to === x.code);
                  return (
                    <button
                      key={x.code}
                      aria-pressed={x.code === to}
                      onClick={() => end(x.code)}
                      className="rounded-xl border border-line bg-white p-4 text-start hover:border-gold-500 aria-pressed:bg-navy-900 aria-pressed:text-white"
                    >
                      <strong>{x.name}</strong>
                      <p className="mt-2 text-sm">
                        {row
                          ? row.base.toLocaleString() +
                            ' + ' +
                            row.kg +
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
