import {
  ChevronLeft,
  Banknote,
  Building2,
  ChartNoAxesColumn,
  CheckCircle2,
  PackagePlus,
  Package,
  Truck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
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
import { statsRepository } from '@/app/container';
import type { PlatformStats } from '@/domain/entities/PlatformStats';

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

function SystemAdminOverview(): JSX.Element {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => {
    setStats(null);
    setError(null);
    setVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    statsRepository
      .platform()
      .then((value) => {
        if (!cancelled) setStats(value);
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(reason instanceof Error ? reason.message : 'تعذّر تحميل بيانات المنصة');
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!stats) return <Spinner />;

  const companyCount = Object.values(stats.companies).reduce((sum, value) => sum + value, 0);
  const pendingCompanies = stats.companies.pending ?? 0;

  return (
    <>
      <div>
        <h3 className="text-lg font-bold text-navy-900">ملخص المنصة</h3>
        <p className="mt-1 text-sm text-muted">أهم الأرقام التي تساعدك على متابعة نشاط المنصة.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="الشركات"
          value={numberFormatter.format(companyCount)}
          icon={<Building2 />}
        />
        <StatCard
          label="بانتظار الاعتماد"
          value={numberFormatter.format(pendingCompanies)}
          icon={<Building2 />}
          accent="warning"
        />
        <StatCard
          label="المستخدمون"
          value={numberFormatter.format(stats.users)}
          icon={<Users />}
          accent="gold"
        />
        <StatCard
          label="الشحنات"
          value={numberFormatter.format(stats.shipmentsTotal)}
          icon={<Package />}
        />
      </div>
      {pendingCompanies > 0 && (
        <Link
          to="/system/companies?status=pending"
          className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
        >
          <Card
            variant="highlight"
            interactive
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="font-bold text-navy-900">هناك شركات بانتظار الاعتماد</p>
              <p className="mt-1 text-sm text-muted">
                راجع بيانات الشركات الجديدة واعتمدها أو أوقفها من صفحة إدارة الشركات.
              </p>
            </div>
            <span className="rounded-full bg-gold-500/15 px-3 py-1 text-sm font-bold text-navy-900">
              {numberFormatter.format(pendingCompanies)} طلب
            </span>
          </Card>
        </Link>
      )}
      <div>
        <h3 className="mb-3 text-lg font-bold text-navy-900">الإجراءات والإدارة</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/system/companies"
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
          >
            <Card interactive className="flex h-full items-center gap-4">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"
              >
                <Building2 />
              </span>
              <div>
                <p className="text-[17px] font-bold text-navy-900">إدارة الشركات</p>
                <p className="text-muted">إضافة الشركات وإنشاء حسابات مديريها ومراجعة حالاتها.</p>
              </div>
            </Card>
          </Link>
          <Link
            to="/system/users"
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
          >
            <Card interactive className="flex h-full items-center gap-4">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"
              >
                <Users />
              </span>
              <div>
                <p className="text-[17px] font-bold text-navy-900">إدارة المستخدمين</p>
                <p className="text-muted">
                  استعراض حسابات المستخدمين والبحث عنها وتفعيلها أو تعطيلها.
                </p>
              </div>
            </Card>
          </Link>
          <Link
            to="/system/stats"
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
          >
            <Card interactive className="flex h-full items-center gap-4">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"
              >
                <ChartNoAxesColumn />
              </span>
              <div>
                <p className="text-[17px] font-bold text-navy-900">إحصاءات المنصة</p>
                <p className="text-muted">
                  تفاصيل الشركات والمستخدمين والرحلات والشحنات والتحصيلات.
                </p>
              </div>
            </Card>
          </Link>
        </div>
      </div>
    </>
  );
}

function DriverShortcut(): JSX.Element {
  return (
    <Link
      to="/driver/trips"
      className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
    >
      <Card variant="highlight" interactive className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"
        >
          <Truck />
        </span>
        <div>
          <p className="text-[17px] font-bold text-navy-900">رحلاتي</p>
          <p className="text-muted">عرض الرحلات المسندة إليك، ومسح التحميل والوصول.</p>
        </div>
      </Card>
    </Link>
  );
}

export function DashboardPage(): JSX.Element {
  const user = useAuthStore((s) => s.user);
  if (!user) return <></>;
  const hasShipments = user.role === 'branch_staff' || user.role === 'company_admin';

  return (
    <div className="flex flex-col gap-6">
      <Hero user={user} showNewShipment={hasShipments} />
      {user.role === 'system_admin' ? (
        <SystemAdminOverview />
      ) : user.role === 'line_driver' ? (
        <DriverShortcut />
      ) : hasShipments ? (
        <ShipmentOverview />
      ) : (
        <Card variant="highlight">
          <p className="text-muted">شاشات هذا الدور تُضاف في المراحل القادمة.</p>
        </Card>
      )}
    </div>
  );
}
