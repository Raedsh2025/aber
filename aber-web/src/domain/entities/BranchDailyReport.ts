import type { ShipmentStatus } from './Shipment';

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
