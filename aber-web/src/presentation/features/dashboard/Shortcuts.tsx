import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import {
  Banknote,
  ClipboardList,
  ChartColumn,
  PackagePlus,
  Route,
  Users,
  Truck,
  PackageCheck,
  ChevronLeft,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/domain/entities/User';
import { Card } from '../../components/ui/Card';

type Office = Exclude<Role, 'customer' | 'line_driver'>;
type Action = [string, string, string, LucideIcon];
const newParcel: Action = [
  'شحنة جديدة',
  'إصدار بوليصة مباشرة',
  '/branch/shipments/new',
  PackagePlus,
];
const report: Action = ['التقرير اليومي', 'المقبوضات والمصروفات', '/branch/report', Banknote];
const requests: Action = [
  'طلبات العملاء',
  'مراجعة الوزن وإصدار البوليصة',
  '/requests?view=pending',
  ClipboardList,
];
const trips: Action = ['رحلات الفرع', 'متابعة التحميل والوصول', '/branch/trips', Truck];
const actions: Record<Office, { heading: string; primary: Action; links: Action[] }> = {
  system_admin: {
    heading: 'متابعة العمليات',
    primary: ['إدارة الرحلات', '', '/admin/trips', Route],
    links: [
      ['إحصاءات الشركة', 'أداء الفروع وحركة الشحن', '/system/stats', ChartColumn],
      ['تقارير الفروع', 'التحصيل والتسويات', '/branch/report', Banknote],
      ['طلبات العملاء', 'الطلبات والشكاوى', '/requests', ClipboardList],
      newParcel,
    ],
  },
  branch_manager: {
    heading: 'إدارة الفرع',
    primary: report,
    links: [
      ['فريق الفرع', 'إدارة حسابات الموظفين', '/branch/team', Users],
      trips,
      requests,
      newParcel,
    ],
  },
  branch_staff: {
    heading: 'عمليات الشحن',
    primary: newParcel,
    links: [
      requests,
      [
        'استلام العهدة',
        'الطرود الواردة بانتظار التأكيد',
        '/branch/shipments?direction=pending',
        PackageCheck,
      ],
      ['تسليم شحنة', 'الطرود الجاهزة للتسليم', '/branch/shipments?direction=ready', Banknote],
      trips,
    ],
  },
};

export function PageHeading({
  role,
  branch,
}: {
  role: Office | 'line_driver';
  branch?: string;
}): JSX.Element {
  const config = role === 'line_driver' ? null : actions[role];
  const date = new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Damascus',
  }).format(new Date());
  const Icon = config?.primary[3];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
          {config?.heading ?? 'جدول رحلاتي'}
        </h1>
        <p className="mt-1.5 text-sm font-semibold text-muted">
          {branch ? branch + ' · ' : role === 'system_admin' ? 'جميع الفروع · ' : ''}
          {date}
        </p>
      </div>
      {config && Icon && (
        <Link
          to={config.primary[2]}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-navy-900 px-5 font-bold text-white shadow-card hover:bg-navy-700 max-sm:w-full"
        >
          <Icon size={20} className="text-[#efc56b]" aria-hidden="true" />
          {config.primary[0]}
        </Link>
      )}
    </div>
  );
}

export function Shortcuts({ role }: { role: Office }): JSX.Element {
  return (
    <Card flush>
      <h2 className="flex min-h-16 items-center border-b border-line px-5 text-lg font-bold text-navy-900">
        إجراءات سريعة
      </h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-1">
        {actions[role].links.map(([title, hint, to, Icon]) => (
          <Link
            key={to}
            to={to}
            className="dashboard-row flex min-h-[72px] items-center gap-3 border-b border-line/70 px-4 py-3 last:border-0 hover:bg-tint sm:px-5"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-navy-700">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span className="flex-1">
              <strong className="block text-navy-900">{title}</strong>
              <span className="block text-sm text-muted">{hint}</span>
            </span>
            <ChevronLeft size={17} aria-hidden="true" className="text-muted" />
          </Link>
        ))}
      </div>
    </Card>
  );
}
