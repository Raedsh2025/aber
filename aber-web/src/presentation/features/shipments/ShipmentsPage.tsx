import { companyRepository } from '@/app/container';
import { useRemoteList } from '@/presentation/hooks/useRemoteList';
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

const loadCompanies = () => companyRepository.list();
export function SystemShipmentsPage() {
  const companies = useRemoteList(loadCompanies, 'تعذّر تحميل الشركات');
  if (companies.loading) return <Spinner />;
  if (companies.error) return <ErrorState message={companies.error} onRetry={companies.refresh} />;
  return <ShipmentsPage companies={new Map(companies.items.map((c) => [c.id, c.name]))} />;
}
export function ShipmentsPage({ companies }: { companies?: Map<string, string> }): JSX.Element {
  const location = useLocation();
  const navigate = useNavigate();
  const search: string = typeof location.state?.search === 'string' ? location.state.search : '';
  const filter = new URLSearchParams(location.search).get('status');
  const status = STATUSES.find((value) => value === filter) ?? '';
  const branch = useAuthStore((s) => s.user?.role === 'branch_staff');
  const current = new URLSearchParams(location.search).get('direction');
  const direction =
    branch && (current === 'incoming' || current === 'outgoing' || current === 'pending')
      ? current
      : '';
  const update = (text: string, next: string, scope: string = direction) =>
    navigate(
      {
        pathname: location.pathname,
        search: new URLSearchParams({
          ...(next ? { status: next } : {}),
          ...(scope ? { direction: scope } : {}),
        }).toString(),
      },
      { replace: true, state: { search: text } },
    );
  const debouncedSearch = useDebounce(search);

  const { shipments, loading, error, refresh } = useShipments({
    direction: direction || undefined,
    search: debouncedSearch || undefined,
    status: direction === 'pending' ? undefined : status || undefined,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-navy-900 text-[20px] font-bold">
          {companies ? 'متابعة الشحنات' : 'الشحنات'}
        </h2>
        {companies ? (
          <span className="text-sm text-muted">جميع الشركات · للاطلاع فقط</span>
        ) : (
          <Link
            to="/branch/shipments/new"
            className="inline-flex h-11 items-center rounded-md bg-linear-to-b from-navy-700 to-navy-900 px-5 font-semibold text-white shadow-card transition hover:shadow-lift active:scale-[0.98]"
          >
            <Plus aria-hidden="true" size={18} className="me-2" /> شحنة جديدة
          </Link>
        )}
      </div>

      {branch && (
        <div className="flex flex-wrap gap-2">
          {[
            ['', 'الكل'],
            ['incoming', 'الوارد'],
            ['outgoing', 'الصادر'],
            ['pending', 'بانتظار استلام العهدة'],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={direction === value}
              className={
                direction === value
                  ? 'rounded-lg bg-navy-900 px-4 py-2 font-bold text-white'
                  : 'rounded-lg border border-line bg-white px-4 py-2 text-navy-900'
              }
              onClick={() => update(search, value === 'pending' ? '' : status, value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['issue', 'الشحنات المتعثّرة'],
            ['returned', 'المرتجعات'],
          ] as const
        ).map(([key, title]) => (
          <button
            key={key}
            aria-pressed={status === key}
            className="rounded-md border border-line px-4 py-2 text-sm font-bold text-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
            onClick={() =>
              update(search, status === key ? '' : key, direction === 'pending' ? '' : direction)
            }
          >
            {title}
          </button>
        ))}
      </div>
      <Card className="grid gap-3 sm:grid-cols-[2fr_1fr]">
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
          value={direction === 'pending' ? 'arrived' : status}
          disabled={direction === 'pending'}
          onChange={(e) => update(search, e.target.value)}
        >
          <option value="">الكل</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {SHIPMENT_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <p role="status" className="flex-1 text-sm text-muted">
          {loading
            ? 'جارٍ البحث…'
            : error
              ? ''
              : shipments.length === 200
                ? 'أحدث 200 نتيجة'
                : 'عدد النتائج · ' + shipments.length}
        </p>
        {(search || status || direction) && (
          <button
            className="min-h-11 font-semibold text-navy-700 underline"
            onClick={() => update('', '', '')}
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
            {companies ? 'جرّب تغيير البحث أو الحالة.' : 'جرّب تغيير البحث أو أنشئ شحنة جديدة.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="shipment-table w-full text-start">
              <thead className="bg-tint text-sm text-navy-900">
                <tr>
                  <th className="p-3 text-start">رقم البوليصة</th>
                  {companies && <th className="p-3 text-start">الشركة</th>}
                  <th className="p-3 text-start">المستلم</th>
                  <th className="p-3 text-start">النوع</th>
                  <th className="p-3 text-start">الوزن</th>
                  <th className="p-3 text-start">السعر (ل.س)</th>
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
                        to={`/${companies ? 'system' : 'branch'}/shipments/${encodeURIComponent(s.trackingNumber)}`}
                        state={{ search, filter: location.search }}
                        dir="ltr"
                        className="inline-block min-h-11 py-2 font-mono font-bold text-navy-700 after:absolute after:inset-0"
                      >
                        {s.trackingNumber}
                      </Link>
                    </td>
                    {companies && (
                      <td className="p-3">{companies.get(s.companyId) ?? 'شركة غير متاحة'}</td>
                    )}
                    <td className="p-3">{s.receiverName}</td>
                    <td className="p-3">{GOODS_TYPE_LABEL[s.goodsType]}</td>
                    <td className="p-3">
                      <span dir="ltr">{s.weightKg} kg</span>
                    </td>
                    <td className="p-3">
                      <span dir="ltr">{priceFormatter.format(s.price)}</span>
                      <span className="md:hidden"> ل.س</span>
                    </td>
                    <td className="p-3">
                      <StatusBadge status={s.status} />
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
