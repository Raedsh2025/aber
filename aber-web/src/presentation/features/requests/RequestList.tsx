import { Select } from '../../components/ui/Select';
import { useListState } from '../../hooks/useListState';
import { useLocation } from 'react-router-dom';
import { Input } from '../../components/ui/Input';
import type { JSX, ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, ArrowRight } from 'lucide-react';
import type { ShipmentStatus } from '@/domain/entities/Shipment';
import { Card } from '../../components/ui/Card';

type RequestRow = {
  createdAt?: string;
  updatedAt?: string;
  readyForPickup?: boolean;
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
  children: (item: T, reference: string) => ReactNode;
}): JSX.Element {
  const [params, setParams] = useSearchParams();
  const [{ search, order, archive, limit }, change] = useListState({
    limit: 30,
    search: '',
    order: 'newest',
    archive: '',
  });
  const location = useLocation();
  const selected = params.get('request');
  const groups = [
    { key: 'all', title: 'الكل', rows: items },
    {
      key: 'pending',
      title: customer ? 'بانتظار الفرع' : 'بانتظار الاعتماد',
      rows: items.filter((i) => i.status === 'pending'),
    },
    { key: 'issue', title: 'مشكلات مفتوحة', rows: items.filter((i) => i.progress === 'issue') },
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
  if (customer) {
    groups.unshift({
      key: 'current',
      title: 'الجارية',
      rows: items.filter((i) => i.status === 'pending' || active(i)),
    });
    groups.splice(1, 0, {
      key: 'ready',
      title: 'جاهزة للاستلام',
      rows: items.filter((i) => i.progress === 'arrived' && i.readyForPickup),
    });
  }
  const prefixes = new Map<string, number>();
  for (const { id } of items) {
    const prefix = id.slice(0, 8);
    prefixes.set(prefix, (prefixes.get(prefix) ?? 0) + 1);
  }
  const waiting = groups.find((g) => g.key === 'pending')!.rows;
  const oldest = waiting.reduce<T | undefined>(
    (prev, row) => (!prev || (row.createdAt ?? '') < (prev.createdAt ?? '') ? row : prev),
    undefined,
  );
  const current = groups.find((g) => g.key === params.get('view')) ?? groups[0];
  const visible = selected
    ? items.filter((i) => i.id === selected)
    : current.rows
        .filter(
          (i) =>
            current.key !== 'archive' || !archive || i.status === archive || i.progress === archive,
        )
        .filter((i) =>
          [
            i.id,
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
        )
        .sort((a, b) => {
          const stamp = (row: T) =>
            Date.parse((order === 'updated' && row.updatedAt) || row.createdAt || '') || 0;
          return (stamp(a) - stamp(b)) * (order === 'oldest' ? 1 : -1);
        });
  const refreshButton = (
    <button
      onClick={reload}
      className="ms-auto inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy-700"
    >
      <RefreshCw size={16} />
      تحديث القائمة
    </button>
  );
  return (
    <>
      {customer && !selected && (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-navy-900 sm:text-xl">متابعة الطلبات</h2>
            {refreshButton}
          </div>
          <p className="mt-1 text-sm leading-6 text-muted">
            اختر حالة لعرض طلباتها، أو اختر «الكل» للبحث في جميع الطلبات.
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {selected ? (
          <Link
            to={customer ? '/requests?view=all' : '/requests'}
            className="inline-flex min-h-11 items-center gap-2 font-bold text-navy-700"
          >
            <ArrowRight size={18} />
            كل الطلبات
          </Link>
        ) : (
          <div
            role="group"
            aria-label="تصفية الطلبات"
            className={
              customer
                ? 'flex w-full flex-wrap gap-2 max-sm:[&>button]:flex-auto max-sm:[&>button]:text-xs'
                : 'grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap'
            }
          >
            {groups
              .filter(
                (g) =>
                  !customer ||
                  g === current ||
                  ['current', 'archive', 'all'].includes(g.key) ||
                  (g.rows.length > 0 &&
                    (!['pending', 'active'].includes(g.key) ||
                      g.rows.length < groups[0].rows.length)),
              )
              .map((g) => (
                <button
                  key={g.key}
                  type="button"
                  aria-pressed={current.key === g.key}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-white px-2 text-sm sm:px-3 font-bold text-navy-900 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
                  onClick={() =>
                    setParams(g === groups[0] ? {} : { view: g.key }, {
                      replace: true,
                      state: location.state,
                    })
                  }
                >
                  {g.title} <bdi dir="ltr">{g.rows.length}</bdi>
                </button>
              ))}
          </div>
        )}
        {(!customer || selected) && refreshButton}
      </div>
      {!selected && !!items.length && (
        <div className="flex flex-wrap items-end gap-3 [&>div]:min-w-0 [&>div]:flex-1 [&>div]:basis-72">
          <Input
            label="بحث في الطلبات"
            placeholder={
              customer
                ? 'رقم الطلب، البوليصة، الاسم أو الفرع'
                : 'رقم الطلب أو البوليصة أو الاسم أو الفرع أو نص الشكوى'
            }
            type="search"
            value={search}
            onChange={(e) => change({ search: e.target.value })}
          />
          <Select
            label="ترتيب الطلبات"
            value={order}
            onChange={(e) => change({ order: e.target.value })}
          >
            <option value="newest">الأحدث إنشاءً</option>
            <option value="oldest">الأقدم إنشاءً</option>
            <option value="updated">آخر تحديث موثّق</option>
          </Select>
          {current.key === 'archive' && (
            <Select
              label="نتيجة الطلب"
              value={archive}
              onChange={(e) => change({ archive: e.target.value })}
            >
              <option value="">كل المنتهية</option>
              <option value="delivered">مسلّم</option>
              <option value="returned">مرتجع</option>
              <option value="rejected">مرفوض</option>
              <option value="cancelled">ملغى</option>
            </Select>
          )}
          {search && (
            <button
              className="min-h-11 font-bold text-navy-700"
              onClick={() => change({ search: '' })}
            >
              مسح البحث
            </button>
          )}
        </div>
      )}
      {!customer &&
        !selected &&
        oldest?.createdAt &&
        waiting.length > 1 &&
        ['all', 'pending'].includes(current.key) &&
        !search && (
          <button
            className="min-h-11 rounded-md bg-gold-100 px-3 text-start font-bold text-navy-900"
            onClick={() => change({ search: oldest.id })}
          >
            أقدم طلب بانتظار الاعتماد ·{' '}
            {new Date(oldest.createdAt).toLocaleDateString('ar-SY-u-nu-latn', {
              timeZone: 'Asia/Damascus',
            })}{' '}
            · عرض الطلب
          </button>
        )}
      {visible.length ? (
        <>
          {visible.slice(0, limit).map((item) => {
            const prefix = item.id.slice(0, 8);
            return children(item, prefixes.get(prefix) === 1 ? prefix : item.id);
          })}
          {visible.length > limit && (
            <button
              className="min-h-11 rounded-md bg-tint font-bold text-navy-700"
              onClick={() => change({ limit: limit + 30 })}
            >
              عرض المزيد من الطلبات ({visible.length - limit})
            </button>
          )}
        </>
      ) : (
        <Card className="text-center text-muted">
          {customer &&
          !selected &&
          current.key !== 'all' &&
          (search || current.key === 'current') ? (
            <div className="grid justify-items-center gap-2">
              {search ? 'لا توجد نتائج في هذا التصنيف.' : 'لا توجد طلبات جارية.'}
              <button
                className="min-h-11 font-bold text-navy-700 underline"
                onClick={() => setParams({ view: 'all' }, { replace: true, state: location.state })}
              >
                {search ? 'البحث في كل الطلبات' : 'عرض كل الطلبات'}
              </button>
            </div>
          ) : selected ? (
            'الطلب غير متاح لهذا الحساب.'
          ) : search ? (
            'لا توجد طلبات مطابقة للبحث.'
          ) : items.length ? (
            'لا توجد طلبات ضمن هذا التصنيف.'
          ) : customer ? (
            'ستظهر طلباتك هنا بعد إرسال أول طلب.'
          ) : (
            'لا توجد طلبات بعد'
          )}
        </Card>
      )}
    </>
  );
}
