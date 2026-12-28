import { ViewSwitch } from '../../components/ui/ViewSwitch';
import { isBranchRole } from '@/domain/entities/User';
import { useAuthStore } from '@/presentation/stores/authStore';
import type { JSX } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  GOODS_TYPE_LABEL,
  SHIPMENT_STATUS_LABEL,
  type ShipmentStatus,
} from '@/domain/entities/Shipment';
import { Card } from '@/presentation/components/ui/Card';
import { EmptyState } from '@/presentation/components/ui/EmptyState';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Input } from '@/presentation/components/ui/Input';
import { Select } from '@/presentation/components/ui/Select';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { useDebounce } from '@/presentation/hooks/useDebounce';
import { useShipments } from './hooks/useShipments';

const STATUSES = Object.keys(SHIPMENT_STATUS_LABEL) as ShipmentStatus[];
const priceFormatter = new Intl.NumberFormat('en-US');

export function ShipmentsPage(): JSX.Element {
  const location = useLocation();
  const navigate = useNavigate();
  const search: string = typeof location.state?.search === 'string' ? location.state.search : '';
  const filter = new URLSearchParams(location.search).get('status');
  const status = STATUSES.find((value) => value === filter) ?? '';
  const branch = useAuthStore((s) => isBranchRole(s.user?.role));
  const current = new URLSearchParams(location.search).get('direction');
  const direction =
    branch &&
    (current === 'incoming' ||
      current === 'outgoing' ||
      current === 'pending' ||
      current === 'ready')
      ? current
      : '';
  const arrivalQueue = direction === 'pending' || direction === 'ready';
  const params = new URLSearchParams(location.search);
  const completed = (value: string) => value === 'delivered' || value === 'returned';
  const stage =
    branch && !arrivalQueue && params.get('stage') === 'all'
      ? 'all'
      : branch && !arrivalQueue && (status ? completed(status) : params.get('stage') === 'finished')
        ? 'finished'
        : 'active';
  const history = branch && stage === 'finished';
  const raw = params.get('order');
  const order = raw === 'newest' || raw === 'oldest' ? raw : arrivalQueue ? 'queue' : 'newest';
  const pageSize = 50;
  const page = Math.max(1, Math.min(42949673, Math.floor(Number(params.get('page')) || 1)));
  const update = (
    text: string,
    next: string,
    scope: string = direction,
    sort: string = scope === direction ? order : '',
    target = 1,
    group = stage,
  ) =>
    navigate(
      {
        pathname: location.pathname,
        search: new URLSearchParams({
          ...(branch && group !== 'active' && scope !== 'pending' && scope !== 'ready'
            ? { stage: group }
            : {}),
          ...(target > 1 ? { page: String(target) } : {}),
          ...(sort && sort !== (scope === 'pending' || scope === 'ready' ? 'queue' : 'newest')
            ? { order: sort }
            : {}),
          ...(next ? { status: next } : {}),
          ...(scope ? { direction: scope } : {}),
        }).toString(),
      },
      { replace: true, state: { search: text } },
    );
  const debouncedSearch = useDebounce(search);

  const {
    shipments: results,
    loading,
    error,
    refresh,
  } = useShipments({
    stage: branch && !arrivalQueue && stage !== 'all' ? stage : undefined,
    order,
    offset: (page - 1) * pageSize,
    limit: pageSize + 1,
    direction: direction || undefined,
    search: debouncedSearch || undefined,
    status: arrivalQueue ? undefined : status || undefined,
  });

  const shipments = results.slice(0, pageSize);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">الشحنات</h1>
        <Link
          to="/branch/shipments/new"
          className="inline-flex h-11 items-center rounded-md bg-linear-to-b from-navy-700 to-navy-900 px-5 font-semibold text-white shadow-card transition hover:shadow-lift active:scale-[0.98]"
        >
          <Plus aria-hidden="true" size={18} className="me-2" /> شحنة جديدة
        </Link>
      </div>

      {branch && (
        <ViewSwitch
          label="عرض الشحنات"
          value={stage}
          onChange={(value) => update(search, '', arrivalQueue ? '' : direction, '', 1, value)}
          options={[
            { value: 'active', label: 'الشحنات الجارية' },
            { value: 'finished', label: 'سجل الشحنات' },
            { value: 'all', label: 'جميع الشحنات' },
          ]}
        />
      )}
      <Card className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr_1fr]">
        {branch && (
          <div
            role="group"
            aria-label="نطاق الشحنات"
            className="col-span-full grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
          >
            {[
              ['', 'الكل'],
              ['incoming', 'الوارد'],
              ['outgoing', 'الصادر'],
              ...(history
                ? []
                : [
                    ['pending', 'بانتظار العهدة'],
                    ['ready', 'جاهزة للتسليم'],
                  ]),
            ].map(([value, label]) => (
              <button
                key={value}
                aria-pressed={direction === value}
                className="min-h-11 rounded-md border border-line px-2 text-sm font-bold text-navy-900 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white max-sm:first:col-span-full sm:px-4"
                onClick={() =>
                  update(
                    search,
                    value === 'pending' || value === 'ready' || arrivalQueue ? '' : status,
                    value,
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <Input
          label="بحث (رقم البوليصة أو اسم المستلم)"
          maxLength={50}
          type="search"
          placeholder="اكتب للبحث…"
          value={search}
          onChange={(e) => update(e.target.value, status)}
        />
        <Select
          label="الحالة"
          value={arrivalQueue ? 'arrived' : status}
          disabled={arrivalQueue}
          onChange={(e) => update(search, e.target.value)}
        >
          <option value="">الكل</option>
          {STATUSES.filter((s) => !branch || stage === 'all' || completed(s) === history).map(
            (s) => (
              <option key={s} value={s}>
                {SHIPMENT_STATUS_LABEL[s]}
              </option>
            ),
          )}
        </Select>
        <Select
          label="ترتيب الشحنات"
          value={order}
          onChange={(e) => update(search, status, direction, e.target.value)}
        >
          {arrivalQueue && (
            <option value="queue">
              {direction === 'pending' ? 'الأقدم وصولاً' : 'الأقدم في العهدة'}
            </option>
          )}
          <option value="newest">الأحدث إصداراً</option>
          <option value="oldest">الأقدم إصداراً</option>
        </Select>
        {arrivalQueue ? (
          <p className="col-span-full text-sm font-semibold text-navy-700">
            {direction === 'pending'
              ? 'طابق رقم البوليصة مع الطرد، ثم افتح الشحنة لتأكيد استلام العهدة.'
              : 'استلم الفرع هذه الطرود. افتح الشحنة للتحقق من رمز المستلم وإتمام التسليم.'}
          </p>
        ) : (
          <div role="group" aria-label="حالات خاصة" className="col-span-full flex flex-wrap gap-2">
            {(history
              ? [
                  ['delivered', 'المسلّمة'],
                  ['returned', 'المرتجعات'],
                ]
              : branch && stage !== 'all'
                ? [['issue', 'الشحنات المتعثّرة']]
                : [
                    ['issue', 'الشحنات المتعثّرة'],
                    ['returned', 'المرتجعات'],
                  ]
            ).map(([key, title]) => (
              <button
                key={key}
                aria-pressed={status === key}
                className="min-h-11 rounded-md bg-tint px-3 text-sm font-bold text-navy-700 aria-pressed:bg-navy-900 aria-pressed:text-white"
                onClick={() => update(search, status === key ? '' : key)}
              >
                {title}
              </button>
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <p role="status" className="flex-1 text-sm text-muted">
          {loading ? 'جارٍ البحث…' : error ? '' : 'عدد النتائج في الصفحة · ' + shipments.length}
        </p>
        {(page > 1 || results.length > pageSize) && (
          <nav aria-label="صفحات الشحنات" className="flex items-center gap-3">
            {[-1, 0, 1].map((delta) =>
              delta === 0 ? (
                <span key={delta}>صفحة {page}</span>
              ) : (
                <button
                  key={delta}
                  className="min-h-11 font-bold text-navy-700 disabled:opacity-40"
                  disabled={loading || (delta === 1 ? results.length <= pageSize : page === 1)}
                  onClick={() => update(search, status, direction, order, page + delta)}
                >
                  {delta === 1 ? 'التالي' : 'السابق'}
                </button>
              ),
            )}
          </nav>
        )}
        {(search || status || direction || page > 1 || order !== 'newest') && (
          <button
            className="min-h-11 font-semibold text-navy-700 underline"
            onClick={() => update('', '', '', '')}
          >
            مسح الفلاتر
          </button>
        )}
        <button
          className="flex min-h-11 items-center gap-2 font-semibold text-navy-700"
          disabled={loading}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} /> تحديث
        </button>
      </div>
      <Card flush>
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : shipments.length === 0 ? (
          <EmptyState title="لا توجد شحنات">
            {history
              ? 'تظهر هنا الشحنات المسلّمة والمرتجعة.'
              : 'جرّب تغيير البحث أو أنشئ شحنة جديدة.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="shipment-table w-full text-start">
              <thead className="bg-tint text-sm text-navy-900">
                <tr>
                  <th className="p-3 text-start">رقم البوليصة</th>
                  <th className="p-3 text-start">المستلم</th>
                  <th className="p-3 text-start">النوع</th>
                  <th className="p-3 text-start">الوزن</th>
                  <th className="p-3 text-start">أجرة الشحن (ل.س)</th>
                  <th className="p-3 text-start">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => (
                  <tr
                    key={s.id}
                    className="relative border-b border-line/70 transition last:border-0 hover:bg-gold-100/60 focus-within:bg-gold-100"
                  >
                    <td className="p-3">
                      <Link
                        to={`/branch/shipments/${encodeURIComponent(s.trackingNumber)}`}
                        state={{ search, filter: location.search }}
                        dir="ltr"
                        className="inline-block min-h-11 py-2 font-mono font-bold text-navy-700 after:absolute after:inset-0"
                      >
                        {s.trackingNumber}
                        <small className="block font-sans text-muted" dir="rtl">
                          الإصدار ·{' '}
                          {new Date(s.createdAt).toLocaleDateString('ar-SY-u-nu-latn', {
                            timeZone: 'Asia/Damascus',
                          })}
                        </small>
                      </Link>
                    </td>

                    <td className="p-3">
                      {s.receiverName}
                      {s.status === 'arrived' && s.acceptedAt && (
                        <span className="mt-1 block text-sm font-bold text-success">
                          {s.codAmount > 0
                            ? 'تحصيل · ' + priceFormatter.format(s.codAmount) + ' ل.س'
                            : 'دون تحصيل'}
                        </span>
                      )}
                    </td>
                    <td className="p-3">{GOODS_TYPE_LABEL[s.goodsType]}</td>
                    <td className="p-3">
                      <span dir="ltr">{s.weightKg} kg</span>
                    </td>
                    <td className="p-3">
                      <span dir="ltr">{priceFormatter.format(s.price)}</span>
                      <span className="md:hidden"> ل.س أجرة شحن</span>
                    </td>
                    <td className="p-3">
                      <StatusBadge status={s.status} />
                      {s.status === 'arrived' && (
                        <span className="mt-1 block text-xs font-semibold text-navy-700">
                          {s.acceptedAt ? 'جاهزة للتسليم' : 'بانتظار العهدة'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
