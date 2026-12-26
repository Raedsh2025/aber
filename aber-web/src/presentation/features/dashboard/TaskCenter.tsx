import { useEffect, useState } from 'react';
import {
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
  ready: 'تأكيد الجاهزية أو العهدة',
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
  'deliver',
  'request',
  'assign',
  'resources',
];
function rank(kind: string) {
  const index = priority.indexOf(kind);
  return index < 0 ? priority.length : index;
}
function TaskRow({ item, role }: { item: Task; role: Role }) {
  const { kind, ref, label } = item;
  const request = kind === 'request' || kind === 'complaint';
  const shipment = ['issue', 'assign', 'load', 'handover', 'deliver'].includes(kind);
  const urgent = ['alert', 'issue', 'complaint'].includes(kind);
  const Icon = urgent ? CircleAlert : request ? ClipboardList : shipment ? Package : Truck;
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
      to={path + encodeURIComponent(ref)}
      state={{ dashboard: true }}
      className="flex min-h-[72px] items-center gap-3 border-b border-line/70 px-4 py-3 last:border-0 hover:bg-tint sm:px-5"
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
        <span className="block text-sm text-muted wrap-anywhere">{label}</span>
      </span>
      <ChevronLeft size={17} aria-hidden="true" className="shrink-0 text-muted" />
    </Link>
  );
}

export function TaskCenter({ role }: { role: Role }) {
  const [items, setItems] = useState<Task[]>([]);
  const [expanded, setExpanded] = useState(false);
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
          {items.slice(0, expanded ? items.length : limit).map((item) => (
            <TaskRow key={item.kind + item.ref} item={item} role={role} />
          ))}
          {items.length > limit && (
            <button
              className="min-h-12 w-full text-sm font-bold text-navy-700 hover:bg-tint"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'عرض أقل' : 'عرض كل المهام (' + items.length + ')'}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
