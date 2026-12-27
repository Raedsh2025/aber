import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Queryable } from '../../db/pool';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { AppError } from '../../shared/AppError';

const message = z.string().trim().min(3).max(500);
const unavailable = () => new AppError(409, 'UNAVAILABLE', 'العملية غير متاحة أو تم تسجيلها سابقاً');
export function createSupportRouter(db: Queryable, auth: RequestHandler) {
  const r = Router();
  r.use(auth);
  r.get(
    '/',
    h(async (req, res) => {
      const u = req.user!;
      const events = await db.query(
        `WITH events AS (
 SELECT 'q:'||q.id||':'||q.status||':'||coalesce(s.status::text,'')||CASE WHEN s.status='arrived' AND s.accepted_at IS NOT NULL THEN ':ready' ELSE '' END AS key,
 coalesce(s.tracking_number,b.name||' ← '||d.name) AS title,
 CASE WHEN s.status='arrived' AND s.accepted_at IS NOT NULL THEN 'ready' ELSE q.status END AS kind,
 s.status::text AS progress, '/requests?request='||q.id AS link, CASE WHEN q.status='pending' THEN q.created_at
 WHEN s.status='arrived' AND s.accepted_at IS NOT NULL THEN s.accepted_at
 WHEN q.status='accepted' THEN (SELECT min(changed_at) FROM shipment_status_log WHERE shipment_id=s.id AND status=s.status
   AND id>coalesce((SELECT max(id) FROM shipment_status_log WHERE shipment_id=s.id AND status<>s.status),0)) END AS stamp
 FROM shipping_requests q JOIN branches b ON b.id=q.branch_id JOIN branches d ON d.id=q.destination_id LEFT JOIN shipments s ON s.id=q.shipment_id
 WHERE ($2='customer' AND q.customer_id=$1) OR (($2='system_admin' OR ($2 IN ('branch_staff','branch_manager') AND q.branch_id=$3)) AND q.status='pending')
 UNION ALL SELECT 'service:'||q.id||':'||(q.reply IS NOT NULL)::text,s.tracking_number,CASE WHEN q.reply IS NULL THEN 'complaint' ELSE 'reply' END,NULL,'/requests?request='||q.id,q.service_at
 FROM shipping_requests q JOIN shipments s ON s.id=q.shipment_id
 WHERE ($2='system_admin' AND q.complaint IS NOT NULL AND q.reply IS NULL) OR ($2='customer' AND q.customer_id=$1 AND q.reply IS NOT NULL)
 UNION ALL SELECT 't:'||t.id||':'||t.status||':'||t.departure_at::text,b.name||' ← '||d.name,'trip',t.status::text,'/driver/trips/'||t.id,
 CASE t.status WHEN 'arrived' THEN t.arrived_at WHEN 'in_transit' THEN t.departed_at
 WHEN 'loading' THEN (SELECT min(scanned_at) FROM manifest_scans WHERE trip_id=t.id AND scan_type='load')
 ELSE coalesce((SELECT max(recorded_at) FROM trip_dispatch_events WHERE trip_id=t.id AND action='replace'),t.created_at) END
 FROM trips t JOIN branches b ON b.id=t.from_branch_id JOIN branches d ON d.id=t.to_branch_id
 WHERE $2='line_driver' AND t.driver_id=$1 AND t.status<>'closed')
 SELECT e.*,r.event_key IS NOT NULL AS seen FROM events e LEFT JOIN event_reads r ON r.user_id=$1 AND r.event_key=e.key ORDER BY seen,stamp DESC NULLS LAST,e.key`,
        [u.id, u.role, u.branchId],
      );
      res.json({ data: events.rows });
    }),
  );
  r.post(
    '/read',
    h(async (req, res) => {
      const key = z.string().min(1).max(150).parse(req.body?.key);
      await db.query(
        'INSERT INTO event_reads(user_id,event_key) VALUES($1,$2) ON CONFLICT DO NOTHING',
        [req.user!.id, key],
      );
      res.status(204).end();
    }),
  );
  r.post(
    '/:id/complaint',
    authorize('customer'),
    h(async (req, res) => {
      const result = await db.query(
        'UPDATE shipping_requests SET complaint=$3,service_at=now() WHERE id=$1 AND customer_id=$2 AND shipment_id IS NOT NULL AND complaint IS NULL',
        [z.uuid().parse(req.params.id), req.user!.id, message.parse(req.body?.message)],
      );
      if (!result.rowCount) throw unavailable();
      res.status(204).end();
    }),
  );
  r.post(
    '/:id/reply',
    authorize('system_admin'),
    h(async (req, res) => {
      const result = await db.query(
        'UPDATE shipping_requests SET reply=$3,service_at=now(),replied_by=$2 WHERE id=$1 AND complaint IS NOT NULL AND reply IS NULL',
        [z.uuid().parse(req.params.id), req.user!.id, message.parse(req.body?.message)],
      );
      if (!result.rowCount) throw unavailable();
      res.status(204).end();
    }),
  );
  r.post(
    '/:id/rating',
    authorize('customer'),
    h(async (req, res) => {
      const result = await db.query(
        "UPDATE shipping_requests q SET rating=$3 FROM shipments s WHERE q.id=$1 AND q.customer_id=$2 AND q.rating IS NULL AND s.id=q.shipment_id AND s.status='delivered'",
        [
          z.uuid().parse(req.params.id),
          req.user!.id,
          z.coerce.number().int().min(1).max(5).parse(req.body?.rating),
        ],
      );
      if (!result.rowCount) throw unavailable();
      res.status(204).end();
    }),
  );
  return r;
}
