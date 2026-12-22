import type { Queryable } from '../../db/pool';
import type { TripStatus } from '../../shared/domain/tripStatus';
import type { ManifestRow } from './manifest';
import type { TripListQuery } from './trip.schema';

export type ScanType = 'load' | 'arrive';

export interface TripDto {
  blockedBy?: 'driver' | 'vehicle' | null;
  blockingTripId?: string | null;
  custodyComplete?: boolean;
  driverAcceptedAt?: string | null;
  driverReadyAt?: string | null;
  departedAt?: string | null;
  arrivedAt?: string | null;
  dispatchAlert?: string | null;
  declineReason?: string | null;
  plateNumber?: string | null;
  id: string;
  companyId: string;
  fromBranchId: string;
  toBranchId: string;
  driverId: string | null;
  vehicleId: string | null;
  departureAt: string;
  estimatedArrivalAt: string | null;
  capacityKg: number;
  status: TripStatus;
  loadedKg: number;
  freeKg: number;
  shipmentsCount: number;
}

export interface TripSuggestion {
  driverName?: string;
  plateNumber?: string;
  ready?: boolean;
  id: string;
  departureAt: string;
  freeKg: number;
}

export interface NewTrip {
  companyId: string;
  fromBranchId: string;
  toBranchId: string;
  driverId: string | null;
  vehicleId: string | null;
  departureAt: Date;
  estimatedArrivalAt: Date | null;
  capacityKg: number;
}

export interface Booking {
  id?: string;
  driverId?: string | null;
  vehicleId?: string | null;
  departureAt: Date | string;
  estimatedArrivalAt?: Date | string | null;
  fromBranchId: string;
  toBranchId: string;
}
export interface TripRepository {
  conflict(
    booking: Booking,
    active: boolean,
    operating?: boolean,
  ): Promise<'driver' | 'vehicle' | undefined>;
  event(
    id: string,
    actor: string,
    action: 'accept' | 'ready' | 'decline' | 'report' | 'resolve' | 'replace',
    note?: string,
  ): Promise<void>;
  findById(id: string, lock?: boolean, viewer?: string): Promise<TripDto | undefined>;
  list(
    filters: TripListQuery,
    companyId: string,
    driverId: string | null,
    branchId?: string | null,
  ): Promise<TripDto[]>;
  suggest(companyId: string, from: string, to: string, weightKg: number): Promise<TripSuggestion[]>;
  insert(trip: NewTrip): Promise<string>;
  updateStatus(id: string, status: TripStatus): Promise<void>;
  findBranchCompanies(ids: string[]): Promise<{ id: string; company_id: string }[]>;
  findDriver(
    id: string,
  ): Promise<
    | { company_id: string | null; role: string; licenseExpired?: boolean; is_active: boolean }
    | undefined
  >;
  findVehicle(
    id: string,
  ): Promise<{ company_id: string; capacity_kg: number; is_active: boolean } | undefined>;
  updateResources(
    id: string,
    driver: string | null,
    vehicle: string | null,
    capacity: number,
  ): Promise<void>;
  assignShipment(tripId: string | null, shipmentId: string): Promise<void>;
  hasScan(tripId: string, shipmentId: string, type: ScanType): Promise<boolean>;
  insertScan(tripId: string, shipmentId: string, type: ScanType, by: string): Promise<void>;
  manifest(tripId: string): Promise<ManifestRow[]>;
}

// Resolve old simultaneous commitments in one order so they cannot mutually block.
const priority = (alias: string) => `(CASE ${alias}.status WHEN 'arrived' THEN 0
 WHEN 'in_transit' THEN 1 WHEN 'loading' THEN 2 ELSE 3 END, ${alias}.departure_at, ${alias}.id)`;
const blocker = `LEFT JOIN LATERAL (
 SELECT x.id, CASE WHEN x.driver_id=t.driver_id THEN 'driver' ELSE 'vehicle' END AS kind
 FROM v_dispatch_commitments d JOIN trips x ON x.id=d.id
 WHERE x.company_id=t.company_id AND x.id<>t.id AND t.status<>'closed'
 AND (x.driver_id=t.driver_id OR x.vehicle_id=t.vehicle_id)
 AND (d.active OR x.driver_ready_at IS NOT NULL)
 AND ((t.status='scheduled' AND t.driver_ready_at IS NULL) OR ${priority('x')} < ${priority('t')})
 ORDER BY ${priority('x')} LIMIT 1
) busy ON true`;
const selectTrips = (viewer: '$2' | 'NULL') => `
  SELECT CASE WHEN t.driver_id=${viewer}::uuid AND busy.kind='driver' THEN busy.id END AS "blockingTripId", busy.kind AS "blockedBy" , (t.status='arrived' AND NOT EXISTS(SELECT 1 FROM v_dispatch_commitments d WHERE d.id=t.id)) AS "custodyComplete",
 t.driver_accepted_at AS "driverAcceptedAt",t.driver_ready_at AS "driverReadyAt",
 t.departed_at AS "departedAt",t.arrived_at AS "arrivedAt",t.dispatch_alert AS "dispatchAlert",t.decline_reason AS "declineReason",
 (SELECT plate_number FROM vehicles WHERE id=t.vehicle_id) AS "plateNumber",
 t.id, t.company_id AS "companyId", t.from_branch_id AS "fromBranchId",
         t.to_branch_id AS "toBranchId", t.driver_id AS "driverId", t.vehicle_id AS "vehicleId",
         t.departure_at AS "departureAt", t.estimated_arrival_at AS "estimatedArrivalAt",
         t.capacity_kg::float AS "capacityKg", t.status,
         v.loaded_kg::float AS "loadedKg", v.free_kg::float AS "freeKg",
         v.shipments_count::int AS "shipmentsCount"
    FROM trips t
    JOIN v_trip_load v ON v.trip_id = t.id ${blocker}`;

