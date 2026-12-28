import { useListState } from '../../hooks/useListState';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { ViewSwitch } from '@/presentation/components/ui/ViewSwitch';
import { Ledger } from './Ledger';
import { ActivityLog } from './ActivityLog';
import { CollectionsTable } from './CollectionsTable';
import { Banknote, Boxes, HandCoins, Scale } from 'lucide-react';
import type { JSX } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { reportRepository } from '@/app/container';
import type { BranchDailyReport } from '@/domain/entities/BranchDailyReport';
import { StatusChart } from '@/presentation/components/ui/StatusChart';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { EmptyState } from '@/presentation/components/ui/EmptyState';
import { ErrorState } from '@/presentation/components/ui/ErrorState';
import { Input } from '@/presentation/components/ui/Input';
import { PrintButton } from '@/presentation/components/ui/PrintButton';
import { Select } from '@/presentation/components/ui/Select';
import { Spinner } from '@/presentation/components/ui/Spinner';
import { StatCard } from '@/presentation/components/ui/StatCard';
import { useBranchList } from '@/presentation/features/admin/hooks';
import { useAuthStore } from '@/presentation/stores/authStore';

type Section = 'summary' | 'collections' | 'ledger' | 'activity';
type Loaded = { report: BranchDailyReport } | { error: string } | null;

const damascusDate = (offset: number) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Damascus' }).format(
    new Date(Date.now() + offset * 86400000),
  );
const number = new Intl.NumberFormat('en-US');

const reviewSchema = z.object({
  view: z.literal('pending'),
  branchId: z.uuid(),
  date: z.iso.date(),
});
type Review = z.infer<typeof reviewSchema>;

type ReportFilters = { date: string; period: number; branchId: string; section: Section };
export function BranchReportRoute() {
  const { state } = useLocation();
  const [saved, remember] = useListState<Partial<ReportFilters>>({});
  const [params] = useSearchParams();
  const review = reviewSchema.safeParse(Object.fromEntries(params));
  return (
    <>
      {state?.dashboard && (
        <Link
          className="no-print inline-flex min-h-11 items-center font-bold text-navy-700 hover:underline"
          to="/dashboard"
          state={{ list: state.taskFilters }}
        >
          العودة إلى الرئيسية
        </Link>
      )}
      <BranchDailyReportPage
        key={params.toString()}
        saved={saved}
        remember={remember}
        review={review.success ? review.data : undefined}
      />
    </>
  );
}

