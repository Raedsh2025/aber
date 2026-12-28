import { journeySql } from './journey';
import type { Queryable } from '../../db/pool';
import type { ShipmentStatus } from '../../shared/domain/shipmentStatus';
import type { CreateShipmentBody, ListQuery } from './shipment.schema';

export type GoodsType = 'normal' | 'fragile' | 'refrigerated';

export interface ShipmentDto {
  acceptedAt?: string | null;
  acceptedByName?: string | null;
  deliveredAt?: string | null;
  id: string;
  trackingNumber: string;
  companyId: string;
  originBranchId: string;
  destBranchId: string;
  tripId: string | null;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  goodsType: GoodsType;
  weightKg: number;
  price: number;
  codAmount: number;
  status: ShipmentStatus;
  createdAt: string;
}

export interface BranchRow {
  id: string;
  company_id: string;
  governorate_code: string;
}

export interface RoutePriceRow {
  base_price: number;
  price_per_kg: number;
  est_hours: number;
}

export interface NewShipment extends CreateShipmentBody {
  companyId: string;
  price: number;
  otpHash: string;
  createdBy: string;
}

export interface CollectionStatus {
  amount: number;
  collectedAt: string;
  settled: boolean;
  settledAt: string | null;
}

export interface NewCollection {
  shipmentId: string;
  branchId: string;
  amount: number;
  collectedBy: string;
}

export interface TrackingDetails {
  journey?: { event: string; changedAt: string }[];
  assigned?: boolean;
  readyForPickup?: boolean;
  trackingNumber: string;
  status: ShipmentStatus;
  originGovernorate: string;
  destGovernorate: string;
  history: {
    status: ShipmentStatus;
    changedAt: string;
    actorName?: string | null;
    note: string | null;
  }[];
}

export interface ShipmentRepository {
  accept(id: string, actor: string): Promise<void>;
  replaceOtp(id: string, hash: string): Promise<boolean>;
  findById(id: string, lock?: boolean): Promise<ShipmentDto | undefined>;
  findByTracking(trackingNumber: string): Promise<ShipmentDto | undefined>;
  list(
    filters: ListQuery,
    companyId: string | null,
    branchId?: string | null,
  ): Promise<ShipmentDto[]>;
  findBranches(ids: string[]): Promise<BranchRow[]>;
  findRoutePrice(from: string, to: string): Promise<RoutePriceRow | undefined>;
  insert(data: NewShipment): Promise<string>;
  updateStatus(id: string, status: ShipmentStatus): Promise<void>;
  insertLog(
    shipmentId: string,
    status: ShipmentStatus,
    note: string | null,
    by: string | null,
  ): Promise<void>;
  getOtpState(id: string): Promise<{ hash: string; attempts: number } | undefined>;
  bumpOtpAttempts(id: string, maxAttempts: number, hash: string): Promise<number | undefined>;
  collectionStatus(shipmentId: string): Promise<CollectionStatus | null>;
  insertCollection(collection: NewCollection): Promise<void>;
  trackingDetails(trackingNumber: string): Promise<TrackingDetails | undefined>;
}

const LIST_LIMIT = 200;

// Aliases turn snake_case columns into camelCase directly in SQL.
const SELECT = `
  SELECT s.id, s.tracking_number AS "trackingNumber", s.company_id AS "companyId",
         s.origin_branch_id AS "originBranchId", s.dest_branch_id AS "destBranchId",
         s.trip_id AS "tripId", s.sender_name AS "senderName", s.sender_phone AS "senderPhone",
         s.receiver_name AS "receiverName", s.receiver_phone AS "receiverPhone",
         s.goods_type AS "goodsType", s.weight_kg::float AS "weightKg",
         s.price::float AS price, s.cod_amount::float AS "codAmount",
         s.accepted_at AS "acceptedAt", (SELECT full_name FROM users WHERE id=s.accepted_by) AS "acceptedByName",
 s.delivered_at AS "deliveredAt",s.status, s.created_at AS "createdAt"
    FROM shipments s`;

