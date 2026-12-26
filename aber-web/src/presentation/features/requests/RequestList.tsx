import { useState } from 'react';
import { Input } from '../../components/ui/Input';
import type { JSX, ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, ArrowRight } from 'lucide-react';
import type { ShipmentStatus } from '@/domain/entities/Shipment';
import { Card } from '../../components/ui/Card';

type RequestRow = {
  id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  tracking?: string | null;
  origin?: string;
  destination?: string;
  payload?: { senderName: string; receiverName: string };
  progress: ShipmentStatus | null;
  complaint: string | null;
  reply: string | null;
};
const active = (r: RequestRow) =>
  r.status === 'accepted' && r.progress !== 'delivered' && r.progress !== 'returned';

export function RequestList<T extends RequestRow>({
  items,
  admin,
  customer,
  reload,
  children,
}: {
  items: T[];
  admin: boolean;
  customer: boolean;
  reload: () => void;
  children: (item: T) => ReactNode;
}): JSX.Element {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const selected = params.get('request');
  const groups = [
    { key: 'all', title: 'الكل', rows: items },
    {
      key: 'pending',
      title: customer ? 'بانتظار الفرع' : 'بانتظار الاعتماد',
      rows: items.filter((i) => i.status === 'pending'),
    },
    { key: 'active', title: 'قيد الشحن', rows: items.filter(active) },
    {
      key: 'archive',
      title: 'المنتهية',
      rows: items.filter((i) => i.status !== 'pending' && !active(i)),
    },
  ];
  if (admin || customer)
    groups.push({
      key: 'complaints',
      title: customer ? 'بانتظار رد الإدارة' : 'شكاوى بانتظار الرد',
      rows: items.filter((i) => i.complaint && !i.reply),
    });
  if (admin || customer)
    groups.push({
      key: 'answered',
      title: 'شكاوى تم الرد عليها',
      rows: items.filter((i) => i.reply),
    });
  const current = groups.find((g) => g.key === params.get('view')) ?? groups[0];
  const visible = selected
    ? items.filter((i) => i.id === selected)
    : current.rows.filter((i) =>
        [
          i.tracking,
          i.origin,
          i.destination,
          i.payload?.senderName,
          i.payload?.receiverName,
          i.complaint,
          i.reply,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {selected ? (
          <Link
            to="/requests"
            className="inline-flex min-h-11 items-center gap-2 font-bold text-navy-700"
          >
            <ArrowRight size={18} />
            كل الطلبات
          </Link>
        ) : (
          <div
            role="group"
            aria-label="تصفية الطلبات"
            className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap"
          >
            {groups.map((g) => (
              <button
                key={g.key}
                type="button"
                aria-pressed={current.key === g.key}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-white px-2 text-sm sm:px-3 font-bold text-navy-900 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
                onClick={() => setParams(g.key === 'all' ? {} : { view: g.key }, { replace: true })}
              >
                {g.title} <bdi dir="ltr">{g.rows.length}</bdi>
              </button>
            ))}
          </div>
        )}
        <button
          onClick={reload}
          className="ms-auto inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy-700"
        >
          <RefreshCw size={16} />
          تحديث القائمة
        </button>
      </div>
      {!selected && !!items.length && (
        <div className="flex flex-wrap items-end gap-3 [&>div]:min-w-0 [&>div]:flex-1 [&>div]:basis-72">
          <Input
            label="بحث في الطلبات"
            placeholder="البوليصة أو الاسم أو الفرع أو نص الشكوى"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="min-h-11 font-bold text-navy-700" onClick={() => setSearch('')}>
              مسح البحث
            </button>
          )}
        </div>
      )}
      {visible.length ? (
        visible.map(children)
      ) : (
        <Card className="text-center text-muted">
          {selected
            ? 'الطلب غير متاح لهذا الحساب.'
            : search
              ? 'لا توجد طلبات مطابقة للبحث.'
              : items.length
                ? 'لا توجد طلبات ضمن هذا التصنيف.'
                : customer
                  ? 'ستظهر طلباتك هنا بعد إرسال أول طلب.'
                  : 'لا توجد طلبات بعد'}
        </Card>
      )}
    </>
  );
}
