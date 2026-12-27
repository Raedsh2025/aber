import { dispatchBlocker } from '../trips/dispatchBlocker';
import { isBranchRole } from '../../middlewares/authenticate';
import type { Queryable } from '../../db/pool';
import type { AuthUser } from '../../middlewares/authenticate';

export interface Task {
  kind: string;
  ref: string;
  label: string;
  date?: string;
  since?: string | null;
}

// Scope is always derived from the authenticated account, never query parameters.
export async function listTasks(db: Queryable, user: AuthUser): Promise<Task[]> {
  if (!user.companyId) return [];
  const route = ` FROM trips t JOIN branches a ON a.id=t.from_branch_id
    JOIN branches b ON b.id=t.to_branch_id
    ${dispatchBlocker}
    WHERE t.company_id=$1 AND t.status <> 'closed' `;
  if (user.role === 'line_driver')
    return (
      await db.query<Task>(
        `SELECT CASE WHEN t.status IN ('in_transit','arrived') AND t.driver_ready_at IS NULL THEN 'take_custody'
      WHEN t.driver_accepted_at IS NULL THEN 'accept'
      WHEN t.driver_ready_at IS NULL THEN 'ready' ELSE t.status::text END AS kind,
      t.id AS ref, a.name || ' ← ' || b.name || ' · ' || to_char(t.departure_at AT TIME ZONE 'Asia/Damascus','DD/MM HH24:MI') AS label
      ${route} AND t.driver_id=$2 AND t.dispatch_alert IS NULL
      AND ((t.status IN ('scheduled','loading') AND t.driver_accepted_at IS NULL)
        OR (busy.id IS NULL AND t.vehicle_id IS NOT NULL))
      AND (t.status <> 'arrived' OR EXISTS (SELECT 1 FROM shipments s WHERE s.trip_id=t.id AND s.status='in_transit'))
      ORDER BY CASE WHEN t.status IN ('in_transit','arrived') THEN 0
 WHEN t.status='loading' OR t.driver_ready_at IS NOT NULL THEN 1 ELSE 2 END,t.departure_at,t.id`,
        [user.companyId, user.id],
      )
    ).rows;
  const manager = user.role === 'system_admin';
  if (!manager && (!isBranchRole(user.role) || !user.branchId)) return [];
  const tripTasks = manager
    ? (
        await db.query<Task>(
          `SELECT CASE WHEN t.dispatch_alert IS NOT NULL THEN 'alert'
      WHEN finished.ready THEN 'close' ELSE 'resources' END AS kind,
    CASE WHEN t.dispatch_alert IS NOT NULL THEN (SELECT max(recorded_at) FROM trip_dispatch_events WHERE trip_id=t.id AND action='report')
    WHEN finished.ready THEN greatest(t.arrived_at,(SELECT max(accepted_at) FROM shipments WHERE trip_id=t.id))
    ELSE greatest(t.created_at,(SELECT max(recorded_at) FROM trip_dispatch_events WHERE trip_id=t.id AND action IN ('decline','replace'))) END AS since,
    t.id AS ref, a.name || ' ← ' || b.name || ' · ' ||
      to_char(t.departure_at AT TIME ZONE 'Asia/Damascus','DD/MM HH24:MI') AS label
    FROM trips t JOIN branches a ON a.id=t.from_branch_id JOIN branches b ON b.id=t.to_branch_id
    CROSS JOIN LATERAL (
      SELECT t.status='arrived' AND NOT EXISTS (
        SELECT 1 FROM shipments s WHERE s.trip_id=t.id AND s.status<>'returned'
          AND (s.status='issue' OR (s.accepted_at IS NULL AND s.status<>'delivered')
            OR NOT EXISTS (SELECT 1 FROM manifest_scans m WHERE m.trip_id=t.id AND m.shipment_id=s.id AND m.scan_type='load')
            OR NOT EXISTS (SELECT 1 FROM manifest_scans m WHERE m.trip_id=t.id AND m.shipment_id=s.id AND m.scan_type='arrive'))
      ) AS ready
    ) finished
    WHERE t.company_id=$1 AND t.status<>'closed'
      AND (t.dispatch_alert IS NOT NULL OR t.driver_id IS NULL OR t.vehicle_id IS NULL OR finished.ready)
    ORDER BY t.dispatch_alert IS NULL,since NULLS LAST,t.id`,
          [user.companyId],
        )
      ).rows
    : [];
  // One review link per branch and Damascus collection day, including older unpaid days.
  const settlements = manager
    ? (
        await db.query<Task>(
          `SELECT 'settlement' AS kind, b.id AS ref,
        to_char(c.collected_at AT TIME ZONE 'Asia/Damascus','YYYY-MM-DD') AS date,
        b.name || ' · ' || count(*) || ' قيد التسوية' AS label
      FROM collections c JOIN branches b ON b.id=c.branch_id
      JOIN shipments s ON s.id=c.shipment_id AND s.company_id=b.company_id
      WHERE b.company_id=$1 AND NOT c.settled
      GROUP BY b.id,b.name,date ORDER BY date,b.name,b.id`,
          [user.companyId],
        )
      ).rows
    : [];
  const scope = [user.companyId, manager ? null : user.branchId];
  const requests = await db.query<Task>(
    `SELECT CASE WHEN q.status='pending' THEN 'request' ELSE 'complaint' END AS kind,
      CASE WHEN q.status='pending' THEN q.created_at ELSE q.service_at END AS since,
      q.id AS ref, a.name || ' ← ' || b.name || ' · ' ||
        COALESCE(s.tracking_number, q.payload->>'senderName', '') AS label
    FROM shipping_requests q JOIN branches a ON a.id=q.branch_id
    JOIN branches b ON b.id=q.destination_id LEFT JOIN shipments s ON s.id=q.shipment_id
    WHERE a.company_id=$1 AND ($2::uuid IS NULL OR a.id=$2)
      AND (q.status='pending' OR ($2 IS NULL AND q.complaint IS NOT NULL AND q.reply IS NULL))
    ORDER BY q.status='pending',since NULLS LAST,q.id`,
    scope,
  );
  const parcels = await db.query<Task>(
    `SELECT CASE WHEN s.status='issue' THEN 'issue'
      WHEN s.status='received' AND s.trip_id IS NOT NULL THEN 'load'
      WHEN s.status='received' THEN 'assign'
      WHEN s.accepted_at IS NULL THEN 'handover' ELSE 'deliver' END AS kind,
      CASE WHEN s.status='arrived' AND s.accepted_at IS NOT NULL THEN s.accepted_at
      WHEN s.status='arrived' THEN (SELECT min(changed_at) FROM shipment_status_log WHERE shipment_id=s.id AND status='arrived')
      WHEN s.status='received' AND s.trip_id IS NOT NULL THEN greatest((SELECT driver_ready_at FROM trips WHERE id=s.trip_id), (SELECT max(changed_at) FROM shipment_status_log WHERE shipment_id=s.id AND status='received'))
      ELSE coalesce((SELECT max(changed_at) FROM shipment_status_log WHERE shipment_id=s.id AND status=s.status),s.created_at) END AS since,
      s.tracking_number AS ref, a.name || ' ← ' || b.name AS label
    FROM shipments s JOIN branches a ON a.id=s.origin_branch_id JOIN branches b ON b.id=s.dest_branch_id
    WHERE s.company_id=$1 AND (
      (s.status='issue' AND ($2::uuid IS NULL OR $2 IN (a.id,b.id))) OR
      (s.status='received' AND ($2 IS NULL OR a.id=$2) AND
        (s.trip_id IS NULL OR EXISTS (
          SELECT 1 FROM trips t ${dispatchBlocker}
          WHERE t.id=s.trip_id AND t.company_id=$1 AND t.from_branch_id=a.id
          AND t.status IN ('scheduled','loading') AND t.dispatch_alert IS NULL
          AND t.driver_id IS NOT NULL AND t.vehicle_id IS NOT NULL
          AND t.driver_ready_at IS NOT NULL AND t.driver_accepted_at IS NOT NULL AND busy.id IS NULL
        ))) OR
      (s.status='arrived' AND (b.id=$2 OR ($2 IS NULL AND s.accepted_at IS NOT NULL))))
    ORDER BY s.status='issue' DESC,s.status='arrived' DESC,since NULLS LAST,s.id`,
    scope,
  );
  return [...tripTasks, ...settlements, ...requests.rows, ...parcels.rows];
}
