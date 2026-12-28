import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Branch } from '@/domain/entities/Branch';
import { type Trip, TRIP_STATUS_LABEL } from '@/domain/entities/Trip';
import { Card } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { dateTimeFormatter } from '../trips/tripFormat';

// Approximate governorate centres in a local schematic, not vehicle positions.
const centres: Record<string, [number, number]> = {
  ALP: [153, 68],
  IDL: [114, 85],
  LAT: [68, 119],
  TAR: [75, 162],
  HMA: [140, 136],
  HMS: [148, 168],
  DAM: [125, 249],
  RIF: [155, 231],
  QUN: [95, 276],
  DRA: [134, 305],
  SUW: [169, 297],
  RAQ: [259, 92],
  DEZ: [340, 129],
  HAS: [390, 50],
};
export function RouteMap({ trips, branches }: { trips: Trip[]; branches: Branch[] }) {
  const location = useLocation();
  const [now, refresh] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => refresh(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [id, select] = useState('');
  const active = trips.filter((t) => t.status !== 'closed');
  const trip = active.find((t) => t.id === id) ?? active[0];
  const branch = (key: string) => branches.find((b) => b.id === key);
  const route = (t: Trip) => branch(t.fromBranchId)?.name + ' ← ' + branch(t.toBranchId)?.name;
  if (!trip || !branches.length) return null;
  const a = branch(trip.fromBranchId),
    b = branch(trip.toBranchId);
  const start = a && centres[a.governorateCode],
    end = b && centres[b.governorateCode];
  const overdue = (t: Trip) =>
    t.status === 'in_transit'
      ? !!t.estimatedArrivalAt && Date.parse(t.estimatedArrivalAt) < now
      : ['scheduled', 'loading'].includes(t.status) && Date.parse(t.departureAt) < now;
  return (
    <Card>
      <details>
        <summary className="cursor-pointer font-bold text-navy-900">
          خريطة الرحلات النشطة · {active.length} رحلة · تجاوزت الموعد{' '}
          {active.filter(overdue).length}
        </summary>
        <div className="mt-4 grid items-center gap-6 lg:grid-cols-2">
          <div className="grid gap-3">
            <Select
              label="المسار وموعد الانطلاق"
              value={trip.id}
              onChange={(e) => select(e.target.value)}
            >
              {active.map((t) => (
                <option key={t.id} value={t.id}>
                  {overdue(t) ? 'متأخرة · ' : ''}
                  {route(t)} · {dateTimeFormatter.format(new Date(t.departureAt))} ·{' '}
                  {t.plateNumber ?? t.id.slice(0, 6)}
                </option>
              ))}
            </Select>
            <strong>
              {route(trip)} · {TRIP_STATUS_LABEL[trip.status]}
            </strong>
            <p>
              {trip.shipmentsCount} شحنة · سعة متبقية {trip.freeKg} كغ
            </p>
            {trip.estimatedArrivalAt && (
              <p>الوصول المتوقع {dateTimeFormatter.format(new Date(trip.estimatedArrivalAt))}</p>
            )}
            {overdue(trip) && (
              <p className="text-danger">
                تجاوزت الرحلة موعد {trip.status === 'in_transit' ? 'الوصول' : 'الانطلاق'}
              </p>
            )}
            {trip.dispatchAlert && <p className="text-danger">بلاغ مفتوح · {trip.dispatchAlert}</p>}
            <p className="text-sm text-muted">
              المواقع تقريبية على مستوى المحافظة. لا تمثل مسار الطرق أو موقع المركبة الحي.
            </p>
            <Link
              state={{ archiveFilters: location.state?.list }}
              className="font-bold underline"
              to={'/admin/trips/' + trip.id}
            >
              فتح كشف الرحلة
            </Link>
          </div>
          {start && end ? (
            <svg
              viewBox="0 0 500 340"
              role="img"
              aria-label={route(trip)}
              className="max-h-80 w-full rounded-xl bg-tint"
            >
              <path
                d="M56 98L94 90L109 45L150 31L202 45L255 37L300 42L467 9L409 79L399 169L220 280L154 323L88 290L108 230L139 181L69 182Z"
                fill="#dbe7eb"
                stroke="#afc7d1"
                strokeWidth="2"
              />
              {Object.entries(centres).map(([k, [x, y]]) => (
                <circle key={k} cx={x} cy={y} r={3} fill="#91aebc" />
              ))}
              <line
                x1={start[0]}
                y1={start[1]}
                x2={end[0]}
                y2={end[1]}
                stroke="#14304f"
                strokeWidth="4"
                strokeDasharray="7 4"
              />
              {[start, end].map(([x, y], i) => (
                <g key={i}>
                  <circle
                    cx={x}
                    cy={y}
                    r={8}
                    fill={i ? '#dca443' : '#14304f'}
                    stroke="white"
                    strokeWidth="3"
                  />
                  <text
                    x={x + (i ? 12 : -12)}
                    textAnchor={i ? 'end' : 'start'}
                    y={y + 5}
                    fontWeight="bold"
                    fill="#14304f"
                  >
                    {(i ? b : a)?.governorateName}
                  </text>
                </g>
              ))}
            </svg>
          ) : (
            <p>لا تتوفر إحداثيات لهذا المسار</p>
          )}
        </div>
      </details>
    </Card>
  );
}
