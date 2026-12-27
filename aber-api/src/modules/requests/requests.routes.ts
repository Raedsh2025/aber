import { journeySql } from '../shipments/journey';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { withTransaction, type Queryable } from '../../db/pool';
import { authorize } from '../../middlewares/authorize';
import type { AuthUser } from '../../middlewares/authenticate';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { AppError } from '../../shared/AppError';
import { createShipmentBody } from '../shipments/shipment.schema';
import { createShipmentRepository } from '../shipments/shipment.repository';
import { createShipmentService } from '../shipments/shipment.service';

export const registration = z.strictObject({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(254).toLowerCase(),
  password: z
    .string()
    .min(8)
    .refine((v) => Buffer.byteLength(v) <= 72),
});
const weight = z.coerce.number().min(0.01).max(20000).multipleOf(0.01);
const office = authorize('system_admin', 'branch_manager', 'branch_staff');
function scope(u: AuthUser) {
  return [
    u.role === 'system_admin',
    u.role === 'customer' ? u.id : null,
    u.role === 'customer' ? null : u.branchId,
  ];
}
const allowed = '($1::boolean OR q.customer_id=$2 OR q.branch_id=$3)';
const unavailable = () =>
  new AppError(409, 'UNAVAILABLE', 'الطلب غير متاح أو تمت معالجته. حدّث القائمة');
export function createRequestsRouter(db: Queryable, auth: RequestHandler) {
  const r = Router();
  r.post(
    '/register',
    rateLimit({ windowMs: 600000, limit: 10 }),
    h(async (req, res) => {
      const v = registration.parse(req.body);
      const result = await db.query(
        "INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,'customer') ON CONFLICT DO NOTHING",
        [v.name, v.email, await bcrypt.hash(v.password, 10)],
      );
      if (!result.rowCount)
        throw new AppError(409, 'CONFLICT', 'تعذر إنشاء الحساب. تحقق من البريد أو سجّل الدخول');
      res.status(201).json({ data: true });
    }),
  );
  r.use(auth, authorize('customer', 'branch_staff', 'branch_manager', 'system_admin'));
  r.get(
    '/',
    h(async (req, res) => {
      const branches = (
        await db.query(
          'SELECT id,name,governorate_code AS code FROM branches WHERE is_active ORDER BY name',
        )
      ).rows;
      const items = (
        await db.query(
          `SELECT q.id,CASE WHEN $1 OR q.customer_id=$2 THEN q.complaint END AS complaint,CASE WHEN $1 OR q.customer_id=$2 THEN q.reply END AS reply,CASE WHEN $1 OR q.customer_id=$2 THEN q.rating END AS rating,q.payload,q.status,q.reason,q.created_at AS "createdAt",
 greatest(q.created_at,s.updated_at,(SELECT arrived_at FROM trips WHERE id=s.trip_id),CASE WHEN $1 OR q.customer_id=$2 THEN q.service_at END) AS "updatedAt",
 ${journeySql} AS journey,b.name AS origin,d.name AS destination,s.tracking_number AS tracking,CASE WHEN $2::uuid IS NULL THEN s.trip_id END AS "tripId",s.status AS progress, s.trip_id IS NOT NULL AS assigned,(s.status='arrived' AND s.accepted_at IS NOT NULL) AS "readyForPickup",s.price::float AS price,s.weight_kg::float AS weight FROM shipping_requests q JOIN branches b ON b.id=q.branch_id JOIN branches d ON d.id=q.destination_id LEFT JOIN shipments s ON s.id=q.shipment_id WHERE ${allowed} ORDER BY q.created_at DESC,q.id DESC`,
          scope(req.user!),
        )
      ).rows;
      res.json({ data: { branches, items } });
    }),
  );
  r.post(
    '/',
    authorize('customer'),
    h(async (req, res) => {
      const v = createShipmentBody.parse(req.body);
      weight.parse(v.weightKg);
      z.number().max(999999999).multipleOf(0.01).parse(v.codAmount);
      const row = await db.query(
        `INSERT INTO shipping_requests(customer_id,branch_id,destination_id,payload)
 SELECT $1,b.id,d.id,$4 FROM branches b JOIN branches d ON b.company_id=d.company_id JOIN route_prices p ON p.from_governorate=b.governorate_code AND p.to_governorate=d.governorate_code WHERE b.id=$2 AND d.id=$3 AND b.is_active AND d.is_active RETURNING id`,
        [req.user!.id, v.originBranchId, v.destBranchId, v],
      );
      if (!row.rowCount) throw new AppError(422, 'ROUTE', 'المسار غير متاح بين هذين الفرعين');
      res.status(201).json({ data: row.rows[0] });
    }),
  );
  r.post(
    '/:id/close',
    h(async (req, res) => {
      const u = req.user!,
        cancel = u.role === 'customer';
      const reason = cancel ? null : z.string().trim().min(3).max(300).parse(req.body?.reason);
      const result = await db.query(
        `UPDATE shipping_requests q SET status=$5,reason=$6 WHERE ${allowed} AND q.id=$4 AND status='pending'`,
        [...scope(u), z.uuid().parse(req.params.id), cancel ? 'cancelled' : 'rejected', reason],
      );
      if (!result.rowCount) throw unavailable();
      res.status(204).end();
    }),
  );
  r.post(
    '/:id/accept',
    office,
    h(async (req, res) => {
      const u = req.user!,
        id = z.uuid().parse(req.params.id),
        kg = weight.parse(req.body?.weightKg);
      const shipment = await withTransaction(async (tx) => {
        const result = await tx.query(
          `SELECT payload FROM shipping_requests q WHERE ${allowed} AND q.id=$4 AND status='pending' FOR UPDATE`,
          [...scope(u), id],
        );
        if (!result.rowCount) throw unavailable();
        const repo = createShipmentRepository(tx);
        const s = await createShipmentService(repo, (fn) => fn(repo)).create(
          u,
          createShipmentBody.parse({ ...result.rows[0].payload, weightKg: kg }),
        );
        await tx.query(
          "UPDATE shipping_requests SET status='accepted',shipment_id=$2 WHERE id=$1",
          [id, s.id],
        );
        return s;
      });
      res.status(201).json({ data: shipment });
    }),
  );
  return r;
}
