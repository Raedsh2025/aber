import type { Queryable } from '../../db/pool';
import type { AuthUser } from '../../middlewares/authenticate';

export interface Task {
  kind: string;
  ref: string;
  label: string;
}

// Scope is always derived from the authenticated account, never query parameters.
export async function listTasks(db: Queryable, user: AuthUser): Promise<Task[]> {
  if (user.role === 'system_admin')
    return (
      await db.query<Task>(
        "SELECT 'approval' AS kind, id AS ref, name AS label FROM companies WHERE status='pending' ORDER BY name,id",
      )
    ).rows;
  if (!user.companyId) return [];
  const route = ` FROM trips t JOIN branches a ON a.id=t.from_branch_id
    JOIN branches b ON b.id=t.to_branch_id WHERE t.company_id=$1 AND t.status <> 'closed' `;
  if (user.role === 'line_driver')
    return (
      await db.query<Task>(
        `SELECT CASE WHEN t.driver_accepted_at IS NULL THEN 'accept'
      WHEN t.driver_ready_at IS NULL THEN 'ready' ELSE t.status::text END AS kind,
      t.id AS ref, a.name || ' ← ' || b.name || ' · ' || to_char(t.departure_at AT TIME ZONE 'Asia/Damascus','DD/MM HH24:MI') AS label
      ${route} AND t.driver_id=$2 AND t.dispatch_alert IS NULL
      AND (t.status <> 'arrived' OR EXISTS (SELECT 1 FROM shipments s WHERE s.trip_id=t.id AND s.status='in_transit'))
      ORDER BY t.departure_at,t.id`,
        [user.companyId, user.id],
      )
    ).rows;
  const manager = user.role === 'company_admin';
  if (!manager && (user.role !== 'branch_staff' || !user.branchId)) return [];
  const alerts = manager
    ? (
        await db.query<Task>(
          `SELECT CASE WHEN t.dispatch_alert IS NOT NULL THEN 'alert' ELSE 'resources' END AS kind,
    t.id AS ref, a.name || ' ← ' || b.name AS label ${route}
    AND (t.dispatch_alert IS NOT NULL OR t.driver_id IS NULL OR t.vehicle_id IS NULL)
    ORDER BY t.dispatch_alert IS NULL,t.departure_at,t.id`,
          [user.companyId],
        )
      ).rows
    : [];
  const parcels = await db.query<Task>(
    `SELECT CASE WHEN s.status='issue' THEN 'issue'
    WHEN s.status='received' THEN 'assign' WHEN s.accepted_at IS NULL THEN 'handover' ELSE 'deliver' END AS kind,
    s.tracking_number AS ref, a.name || ' ← ' || b.name AS label
    FROM shipments s JOIN branches a ON a.id=s.origin_branch_id JOIN branches b ON b.id=s.dest_branch_id
    WHERE s.company_id=$1 AND (
      (s.status='issue' AND ($2::uuid IS NULL OR $2 IN (a.id,b.id))) OR
      (s.status='received' AND s.trip_id IS NULL AND ($2 IS NULL OR a.id=$2)) OR
      (s.status='arrived' AND (b.id=$2 OR ($2 IS NULL AND s.accepted_at IS NOT NULL))))
    ORDER BY s.status='issue' DESC,s.status='arrived' DESC,s.created_at,s.id`,
    [user.companyId, manager ? null : user.branchId],
  );
  return [...alerts, ...parcels.rows];
}
