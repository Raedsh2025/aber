import { isBranchRole } from '@/domain/entities/User';
import { TaskCenter } from './TaskCenter';
import { DriverTripsPage } from '../trips/DriverTripsPage';
import { ChevronLeft, Banknote, CheckCircle2, PackagePlus, Package, Truck } from 'lucide-react';
import { type JSX } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { ROLE_LABEL, type User } from '@/domain/entities/User';
import { computeShipmentStats } from '@/domain/services/shipmentStats';
import { Card } from '@/presentation/components/ui/Card';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { StatCard } from '@/presentation/components/ui/StatCard';
import { StatusChart } from '@/presentation/components/ui/StatusChart';
import { useAuthStore } from '@/presentation/stores/authStore';
import { useShipments } from '../shipments/hooks/useShipments';

const numberFormatter = new Intl.NumberFormat('en-US');

function Hero({ user, showNewShipment }: { user: User; showNewShipment: boolean }): JSX.Element {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="mb-1 text-sm font-semibold text-muted">
          {ROLE_LABEL[user.role]} ·{' '}
          {new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            timeZone: 'Asia/Damascus',
          }).format(new Date())}
        </p>
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
          مرحبًا، {user.fullName}
        </h1>
      </div>
      {showNewShipment && (
        <Link
          to="/branch/shipments/new"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-navy-900 px-5 font-bold text-white shadow-card transition hover:bg-navy-700 max-sm:w-full"
        >
          <PackagePlus size={20} className="text-[#efc56b]" aria-hidden="true" /> شحنة جديدة
        </Link>
      )}
    </section>
  );
}

function ShipmentOverview(): JSX.Element {
  const { shipments, loading, error, refresh } = useShipments();
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;
  const stats = computeShipmentStats(shipments);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="الشحنات المعروضة"
          value={numberFormatter.format(stats.total)}
          icon={<Package />}
        />
        <StatCard
          label="في الطريق"
          value={numberFormatter.format(stats.inTransit)}
          icon={<Truck />}
          accent="warning"
        />
        <StatCard
          label="سُلّمت"
          value={numberFormatter.format(stats.delivered)}
          icon={<CheckCircle2 />}
          accent="success"
        />
        <StatCard
          label="تحصيل معلّق (ل.س)"
          value={numberFormatter.format(stats.pendingCod)}
          icon={<Banknote />}
          accent="gold"
        />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
        <Card flush>
          <div className="flex items-center justify-between border-b border-line p-5">
            <h2 className="font-bold text-lg text-navy-900">أحدث الشحنات</h2>
            <Link className="font-bold text-navy-700 hover:underline" to="/branch/shipments">
              عرض الكل
            </Link>
          </div>
          {shipments.length === 0 && (
            <p className="p-5 text-muted">ستظهر أول شحنة هنا بعد إنشائها.</p>
          )}
          {shipments.slice(0, 5).map((s) => (
            <Link
              key={s.id}
              state={{ dashboard: true }}
              to={'/branch/shipments/' + encodeURIComponent(s.trackingNumber)}
              className="flex items-center gap-3 border-b border-line/70 px-5 py-3 last:border-0 hover:bg-tint"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-navy-900">{s.receiverName}</p>
                <bdi dir="ltr" className="font-mono text-sm text-muted">
                  {s.trackingNumber}
                </bdi>
              </div>
              <StatusBadge status={s.status} />
              <ChevronLeft size={17} className="text-muted" />
            </Link>
          ))}
        </Card>
        <div className="grid gap-5">
          <Card>
            <h3 className="mb-4 text-[17px] font-bold text-navy-900">توزيع الشحنات حسب الحالة</h3>
            <StatusChart counts={stats.byStatus} />
          </Card>
          <Card flush>
            <h3 className="px-5 pt-4 pb-2 font-bold text-navy-900">متابعة الشحنات</h3>
            {(
              [
                ['arrived', 'وصلت الفرع'],
                ['issue', 'تحتاج معالجة'],
                ['received', 'بانتظار التحميل'],
              ] as const
            ).map(([status, label]) => (
              <Link
                key={status}
                to={'/branch/shipments?status=' + status}
                className="flex items-center gap-3 px-5 py-3 hover:bg-tint"
              >
                <span className="flex-1">{label}</span>
                <strong className="text-navy-900">{stats.byStatus[status]}</strong>
                <ChevronLeft size={16} />
              </Link>
            ))}
          </Card>
        </div>
      </div>
      {shipments.length >= 200 && (
        <p className="text-sm text-muted">تستند المؤشرات إلى أحدث 200 شحنة متاحة لك.</p>
      )}
    </>
  );
}

export function DashboardPage(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  if (!user) return <></>;
  if (user.role === 'customer') return <Navigate to="/requests" replace />;
  const hasShipments = isBranchRole(user.role) || user.role === 'system_admin';

  return (
    <div className="flex flex-col gap-6">
      <Hero user={user} showNewShipment={hasShipments} />
      <TaskCenter key={user.id} role={user.role} />
      {user.role === 'line_driver' ? <DriverTripsPage overview /> : <ShipmentOverview />}
    </div>
  );
}
