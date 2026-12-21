import type { UpdateVehicleBody } from './vehicle.schema';
import type { Queryable } from '../../db/pool';

export interface VehicleDto {
  id: string;
  plateNumber: string;
  capacityKg: number;
  isActive: boolean;
}

export interface NewVehicle {
  companyId: string;
  plateNumber: string;
  capacityKg: number;
}

export interface VehicleRepository {
  update(companyId: string, id: string, body: UpdateVehicleBody): Promise<boolean | 'busy'>;
  listByCompany(companyId: string): Promise<VehicleDto[]>;
  /** Returns undefined when the plate already exists in the company. */
  insert(vehicle: NewVehicle): Promise<VehicleDto | undefined>;
}

const COLUMNS = `id, plate_number AS "plateNumber", capacity_kg::float AS "capacityKg", is_active AS "isActive"`;

// Repository: SQL only. No business rules here.
export function createVehicleRepository(
  db: Queryable,
  transaction: <T>(work: (tx: Queryable) => Promise<T>) => Promise<T>,
): VehicleRepository {
  return {
    async update(companyId, id, b) {
      return transaction(async (tx) => {
        const vehicle = await tx.query(
          'SELECT id FROM vehicles WHERE company_id=$1 AND id=$2 FOR UPDATE',
          [companyId, id],
        );
        if (!vehicle.rowCount) return false;
        const trips = await tx.query(
          "SELECT id FROM trips WHERE vehicle_id=$1 AND status <> 'closed' LIMIT 1",
          [id],
        );
        if (trips.rowCount) return 'busy' as const;
        const result = await tx.query(
          `UPDATE vehicles SET plate_number=$3,capacity_kg=$4,is_active=$5 WHERE company_id=$1 AND id=$2`,
          [companyId, id, b.plateNumber, b.capacityKg, b.isActive],
        );
        return result.rowCount === 1;
      });
    },
    async listByCompany(companyId) {
      const { rows } = await db.query<VehicleDto>(
        `SELECT ${COLUMNS} FROM vehicles WHERE company_id = $1 ORDER BY plate_number`,
        [companyId],
      );
      return rows;
    },
    async insert(v) {
      const { rows } = await db.query<VehicleDto>(
        `INSERT INTO vehicles (company_id, plate_number, capacity_kg)
         VALUES ($1, $2, $3)
         ON CONFLICT (company_id, plate_number) DO NOTHING
         RETURNING ${COLUMNS}`,
        [v.companyId, v.plateNumber, v.capacityKg],
      );
      return rows[0];
    },
  };
}
