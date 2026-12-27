import type { JSX } from 'react';
import {
  SHIPMENT_STATUS_LABEL,
  type JourneyEvent,
  type StatusHistoryItem,
} from '@/domain/entities/Shipment';

const formatter = new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
  timeZone: 'Asia/Damascus',
  dateStyle: 'medium',
  timeStyle: 'short',
});

const labels: Record<JourneyEvent['event'], string> = {
  ...SHIPMENT_STATUS_LABEL,
  requested: 'إرسال طلب الشحن',
  received: 'استلام الطرد وإصدار البوليصة',
  assigned: 'إسناد الشحنة إلى رحلة',
  released: 'فك الإسناد عن الرحلة',
  loaded: 'تأكيد تحميل الطرد',
  in_transit: 'انطلاق الرحلة',
  vehicle: 'وصول المركبة إلى فرع الوجهة',
  arrived: 'مطابقة الطرد عند التفريغ',
  custody: 'استلام الفرع للعهدة وتجهيز الطرد للاستلام',
  delivered: 'تسليم الطرد للمستلم',
};
export function Timeline({
  items,
  showNotes = false,
}: {
  items: (StatusHistoryItem | JourneyEvent)[];
  showNotes?: boolean;
}): JSX.Element {
  return (
    <ol className="border-s-2 border-gold-500/40 ps-5">
      {items.map((item, index) => {
        const key = 'event' in item ? item.event : item.status;
        const resolved =
          index > 0 &&
          'event' in item &&
          'event' in items[index - 1] &&
          (items[index - 1] as JourneyEvent).event === 'issue' &&
          key !== 'returned' &&
          key !== 'vehicle';
        return (
          <li key={`${key}-${item.changedAt}-${index}`} className="relative pb-4">
            <span className="absolute -start-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-gold-500 bg-navy-900 ring-4 ring-surface" />
            <p className="font-semibold text-navy-900">
              {resolved
                ? 'معالجة المشكلة · ' + SHIPMENT_STATUS_LABEL[key as StatusHistoryItem['status']]
                : 'event' in item
                  ? labels[key]
                  : SHIPMENT_STATUS_LABEL[item.status]}
            </p>
            <p dir="ltr" className="text-sm text-muted text-right">
              {formatter.format(new Date(item.changedAt))}
            </p>
            {showNotes && 'actorName' in item && item.actorName && (
              <p className="text-sm font-bold text-navy-700">{item.actorName}</p>
            )}
            {showNotes && 'note' in item && item.note && <p className="text-small">{item.note}</p>}
          </li>
        );
      })}
    </ol>
  );
}
