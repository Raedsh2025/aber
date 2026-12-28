import { useListState } from '../../hooks/useListState';
import { ViewSwitch } from '../../components/ui/ViewSwitch';
import { Shortcuts, PageHeading } from './Shortcuts';
import { useBranches } from '../shipments/hooks/useBranches';
import { TaskCenter } from './TaskCenter';
import { DriverTripsPage } from '../trips/DriverTripsPage';
import { ChevronLeft, Banknote, CheckCircle2, Package, Truck } from 'lucide-react';
import { type JSX } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';

import { computeShipmentStats } from '@/domain/services/shipmentStats';
import { Card } from '@/presentation/components/ui/Card';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { StatsLoading } from '@/presentation/components/ui/StatsLoading';
import { StatCard } from '@/presentation/components/ui/StatCard';
import { StatusChart } from '@/presentation/components/ui/StatusChart';
import { useAuthStore } from '@/presentation/stores/authStore';
import { useShipments } from '../shipments/hooks/useShipments';

const numberFormatter = new Intl.NumberFormat('en-US');

function ShipmentOverview(): JSX.Element {
  const location = useLocation();
  const { shipments, loading, error, refresh } = useShipments();
  if (loading) return <StatsLoading cards={4} />;
  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />;
  const stats = computeShipmentStats(shipments);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-navy-900">ملخّص الشحنات</h2>
        {shipments.length >= 200 && (
          <p className="text-sm text-muted">تستند المؤشرات إلى أحدث 200 شحنة متاحة لك.</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 [&_a>div]:h-full">
        <Link
          className="rounded-xl motion-safe:transition-transform motion-safe:hover:-translate-y-1"
          to="/branch/shipments?stage=all"
        >
          <StatCard label="إجمالي المعروض" value={stats.total} icon={<Package />} />
        </Link>
        <Link
          className="rounded-xl motion-safe:transition-transform motion-safe:hover:-translate-y-1"
          to="/branch/shipments?status=in_transit"
        >
          <StatCard label="في الطريق" value={stats.inTransit} icon={<Truck />} accent="warning" />
        </Link>
        <Link
          className="rounded-xl motion-safe:transition-transform motion-safe:hover:-translate-y-1"
          to="/branch/shipments?status=delivered"
        >
          <StatCard label="سُلّمت" value={stats.delivered} icon={<CheckCircle2 />} accent="success" />
        </Link>
        <StatCard
          label="تحصيل متوقّع (ل.س)"
          value={numberFormatter.format(stats.pendingCod)}
          icon={<Banknote />}
          accent="gold"
        />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
        <Card flush>
          <div className="flex items-center justify-between border-b border-line p-5">
            <h2 className="font-bold text-lg text-navy-900">أحدث الشحنات</h2>
            <Link
              className="font-bold text-navy-700 hover:underline"
              to="/branch/shipments?stage=all"
            >
              عرض الكل
            </Link>
          </div>
          {shipments.length === 0 && (
            <p className="p-5 text-muted">ستظهر أول شحنة هنا بعد إنشائها.</p>
          )}
          {shipments.slice(0, 5).map((s) => (
            <Link
              key={s.id}
              state={{ dashboard: true, taskFilters: location.state?.list }}
              to={'/branch/shipments/' + encodeURIComponent(s.trackingNumber)}
              className="dashboard-row flex items-center gap-3 border-b border-line/70 px-5 py-3 last:border-0 hover:bg-tint"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-navy-900">{s.receiverName}</p>
                <bdi dir="ltr" className="font-mono text-sm text-muted">
                  {s.trackingNumber}
                </bdi>
              </div>
              <StatusBadge status={s.status} />
              <ChevronLeft size={17} aria-hidden="true" className="text-muted" />
            </Link>
          ))}
        </Card>
        <div className="grid gap-5">
          <Card>
            <h3 className="mb-4 text-[17px] font-bold text-navy-900">توزيع الشحنات حسب الحالة</h3>
            <StatusChart counts={stats.byStatus} linkToShipments />
          </Card>
        </div>
      </div>
    </>
  );
}

export function DashboardPage(): JSX.Element {
  const [{ overview }, change] = useListState({ overview: false });
  const user = useAuthStore((s) => s.user);
  if (!user) return <></>;
  if (user.role === 'customer') return <Navigate to="/requests" replace />;
  if (user.role === 'line_driver')
    return (
      <div className="grid min-w-0 gap-5">
        <PageHeading role={user.role} />
        <DriverTripsPage overview />
      </div>
    );
  return (
    <div className="flex flex-col gap-5">
      {user.role === 'system_admin' ? (
        <PageHeading role={user.role} />
      ) : (
        <BranchHeading role={user.role} id={user.branchId} />
      )}
      {user.role !== 'branch_staff' && (
        <ViewSwitch
          label="عرض لوحة الإدارة"
          value={overview ? 'stats' : 'tasks'}
          options={[
            { value: 'tasks', label: 'المهام والتنبيهات' },
            { value: 'stats', label: 'مؤشرات الشحن' },
          ]}
          onChange={(value) => change({ overview: value === 'stats' })}
        />
      )}
      {user.role !== 'branch_staff' && overview ? (
        <ShipmentOverview />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)]">
          <TaskCenter key={user.id} role={user.role} />
          <Shortcuts role={user.role} />
        </div>
      )}
    </div>
  );
}

function BranchHeading({
  role,
  id,
}: {
  role: 'branch_manager' | 'branch_staff';
  id: string | null;
}): JSX.Element {
  const { branches } = useBranches();
  return <PageHeading role={role} branch={branches.find((b) => b.id === id)?.name} />;
}