export function BranchDailyReportPage({
  review,
  saved,
  remember,
}: {
  review?: Review;
  saved?: Partial<ReportFilters>;
  remember?: (patch: Partial<ReportFilters>) => void;
}): JSX.Element {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'system_admin';
  const task = isAdmin ? review : undefined;
  const branches = useBranchList();
  const [section, setSection] = useState<Section>(
    saved?.section ?? (task ? 'collections' : 'summary'),
  );
  const [date, setDate] = useState(saved?.date ?? task?.date ?? '');
  const [period, setPeriod] = useState(saved?.period ?? 1);
  const end = date || damascusDate(0);
  const fromDate =
    period === 1
      ? undefined
      : new Date(Date.parse(end) - (period - 1) * 86400000).toISOString().slice(0, 10);
  const [branchId, setBranchId] = useState(
    isAdmin ? (saved?.branchId ?? task?.branchId ?? '') : '',
  );
  const [result, setResult] = useState<Loaded>(null);
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => {
    setResult(null);
    setVersion((v) => v + 1);
  }, []);

  const needsBranch = isAdmin && !branchId;

  useEffect(() => {
    if (needsBranch) return;
    let cancelled = false;
    reportRepository
      .branchDaily({
        date: period === 1 ? date || undefined : end,
        fromDate,
        branchId: branchId || undefined,
      })
      .then((report) => {
        if (!cancelled) setResult({ report });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setResult({ error: e instanceof Error ? e.message : 'تعذّر تحميل التقرير' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [date, end, fromDate, period, branchId, needsBranch, version]);

  const changeDate = (value: string): void => {
    if (value === date) return;
    setResult(null);
    setDate(value);
    remember?.({ date: value });
  };
  const changeBranch = (value: string): void => {
    if (value === branchId) return;
    setResult(null);
    setBranchId(value);
    remember?.({ branchId: value });
  };

  const report = result && 'report' in result ? result.report : null;

  const showLedger = !!report?.ledger && (isAdmin || role === 'branch_manager');
  const sections: { value: Section; label: string }[] = [
    { value: 'summary', label: 'الملخص' },
    { value: 'collections', label: 'التحصيل والتسويات' },
  ];
  if (showLedger) sections.push({ value: 'ledger', label: 'العهدة والمصروفات' });
  sections.push({ value: 'activity', label: 'سجل العمليات' });
  const current = sections.some((s) => s.value === section) ? section : 'summary';
  const panel = (name: Section) =>
    current === name ? 'grid min-w-0 gap-3' : 'hidden print:grid print:gap-3';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-extrabold text-navy-900">
          {period === 1 ? 'تقرير الفرع اليومي' : 'تقرير الفرع خلال الفترة'}
        </h2>
        {report && (
          <div className="no-print flex gap-2">
            <Button variant="secondary" onClick={retry}>
              تحديث
            </Button>
            <PrintButton />
          </div>
        )}
      </div>
      <Card className="no-print">
        <div className="flex flex-wrap items-end gap-3 [&>div]:min-w-44 [&>div]:flex-1">
          <Input
            label={period === 1 ? 'التاريخ (الافتراضي اليوم)' : 'حتى تاريخ'}
            type="date"
            dir="ltr"
            className="text-start"
            value={date || damascusDate(0)}
            onChange={(e) => changeDate(e.target.value)}
          />
          <Select
            label="الفترة"
            value={period}
            onChange={(e) => {
              setResult(null);
              setPeriod(Number(e.target.value));
              remember?.({ period: Number(e.target.value) });
            }}
          >
            <option value={1}>يوم واحد</option>
            <option value={7}>7 أيام</option>
            <option value={30}>30 يوماً</option>
          </Select>
          {isAdmin && (
            <Select label="الفرع" value={branchId} onChange={(e) => changeBranch(e.target.value)}>
              <option value="">اختر...</option>
              {branches.items.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
          <div className="flex gap-2">
            <Button
              variant={end === damascusDate(-1) ? 'primary' : 'secondary'}
              onClick={() => changeDate(damascusDate(-1))}
            >
              أمس
            </Button>
            <Button
              variant={end === damascusDate(0) ? 'primary' : 'secondary'}
              onClick={() => changeDate('')}
            >
              اليوم
            </Button>
          </div>
        </div>
      </Card>

      {isAdmin && branches.error && (
        <ErrorState message={branches.error} onRetry={branches.refresh} />
      )}
      {needsBranch && !branches.error && (
        <Card>
          <EmptyState
            title={
              branches.loading || branches.items.length
                ? 'اختر فرعًا لعرض تقريره'
                : 'أضف فرعًا أولاً لعرض تقاريره'
            }
          />
        </Card>
      )}
      {!needsBranch && result === null && <Spinner />}
      {result && 'error' in result && <ErrorState message={result.error} onRetry={retry} />}
      {report && (
        <>
          <p className="text-muted">
            <strong className="text-navy-900">{report.branchName}</strong> ·{' '}
            {report.fromDate && report.fromDate !== report.date && (
              <>
                من <bdi>{report.fromDate}</bdi> إلى{' '}
              </>
            )}
            <span dir="ltr">{report.date}</span> · توقيت دمشق · المبالغ بالليرة السورية
          </p>
          <ViewSwitch
            label="أقسام التقرير"
            value={current}
            options={sections}
            onChange={(section) => {
              setSection(section);
              remember?.({ section });
            }}
          />
          <div className={panel('summary')}>
            {report.shipmentsCount === 0 && report.collectedCod === 0 ? (
              <Card>
                <EmptyState
                  title={
                    period === 1
                      ? 'لا توجد شحنات في هذا اليوم'
                      : 'لا توجد شحنات منشأة أو تحصيلات خلال الفترة'
                  }
                />
              </Card>
            ) : (
              <>
                <h3 className="font-bold text-navy-900">الشحنات المنشأة في الفرع</h3>
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 print:grid-cols-2">
                  <StatCard
                    label="عدد الشحنات"
                    value={number.format(report.shipmentsCount)}
                    icon={<Boxes />}
                  />
                  <StatCard
                    label="الوزن (كغ)"
                    value={number.format(report.totalWeightKg)}
                    icon={<Scale />}
                    accent="gold"
                  />
                  <StatCard
                    label="الأجور"
                    value={number.format(report.totalPrice)}
                    icon={<Banknote />}
                    accent="success"
                  />
                  <StatCard
                    label="المطلوب عند التسليم"
                    value={number.format(report.totalCod)}
                    icon={<HandCoins />}
                    accent="warning"
                  />
                </div>
                <div className="grid min-w-0 gap-4 lg:grid-cols-2 print:grid-cols-1">
                  <Card>
                    <h3 className="mb-3 text-lg font-bold text-navy-900">
                      التحصيل عند التسليم (COD)
                    </h3>
                    <p className="mb-3 text-sm text-muted">
                      مبالغ استلمها الفرع خلال الفترة المحددة، وقد تشمل شحنات أُنشئت في أيام سابقة.
                    </p>
                    <dl>
                      {(
                        [
                          ['المبلغ المحصّل', report.collectedCod],
                          ['المبلغ المُسوّى', report.settledCod],
                          ['المتبقي للتسوية', report.pendingCod],
                        ] as const
                      ).map(([label, value]) => (
                        <div
                          key={label}
                          className="flex items-center justify-between border-t border-line py-3"
                        >
                          <dt>{label}</dt>
                          <dd className="text-lg font-extrabold text-navy-900">
                            {number.format(value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </Card>
                  <Card>
                    <h3 className="mb-3 text-lg font-bold text-navy-900">حالات الشحنات المنشأة</h3>
                    {report.shipmentsCount ? (
                      <StatusChart counts={report.byStatus} />
                    ) : (
                      <p className="text-muted">لم تُنشأ شحنات في الفترة المحددة.</p>
                    )}
                  </Card>
                </div>
              </>
            )}
          </div>
          <div className={panel('collections')}>
            {report.collections?.length ? (
              <CollectionsTable
                pendingOnly={
                  !!task && task.branchId === branchId && task.date === date && period === 1
                }
                rows={report.collections}
                canSettle={isAdmin}
                onSaved={retry}
              />
            ) : (
              <Card className="no-print">
                <EmptyState title="لا توجد تحصيلات خلال هذه الفترة" />
              </Card>
            )}
          </div>
          {showLedger && (
            <div className={panel('ledger')}>
              <Ledger report={report} today={damascusDate(0)} reload={retry} />
            </div>
          )}
          {current === 'activity' &&
            (report.activity?.length ? (
              <ActivityLog rows={report.activity} />
            ) : (
              <Card className="no-print">
                <EmptyState title="لا توجد عمليات خلال هذه الفترة" />
              </Card>
            ))}
          <p className="no-print text-sm text-muted">
            تشمل الطباعة الملخص وكل التحصيلات{showLedger ? ' والعهدة والمصروفات' : ''} للفترة
            المحددة. سجل العمليات للعرض فقط.
          </p>
        </>
      )}
    </div>
  );
}
