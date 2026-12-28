import type {
  GoodsType,
  PublicTracking,
  ShipmentDetail,
  Shipment,
  ShipmentStatus,
} from '../entities/Shipment';

export interface CreateShipmentInput {
  originBranchId: string;
  destBranchId: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  goodsType: GoodsType;
  weightKg: number;
  codAmount: number;
}

export interface ShipmentFilters {
  stage?: 'active' | 'finished';
  order?: 'newest' | 'oldest' | 'queue';
  offset?: number;
  limit?: number;
  direction?: 'incoming' | 'outgoing' | 'pending' | 'ready';
  status?: ShipmentStatus;
  branchId?: string;
  tripId?: string;
  search?: string;
}

export interface ShipmentRepository {
  create(input: CreateShipmentInput): Promise<Shipment>;
  list(filters?: ShipmentFilters): Promise<Shipment[]>;
  getByTrackingNumber(trackingNumber: string): Promise<ShipmentDetail>;
  changeStatus(id: string, status: ShipmentStatus, note?: string): Promise<Shipment>;
  deliver(id: string, otp: string): Promise<Shipment>;
  trackPublic(trackingNumber: string): Promise<PublicTracking>;
}
