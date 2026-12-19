import type { ShipmentStatus } from './Shipment';

export interface BranchDailyReport {
  date: string; // YYYY-MM-DD
  branchId: string;
  branchName: string;
  shipmentsCount: number;
  totalWeightKg: number;
  totalPrice: number;
  totalCod: number; // COD declared on shipments created at the origin branch
  collectedCod: number;
  settledCod: number;
  pendingCod: number;
  byStatus: Partial<Record<ShipmentStatus, number>>;
}
