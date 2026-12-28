import {
  History,
  Bell,
  CircleUserRound,
  Calculator,
  Coins,
  LayoutDashboard,
  Package,
  Truck,
  Building2,
  Users,
  CarFront,
  ClipboardList,
  ChartColumn,
  Route,
  ContactRound,
  ScanBarcode,
  FileChartColumn,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/domain/entities/User';

interface Section {
  title: string;
  items: { to: string; label: string; icon: LucideIcon }[];
}
const home = { to: '/dashboard', label: 'الرئيسية', icon: LayoutDashboard };
const requests = { to: '/requests', label: 'طلبات الشحن', icon: ClipboardList };
const shipments = { to: '/branch/shipments', label: 'الشحنات', icon: Package };
const report = { to: '/branch/report', label: 'التقرير اليومي', icon: FileChartColumn };
const branch: Section = {
  title: 'عمليات الفرع',
  items: [home, requests, shipments, { to: '/branch/trips', label: 'رحلات الفرع', icon: Route }],
};
export const navigation: Record<Role, Section[]> = {
  system_admin: [
    {
      title: 'العمليات',
      items: [home, requests, shipments, { to: '/admin/trips', label: 'الرحلات', icon: Route }],
    },
    {
      title: 'المتابعة والمالية',
      items: [
        { to: '/system/stats', label: 'الإحصاءات', icon: ChartColumn },
        report,
        { to: '/admin/pricing', label: 'الأسعار والمسارات', icon: Coins },
      ],
    },
    {
      title: 'إدارة الموارد',
      items: [
        { to: '/admin/branches', label: 'الفروع', icon: Building2 },
        { to: '/admin/vehicles', label: 'المركبات', icon: CarFront },
        { to: '/admin/staff', label: 'الموظفون', icon: ContactRound },
        { to: '/system/users', label: 'المستخدمون', icon: Users },
      ],
    },
  ],
  branch_manager: [
    branch,
    {
      title: 'إدارة الفرع',
      items: [report, { to: '/branch/team', label: 'فريق الفرع', icon: Users }],
    },
  ],
  branch_staff: [{ ...branch, items: [...branch.items, report] }],
  line_driver: [
    {
      title: 'الرحلات والتكليفات',
      items: [
        home,
        { to: '/driver/trips', label: 'رحلاتي', icon: Truck },
        { to: '/driver/history', label: 'سجل الرحلات', icon: History },
      ],
    },
  ],
  customer: [
    {
      title: 'خدماتي',
      items: [
        requests,
        { to: '/', label: 'تتبّع شحنة', icon: ScanBarcode },
        { to: '/estimate', label: 'احسب سعر الشحن', icon: Calculator },
      ],
    },
  ],
};

export const account: Section = {
  title: 'حسابي',
  items: [
    { to: '/alerts', label: 'الإشعارات', icon: Bell },
    { to: '/profile', label: 'الملف الشخصي', icon: CircleUserRound },
  ],
};
