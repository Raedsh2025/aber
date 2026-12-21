import { useEffect, useState } from 'react';
import { Bell, ChevronLeft, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { reportRepository } from '@/app/container';
import type { Task } from '@/domain/repositories/ReportRepository';
import type { Role } from '@/domain/entities/User';
import { Card } from '@/presentation/components/ui/Card';

const titles: Record<string, string> = {
  approval: 'مراجعة طلب شركة',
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
          setItems(rows);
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
  return (
    <Card className="no-print">
      <div className="flex items-center gap-3">
        <Bell size={20} aria-hidden="true" className="text-navy-700" />
        <h2 className="font-bold text-navy-900">مهام تنتظر إجراءك</h2>
        <span role="status" className="text-sm text-muted">
          {state === 'error'
            ? 'تعذّر تحديث المهام'
            : state === 'loading'
              ? 'جارٍ التحديث…'
              : items.length || 'لا توجد مهام معلّقة'}
        </span>
        <button
          type="button"
          className="ms-auto flex items-center gap-2 rounded-md p-2 text-sm font-bold text-navy-700 hover:bg-tint"
          onClick={() => {
            setState('loading');
            setVersion((v) => v + 1);
          }}
        >
          <RefreshCw size={16} />
          تحديث المهام
        </button>
      </div>
      {state === 'ok' && items.length > 0 && (
        <div className="mt-2 grid gap-2 lg:grid-cols-3">
          {items.slice(0, expanded ? items.length : 3).map(({ kind, ref, label }) => {
            const shipment = ['issue', 'assign', 'handover', 'deliver'].includes(kind);
            const url = shipment
              ? '/branch/shipments/' + encodeURIComponent(ref)
              : kind === 'approval'
                ? '/system/companies'
                : (role === 'line_driver' ? '/driver/trips/' : '/admin/trips/') +
                  encodeURIComponent(ref);
            return (
              <Link
                key={kind + ref}
                to={url}
                className="flex items-center justify-between gap-2 rounded-lg border border-line p-3 hover:bg-tint"
              >
                <div>
                  <strong
                    className={['alert', 'issue'].includes(kind) ? 'text-danger' : 'text-navy-900'}
                  >
                    {titles[kind]}
                  </strong>{' '}
                  {shipment && <bdi className="text-sm">{ref}</bdi>}
                  <div className="text-sm text-muted">{label}</div>
                </div>
                <ChevronLeft size={17} aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      )}
      {state === 'ok' && items.length > 3 && (
        <button
          className="mt-2 p-1 text-sm font-bold text-navy-700"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'عرض أقل' : 'عرض كل المهام (' + items.length + ')'}
        </button>
      )}
    </Card>
  );
}
