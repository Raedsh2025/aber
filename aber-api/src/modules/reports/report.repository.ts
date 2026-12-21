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

export interface BranchDailyReport {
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
    async branchDaily(companyId, branchId, date) {
      const { rows } = await db.query<Row>(
        `SELECT status::text AS status,
                count(*)::int AS count,
                COALESCE(sum(weight_kg), 0)::float AS weight,
                COALESCE(sum(price), 0)::float AS price,
                COALESCE(sum(cod_amount), 0)::float AS cod
           FROM shipments
          WHERE company_id = $1 AND origin_branch_id = $2
            AND created_at >= ($3::date::timestamp AT TIME ZONE '${TIME_ZONE}')
            AND created_at <  ((($3::date + 1)::timestamp) AT TIME ZONE '${TIME_ZONE}')
          GROUP BY status`,
        [companyId, branchId, date],
      );
      const collectionResult = await db.query<{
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
                ) ORDER BY c.settled, c.collected_at DESC, c.id), '[]') AS entries
           FROM collections c
           JOIN shipments s ON s.id = c.shipment_id AND s.company_id = $3
           LEFT JOIN users u ON u.id = c.settled_by AND u.company_id = $3
          WHERE c.branch_id = $1
            AND collected_at >= ($2::date::timestamp AT TIME ZONE '${TIME_ZONE}')
            AND collected_at <  ((($2::date + 1)::timestamp) AT TIME ZONE '${TIME_ZONE}')`,
        [branchId, date, companyId],
      );
      const collection = collectionResult.rows[0];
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
