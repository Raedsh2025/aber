import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { useState } from 'react';
import { shipmentRepository } from '@/app/container';
import { Button } from '@/presentation/components/ui/Button';
import { FormDialog } from '@/presentation/components/ui/Directory';
import { Select } from '@/presentation/components/ui/Select';
import { useAsyncAction } from '@/presentation/hooks/useAsyncAction';
import { useSubmit } from '@/presentation/hooks/useSubmit';
import type { Shipment } from '@/domain/entities/Shipment';

const accept = (id: string) => shipmentRepository.accept(id);
const issue = (id: string, reason: string) => shipmentRepository.reissue(id, reason);

export function AcceptShipment({
  shipment,
  reload,
}: {
  shipment: Pick<Shipment, 'id' | 'trackingNumber'>;
  reload: () => void;
}) {
  const { ask, confirmation } = useConfirmation();
  const save = useSubmit(accept, 'تم تأكيد استلام الشحنة', reload);
  return (
    <div className="no-print">
      {confirmation}
      <Button
        size="sm"
        loading={save.loading}
        onClick={async () => {
          if (
            await ask(
              'تأكيد الاستلام',
              'هل استلمت الشحنة ' + shipment.trackingNumber + ' فعلياً من السائق وطابقت البوليصة؟',
            )
          )
            void save.run(shipment.id).catch(() => undefined);
        }}
      >
        تأكيد استلام العهدة
      </Button>
      {save.error && (
        <p role="alert" className="text-sm text-danger">
          {save.error}
        </p>
      )}
    </div>
  );
}

export function ReissueCode({ shipment, reload }: { shipment: Shipment; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const action = useAsyncAction(issue);
  function close() {
    setOpen(false);
    setCode('');
    action.clearError();
    if (code) reload();
  }
  return (
    <div className="no-print">
      <button className="mt-3 font-semibold text-navy-700 underline" onClick={() => setOpen(true)}>
        إعادة إصدار رمز التسليم
      </button>
      {open && (
        <FormDialog
          title={'إعادة إصدار الرمز · ' + shipment.trackingNumber}
          busy={action.loading}
          onDismiss={close}
        >
          {code ? (
            <div className="grid gap-4 text-center">
              <p>أُلغي الرمز السابق. أعطِ الرمز الجديد للمستلم فقط، فلن يظهر مجدداً.</p>
              <strong
                dir="ltr"
                className="rounded-lg bg-gold-100 p-4 font-mono text-3xl tracking-widest"
              >
                {code}
              </strong>
              <Button onClick={close}>تم تسليم الرمز</Button>
            </div>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                const reason = String(new FormData(e.currentTarget).get('reason'));
                void action
                  .run(shipment.id, reason)
                  .then(setCode)
                  .catch(() => undefined);
              }}
            >
              <p>سيُلغى الرمز السابق وتُصفّر المحاولات. لا توجد رسالة نصية تلقائية.</p>
              <Select label="سبب إعادة الإصدار" name="reason" required defaultValue="">
                <option value="">اختر السبب</option>
                <option value="lost">فقدان الرمز</option>
                <option value="locked">تجاوز المحاولات</option>
                <option value="not_received">عدم وصول الرمز</option>
              </Select>
              <label className="flex items-center gap-2">
                <input type="checkbox" required />
                تحقّقت من هوية المستلم ومطابقتها لبيانات {shipment.receiverName}
              </label>
              {action.error && (
                <p role="alert" className="text-danger">
                  {action.error}
                </p>
              )}
              <Button type="submit" loading={action.loading}>
                إلغاء الرمز السابق وإصدار رمز جديد
              </Button>
            </form>
          )}
        </FormDialog>
      )}
    </div>
  );
}
