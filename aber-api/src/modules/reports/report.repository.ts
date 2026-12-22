import { listTasks } from './tasks';
import type { AuthUser } from '../../middlewares/authenticate';
import type { Queryable } from '../../db/pool';

export interface CollectionEntry {
  id: string;
  trackingNumber: string;
  amount: number;
  settled: boolean;
  settledAt: string | null;
  settledBy: string | null;
}

export interface Activity {
  at: string;
  actor: string | null;
  category: 'shipment' | 'trip' | 'settlement';
  action: string;
  reference: string;
}
export interface BranchDailyReport {
  ledger?: {
    opening: number;
    paid: number;
    closing: number;
    expenses: {
      date: string;
      actor: string;
      voucher: string;
      amount: number;
      description: string;
    }[];
  };
  activity: Activity[];
  fromDate?: string;
  collections: CollectionEntry[];
  date: string;
  branchId: string;
  branchName: string;
  shipmentsCount: number;
  totalWeightKg: number;
  totalPrice: number;
  totalCod: number; // COD declared on shipments created at the origin branch
  collectedCod: number; // COD collected at this branch on the selected date
  settledCod: number;
  pendingCod: number;
  byStatus: Record<string, number>;
}

export interface ReportRepository {
  tasks(user: AuthUser): ReturnType<typeof listTasks>;
  settle(companyId: string, managerId: string, id: string): Promise<boolean>;
  /** Branch name, or undefined when the branch is not in the company. */
  findBranchName(companyId: string, branchId: string): Promise<string | undefined>;
  /** Shipments created at the branch on the given day (Asia/Damascus). */
  branchDaily(
    companyId: string,
    branchId: string,
    date: string,
    fromDate?: string,
  ): Promise<Omit<BranchDailyReport, 'branchName' | 'branchId' | 'date'>>;
}

const TIME_ZONE = 'Asia/Damascus';

interface Row {
  status: string;
  count: number;
  weight: number;
  price: number;
  cod: number;
}

