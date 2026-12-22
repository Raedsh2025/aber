import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { withTransaction, type Queryable } from '../../db/pool';
import { isBranchRole, type AuthUser } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { AppError } from '../../shared/AppError';
import { createShipmentRepository } from '../shipments/shipment.repository';
import { createTripRepository } from './trip.repository';
import { createTripService } from './trip.service';

const confirmation = z.strictObject({
  driverId: z.uuid(),
  vehicleId: z.uuid(),
  departureAt: z.iso.datetime(),
  arrivalAt: z.iso.datetime(),
});
type Option = {
  driverId: string;
  vehicleId: string;
  driverName: string;
  plate: string;
  capacity: number;
  departureAt: Date;
  arrivalAt: Date;
  busy: boolean;
};

// Each slot needs one eligible driver and one vehicle. Independent choices avoid a fleet cross join.
async function preview(db: Queryable, user: AuthUser, id: string) {
  const shipments = createShipmentRepository(db);
  const s = await shipments.findById(id);
  if (
    !s ||
    !user.companyId ||
    s.companyId !== user.companyId ||
    (isBranchRole(user.role) && user.branchId !== s.originBranchId)
  )
    throw new AppError(404, 'NOT_FOUND', 'الشحنة غير متاحة لهذا الفرع');
  if (s.status !== 'received' || s.tripId)
    throw new AppError(409, 'CHANGED', 'تغيّرت حالة البوليصة. حدّث بيانات الشحنة.');
  const { originBranchId: from, destBranchId: to, weightKg } = s;
  const existing = await createTripRepository(db).suggest(user.companyId, from, to, weightKg);
  if (existing.length) return { reason: 'existing' as const };
  const route = await db.query<{ hours: number }>(
    `SELECT p.est_hours::float AS hours FROM branches a JOIN branches b ON b.company_id=a.company_id
 JOIN route_prices p ON p.from_governorate=a.governorate_code AND p.to_governorate=b.governorate_code
 WHERE a.id=$1 AND b.id=$2 AND a.company_id=$3 AND a.is_active AND b.is_active`,
    [from, to, user.companyId],
  );
  if (!route.rowCount) return { reason: 'route' as const };
  const result = await db.query<Option>(
    `
 WITH commitments AS MATERIALIZED (SELECT * FROM v_dispatch_commitments),
 slots AS (SELECT start_at, start_at+$3::float*interval '1 hour' AS finish
 FROM generate_series(to_timestamp(ceil(extract(epoch from now())/900)*900)+interval '30 min',now()+interval '48 hours',interval '15 min') AS start_at)
 SELECT d.id AS "driverId",d.full_name AS "driverName",v.id AS "vehicleId",v.plate_number AS plate,v.capacity_kg::float AS capacity,
 start_at AS "departureAt",finish AS "arrivalAt",d.busy OR v.busy AS busy
 FROM slots
 CROSS JOIN LATERAL (
 SELECT u.id,u.full_name, EXISTS(SELECT FROM commitments c WHERE c.driver_id=u.id AND c.active) AS busy
 FROM users u WHERE u.company_id=$1 AND u.role='line_driver' AND u.is_active
 AND (u.license_until IS NULL OR u.license_until >= (finish AT TIME ZONE 'Asia/Damascus')::date)
 AND NOT EXISTS(SELECT FROM commitments c WHERE c.driver_id=u.id AND c.departure_at<finish AND c.planned_end>start_at)
 ORDER BY busy,u.id LIMIT 1) d
 CROSS JOIN LATERAL (
 SELECT car.id,car.plate_number,car.capacity_kg,EXISTS(SELECT FROM commitments c WHERE c.vehicle_id=car.id AND c.active) AS busy
 FROM vehicles car WHERE car.company_id=$1 AND car.is_active AND car.capacity_kg >= $2
 AND NOT EXISTS(SELECT FROM commitments c WHERE c.vehicle_id=car.id AND c.departure_at<finish AND c.planned_end>start_at)
 ORDER BY busy,car.capacity_kg,car.id LIMIT 1) v
 ORDER BY busy,start_at LIMIT 1`,
    [user.companyId, weightKg, route.rows[0].hours],
  );
  if (result.rows[0]) return { option: result.rows[0], from, to };
  const availability = await db.query<{ drivers: boolean; vehicles: boolean }>(
    `SELECT
 EXISTS(SELECT FROM users WHERE company_id=$1 AND role='line_driver' AND is_active AND (license_until IS NULL OR license_until>=(now() AT TIME ZONE 'Asia/Damascus')::date)) AS drivers,
 EXISTS(SELECT FROM vehicles WHERE company_id=$1 AND is_active AND capacity_kg>=$2) AS vehicles`,
    [user.companyId, weightKg],
  );
  const { drivers, vehicles } = availability.rows[0];
  return {
    reason: !drivers
      ? ('driver' as const)
      : !vehicles
        ? ('vehicle' as const)
        : ('schedule' as const),
  };
}
export function createQuickDispatchRouter(db: Queryable, auth: RequestHandler) {
  const r = Router();
  r.use(auth, authorize('branch_staff', 'branch_manager', 'system_admin'));
  r.get(
    '/:id',
    h(async (req, res) => {
      const plan = await preview(db, req.user!, z.uuid().parse(req.params.id));
      res.json({ data: plan });
    }),
  );
  r.post(
    '/:id',
    h(async (req, res) => {
      const id = z.uuid().parse(req.params.id),
        user = req.user!,
        body = confirmation.parse(req.body);
      const trip = await withTransaction(async (client) => {
        // Serialize quick bookings, then recheck the route, available seats and the exact option shown.
        await client.query("SELECT pg_advisory_xact_lock(hashtext('aber-quick-dispatch'))");
        const plan = await preview(client, user, id);
        const o = plan.option;
        if (
          !o ||
          o.driverId !== body.driverId ||
          o.vehicleId !== body.vehicleId ||
          o.departureAt.toISOString() !== body.departureAt ||
          o.arrivalAt.toISOString() !== body.arrivalAt
        )
          throw new AppError(409, 'REFRESH', 'تغيّر الموعد أو توفر رحلة أخرى. حدّث الرحلات.');
        const repos = {
          trips: createTripRepository(client),
          shipments: createShipmentRepository(client),
        };
        const service = createTripService(repos, (work) => work(repos));
        const created = await service.create(user, {
          fromBranchId: plan.from,
          toBranchId: plan.to,
          driverId: o.driverId,
          vehicleId: o.vehicleId,
          departureAt: o.departureAt,
          estimatedArrivalAt: o.arrivalAt,
        });
        return service.assign(user, created.id, id);
      });
      res.status(201).json({ data: trip });
    }),
  );
  return r;
}
