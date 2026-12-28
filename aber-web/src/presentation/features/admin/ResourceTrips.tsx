import { Link } from 'react-router-dom';
import { Route } from 'lucide-react';

export type TripResource = { field: 'driverId' | 'vehicleId'; id: string; label: string };
export function ResourceTrips({ resource }: { resource: TripResource }) {
  return (
    <Link
      to="/admin/trips"
      state={{ list: { resource } }}
      className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-bold text-navy-700 transition-colors hover:bg-tint"
    >
      <Route size={16} aria-hidden="true" />
      {resource.field === 'driverId' ? 'رحلات السائق' : 'رحلات المركبة'}
    </Link>
  );
}
