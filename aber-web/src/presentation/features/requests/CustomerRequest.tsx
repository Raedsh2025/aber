import { useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { PackagePlus, ChevronDown } from 'lucide-react';
import { GOODS_TYPE_LABEL } from '@/domain/entities/Shipment';
import { save } from '@/infrastructure/repositories/Workspace';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { WorkspaceForm } from '../../components/ui/WorkspaceForm';

export function CustomerRequest({
  branches,
  fullName,
  initiallyOpen,
  done,
}: {
  branches: { id: string; name: string }[];
  fullName: string;
  initiallyOpen: boolean;
  done: () => void;
}): JSX.Element {
  const [open, setOpen] = useState(initiallyOpen);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  return (
    <Card flush>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="customer-request"
        onClick={() => setOpen(!open)}
        className="flex min-h-16 w-full items-center gap-3 bg-navy-900 px-5 font-bold text-white hover:bg-navy-700"
      >
        <PackagePlus className="text-[#efc56b]" size={22} /> طلب شحن جديد
        <ChevronDown className={'ms-auto ' + (open ? 'rotate-180' : '')} size={20} />
      </button>
      <div hidden={!open} id="customer-request" className="p-4 sm:p-6">
        <p className="mb-5 leading-7 text-muted">
          بعد إرسال الطلب، أحضر الطرد إلى فرع الإرسال لتثبيت الوزن والأجرة.{' '}
          <Link
            to="/estimate"
            target="_blank"
            rel="noopener"
            className="font-bold text-navy-700 underline"
          >
            احسب السعر التقريبي في نافذة جديدة
          </Link>
        </p>
        <WorkspaceForm
          label="إرسال الطلب للفرع"
          className="grid gap-5 sm:[&>button]:justify-self-start"
          submit={(f) => save('/requests', Object.fromEntries(f))}
          done={done}
          message="أُرسل الطلب إلى الفرع"
        >
          <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-bold text-navy-900">مسار الشحنة</legend>
            <Select
              name="originBranchId"
              required
              label="فرع الإرسال"
              value={origin}
              onChange={(e) => {
                setOrigin(e.target.value);
                if (e.target.value === destination) setDestination('');
              }}
            >
              <option value="">اختر الفرع</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Select
              name="destBranchId"
              required
              label="فرع الاستلام"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              <option value="">اختر الفرع</option>
              {branches
                .filter((b) => b.id !== origin)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </Select>
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-bold text-navy-900">المرسل والمستلم</legend>
            <Input
              name="senderName"
              label="اسم المرسل"
              required
              minLength={2}
              maxLength={100}
              defaultValue={fullName}
            />
            <Input
              name="senderPhone"
              label="هاتف المرسل"
              required
              type="tel"
              dir="ltr"
              pattern="[+]?[0-9]{9,15}"
              placeholder="09XXXXXXXX"
            />
            <Input name="receiverName" label="اسم المستلم" required minLength={2} maxLength={100} />
            <Input
              name="receiverPhone"
              label="هاتف المستلم"
              required
              type="tel"
              dir="ltr"
              pattern="[+]?[0-9]{9,15}"
              placeholder="09XXXXXXXX"
            />
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 md:grid-cols-3">
            <legend className="mb-2 font-bold text-navy-900">تفاصيل الطرد</legend>
            <Select label="البضاعة" name="goodsType">
              {Object.entries(GOODS_TYPE_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Input
              name="weightKg"
              label="الوزن التقريبي (كغ)"
              type="number"
              required
              min=".01"
              max="20000"
              step=".01"
            />
            <Input
              name="codAmount"
              label="التحصيل عند التسليم (ل.س)"
              type="number"
              required
              min="0"
              max="999999999"
              step=".01"
              defaultValue="0"
              hint="اتركه صفرًا إذا لم تطلب تحصيل مبلغ من المستلم."
            />
          </fieldset>
        </WorkspaceForm>
      </div>
    </Card>
  );
}
