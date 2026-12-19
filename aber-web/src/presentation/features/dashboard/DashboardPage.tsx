import { Banknote, Building2, ChartNoAxesColumn, CheckCircle2, PackagePlus, Package, Truck, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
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
  const isSystemAdmin = user.role === 'system_admin';

  return (
    <section className="bg-brand animate-rise relative overflow-hidden rounded-xl p-6 text-white shadow-lift sm:p-8">
      <span
        aria-hidden="true"
        className="animate-float absolute -top-16 -end-12 h-52 w-52 rounded-full border-[22px] border-gold-500/25"
      />
      <p className="text-gold-100/80">{ROLE_LABEL[user.role]}</p>
      <h2 className="mt-1 text-[26px] font-extrabold">مرحبًا {user.fullName}</h2>
      <p className="mt-2 max-w-lg text-white/80">
        {isSystemAdmin
          ? 'من هنا يمكنك متابعة شركات المنصة ومراجعة طلبات الاعتماد والاطلاع على مؤشرات الأداء.'
          : 'نظرة سريعة على نشاط الشحنات. كل ما تحتاجه لإدارة عملك اليومي في مكان واحد.'}
      </p>
      {showNewShipment && (
        <Link
          to="/branch/shipments/new"
          className="relative mt-5 inline-flex h-11 items-center gap-2 rounded-md bg-gold-500 px-5 font-bold text-navy-900 transition hover:brightness-110 active:scale-[0.98]"
        >
          <PackagePlus size={18} aria-hidden="true" />
          شحنة جديدة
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="إجمالي الشحنات"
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
      <Card>
        <h3 className="mb-4 text-[17px] font-bold text-navy-900">توزيع الشحنات حسب الحالة</h3>
        <StatusChart counts={stats.byStatus} />
      </Card>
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
    statsRepository.platform()
      .then((value) => { if (!cancelled) setStats(value); })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'تعذّر تحميل بيانات المنصة');
      });
    return () => { cancelled = true; };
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="الشركات" value={numberFormatter.format(companyCount)} icon={<Building2 />} />
        <StatCard label="بانتظار الاعتماد" value={numberFormatter.format(pendingCompanies)} icon={<Building2 />} accent="warning" />
        <StatCard label="المستخدمون" value={numberFormatter.format(stats.users)} icon={<Users />} accent="gold" />
        <StatCard label="الشحنات" value={numberFormatter.format(stats.shipmentsTotal)} icon={<Package />} />
      </div>
      {pendingCompanies > 0 && (
        <Link
          to="/system/companies"
          className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500"
        >
          <Card variant="highlight" interactive className="flex flex-wrap items-center justify-between gap-3">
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
          <Link to="/system/companies" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500">
            <Card interactive className="flex h-full items-center gap-4">
              <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"><Building2 /></span>
              <div><p className="text-[17px] font-bold text-navy-900">إدارة الشركات</p><p className="text-muted">إضافة الشركات وإنشاء حسابات مديريها ومراجعة حالاتها.</p></div>
            </Card>
          </Link>
          <Link to="/system/users" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500">
            <Card interactive className="flex h-full items-center gap-4">
              <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"><Users /></span>
              <div><p className="text-[17px] font-bold text-navy-900">إدارة المستخدمين</p><p className="text-muted">استعراض حسابات المستخدمين والبحث عنها وتفعيلها أو تعطيلها.</p></div>
            </Card>
          </Link>
          <Link to="/system/stats" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-gold-500">
            <Card interactive className="flex h-full items-center gap-4">
              <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold-500/15 text-gold-500"><ChartNoAxesColumn /></span>
              <div><p className="text-[17px] font-bold text-navy-900">إحصاءات المنصة</p><p className="text-muted">تفاصيل الشركات والمستخدمين والرحلات والشحنات والتحصيلات.</p></div>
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
