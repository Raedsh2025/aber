import { PackageCheck, PackageOpen, Truck, Warehouse, Handshake, Check } from 'lucide-react';
import type { JSX } from 'react';
import type { ShipmentStatus } from '@/domain/entities/Shipment';

const stages = [
  { key: 'received', label: 'الاستلام', icon: PackageOpen },
  { key: 'loaded', label: 'التحميل', icon: PackageCheck },
  { key: 'in_transit', label: 'النقل', icon: Truck },
  { key: 'arrived', label: 'الوصول', icon: Warehouse },
  { key: 'delivered', label: 'التسليم', icon: Handshake },
] as const;

export function ShipmentProgress({
  shipment,
}: {
  shipment: { status: ShipmentStatus; tracking?: { history: { status: ShipmentStatus }[] } };
}): JSX.Element {
  const recorded = new Set<ShipmentStatus>(
    shipment.tracking?.history.map((h) => h.status) ??
      stages
        .slice(
          0,
          Math.max(
            0,
            stages.findIndex((x) => x.key === shipment.status),
          ),
        )
        .map((x) => x.key),
  );
  recorded.add(shipment.status);
  const paused = shipment.status === 'issue' || shipment.status === 'returned';
  return (
    <div className="mt-5">
      <ol aria-label="مراحل الشحنة" className="flex">
        {stages.map(({ key, label, icon: Icon }, i) => {
          const current = key === shipment.status;
          const reached = recorded.has(key);
          const complete = reached && !current;
          return (
            <li
              key={key}
              aria-current={current ? 'step' : undefined}
              className="relative flex flex-1 flex-col items-center gap-1"
            >
              {i > 0 && (
                <span
                  className={
                    'absolute top-5 end-1/2 h-0.5 w-full ' +
                    (reached && recorded.has(stages[i - 1].key) ? 'bg-success' : 'bg-line')
                  }
                />
              )}
              <span
                className={
                  'relative z-[1] grid size-10 place-items-center rounded-full ring-4 ring-white ' +
                  (current
                    ? 'bg-navy-900 text-white'
                    : complete
                      ? 'bg-emerald-100 text-success'
                      : 'bg-tint text-muted')
                }
              >
                {complete ? <Check size={18} /> : <Icon size={19} />}
              </span>
              <span
                className={
                  'text-xs sm:text-sm ' + (current ? 'font-extrabold text-navy-900' : 'text-muted')
                }
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      {paused && (
        <p className="mt-4 rounded-md bg-gold-100 px-3 py-2 text-sm text-navy-900">
          {shipment.status === 'issue'
            ? 'توقفت المتابعة لحين معالجة المشكلة المسجّلة.'
            : 'سُجّلت الشحنة كمرتجعة. انتهت إجراءات التسليم.'}
        </p>
      )}
    </div>
  );
}
