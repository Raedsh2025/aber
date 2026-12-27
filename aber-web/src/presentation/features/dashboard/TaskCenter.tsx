import { dateTimeFormatter } from '../trips/tripFormat';
import { useListState } from '../../hooks/useListState';
import { useEffect, useState } from 'react';
import {
  Banknote,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Package,
  Truck,
  ChevronLeft,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { reportRepository } from '@/app/container';
import type { Task } from '@/domain/repositories/ReportRepository';
import type { Role } from '@/domain/entities/User';
import { Card } from '@/presentation/components/ui/Card';

const titles: Record<string, string> = {
  request: 'مراجعة طلب شحن',
  complaint: 'الرد على شكوى',
  load: 'تأكيد تحميل الشحنة',
  accept: 'قبول التكليف',
  ready: 'تأكيد الجاهزية',
  take_custody: 'تأكيد تسلم العهدة',
  close: 'مراجعة الرحلة وإغلاقها',
  settlement: 'مراجعة التحصيلات المعلّقة',
  scheduled: 'بدء التحميل',
  loading: 'متابعة التحميل',
  in_transit: 'متابعة الرحلة',
  arrived: 'مطابقة الوصول',
  alert: 'معالجة بلاغ الرحلة',
  resources: 'استكمال طاقم الرحلة',
  issue: 'معالجة مشكلة',
  assign: 'إسناد إلى رحلة',
  handover: 'استلام العهدة',
  deliver: 'تسليم للمستلم',
};

const priority = [
  'alert',
  'issue',
  'complaint',
  'handover',
  'load',
  'close',
  'settlement',
  'deliver',
  'request',
  'assign',
  'resources',
];
function rank(kind: string) {
  const index = priority.indexOf(kind);
  return index < 0 ? priority.length : index;
}
const categories = {
  urgent: 'البلاغات والمشكلات والشكاوى',
  requests: 'طلبات الشحن',
  shipments: 'الشحنات',
  trips: 'الرحلات',
  finance: 'التسويات',
};
type Category = keyof typeof categories;
function category(kind: string): Category {
  if (['complaint', 'alert', 'issue'].includes(kind)) return 'urgent';
  if (kind === 'request') return 'requests';
  if (kind === 'settlement') return 'finance';
  if (['assign', 'load', 'handover', 'deliver'].includes(kind)) return 'shipments';
  return 'trips';
}

function TaskRow({ item, role }: { item: Task; role: Role }) {
  const { kind, ref, label } = item;
  const request = kind === 'request' || kind === 'complaint';
  const shipment = ['issue', 'assign', 'load', 'handover', 'deliver'].includes(kind);
  const urgent = category(kind) === 'urgent';
  const settlement = kind === 'settlement' && role === 'system_admin' ? item.date : undefined;
  const Icon = settlement
    ? Banknote
    : urgent
      ? CircleAlert
      : request
        ? ClipboardList
        : shipment
          ? Package
          : Truck;
  const path = request
    ? '/requests?request='
    : shipment
      ? '/branch/shipments/'
      : role === 'line_driver'
        ? '/driver/trips/'
        : role === 'system_admin'
          ? '/admin/trips/'
          : '/branch/trips/';
  return (
    <Link
      to={
        settlement
          ? '/branch/report?' +
            new URLSearchParams({ branchId: ref, date: settlement, view: 'pending' }).toString()
          : path + encodeURIComponent(ref)
      }
      state={{ dashboard: true }}
      className="dashboard-row flex min-h-[72px] items-center gap-3 border-b border-line/70 px-4 py-3 last:border-0 hover:bg-tint sm:px-5"
    >
      <span
        className={
          'grid size-10 shrink-0 place-items-center rounded-full ' +
          (urgent ? 'bg-danger/10 text-danger' : 'bg-gold-100 text-navy-700')
        }
      >
        <Icon size={19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-3">
          <strong className={urgent ? 'text-danger' : 'text-navy-900'}>
            {titles[kind] ?? 'مراجعة الرحلة'}
          </strong>
          {shipment && (
            <bdi dir="ltr" className="font-mono text-sm text-muted">
              {ref}
            </bdi>
          )}
        </span>
        <span className="block text-sm text-muted wrap-anywhere">
          {label}
          {item.since && (
            <time dateTime={item.since} className="block text-xs">
              منذ {dateTimeFormatter.format(new Date(item.since))}
            </time>
          )}
          {settlement && (
            <bdi dir="ltr" className="ms-2 inline-block whitespace-nowrap">
              {item.date}
            </bdi>
          )}
        </span>
      </span>
      <ChevronLeft size={17} aria-hidden="true" className="shrink-0 text-muted" />
    </Link>
  );
}

export function TaskCenter({ role }: { role: Role }) {
  const [items, setItems] = useState<Task[]>([]);
  const [{ filter, expanded }, change] = useListState({ filter: '', expanded: false });
  const [state, setState] = useState<'loading' | 'error' | 'ok'>('loading');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const rows = await reportRepository.tasks();
        if (active) {
          setItems([...rows].sort((a, b) => rank(a.kind) - rank(b.kind)));
          setState('ok');
        }
      } catch {
        if (active) setState('error');
      }
    };
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) setVersion((v) => v + 1);
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [version]);
  const limit = 4;
  const counts = new Map<Category, number>();
  for (const task of items) {
    const key = category(task.kind);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const visible = filter ? items.filter((task) => category(task.kind) === filter) : items;
  return (
    <Card flush className="no-print min-w-0">
      <div className="flex min-h-16 flex-wrap items-center gap-2 border-b border-line px-4 sm:px-5">
        <h2 className="text-lg font-bold text-navy-900">مهام تنتظر إجراءك</h2>
        {state === 'ok' && (
          <span className="rounded-md bg-tint px-2 text-sm font-bold text-navy-700">
            {items.length}
          </span>
        )}
        <button
          type="button"
          aria-label="تحديث المهام"
          disabled={state === 'loading'}
          className="ms-auto flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm font-bold text-navy-700 hover:bg-tint"
          onClick={() => {
            setState('loading');
            setVersion((v) => v + 1);
          }}
        >
          <RefreshCw size={16} className={state === 'loading' ? 'animate-spin' : ''} />
          <span className="max-sm:sr-only">تحديث المهام</span>
        </button>
      </div>
      {state !== 'ok' || !items.length ? (
        <div
          role="status"
          className="grid min-h-36 place-content-center justify-items-center gap-3 p-5 text-center font-semibold text-muted lg:min-h-72"
        >
          {state === 'error' ? (
            'تعذّر تحديث المهام. أعد المحاولة من زر التحديث.'
          ) : state === 'loading' ? (
            'جارٍ التحديث…'
          ) : (
            <>
              <CircleCheck size={34} className="text-success" />
              لا توجد مهام معلّقة
            </>
          )}
        </div>
      ) : (
        <>
          {(counts.size > 1 || filter) && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-tint px-4 py-2">
              <label htmlFor="task-filter" className="text-sm font-bold text-navy-700">
                نوع المهمة
              </label>
              <select
                id="task-filter"
                value={filter}
                onChange={(e) => {
                  change({ filter: e.target.value, expanded: false });
                }}
                className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 text-sm text-navy-900"
              >
                <option value="">كل المهام ({items.length})</option>
                {(Object.keys(categories) as Category[])
                  .filter((k) => counts.has(k) || k === filter)
                  .map((k) => (
                    <option key={k} value={k}>
                      {categories[k]} ({counts.get(k) ?? 0})
                    </option>
                  ))}
              </select>
            </div>
          )}
          {!visible.length && (
            <div className="p-5 text-center" role="status">
              اكتملت مهام هذا النوع.{' '}
              <button
                className="min-h-11 font-bold text-navy-700 underline"
                onClick={() => change({ filter: '', expanded: false })}
              >
                عرض بقية المهام
              </button>
            </div>
          )}
          {visible.slice(0, expanded ? visible.length : limit).map((item) => (
            <TaskRow key={[item.kind, item.ref, item.date].join(':')} item={item} role={role} />
          ))}
          {visible.length > limit && (
            <button
              className="min-h-12 w-full text-sm font-bold text-navy-700 hover:bg-tint"
              aria-expanded={expanded}
              onClick={() => change({ expanded: !expanded })}
            >
              {expanded ? 'عرض أقل' : 'عرض كل المهام (' + visible.length + ')'}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
