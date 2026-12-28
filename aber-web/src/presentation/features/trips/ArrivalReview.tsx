import { Link } from 'react-router-dom';
import { PackageCheck } from 'lucide-react';
import type { Trip } from '@/domain/entities/Trip';

export type ParcelGroup = 'scan' | 'custody' | 'accepted' | 'issues';
type Props = {
  trip: Trip;
  destination: boolean;
  driver: boolean;
  manager: boolean;
  ready: boolean;
  counts: Record<ParcelGroup, number>;
  show: (group: ParcelGroup) => void;
  deliverable: boolean;
  blockedScans: number;
};
export function ArrivalReview({
  trip,
  destination,
  driver,
  manager,
  ready,
  counts,
  show,
  deliverable,
  blockedScans,
}: Props) {
  const { scan, custody, issues } = counts;
  const complete = !scan && !custody && !issues && trip.custodyComplete;
  function nextStep() {
    if (destination && custody) return 'طابق كل طرد مع بوليصته قبل تأكيد استلام العهدة من السائق.';
    if (trip.dispatchAlert) return 'المسح متوقف حتى تعالج الإدارة بلاغ الرحلة.';
    if (scan && blockedScans === scan)
      return 'عالج بلاغات الطرود المتبقية مع الفرع والإدارة قبل متابعة المسح.';
    if (scan && ready && (driver || manager) && !trip.custodyComplete)
      return 'امسح بوليصة كل طرد عند التفريغ. إذا كان عليه بلاغ، انتظر معالجته قبل المسح.';
    if (issues) return 'راجع الشحنات التي عليها بلاغ مع الفرع والإدارة قبل إنهاء المطابقة.';
    if (scan) return 'بانتظار مسح الطرود عند التفريغ من السائق أو الإدارة.';
    if (custody) return 'بانتظار تأكيد فرع الوجهة استلام الطرود بعد مطابقتها.';
    if (!complete) return 'راجع مطابقة البيان مع الإدارة قبل إتمام العهدة.';
    if (driver) return 'اكتمل تسليم العهدة. يمكنك متابعة رحلاتك دون انتظار الإغلاق الإداري.';
    if (manager) return 'اكتملت المطابقة. راجع البيان ثم أغلق الرحلة.';
    return 'اكتمل استلام فرع الوجهة للعهدة.';
  }
  const groups = [
    ['scan', 'باقي التفريغ', 'text-warning-ink'],
    ['custody', 'بانتظار العهدة', 'text-navy-700'],
    ['accepted', 'استلمها الفرع', 'text-success'],
    ['issues', 'مشكلات الشحن', 'text-danger'],
  ] as const;
  return (
    <section
      aria-label="التفريغ واستلام العهدة"
      className="no-print grid gap-3 rounded-lg bg-tint p-3 text-navy-900"
    >
      <h3 className="flex items-center gap-2 font-bold">
        <PackageCheck size={19} />
        التفريغ واستلام العهدة
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {groups.map(([key, title, tone]) => (
          <button
            type="button"
            key={key}
            aria-label={title + ' ' + counts[key]}
            disabled={!counts[key]}
            onClick={() => show(key)}
            className={
              'flex min-h-14 flex-col items-center justify-center gap-0 sm:flex-row sm:justify-between sm:gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-start text-sm font-bold transition-colors enabled:hover:border-navy-700 disabled:bg-transparent disabled:text-muted ' +
              tone
            }
          >
            {title}
            <bdi className="text-lg tabular-nums">{counts[key]}</bdi>
          </button>
        ))}
      </div>
      {blockedScans > 0 && (
        <p className="text-xs text-muted">
          طرود ضمن باقي التفريغ تحتاج معالجة بلاغ · {blockedScans}
        </p>
      )}
      <p role="status" className="text-sm leading-6">
        {nextStep()}
      </p>
      {driver && complete && (
        <Link className="py-2 font-bold underline" to="/driver/trips">
          رحلاتي
        </Link>
      )}
      {destination && deliverable && (
        <Link className="py-2 text-sm font-bold underline" to="/branch/shipments?direction=ready">
          شحنات الفرع الجاهزة للتسليم
        </Link>
      )}
    </section>
  );
}
