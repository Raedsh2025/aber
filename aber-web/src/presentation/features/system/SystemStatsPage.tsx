import { Banknote, Building2, Boxes, Route, Users } from 'lucide-react';
import type { JSX } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { statsRepository } from '@/app/container';
import type { PlatformStats } from '@/domain/entities/PlatformStats';
import { StatusChart } from '@/presentation/components/ui/StatusChart';
import { PrintButton } from '@/presentation/components/ui/PrintButton';
import { Button } from '@/presentation/components/ui/Button';
import { BarChart } from '@/presentation/components/ui/BarChart';
import { Card } from '@/presentation/components/ui/Card';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { StatCard } from '@/presentation/components/ui/StatCard';

type Loaded = { stats: PlatformStats } | { error: string } | null;

const number = new Intl.NumberFormat('en-US');

export function SystemStatsPage(): JSX.Element {
  const [result, setResult] = useState<Loaded>(null);
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => {
    setResult(null);
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    statsRepository
      .platform()
      .then((stats) => {
        if (!cancelled) setResult({ stats });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setResult({ error: e instanceof Error ? e.message : 'تعذّر تحميل الإحصاءات' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  if (result === null) return <Spinner />;
  if ('error' in result) return <ErrorState message={result.error} onRetry={retry} />;
  const { stats } = result;
  const companyCount = Object.values(stats.companies).reduce((a, b) => a + b, 0);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900">إحصاءات المنصة</h1>
        <div className="no-print flex gap-2">
          <Button onClick={retry} variant="secondary">
            تحديث
          </Button>
          <PrintButton />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="الشركات" value={number.format(companyCount)} icon={<Building2 />} />
        <StatCard
          label="شركات بانتظار الاعتماد"
          value={number.format(stats.companies.pending ?? 0)}
          icon={<Building2 />}
          accent="warning"
        />
        <StatCard
          label="المستخدمون"
          value={number.format(stats.users)}
          icon={<Users />}
          accent="gold"
        />
        <StatCard label="الرحلات" value={number.format(stats.trips)} icon={<Route />} />
        <StatCard
          label="الشحنات"
          value={number.format(stats.shipmentsTotal)}
          icon={<Boxes />}
          accent="gold"
        />
        <StatCard
          label="أجور الشحن (ل.س)"
          value={number.format(stats.totalRevenue)}
          icon={<Banknote />}
          accent="success"
        />
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.2fr_1fr] print:grid-cols-1">
        <Card className="min-w-0">
          <h3 className="mb-2 font-bold text-navy-900">الشحنات خلال آخر 14 يومًا</h3>
          {stats.shipmentsPerDay.every((d) => d.count === 0) ? (
            <p className="text-muted">لا توجد شحنات في هذه الفترة</p>
          ) : (
            <BarChart
              ariaLabel="عدد الشحنات يوميًا خلال آخر 14 يومًا"
              data={stats.shipmentsPerDay.map((d) => ({ label: d.day.slice(5), value: d.count }))}
            />
          )}
        </Card>
        <Card>
          <h3 className="mb-2 font-bold text-navy-900">الشحنات حسب الحالة</h3>
          {stats.shipmentsTotal === 0 ? (
            <p className="text-muted">لا توجد شحنات بعد</p>
          ) : (
            <StatusChart counts={stats.shipmentsByStatus} />
          )}
        </Card>
      </div>
      <Card className="grid items-center gap-3 sm:grid-cols-4">
        <h3 className="font-bold text-navy-900">
          التحصيل عند التسليم{' '}
          <span className="block text-sm font-normal text-muted">بالليرة السورية</span>
        </h3>
        {(
          [
            ['إجمالي المحصّل', stats.cod.collected],
            ['تمت تسويته', stats.cod.settled],
            ['قيد التسوية', stats.cod.pending],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="border-s-2 border-gold-500/60 ps-4">
            <p className="text-sm text-muted">{label}</p>
            <bdi dir="ltr" className="text-xl font-extrabold text-navy-900">
              {number.format(value)}
            </bdi>
          </div>
        ))}
      </Card>
    </div>
  );
}
