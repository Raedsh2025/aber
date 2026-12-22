import { useState } from 'react';
import { tripRepository } from '@/app/container';
import { FormDialog } from '@/presentation/components/ui/Directory';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { Button } from '@/presentation/components/ui/Button';
import type { ManifestRow } from '@/domain/entities/Trip';
import { useSubmit } from '@/presentation/hooks/useSubmit';

const report = (trip: string, id: string, data: FormData) =>
  tripRepository.incident(trip, id, String(data.get('category')), String(data.get('note')).trim());
export function IncidentReport({
  trip,
  row,
  reload,
}: {
  trip: string;
  row: ManifestRow;
  reload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const save = useSubmit(report, 'سُجّل البلاغ وأوقفت معالجة الشحنة', reload);
  return (
    <>
      <button
        className="no-print p-2 text-sm font-bold text-danger underline"
        onClick={() => setOpen(true)}
      >
        إبلاغ
      </button>
      {open && (
        <FormDialog
          title={'بلاغ شحنة · ' + row.trackingNumber}
          busy={save.loading}
          onDismiss={() => {
            save.clearError();
            setOpen(false);
          }}
        >
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save
                .run(trip, row.id, new FormData(e.currentTarget))
                .then(() => setOpen(false))
                .catch(() => undefined);
            }}
          >
            <p>تتوقف معالجة الشحنة حتى يراجع الفرع أو الإدارة العامة البلاغ ويحل المشكلة.</p>
            <Select label="نوع المشكلة" name="category" required defaultValue="">
              <option value="">اختر النوع</option>
              <option value="damage">تلف</option>
              <option value="missing">فقدان</option>
              <option value="delay">تأخير</option>
              <option value="other">أخرى</option>
            </Select>
            <Input label="تفاصيل البلاغ" name="note" minLength={3} maxLength={240} required />
            {save.error && (
              <p role="alert" className="text-danger">
                {save.error}
              </p>
            )}
            <Button variant="danger" loading={save.loading} type="submit">
              تسجيل البلاغ
            </Button>
          </form>
        </FormDialog>
      )}
    </>
  );
}
