import { useConfirmation } from '@/presentation/hooks/useConfirmation';
import { useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { branchRepository, staffRepository, vehicleRepository } from '@/app/container';
import type { Branch } from '@/domain/entities/Branch';
import type { StaffMember } from '@/domain/entities/Staff';
import type { Vehicle } from '@/domain/entities/Vehicle';
import { FormDialog } from '@/presentation/components/ui/Directory';
import { Input } from '@/presentation/components/ui/Input';
import { Button } from '@/presentation/components/ui/Button';
import { useSubmit } from '@/presentation/hooks/useSubmit';

type RecordProps = (
  | { kind: 'branch'; item: Branch }
  | { kind: 'staff'; item: StaffMember }
  | { kind: 'vehicle'; item: Vehicle }
) & { refresh: () => void };
const titles = { branch: 'تعديل الفرع', staff: 'تعديل حساب الموظف', vehicle: 'تعديل المركبة' };

async function update(props: RecordProps, data: FormData) {
  const value = (key: string) => String(data.get(key) ?? '').trim();
  const phone = value('phone') || undefined;
  switch (props.kind) {
    case 'staff':
      return staffRepository.update(props.item.id, {
        fullName: value('name'),
        phone,
        deactivate: data.has('deactivate') ? true : undefined,
      });
    case 'branch':
      return branchRepository.update(props.item.id, {
        name: value('name'),
        address: value('address'),
        phone,
      });
    case 'vehicle':
      return vehicleRepository.update(props.item.id, {
        plateNumber: value('plate'),
        capacityKg: Number(value('capacity')),
        isActive: data.has('active'),
      });
  }
}

export function EditRecord(props: RecordProps) {
  const { ask, confirmation } = useConfirmation();
  const [open, setOpen] = useState(false);
  const title = titles[props.kind];
  const name =
    props.kind === 'staff'
      ? props.item.fullName
      : props.kind === 'branch'
        ? props.item.name
        : props.item.plateNumber;
  const save = useSubmit(update, 'تم حفظ التعديلات', props.refresh);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (
      data.has('deactivate') &&
      !(await ask(
        'تعطيل الحساب',
        'تعطيل حساب ' +
          name +
          '؟ سيتوقف وصوله إلى المنصة، وتتطلب إعادة التفعيل مراجعة مدير المنصة.',
        true,
      ))
    )
      return;
    void save
      .run(props, data)
      .then(() => setOpen(false))
      .catch(() => undefined);
  }
  return (
    <>
      {confirmation}
      <Button
        size="sm"
        variant="secondary"
        aria-label={title + ' ' + name}
        onClick={() => {
          save.clearError();
          setOpen(true);
        }}
      >
        <Pencil size={15} /> تعديل
      </Button>
      {open && (
        <FormDialog title={title} busy={save.loading} onDismiss={() => setOpen(false)}>
          <form onSubmit={submit} className="grid gap-4">
            {props.kind === 'vehicle' ? (
              <>
                <Input
                  label="رقم اللوحة"
                  name="plate"
                  required
                  minLength={2}
                  maxLength={20}
                  defaultValue={props.item.plateNumber}
                />
                <Input
                  label="السعة بالكيلوغرام"
                  name="capacity"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="100000"
                  required
                  defaultValue={props.item.capacityKg}
                />
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="active" defaultChecked={props.item.isActive} /> متاحة
                  للإسناد إلى الرحلات
                </label>
                <p className="text-sm text-muted">
                  لإيقاف المركبة للصيانة، ألغِ تحديد الإتاحة بعد استبدالها في الرحلات المفتوحة.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted">
                  {props.kind === 'branch' ? props.item.governorateName : props.item.email}
                </p>
                <Input
                  name="name"
                  label={props.kind === 'branch' ? 'اسم الفرع' : 'الاسم الكامل'}
                  required
                  minLength={2}
                  maxLength={100}
                  defaultValue={name}
                />
                <Input
                  name="phone"
                  label="رقم الهاتف"
                  type="tel"
                  dir="ltr"
                  pattern="[+]?[0-9]{9,15}"
                  hint="من 9 إلى 15 رقماً، أو اتركه فارغاً"
                  defaultValue={props.item.phone ?? ''}
                />
                {props.kind === 'branch' ? (
                  <Input
                    name="address"
                    label="العنوان"
                    maxLength={200}
                    defaultValue={props.item.address ?? ''}
                  />
                ) : props.item.isActive ? (
                  <label className="flex items-center gap-2 text-danger">
                    <input type="checkbox" name="deactivate" /> تعطيل هذا الحساب عند الحفظ
                  </label>
                ) : (
                  <p className="text-muted">الحساب معطّل. تواصل مع مدير المنصة لإعادة تفعيله.</p>
                )}
              </>
            )}
            {save.error && (
              <p role="alert" className="text-danger">
                {save.error}
              </p>
            )}
            <Button type="submit" loading={save.loading}>
              حفظ التعديلات
            </Button>
          </form>
        </FormDialog>
      )}
    </>
  );
}
