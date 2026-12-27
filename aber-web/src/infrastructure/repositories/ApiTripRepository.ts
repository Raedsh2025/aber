import type { Manifest, ScanResult, ScanType, Trip, TripStatus } from '@/domain/entities/Trip';
import type {
  CreateTripInput,
  TripRepository,
  TripResources,
  TripSuggestion,
} from '@/domain/repositories/TripRepository';
import { http } from '../http/httpClient';

interface Envelope<T> {
  data: T;
}

export class ApiTripRepository implements TripRepository {
  async dispatch(
    id: string,
    body:
      | { action: 'accept' | 'handover' }
      | { action: 'ready'; branchId: string }
      | { action: 'decline' | 'resolve'; note: string }
      | { action: 'report'; category: string; note: string },
  ) {
    const response = await http.post<Envelope<Trip>>('/trips/' + id + '/dispatch', body);
    return response.data.data;
  }
  async incident(trip: string, shipmentId: string, category: string, note: string) {
    await http.post('/trips/' + trip + '/incident', { shipmentId, category, note });
  }
  async suggest(
    originBranchId: string,
    destBranchId: string,
    weightKg: number,
  ): Promise<TripSuggestion[]> {
    const res = await http.get<Envelope<TripSuggestion[]>>('/trips/suggest', {
      params: { originBranchId, destBranchId, weightKg },
    });
    return res.data.data;
  }
  async setAssignment(tripId: string, shipmentId: string, assign: boolean): Promise<Trip> {
    const res = await http.post<Envelope<Trip>>(
      '/trips/' + tripId + (assign ? '/assign' : '/unassign'),
      { shipmentId },
    );
    return res.data.data;
  }
  async updateResources(tripId: string, body: TripResources): Promise<Trip> {
    const res = await http.patch<Envelope<Trip>>('/trips/' + tripId + '/resources', body);
    return res.data.data;
  }
  async create(input: CreateTripInput): Promise<Trip> {
    const res = await http.post<Envelope<Trip>>('/trips', input);
    return res.data.data;
  }

  async list(status?: TripStatus, openOnly = false): Promise<Trip[]> {
    const rows = new Map<string, Trip>();
    for (let offset = 0; ; offset += 200) {
      const res = await http.get<Envelope<Trip[]>>('/trips', {
        params: { status, open: openOnly ? '1' : undefined, offset: offset || undefined },
      });
      const page = res.data.data;
      const before = rows.size;
      for (const trip of page) rows.set(trip.id, trip);
      if (page.length < 200 || rows.size === before) return [...rows.values()];
    }
  }

  async getManifest(tripId: string): Promise<Manifest> {
    const res = await http.get<Envelope<Manifest>>(`/trips/${tripId}/manifest`);
    return res.data.data;
  }

  async scan(tripId: string, trackingNumber: string, type: ScanType): Promise<ScanResult> {
    const res = await http.post<Envelope<ScanResult>>(`/trips/${tripId}/scan`, {
      trackingNumber,
      type,
    });
    return res.data.data;
  }

  async changeStatus(tripId: string, status: TripStatus): Promise<Trip> {
    const res = await http.patch<Envelope<Trip>>(`/trips/${tripId}/status`, { status });
    return res.data.data;
  }
}