// Repository: SQL only. No business rules here.
export function createShipmentRepository(db: Queryable): ShipmentRepository {
  return {
    async accept(id, actor) {
      await db.query(
        'UPDATE shipments SET accepted_at=now(),accepted_by=$2,updated_at=now() WHERE id=$1',
        [id, actor],
      );
    },
    async replaceOtp(id, hash) {
      const result = await db.query(
        `UPDATE shipments SET delivery_otp_hash=$2,otp_attempts=0,otp_reissued_at=now(),updated_at=now()
 WHERE id=$1 AND (otp_reissued_at IS NULL OR otp_reissued_at <= now()-interval '1 minute')`,
        [id, hash],
      );
      return result.rowCount === 1;
    },
    async findById(id, lock = false) {
      const { rows } = await db.query<ShipmentDto>(
        `${SELECT} WHERE s.id = $1 ${lock ? 'FOR UPDATE OF s' : ''}`,
        [id],
      );
      return rows[0];
    },

    async findByTracking(trackingNumber) {
      const { rows } = await db.query<ShipmentDto>(`${SELECT} WHERE s.tracking_number = $1`, [
        trackingNumber,
      ]);
      return rows[0];
    },

    async list(filters, companyId, branchId) {
      const where: string[] = [];
      const values: unknown[] = [];
      // "?" in the SQL piece is replaced with the next $n placeholder. Values are never concatenated.
      const add = (sql: string, value: unknown): void => {
        values.push(value);
        where.push(sql.replaceAll('?', `$${values.length}`));
      };

      if (companyId) add('s.company_id = ?', companyId);
      if (branchId) add('(s.origin_branch_id = ? OR s.dest_branch_id = ?)', branchId);
      if (branchId && filters.direction) {
        add(
          filters.direction === 'outgoing' ? 's.origin_branch_id = ?' : 's.dest_branch_id = ?',
          branchId,
        );
        if (filters.direction === 'pending')
          where.push("s.status='arrived' AND s.accepted_at IS NULL");
        if (filters.direction === 'ready')
          where.push("s.status='arrived' AND s.accepted_at IS NOT NULL");
      }
      if (filters.stage === 'active') where.push("s.status NOT IN ('delivered','returned')");
      if (filters.stage === 'finished') where.push("s.status IN ('delivered','returned')");
      if (filters.status) add('s.status = ?', filters.status);
      if (filters.tripId) add('s.trip_id = ?', filters.tripId);
      if (filters.branchId) {
        add('(s.origin_branch_id = ? OR s.dest_branch_id = ?)', filters.branchId);
      }
      if (filters.search) {
        add('(s.tracking_number ILIKE ? OR s.receiver_name ILIKE ?)', `%${filters.search}%`);
      }

      const queue = branchId && (!filters.order || filters.order === 'queue');
      const order =
        queue && filters.direction === 'pending'
          ? "(SELECT min(changed_at) FROM shipment_status_log WHERE shipment_id=s.id AND status='arrived') ASC NULLS LAST"
          : queue && filters.direction === 'ready'
            ? 's.accepted_at ASC'
            : filters.order === 'oldest'
              ? 's.created_at ASC'
              : 's.created_at DESC';
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const { rows } = await db.query<ShipmentDto>(
        `${SELECT} ${clause} ORDER BY ${order},s.id DESC LIMIT ${filters.limit ?? LIST_LIMIT} OFFSET $${values.length + 1}`,
        [...values, filters.offset ?? 0],
      );
      return rows;
    },

    async findBranches(ids) {
      const { rows } = await db.query<BranchRow>(
        'SELECT id, company_id, governorate_code FROM branches WHERE is_active AND id = ANY($1::uuid[])',
        [ids],
      );
      return rows;
    },

    async findRoutePrice(from, to) {
      const { rows } = await db.query<RoutePriceRow>(
        `SELECT base_price::float AS base_price, price_per_kg::float AS price_per_kg,
                est_hours::float AS est_hours
           FROM route_prices WHERE from_governorate = $1 AND to_governorate = $2`,
        [from, to],
      );
      return rows[0];
    },

    async insert(d) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO shipments
           (company_id, origin_branch_id, dest_branch_id, sender_name, sender_phone,
            receiver_name, receiver_phone, goods_type, weight_kg, price, cod_amount,
            delivery_otp_hash, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        [
          d.companyId,
          d.originBranchId,
          d.destBranchId,
          d.senderName,
          d.senderPhone,
          d.receiverName,
          d.receiverPhone,
          d.goodsType,
          d.weightKg,
          d.price,
          d.codAmount,
          d.otpHash,
          d.createdBy,
        ],
      );
      const row = rows[0];
      if (!row) throw new Error('Insert did not return an id');
      return row.id;
    },

    async updateStatus(id, status) {
      await db.query(
        `UPDATE shipments
            SET status = $2::shipment_status,
                delivered_at = CASE WHEN $2::shipment_status = 'delivered' THEN now() ELSE delivered_at END,
                updated_at = now()
          WHERE id = $1`,
        [id, status],
      );
    },

    async insertLog(shipmentId, status, note, by) {
      await db.query(
        `INSERT INTO shipment_status_log (shipment_id, status, note, changed_by)
         VALUES ($1,$2,$3,$4)`,
        [shipmentId, status, note, by],
      );
    },

    async getOtpState(id) {
      const { rows } = await db.query<{ hash: string; attempts: number }>(
        'SELECT delivery_otp_hash AS hash, otp_attempts AS attempts FROM shipments WHERE id = $1',
        [id],
      );
      return rows[0];
    },

    async bumpOtpAttempts(id, maxAttempts, hash) {
      const { rows } = await db.query<{ attempts: number }>(
        `UPDATE shipments
            SET otp_attempts = otp_attempts + 1
          WHERE id = $1 AND otp_attempts < $2 AND delivery_otp_hash=$3
          RETURNING otp_attempts AS attempts`,
        [id, maxAttempts, hash],
      );
      return rows[0]?.attempts;
    },

    async collectionStatus(shipmentId) {
      const { rows } = await db.query<CollectionStatus>(
        `SELECT amount::float AS amount, collected_at AS "collectedAt", settled, settled_at AS "settledAt"
         FROM collections WHERE shipment_id = $1`,
        [shipmentId],
      );
      return rows[0] ?? null;
    },
    async insertCollection(c) {
      await db.query(
        `INSERT INTO collections (shipment_id, branch_id, amount, collected_by)
         VALUES ($1,$2,$3,$4) ON CONFLICT (shipment_id) DO NOTHING`,
        [c.shipmentId, c.branchId, c.amount, c.collectedBy],
      );
    },

    async trackingDetails(trackingNumber) {
      const head = await db.query<{
        id: string;
        trackingNumber: string;
        assigned: boolean;
        readyForPickup: boolean;
        status: ShipmentStatus;
        originGovernorate: string;
        journey: TrackingDetails['journey'];
        destGovernorate: string;
      }>(
        `SELECT ${journeySql} AS journey,s.id, s.tracking_number AS "trackingNumber", s.status, s.trip_id IS NOT NULL AS assigned, (s.status='arrived' AND s.accepted_at IS NOT NULL) AS "readyForPickup",
                og.name_ar AS "originGovernorate", dg.name_ar AS "destGovernorate"
           FROM shipments s
           JOIN branches ob ON ob.id = s.origin_branch_id
           JOIN governorates og ON og.code = ob.governorate_code
           JOIN branches dbr ON dbr.id = s.dest_branch_id
           JOIN governorates dg ON dg.code = dbr.governorate_code
          WHERE s.tracking_number = $1`,
        [trackingNumber],
      );
      const row = head.rows[0];
      if (!row) return undefined;

      const history = await db.query<TrackingDetails['history'][number]>(
        `SELECT l.status, l.changed_at AS "changedAt", l.note, u.full_name AS "actorName"
           FROM shipment_status_log l LEFT JOIN users u ON u.id=l.changed_by
          WHERE l.shipment_id = $1 ORDER BY l.id ASC`,
        [row.id],
      );
      // Internal history includes staff notes. Public responses are projected in the service.
      return {
        trackingNumber: row.trackingNumber,
        status: row.status,
        assigned: row.assigned,
        readyForPickup: row.readyForPickup,
        originGovernorate: row.originGovernorate,
        destGovernorate: row.destGovernorate,
        journey: row.journey,
        history: history.rows,
      };
    },
  };
}
