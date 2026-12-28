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
import { Link, useLocation } from 'react-router-dom';
import { reportRepository } from '@/app/container';
import type { Task } from '@/domain/repositories/ReportRepository';
import { isBranchRole, type Role } from '@/domain/entities/User';
import { Card } from '@/presentation/components/ui/Card';

const branchQueues = [
  ['', 'الكل'],
  ['request', 'استلام الطلبات'],
  ['assign', 'الإسناد'],
  ['load', 'التحميل'],
  ['handover', 'استلام العهدة'],
  ['deliver', 'التسليم'],
  ['issue', 'المشكلات'],
] as const;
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
const adminQueues = [
  ['', 'الكل'],
  ['alert', 'بلاغات الرحلات'],
  ['issue', 'مشكلات الشحن'],
  ['complaint', 'شكاوى العملاء'],
  ['trips', 'الرحلات'],
  ['finance', 'التسويات'],
  ['request', 'طلبات الشحن'],
  ['shipments', 'الشحنات'],
] as const;
const urgentKinds = ['alert', 'issue', 'complaint'];
function adminQueue(kind: string) {
  if (urgentKinds.includes(kind) || kind === 'request') return kind;
  if (kind === 'settlement') return 'finance';
  if (['assign', 'load', 'handover', 'deliver'].includes(kind)) return 'shipments';
  return 'trips';
}

function TaskRow({ item, role }: { item: Task; role: Role }) {
  const location = useLocation();
  const { kind, ref, label } = item;
  const request = kind === 'request' || kind === 'complaint';
  const shipment = ['issue', 'assign', 'load', 'handover', 'deliver'].includes(kind);
  const urgent = urgentKinds.includes(kind);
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
      state={{ dashboard: true, taskFilters: location.state?.list }}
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
  const [updated, setUpdated] = useState<Date>();
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const rows = await reportRepository.tasks();
        if (active) {
          setItems([...rows].sort((a, b) => rank(a.kind) - rank(b.kind)));
          setUpdated(new Date());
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
  const branch = isBranchRole(role);
  const queues = branch ? branchQueues : adminQueues;
  const counts = new Map<string, number>();
  const queueOf = (task: Task) => (branch ? task.kind : adminQueue(task.kind));
  for (const task of items) {
    const key = queueOf(task);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const visible = filter ? items.filter((task) => queueOf(task) === filter) : items;
  return (
    <Card flush className="no-print min-w-0">
      <div className="flex min-h-16 flex-wrap items-center gap-2 border-b border-line px-4 sm:px-5">
        <h2 className="text-lg font-bold text-navy-900">
          {branch ? 'مهام الفرع المعلّقة' : 'مهام تنتظر إجراءك'}
        </h2>
        {updated && (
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
      {updated && state === 'error' && (
        <p role="alert" className="bg-gold-100 px-4 py-2 text-sm font-bold text-navy-900">
          تعذّر التحديث. آخر بيانات متاحة من {dateTimeFormatter.format(updated)} بتوقيت دمشق.
        </p>
      )}
      {!updated || !items.length ? (
        <div
          role="status"
          className="grid min-h-36 place-content-center justify-items-center gap-3 p-5 text-center font-semibold text-muted lg:min-h-72"
        >
          {!updated && state === 'error' ? (
            'تعذّر تحديث المهام. أعد المحاولة من زر التحديث.'
          ) : !updated && state === 'loading' ? (
            'جارٍ التحديث…'
          ) : (
            <>
              <CircleCheck size={34} className="text-success" />
              {state === 'error' ? 'لم تكن هناك مهام عند آخر تحديث' : 'لا توجد مهام معلّقة'}
            </>
          )}
        </div>
      ) : (
        <>
          <div className="border-b border-line bg-tint/40 p-3">
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
              role="group"
              aria-label={branch ? 'مرحلة العمل' : 'نوع المهمة'}
            >
              {queues.map(([value, title]) => {
                const count = value ? (counts.get(value) ?? 0) : items.length;
                if ((!branch || value === 'issue') && !count && filter !== value) return null;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    className={
                      'flex min-h-11 items-center justify-between gap-1 rounded-lg border border-line bg-surface px-2 text-sm font-bold transition-colors hover:border-navy-700 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white ' +
                      (urgentKinds.includes(value) ? 'text-danger ' : 'text-navy-900 ') +
                      (branch && value === 'issue' ? 'col-span-full' : '')
                    }
                    onClick={() => change({ filter: value, expanded: false })}
                  >
                    {title}
                    <span className="rounded-md bg-current/10 px-2 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-5 text-muted">
              {branch
                ? 'تظهر المشكلات أولاً، ثم الأقدم انتظاراً ضمن كل نوع. تشمل القائمة مهام الأيام السابقة.'
                : 'تظهر البلاغات والمشكلات والشكاوى أولاً. تُجمع التسويات حسب الفرع واليوم.'}
            </p>
          </div>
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
          <div key={filter} className="motion-safe:animate-rise">
            {visible.slice(0, expanded ? visible.length : limit).map((item) => (
              <TaskRow key={[item.kind, item.ref, item.date].join(':')} item={item} role={role} />
            ))}
          </div>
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
