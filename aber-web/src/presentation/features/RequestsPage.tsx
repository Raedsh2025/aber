import { ShipmentProgress } from './shipments/ShipmentProgress';
import { customerStep } from './tracking/customerStep';
import { TripAssignment } from './shipments/TripAssignment';
import type { Shipment } from '@/domain/entities/Shipment';
import { useState } from 'react';
import { save } from '@/infrastructure/repositories/Workspace';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import { Resource, WorkspaceForm } from '../components/ui/WorkspaceForm';
import { useAuthStore } from '../stores/authStore';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { http } from '@/infrastructure/http/httpClient';
import {
  GOODS_TYPE_LABEL,
  SHIPMENT_STATUS_LABEL,
  type GoodsType,
  type ShipmentStatus,
} from '@/domain/entities/Shipment';
type Branch = { id: string; name: string; code: string };
type Item = {
  id: string;
  origin: string;
  destination: string;
  status: 'pending' | 'cancelled' | 'rejected' | 'accepted';
  reason: string;
  complaint: string | null;
  reply: string | null;
  rating: number | null;
  tracking: string;
  tripId: string | null;
  progress: ShipmentStatus;
  assigned: boolean;
  readyForPickup: boolean;
  weight: number;
  price: number;
  createdAt: string;
  payload: {
    senderName: string;
    receiverName: string;
    senderPhone: string;
    receiverPhone: string;
    goodsType: GoodsType;
    codAmount: number;
    weightKg: number;
    originBranchId: string;
    destBranchId: string;
  };
};
type Receipt = Shipment & { origin: string; destination: string };
export function RegisterPage() {
  const user = useAuthStore((s) => s.user),
    login = useAuthStore((s) => s.login),
    navigate = useNavigate();
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <Card className="grid w-full gap-4">
      <h1 className="text-xl font-bold">إنشاء حساب عميل</h1>
      <p>سجّل بيانات طردك الآن، ثم أحضره للفرع للوزن وإصدار البوليصة.</p>
      <WorkspaceForm
        label="إنشاء حسابي"
        submit={async (f) => {
          const values = Object.fromEntries(f) as Record<string, string>;
          await save('/requests/register', values);
          await login(values.email, values.password);
        }}
        done={() => navigate('/requests', { replace: true })}
      >
        <Input required label="الاسم الكامل" name="name" minLength={2} maxLength={100} />
        <Input required label="البريد الإلكتروني" name="email" type="email" dir="ltr" />
        <Input
          required
          label="كلمة المرور"
          name="password"
          type="password"
          minLength={8}
          hint="٨ أحرف على الأقل"
        />
      </WorkspaceForm>
      <Link to="/login" className="text-center font-bold">
        لديّ حساب
      </Link>
    </Card>
  );
}
function Approval({
  item,
  branches,
  accepted,
}: {
  item: Item;
  branches: Branch[];
  accepted: (r: Shipment) => void;
}) {
  const v = item.payload;
  const [kg, set] = useState(String(v.weightKg));
  const code = (id: string) => branches.find((b) => b.id === id)?.code;
  const path =
    '/public/estimate?from=' +
    code(v.originBranchId) +
    '&to=' +
    code(v.destBranchId) +
    '&weightKg=' +
    kg +
    '&goodsType=' +
    v.goodsType;
  return (
    <WorkspaceForm
      className="grid items-end gap-3 lg:grid-cols-3"
      label="تأكيد الاستلام وإصدار البوليصة"
      message="تم إصدار البوليصة"
      submit={async () =>
        accepted(
          (
            await http.post<{ data: Shipment }>('/requests/' + item.id + '/accept', {
              weightKg: Number(kg),
            })
          ).data.data,
        )
      }
      done={() => {}}
    >
      <Input
        name="kg"
        label="الوزن الفعلي (كغ)"
        required
        type="number"
        step=".01"
        min=".01"
        max="20000"
        value={kg}
        onChange={(e) => set(e.target.value)}
      />
      <div className="py-2 font-bold">
        {Number(kg) > 0 && (
          <Resource<{ price: number }> key={path} path={path}>
            {(v) => <span>تقدير الأجرة {v.price.toLocaleString()} ل.س</span>}
          </Resource>
        )}
      </div>
    </WorkspaceForm>
  );
}
export function RequestsPage() {
  const user = useAuthStore((s) => s.user),
    customer = user?.role === 'customer';
  const [receipt, show] = useState<Receipt>();
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-bold">طلبات الشحن</h1>
      {receipt && (
        <Card role="status" variant="highlight">
          <strong>
            {receipt.trackingNumber} · {receipt.price.toLocaleString()} ل.س
          </strong>
          {receipt.deliveryOtp && (
            <div className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-gold-100 p-3">
              <p>
                رمز التسليم يظهر مرة واحدة. سلّمه للمرسل بأمان <b dir="ltr">{receipt.deliveryOtp}</b>
              </p>
              <button
                className="font-bold"
                onClick={() => show({ ...receipt, deliveryOtp: undefined })}
              >
                إخفاء الرمز
              </button>
            </div>
          )}
          <div className="my-3 font-bold">
            {receipt.origin} ← {receipt.destination}
            <span className="ms-3 text-sm font-normal text-muted">
              {receipt.senderName} ← {receipt.receiverName}
            </span>
          </div>
          <TripAssignment
            key={receipt.id + (receipt.tripId ?? '')}
            shipment={receipt}
            onAssignment={(tripId) =>
              show((current) => (current?.id === receipt.id ? { ...current, tripId } : current))
            }
          />
          <div className="mt-3 flex justify-between gap-4">
            <Link
              className="font-bold underline"
              to={'/branch/shipments/' + receipt.trackingNumber}
            >
              تفاصيل البوليصة
            </Link>
            <button onClick={() => show(undefined)}>إغلاق</button>
          </div>
        </Card>
      )}
      <Resource<{ items: Item[]; branches: Branch[] }>
        key={user?.id + (receipt?.tripId ?? '')}
        poll={customer}
        path="/requests"
      >
        {({ items, branches }, reload) => (
          <>
            {customer && (
              <Card variant="highlight">
                <details open={!items.length}>
                  <summary className="cursor-pointer font-bold">طلب شحن جديد</summary>
                  <p className="my-3 text-muted">
                    أحضر الطرد إلى فرع الإرسال لتثبيت الوزن والأجرة. يمكنك حساب{' '}
                    <Link to="/estimate" className="underline">
                      السعر التقريبي
                    </Link>
                    .
                  </p>
                  <WorkspaceForm
                    className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    label="إرسال للفرع"
                    submit={(f) => save('/requests', Object.fromEntries(f))}
                    done={reload}
                  >
                    {['originBranchId', 'destBranchId'].map((name, i) => (
                      <Select
                        key={name}
                        name={name}
                        required
                        label={i ? 'فرع الاستلام' : 'فرع الإرسال'}
                      >
                        <option value="">اختر الفرع</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </Select>
                    ))}
                    <Select label="البضاعة" name="goodsType">
                      {Object.entries(GOODS_TYPE_LABEL).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </Select>
                    <Input
                      name="senderName"
                      label="اسم المرسل"
                      required
                      minLength={2}
                      defaultValue={user?.fullName}
                    />
                    <Input
                      name="senderPhone"
                      label="هاتف المرسل"
                      required
                      type="tel"
                      pattern="[+]?[0-9]{9,15}"
                    />
                    <Input
                      name="weightKg"
                      label="الوزن التقريبي (كغ)"
                      type="number"
                      required
                      min=".01"
                      max="20000"
                      step=".01"
                    />
                    <Input name="receiverName" label="اسم المستلم" required minLength={2} />
                    <Input
                      name="receiverPhone"
                      label="هاتف المستلم"
                      required
                      type="tel"
                      pattern="[+]?[0-9]{9,15}"
                    />
                    <Input
                      name="codAmount"
                      label="التحصيل عند التسليم (ل.س)"
                      type="number"
                      required
                      min="0"
                      max="999999999"
                      defaultValue="0"
                    />
                  </WorkspaceForm>
                </details>
              </Card>
            )}
            <div className="flex justify-between">
              <strong>بانتظار الفرع · {items.filter((x) => x.status === 'pending').length}</strong>
              <button onClick={reload}>تحديث القائمة</button>
            </div>
            {!items.length && <Card>لا توجد طلبات بعد</Card>}
            {items.map((item) => {
              const p = item.payload;
              return (
                <Card key={item.id} className="grid gap-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong>
                      {item.origin} ← {item.destination}
                    </strong>
                    <span>{new Date(item.createdAt).toLocaleString('ar-SY')}</span>
                  </div>
                  <p>
                    {p.senderName} · <bdi>{p.senderPhone}</bdi> ← {p.receiverName} ·{' '}
                    <bdi>{p.receiverPhone}</bdi>
                  </p>
                  <p className="text-sm text-muted">
                    {GOODS_TYPE_LABEL[p.goodsType]} · {item.weight ?? p.weightKg} كغ · تحصيل{' '}
                    {p.codAmount.toLocaleString()} ل.س
                  </p>
                  {item.tracking && customer && (
                    <div className="rounded-md bg-tint p-3 text-navy-900" role="status">
                      <strong>
                        {customerStep(item.progress, item.assigned, item.readyForPickup)}
                      </strong>
                      {!['issue', 'returned'].includes(item.progress) && (
                        <ShipmentProgress shipment={{ status: item.progress }} />
                      )}
                      <p className="mt-1 text-sm">
                        آخر حالة للبوليصة <bdi>{item.tracking}</bdi> · تتحدّث تلقائيًا
                      </p>
                    </div>
                  )}
                  {item.tracking && (customer || user?.role === 'system_admin') && (
                    <div className="grid gap-3 rounded-lg bg-tint p-3">
                      {item.complaint && <p className="break-words">الشكوى · {item.complaint}</p>}
                      {item.reply ? (
                        <p className="break-words">رد الإدارة · {item.reply}</p>
                      ) : item.complaint && customer ? (
                        <p>بانتظار رد الإدارة</p>
                      ) : (
                        ((customer && !item.complaint) || (!customer && item.complaint)) && (
                          <details open={!customer}>
                            <summary className="cursor-pointer font-bold">
                              {customer ? 'تقديم شكوى' : 'الرد على الشكوى'}
                            </summary>
                            <WorkspaceForm
                              className="mt-2 grid items-end gap-3 sm:grid-cols-[1fr_auto]"
                              label="إرسال"
                              submit={(f) =>
                                save(
                                  '/support/' + item.id + (customer ? '/complaint' : '/reply'),
                                  Object.fromEntries(f),
                                )
                              }
                              done={reload}
                            >
                              <Input
                                required
                                minLength={3}
                                maxLength={500}
                                label={customer ? 'وصف المشكلة' : 'الرد النهائي للعميل'}
                                name="message"
                              />
                            </WorkspaceForm>
                          </details>
                        )
                      )}
                      {item.rating ? (
                        <p>التقييم · {item.rating} من ٥</p>
                      ) : (
                        customer &&
                        item.progress === 'delivered' && (
                          <WorkspaceForm
                            className="flex items-end gap-3"
                            label="حفظ التقييم"
                            submit={(f) =>
                              save('/support/' + item.id + '/rating', Object.fromEntries(f))
                            }
                            done={reload}
                          >
                            <Select label="تجربة الشحن" name="rating" required>
                              <option value="">اختر تقييمك</option>
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n} من ٥
                                </option>
                              ))}
                            </Select>
                          </WorkspaceForm>
                        )
                      )}
                    </div>
                  )}
                  {item.status === 'pending' ? (
                    <>
                      {!customer && (
                        <Approval
                          item={item}
                          branches={branches}
                          accepted={(r) => {
                            show({ ...r, origin: item.origin, destination: item.destination });
                            reload();
                            window.scrollTo(0, 0);
                          }}
                        />
                      )}
                      <details>
                        <summary className="cursor-pointer text-danger">
                          {customer ? 'إلغاء الطلب' : 'رفض الطلب'}
                        </summary>
                        <WorkspaceForm
                          className="mt-3 flex items-end gap-3"
                          label="تأكيد"
                          submit={(f) =>
                            save('/requests/' + item.id + '/close', Object.fromEntries(f))
                          }
                          done={reload}
                        >
                          {!customer && (
                            <Input
                              required
                              minLength={3}
                              maxLength={300}
                              name="reason"
                              label="سبب الرفض"
                            />
                          )}
                        </WorkspaceForm>
                      </details>
                    </>
                  ) : item.tracking ? (
                    <>
                      {' '}
                      <strong>
                        {item.tracking} · {SHIPMENT_STATUS_LABEL[item.progress]} · أجرة{' '}
                        {item.price.toLocaleString()} ل.س
                      </strong>
                      {!customer && (
                        <div className="flex flex-wrap gap-4 text-sm font-bold text-navy-700">
                          <Link className="underline" to={'/branch/shipments/' + item.tracking}>
                            {item.progress === 'received' && !item.tripId
                              ? 'بانتظار الإسناد · اختيار رحلة'
                              : 'تفاصيل الشحنة'}
                          </Link>
                          {item.tripId && (
                            <Link
                              className="underline"
                              to={
                                (user?.role === 'system_admin'
                                  ? '/admin/trips/'
                                  : '/branch/trips/') + item.tripId
                              }
                            >
                              فتح كشف الرحلة
                            </Link>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <p>{item.reason ? 'مرفوض · ' + item.reason : 'ملغى'}</p>
                  )}
                </Card>
              );
            })}
          </>
        )}
      </Resource>
    </div>
  );
}