// Repository: SQL only. No business rules here.
export function createReportRepository(db: Queryable): ReportRepository {
  return {
    tasks: (user) => listTasks(db, user),
    async settle(companyId, managerId, id) {
      const result = await db.query(
        `UPDATE collections c
            SET settled = true, settled_at = now(), settled_by = $2
           FROM branches b, shipments s
          WHERE c.id = $3 AND NOT c.settled
            AND b.id = c.branch_id AND b.company_id = $1
            AND s.id = c.shipment_id AND s.company_id = $1`,
        [companyId, managerId, id],
      );
      return result.rowCount === 1;
    },
    async findBranchName(companyId, branchId) {
      const { rows } = await db.query<{ name: string }>(
        `SELECT name FROM branches WHERE id = $1 AND company_id = $2`,
        [branchId, companyId],
      );
      return rows[0]?.name;
    },
    async branchDaily(companyId, branchId, date, fromDate = date) {
      const { rows } = await db.query<Row>(
        `SELECT status::text AS status,
                count(*)::int AS count,
                COALESCE(sum(weight_kg), 0)::float AS weight,
                COALESCE(sum(price), 0)::float AS price,
                COALESCE(sum(cod_amount), 0)::float AS cod
           FROM shipments
          WHERE company_id = $1 AND origin_branch_id = $2
            AND created_at >= ($4::date::timestamp AT TIME ZONE '${TIME_ZONE}')
            AND created_at <  ((($3::date + 1)::timestamp) AT TIME ZONE '${TIME_ZONE}')
          GROUP BY status`,
        [companyId, branchId, date, fromDate],
      );
      const collectionResult = await db.query<{
        ledger: BranchDailyReport['ledger'];
        collected: number;
        settled: number;
        pending: number;
        entries: CollectionEntry[];
      }>(
        `SELECT COALESCE(sum(amount), 0)::float AS collected,
                COALESCE(sum(amount) FILTER (WHERE settled), 0)::float AS settled,
                COALESCE(sum(amount) FILTER (WHERE NOT settled), 0)::float AS pending,
                COALESCE(json_agg(json_build_object(
                  'id', c.id, 'trackingNumber', s.tracking_number, 'amount', c.amount,
                  'settled', c.settled, 'settledAt', c.settled_at, 'settledBy', u.full_name
                ) ORDER BY c.settled, c.collected_at DESC, c.id), '[]') AS entries,
 (WITH period AS (SELECT $4::date::timestamp AT TIME ZONE 'Asia/Damascus' AS lo, ($2::date+1)::timestamp AT TIME ZONE 'Asia/Damascus' AS hi)
 SELECT json_build_object(
 'opening',coalesce(sum(x.amount) FILTER(WHERE x.collected_at<lo AND (x.settled_at IS NULL OR x.settled_at>=lo)),0),
 'paid',coalesce(sum(x.amount) FILTER(WHERE x.settled_at>=lo AND x.settled_at<hi),0),
 'closing',coalesce(sum(x.amount) FILTER(WHERE x.settled_at IS NULL OR x.settled_at>=hi),0),
 'expenses',coalesce((SELECT json_agg(json_build_object('date',e.spent_on,'actor',a.full_name,'voucher',e.voucher,'amount',e.amount,'description',e.description) ORDER BY e.spent_on DESC,e.created_at DESC) FROM branch_expenses e JOIN users a ON a.id=e.recorded_by WHERE e.branch_id=$1 AND e.spent_on BETWEEN $4::date AND $2::date),'[]'))
 FROM collections x CROSS JOIN period WHERE x.branch_id=$1 AND x.collected_at<hi) AS ledger
           FROM collections c
           JOIN shipments s ON s.id = c.shipment_id AND s.company_id = $3
           LEFT JOIN users u ON u.id = c.settled_by AND u.company_id = $3
          WHERE c.branch_id = $1
            AND collected_at >= ($4::date::timestamp AT TIME ZONE '${TIME_ZONE}')
            AND collected_at <  ((($2::date + 1)::timestamp) AT TIME ZONE '${TIME_ZONE}')`,
        [branchId, date, companyId, fromDate],
      );
      const collection = collectionResult.rows[0];
      const activity = await db.query<Activity>(
        `WITH period AS (SELECT $3::date::timestamp AT TIME ZONE '${TIME_ZONE}' AS lo,
           ($4::date+1)::timestamp AT TIME ZONE '${TIME_ZONE}' AS hi),
         events AS (
           SELECT l.changed_at AS event_time,l.changed_by AS actor_id,'shipment' AS category,
             CASE WHEN l.status='arrived' AND l.changed_at=s.accepted_at AND l.changed_by=s.accepted_by THEN 'handover'
                  WHEN l.status='arrived' AND l.changed_at=s.otp_reissued_at THEN 'reissue'
                  ELSE l.status::text END AS action,s.tracking_number AS reference
           FROM shipment_status_log l JOIN shipments s ON s.id=l.shipment_id CROSS JOIN period
           WHERE s.company_id=$1 AND $2 IN (s.origin_branch_id,s.dest_branch_id)
             AND l.changed_at>=lo AND l.changed_at<hi
           UNION ALL
           SELECT e.recorded_at,e.actor_id,'trip',e.action,a.name || ' ← ' || b.name || ' · ' || to_char(t.departure_at AT TIME ZONE '${TIME_ZONE}','DD/MM HH24:MI')
           FROM trip_dispatch_events e JOIN trips t ON t.id=e.trip_id
           JOIN branches a ON a.id=t.from_branch_id JOIN branches b ON b.id=t.to_branch_id CROSS JOIN period
           WHERE t.company_id=$1 AND $2 IN (a.id,b.id) AND e.recorded_at>=lo AND e.recorded_at<hi
           UNION ALL
           SELECT c.settled_at,c.settled_by,'settlement','settle',s.tracking_number
           FROM collections c JOIN shipments s ON s.id=c.shipment_id CROSS JOIN period
           WHERE s.company_id=$1 AND c.branch_id=$2 AND c.settled AND c.settled_at>=lo AND c.settled_at<hi
         )
         SELECT event_time AS "at",u.full_name AS actor,category,action,reference FROM events
         LEFT JOIN users u ON u.id=actor_id AND u.company_id=$1
         ORDER BY event_time DESC,reference,action`,
        [companyId, branchId, fromDate, date],
      );
      const byStatus: Record<string, number> = {};
      let shipmentsCount = 0;
      let totalWeightKg = 0;
      let totalPrice = 0;
      let totalCod = 0;
      for (const r of rows) {
        byStatus[r.status] = r.count;
        shipmentsCount += r.count;
        totalWeightKg += r.weight;
        totalPrice += r.price;
        totalCod += r.cod;
      }
      return {
        ledger: collection.ledger,
        activity: activity.rows,
        shipmentsCount,
        totalWeightKg,
        totalPrice,
        totalCod,
        collectedCod: collection.collected,
        settledCod: collection.settled,
        pendingCod: collection.pending,
        collections: collection.entries,
        byStatus,
      };
    },
  };
}
