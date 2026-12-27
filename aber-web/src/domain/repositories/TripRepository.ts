import type { Manifest, ScanResult, ScanType, Trip, TripStatus } from '../entities/Trip';

export interface CreateTripInput {
  fromBranchId: string;
  toBranchId: string;
  driverId?: string;
  vehicleId?: string;
  estimatedArrivalAt?: string;
  departureAt: string; // ISO
  capacityKg?: number;
}

export type TripSuggestion = Pick<Trip, 'id' | 'departureAt' | 'freeKg'> & {
  ready?: boolean;
  driverName?: string;
  plateNumber?: string | null;
};
export interface TripResources {
  driverId?: string;
  vehicleId?: string;
}
export interface TripRepository {
  suggest(
    originBranchId: string,
    destBranchId: string,
    weightKg: number,
  ): Promise<TripSuggestion[]>;
  setAssignment(tripId: string, shipmentId: string, assign: boolean): Promise<Trip>;
  updateResources(tripId: string, body: TripResources): Promise<Trip>;
  create(input: CreateTripInput): Promise<Trip>;
  list(status?: TripStatus, openOnly?: boolean): Promise<Trip[]>;
  getManifest(tripId: string): Promise<Manifest>;
  scan(tripId: string, trackingNumber: string, type: ScanType): Promise<ScanResult>;
  changeStatus(tripId: string, status: TripStatus): Promise<Trip>;
}