const LIST_LIMIT = 200;
const SUGGEST_LIMIT = 3;

// Repository: SQL only. No business rules here.
export function createTripRepository(db: Queryable): TripRepository {
  return {
    // Call only after locking the assigned driver and vehicle in this transaction.
    async conflict(b, active, operating = false) {
      if (operating) {
        const { rows } = await db.query<{ kind: 'driver' | 'vehicle' | null }>(
          `SELECT busy.kind FROM trips t ${blocker} WHERE t.id=$1`,
          [b.id],
        );
        return rows[0]?.kind ?? undefined;
      }
      const result = await db.query<{ kind: 'driver' | 'vehicle' }>(
        `SELECT CASE WHEN driver_id=$1 THEN 'driver' ELSE 'vehicle' END AS kind
 FROM v_dispatch_commitments
 WHERE id IS DISTINCT FROM $3::uuid AND (driver_id=$1 OR vehicle_id=$2)
 AND (($4 AND active) OR (departure_at < COALESCE($6::timestamptz,$5::timestamptz+COALESCE((
 SELECT r.est_hours FROM route_prices r JOIN branches a ON a.governorate_code=r.from_governorate
 JOIN branches z ON z.governorate_code=r.to_governorate WHERE a.id=$7 AND z.id=$8),1)*interval '1 hour')
 AND planned_end > $5::timestamptz)) LIMIT 1`,
        [
          b.driverId,
          b.vehicleId,
          b.id,
          active,
          b.departureAt,
          b.estimatedArrivalAt,
          b.fromBranchId,
          b.toBranchId,
        ],
      );
      return result.rows[0]?.kind;
    },
    async event(id, actor, action, note) {
      await db.query(
        'INSERT INTO trip_dispatch_events(trip_id,actor_id,action,note) VALUES($1,$2,$3,$4)',
        [id, actor, action, note],
      );
      if (action === 'replace') return;
      if (action === 'accept')
        await db.query('UPDATE trips SET driver_accepted_at=now() WHERE id=$1', [id]);
      if (action === 'ready')
        await db.query('UPDATE trips SET driver_ready_at=now() WHERE id=$1', [id]);
      if (action === 'decline')
        await db.query(
          'UPDATE trips SET driver_id=null,driver_ready_at=null,driver_accepted_at=null,decline_reason=$2 WHERE id=$1',
          [id, note],
        );
      if (action === 'report' || action === 'resolve')
        await db.query('UPDATE trips SET dispatch_alert=$2 WHERE id=$1', [
          id,
          action === 'resolve' ? null : note,
        ]);
    },
    async findById(id, lock = false, viewer?: string) {
      // The view cannot be locked, so the trips row is locked first when requested.
      if (lock) await db.query('SELECT id FROM trips WHERE id = $1 FOR UPDATE', [id]);
      const { rows } = await db.query<TripDto>(`${selectTrips('$2')} WHERE t.id = $1`, [
        id,
        viewer,
      ]);
      return rows[0];
    },

    async list(filters, companyId, driverId, branchId) {
      const where = ['t.company_id = $1'];
      const values: unknown[] = [companyId];
      if (filters.status) {
        values.push(filters.status);
        where.push(`t.status = $${values.length}`);
      }
      if (driverId) {
        values.push(driverId);
        where.push(`t.driver_id = $${values.length}`);
      }
      if (branchId) {
        values.push(branchId);
        where.push(`(t.from_branch_id = $${values.length} OR t.to_branch_id = $${values.length})`);
      }
      const { rows } = await db.query<TripDto>(
        `${selectTrips('NULL')} WHERE ${where.join(' AND ')} ORDER BY t.departure_at DESC LIMIT ${LIST_LIMIT}`,
        values,
      );
      return rows;
    },

    async suggest(companyId, from, to, weightKg) {
      const { rows } = await db.query<TripSuggestion>(
        `SELECT t.id, t.departure_at AS "departureAt", v.free_kg::float AS "freeKg",u.full_name AS "driverName",car.plate_number AS "plateNumber",
 (t.driver_ready_at IS NOT NULL AND t.driver_accepted_at IS NOT NULL) AS ready
           FROM trips t
           JOIN v_trip_load v ON v.trip_id = t.id
 JOIN users u ON u.id=t.driver_id AND u.company_id=t.company_id AND u.role='line_driver' AND u.is_active
 JOIN vehicles car ON car.id=t.vehicle_id AND car.company_id=t.company_id AND car.is_active
 WHERE t.company_id = $1 AND t.from_branch_id = $2 AND t.to_branch_id = $3
 AND t.dispatch_alert IS NULL AND car.capacity_kg>=t.capacity_kg
 AND (u.license_until IS NULL OR u.license_until>=(t.departure_at AT TIME ZONE 'Asia/Damascus')::date)
            AND t.status IN ('scheduled','loading')
            AND (t.departure_at > now() OR (t.status='loading' AND t.driver_ready_at IS NOT NULL AND t.departed_at IS NULL))
            AND v.free_kg >= $4
          ORDER BY ready DESC,t.departure_at ASC, v.free_kg ASC,t.id
          LIMIT ${SUGGEST_LIMIT}`,
        [companyId, from, to, weightKg],
      );
      return rows;
    },

    async insert(t) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO trips (company_id, from_branch_id, to_branch_id, driver_id, vehicle_id,
                            departure_at, estimated_arrival_at, capacity_kg)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [
          t.companyId,
          t.fromBranchId,
          t.toBranchId,
          t.driverId,
          t.vehicleId,
          t.departureAt,
          t.estimatedArrivalAt,
          t.capacityKg,
        ],
      );
      const row = rows[0];
      if (!row) throw new Error('Insert did not return an id');
      return row.id;
    },

    async updateStatus(id, status) {
      await db.query(
        `UPDATE trips SET status=$2::trip_status,
 departed_at=CASE WHEN $2='in_transit' THEN now() ELSE departed_at END,
 arrived_at=CASE WHEN $2='arrived' THEN now() ELSE arrived_at END WHERE id=$1`,
        [id, status],
      );
    },

    async findBranchCompanies(ids) {
      const { rows } = await db.query<{ id: string; company_id: string }>(
        'SELECT id, company_id FROM branches WHERE id = ANY($1::uuid[])',
        [ids],
      );
      return rows;
    },

    async findDriver(id) {
      const { rows } = await db.query<{
        company_id: string | null;
        role: string;
        is_active: boolean;
      }>(
        `SELECT company_id, role, is_active,license_until<(now() AT TIME ZONE 'Asia/Damascus')::date AS "licenseExpired" FROM users WHERE id = $1 FOR UPDATE`,
        [id],
      );
      return rows[0];
    },

    async findVehicle(id) {
      const { rows } = await db.query<{
        company_id: string;
        capacity_kg: number;
        is_active: boolean;
      }>(
        'SELECT company_id, capacity_kg::float AS capacity_kg, is_active FROM vehicles WHERE id = $1 FOR UPDATE',
        [id],
      );
      return rows[0];
    },

    async updateResources(id, driver, vehicle, capacity) {
      await db.query(
        `UPDATE trips SET driver_id=$2, vehicle_id=$3, capacity_kg=$4,
 driver_accepted_at=CASE WHEN driver_id IS DISTINCT FROM $2 THEN NULL ELSE driver_accepted_at END,
 driver_ready_at=CASE WHEN driver_id IS DISTINCT FROM $2 OR vehicle_id IS DISTINCT FROM $3 THEN NULL ELSE driver_ready_at END,
 decline_reason=CASE WHEN $2 IS NULL THEN decline_reason ELSE NULL END WHERE id=$1`,
        [id, driver, vehicle, capacity],
      );
    },
    async assignShipment(tripId, shipmentId) {
      await db.query('UPDATE shipments SET trip_id = $1, updated_at = now() WHERE id = $2', [
        tripId,
        shipmentId,
      ]);
    },

    async hasScan(tripId, shipmentId, type) {
      const { rows } = await db.query(
        `SELECT 1 FROM manifest_scans
          WHERE trip_id = $1 AND shipment_id = $2 AND scan_type = $3::scan_type`,
        [tripId, shipmentId, type],
      );
      return rows.length > 0;
    },

    async insertScan(tripId, shipmentId, type, by) {
      await db.query(
        `INSERT INTO manifest_scans (trip_id, shipment_id, scan_type, scanned_by)
         VALUES ($1,$2,$3::scan_type,$4) ON CONFLICT (trip_id, shipment_id, scan_type) DO NOTHING`,
        [tripId, shipmentId, type, by],
      );
    },

    async manifest(tripId) {
      const { rows } = await db.query<ManifestRow>(
        `SELECT s.id, s.tracking_number AS "trackingNumber", s.weight_kg::float AS "weightKg",
                s.status,s.accepted_at AS "acceptedAt",
                EXISTS (SELECT 1 FROM manifest_scans m
                         WHERE m.trip_id = $1 AND m.shipment_id = s.id AND m.scan_type = 'load') AS loaded,
                EXISTS (SELECT 1 FROM manifest_scans m
                         WHERE m.trip_id = $1 AND m.shipment_id = s.id AND m.scan_type = 'arrive') AS arrived
           FROM shipments s WHERE s.trip_id = $1 ORDER BY s.tracking_number`,
        [tripId],
      );
      return rows;
    },
  };
}
