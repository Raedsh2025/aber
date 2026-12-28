import { StatusBadge } from '../components/ui/StatusBadge';
import { Reference } from './requests/Reference';
import { Timeline } from '../components/ui/Timeline';
import type { JourneyEvent } from '@/domain/entities/Shipment';
import { dateTimeFormatter } from './trips/tripFormat';
import { CustomerRequest } from './requests/CustomerRequest';
import { RequestList } from './requests/RequestList';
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
import { Link, Navigate, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { http } from '@/infrastructure/http/httpClient';
import {
  GOODS_TYPE_LABEL,
  SHIPMENT_STATUS_LABEL,
  type GoodsType,
  type ShipmentStatus,
} from '@/domain/entities/Shipment';
type Branch = { id: string; name: string; code: string };
type Item = {
  journey?: JourneyEvent[];
  updatedAt?: string;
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
  const [params] = useSearchParams();
  const [reviewing, setReviewing] = useState(!!params.get('request'));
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
    <details open={reviewing} onToggle={(e) => setReviewing(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-2 font-bold text-navy-700">
        مراجعة الوزن وإصدار البوليصة
      </summary>
      {reviewing && (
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
      )}
    </details>
  );
}
export function RequestsPage() {
  const user = useAuthStore((s) => s.user),
    customer = user?.role === 'customer';
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const [receipt, show] = useState<Receipt>();
  return (
    <div className="grid grid-cols-1 gap-4">
      {(!customer || params.has('request')) && (
        <div>
          {params.has('request') && (
            <Link
              className="inline-flex min-h-11 items-center font-bold text-navy-700 underline"
              to={state?.dashboard ? '/dashboard' : '/alerts'}
              state={{ list: state?.taskFilters }}
            >
              {state?.dashboard ? 'العودة إلى الرئيسية' : 'العودة إلى الإشعارات'}
            </Link>
          )}
          <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
            {customer ? 'طلبات الشحن الخاصة بي' : 'طلبات الشحن'}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {receipt
              ? 'احتفظ برقم البوليصة، ثم أكمل إسناد الطرد إلى رحلة.'
              : params.get('view') === 'complaints'
                ? customer
                  ? 'تابع الشكاوى التي تنتظر رد الإدارة.'
                  : 'راجع كل شكوى وأرسل ردّك للعميل.'
                : params.get('view') === 'answered'
                  ? 'راجع الشكاوى السابقة وردود الإدارة.'
                  : customer
                    ? 'تابع طلباتك من لحظة الإرسال حتى تسليم الطرد.'
                    : !params.has('request') &&
                      'طابق بيانات الطلب مع الطرد في الفرع قبل إصدار البوليصة.'}
          </p>
        </div>
      )}
      {receipt && (
        <Card role="status" variant="highlight" className="min-w-0 wrap-anywhere max-sm:!p-3">
          <strong>
            تم إصدار البوليصة <bdi dir="ltr">{receipt.trackingNumber}</bdi> ·{' '}
            {receipt.price.toLocaleString()} ل.س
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
      {!receipt && (
        <Resource<{ items: Item[]; branches: Branch[] }>
          key={user?.id}
          poll={customer}
          path="/requests"
        >
          {({ items, branches }, reload) => (
            <>
              {customer && !params.get('request') && (
                <CustomerRequest
                  branches={branches}
                  fullName={user.fullName}
                  firstRequest={!items.length}
                  done={() => {
                    setParams({}, { replace: true });
                    reload();
                  }}
                />
              )}
              {(items.length > 0 || !customer || params.has('request')) && (
                <RequestList
                  items={items}
                  admin={user?.role === 'system_admin'}
                  customer={customer}
                  reload={reload}
                >
                  {(item, reference) => {
                    const p = item.payload;
                    const journey = item.journey ?? [];
                    const history = journey.flatMap((x) =>
                      Object.hasOwn(SHIPMENT_STATUS_LABEL, x.event)
                        ? [{ status: x.event as ShipmentStatus }]
                        : [],
                    );
                    const updated = Math.max(
                      Date.parse(item.updatedAt || item.createdAt),
                      ...journey.map((x) => Date.parse(x.changedAt)),
                    );
                    const vehicle = journey.some((x) => x.event === 'vehicle');
                    const progress = item.tracking && (
                      <ShipmentProgress
                        shipment={{ status: item.progress, tracking: { history } }}
                      />
                    );
                    return (
                      <Card key={item.id} className="grid grid-cols-1 gap-3 wrap-anywhere">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 text-navy-900">
                          <strong>
                            {item.origin} ← {item.destination}
                          </strong>
                          {customer && item.tracking && !item.readyForPickup ? (
                            <StatusBadge status={item.progress} />
                          ) : (
                            <span
                              className={`rounded-md px-3 py-1 text-sm font-bold ${item.readyForPickup ? 'bg-success/10 text-success' : 'bg-tint'}`}
                            >
                              {item.status === 'pending'
                                ? 'بانتظار اعتماد الفرع'
                                : item.status === 'cancelled'
                                  ? 'ملغى'
                                  : item.status === 'rejected'
                                    ? 'مرفوض'
                                    : item.readyForPickup
                                      ? 'جاهزة للاستلام'
                                      : SHIPMENT_STATUS_LABEL[item.progress]}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-3">
                          {item.tracking ? (
                            <Reference label="رقم البوليصة" value={item.tracking} />
                          ) : (
                            <Reference label="رقم الطلب" value={item.id} display={reference} />
                          )}
                          <p>المستلم · {p.receiverName}</p>
                        </div>
                        <p className="text-xs text-muted">
                          إنشاء الطلب · {dateTimeFormatter.format(new Date(item.createdAt))}
                          {updated > Date.parse(item.createdAt) && (
                            <> · آخر تحديث · {dateTimeFormatter.format(new Date(updated))}</>
                          )}
                        </p>
                        {customer && progress && <div className="-mt-3 mb-2">{progress}</div>}
                        {item.tracking && (
                          <div className="rounded-md bg-tint p-3 text-navy-900">
                            <strong>
                              {customer
                                ? customerStep(
                                    item.progress,
                                    item.assigned,
                                    item.readyForPickup,
                                    vehicle,
                                  )
                                : item.progress === 'arrived'
                                  ? item.readyForPickup
                                    ? 'فرع الوجهة · التحقق من الرمز والتسليم'
                                    : 'فرع الوجهة · تأكيد استلام العهدة'
                                  : item.progress === 'received'
                                    ? item.assigned
                                      ? 'فرع الإرسال · تأكيد التحميل'
                                      : 'فرع الإرسال · اختيار رحلة'
                                    : item.progress === 'in_transit' && vehicle
                                      ? 'وصلت المركبة · بانتظار مطابقة الطرد'
                                      : item.progress === 'issue'
                                        ? 'متابعة المشكلة من تفاصيل الشحنة'
                                        : SHIPMENT_STATUS_LABEL[item.progress]}
                            </strong>
                            {(!customer || journey.length > 0) && (
                              <details>
                                <summary className="min-h-11 cursor-pointer py-2 font-bold">
                                  {customer ? 'سجل الحركة بالكامل · توقيت دمشق' : 'عرض مسار الشحنة'}
                                </summary>
                                {!customer && progress}
                                {journey.length > 0 && (
                                  <div className="mt-5">
                                    <Timeline items={journey} />
                                  </div>
                                )}
                              </details>
                            )}
                          </div>
                        )}
                        <details open={!customer && item.status === 'pending'}>
                          <summary className="min-h-11 cursor-pointer py-2 font-bold text-navy-700">
                            بيانات الطلب والتكاليف
                          </summary>
                          <p className="mb-2 text-sm">
                            رقم الطلب ·{' '}
                            <bdi dir="ltr" className="select-all font-mono">
                              {item.id}
                            </bdi>
                          </p>
                          <div className="grid gap-2 text-sm sm:grid-cols-2">
                            <p>
                              <span className="text-muted">المرسل · </span>
                              {p.senderName} · <bdi dir="ltr">{p.senderPhone}</bdi>
                            </p>
                            <p>
                              <span className="text-muted">المستلم · </span>
                              {p.receiverName} · <bdi dir="ltr">{p.receiverPhone}</bdi>
                            </p>
                          </div>
                          <p className="text-sm text-muted">
                            {GOODS_TYPE_LABEL[p.goodsType]} · الوزن التقديري {p.weightKg} كغ{' '}
                            {item.weight != null && <> · الوزن الفعلي {item.weight} كغ</>}
                          </p>
                          {item.price != null && (
                            <p>أجرة الشحن · {item.price.toLocaleString()} ل.س</p>
                          )}
                          <p>التحصيل · {p.codAmount.toLocaleString()} ل.س</p>
                        </details>
                        {customer && item.status === 'pending' && (
                          <p className="rounded-md bg-gold-100 p-3 text-sm font-semibold">
                            أحضر الطرد إلى {item.origin} لوزنه وإصدار البوليصة. يمكنك إلغاء الطلب
                            قبل اعتماده.
                          </p>
                        )}
                        {item.tracking &&
                          (customer ||
                            (user?.role === 'system_admin' && (item.complaint || item.rating))) && (
                            <div className="grid gap-3 rounded-lg bg-tint p-3">
                              {item.complaint && (
                                <div className="rounded-md border border-line bg-surface p-3">
                                  <strong>الشكوى</strong>
                                  <p className="whitespace-pre-wrap wrap-anywhere">
                                    {item.complaint}
                                  </p>
                                </div>
                              )}
                              {item.reply ? (
                                <div className="rounded-md border-s-4 border-success bg-surface p-3">
                                  <strong>رد الإدارة</strong>
                                  <p className="whitespace-pre-wrap wrap-anywhere">{item.reply}</p>
                                </div>
                              ) : item.complaint && customer ? (
                                <p>بانتظار رد الإدارة</p>
                              ) : (
                                ((customer && !item.complaint) ||
                                  (!customer && item.complaint)) && (
                                  <details open={!customer}>
                                    <summary className="min-h-11 cursor-pointer py-2 font-bold">
                                      {customer ? 'تقديم شكوى' : 'الرد على الشكوى'}
                                    </summary>
                                    <WorkspaceForm
                                      className="mt-2 grid items-end gap-3 sm:grid-cols-[1fr_auto]"
                                      label={customer ? 'إرسال الشكوى' : 'إرسال الرد'}
                                      submit={(f) =>
                                        save(
                                          '/support/' +
                                            item.id +
                                            (customer ? '/complaint' : '/reply'),
                                          Object.fromEntries(f),
                                        )
                                      }
                                      done={reload}
                                    >
                                      <label className="grid min-w-0 gap-2 text-sm font-bold text-navy-900">
                                        {customer ? 'وصف المشكلة' : 'الرد النهائي للعميل'}
                                        <textarea
                                          className="min-h-24 min-w-0 rounded-lg border border-line bg-surface p-3 font-normal"
                                          required
                                          rows={3}
                                          minLength={3}
                                          maxLength={500}
                                          name="message"
                                        />
                                        <span className="font-normal text-muted">
                                          {customer
                                            ? 'يمكن إرسال شكوى واحدة لكل طلب.'
                                            : 'راجع النص قبل الإرسال. يمكن الرد مرة واحدة.'}{' '}
                                          الحد الأقصى 500 حرف.
                                        </span>
                                      </label>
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
                                    className="flex flex-wrap items-end gap-3"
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
                                  show({
                                    ...r,
                                    origin: item.origin,
                                    destination: item.destination,
                                  });
                                  window.scrollTo(0, 0);
                                }}
                              />
                            )}
                            <details>
                              <summary className="min-h-11 cursor-pointer py-2 text-danger">
                                {customer ? 'إلغاء الطلب' : 'رفض الطلب'}
                              </summary>
                              <WorkspaceForm
                                className="mt-3 flex flex-wrap items-end gap-3"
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
                            {!customer && (
                              <div className="flex flex-wrap gap-4 text-sm font-bold text-navy-700">
                                <Link
                                  className="underline"
                                  to={'/branch/shipments/' + item.tracking}
                                >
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
                          item.reason && <p>سبب الرفض · {item.reason}</p>
                        )}
                      </Card>
                    );
                  }}
                </RequestList>
              )}
            </>
          )}
        </Resource>
      )}
    </div>
  );
}
