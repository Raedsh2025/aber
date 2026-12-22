import { isBranchRole } from '../../middlewares/authenticate';
import type { AuthUser } from '../../middlewares/authenticate';
import { AppError } from '../../shared/AppError';
import { canTransition } from '../../shared/domain/shipmentStatus';
import { canTripTransition, type TripStatus } from '../../shared/domain/tripStatus';
import type { ShipmentDto, ShipmentRepository } from '../shipments/shipment.repository';
import { matchManifest, type ManifestRow, type ManifestSummary } from './manifest';
import type { TripDto, TripRepository, TripSuggestion } from './trip.repository';
import type {
  DispatchBody,
  IncidentBody,
  Resources,
  CreateTripBody,
  ScanBody,
  SuggestQuery,
  TripListQuery,
} from './trip.schema';

export interface TripRepos {
  trips: TripRepository;
  shipments: ShipmentRepository;
}

/** Runs the work in one database transaction. The real one is wired in server.ts. */
export type TripTransaction = <T>(work: (tx: TripRepos) => Promise<T>) => Promise<T>;

export interface ScanResult {
  duplicate: boolean;
  shipment: ShipmentDto;
}

export interface TripService {
  create(user: AuthUser, body: CreateTripBody): Promise<TripDto>;
  list(user: AuthUser, filters: TripListQuery): Promise<TripDto[]>;
  suggest(user: AuthUser, query: SuggestQuery): Promise<TripSuggestion[]>;
  manifest(
    user: AuthUser,
    tripId: string,
  ): Promise<{ trip: TripDto; shipments: ManifestRow[]; summary: ManifestSummary }>;
  assign(user: AuthUser, tripId: string, shipmentId: string): Promise<TripDto>;
  unassign(user: AuthUser, tripId: string, shipmentId: string): Promise<TripDto>;
  resources(user: AuthUser, tripId: string, body: Resources): Promise<TripDto>;
  dispatch(user: AuthUser, tripId: string, body: DispatchBody): Promise<TripDto>;
  incident(user: AuthUser, tripId: string, body: IncidentBody): Promise<void>;
  scan(user: AuthUser, tripId: string, body: ScanBody): Promise<ScanResult>;
  changeStatus(user: AuthUser, tripId: string, next: TripStatus): Promise<TripDto>;
}

function requireCompany(user: AuthUser): string {
  if (!user.companyId) throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بشركة');
  return user.companyId;
}

/** Company scope for everyone. A driver can only work on trips assigned to them. */
function assertTripAccess(user: AuthUser, trip: TripDto): void {
  if (trip.companyId !== user.companyId) {
    throw new AppError(403, 'FORBIDDEN', 'لا تملك صلاحية على هذه الرحلة');
  }
  if (user.role === 'line_driver' && trip.driverId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', 'هذه الرحلة ليست مسندة إليك');
  }
  if (
    isBranchRole(user.role) &&
    user.branchId !== trip.fromBranchId &&
    user.branchId !== trip.toBranchId
  ) {
    throw new AppError(403, 'FORBIDDEN', 'هذه الرحلة ليست ضمن نطاق فرعك');
  }
}

async function mustFindTrip(
  repo: TripRepository,
  id: string,
  lock = false,
  viewer?: string,
): Promise<TripDto> {
  const trip = await repo.findById(id, lock, viewer);
  if (!trip) throw new AppError(404, 'NOT_FOUND', 'الرحلة غير موجودة');
  return trip;
}

async function validateResources(
  repo: TripRepository,
  companyId: string,
  body: Resources & { capacityKg?: number },
  moving = false,
): Promise<number> {
  if (body.driverId) {
    const driver = await repo.findDriver(body.driverId);
    if (driver?.licenseExpired && !moving)
      throw new AppError(422, 'EXPIRED_LICENSE', 'انتهت صلاحية رخصة السائق');
    if (
      !driver ||
      driver.company_id !== companyId ||
      driver.role !== 'line_driver' ||
      !driver.is_active
    ) {
      throw new AppError(422, 'INVALID_DRIVER', 'سائق غير صالح');
    }
  }

  let capacityKg = body.capacityKg;
  if (body.vehicleId) {
    const vehicle = await repo.findVehicle(body.vehicleId);
    if (!vehicle || vehicle.company_id !== companyId || !vehicle.is_active) {
      throw new AppError(422, 'INVALID_VEHICLE', 'مركبة غير صالحة');
    }
    capacityKg = Math.min(capacityKg ?? vehicle.capacity_kg, vehicle.capacity_kg);
  }
  if (capacityKg === undefined) throw new AppError(400, 'VALIDATION_ERROR', 'السعة مطلوبة');

  return capacityKg;
}

async function checkAvailability(
  repo: TripRepository,
  booking: import('./trip.repository').Booking,
  active: boolean,
  operating = false,
) {
  const conflict = await repo.conflict(booking, active, operating);
  if (conflict)
    throw new AppError(
      409,
      'RESOURCE_BUSY',
      (conflict === 'driver' ? 'السائق مرتبط' : 'المركبة مرتبطة') + ' برحلة أخرى في هذه الفترة',
    );
}
async function checkCrew(
  repo: TripRepository,
  trip: TripDto,
  confirming: false | 'ready' | 'handover' = false,
) {
  if (!trip.driverId || !trip.vehicleId)
    throw new AppError(409, 'CREW_REQUIRED', 'عيّن سائقاً ومركبة أولاً');
  if ((!trip.driverAcceptedAt && confirming !== 'handover') || (!confirming && !trip.driverReadyAt))
    throw new AppError(409, 'DRIVER_NOT_READY', 'بانتظار قبول السائق وتأكيد الجاهزية');
  if (trip.dispatchAlert) throw new AppError(409, 'OPEN_ALERT', 'يجب معالجة بلاغ الرحلة أولاً');
  await validateResources(
    repo,
    trip.companyId,
    {
      driverId: trip.driverId,
      vehicleId: trip.vehicleId,
    },
    trip.status === 'in_transit' || trip.status === 'arrived',
  );
  await checkAvailability(repo, trip, true, true);
}
export function createTripService(repos: TripRepos, transaction: TripTransaction): TripService {
  return {
    async create(user, body) {
      const companyId = requireCompany(user);
      const branches = await repos.trips.findBranchCompanies([body.fromBranchId, body.toBranchId]);
      const sameCompany =
        branches.length === 2 && branches.every((b) => b.company_id === companyId);
      if (!sameCompany) throw new AppError(422, 'INVALID_BRANCH', 'فرع غير صالح');

      return transaction(async (tx) => {
        const capacityKg = await validateResources(tx.trips, companyId, body);
        await checkAvailability(tx.trips, body, false);
        const id = await tx.trips.insert({
          companyId,
          fromBranchId: body.fromBranchId,
          toBranchId: body.toBranchId,
          driverId: body.driverId ?? null,
          vehicleId: body.vehicleId ?? null,
          departureAt: body.departureAt,
          estimatedArrivalAt: body.estimatedArrivalAt ?? null,
          capacityKg,
        });
        return mustFindTrip(tx.trips, id);
      });
    },

    list(user, filters) {
      const companyId = requireCompany(user);
      if (isBranchRole(user.role) && !user.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بفرع');
      }
      return repos.trips.list(
        filters,
        companyId,
        user.role === 'line_driver' ? user.id : null,
        isBranchRole(user.role) ? user.branchId : null,
      );
    },

    suggest(user, q) {
      if (isBranchRole(user.role) && q.originBranchId !== user.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'يمكنك اقتراح رحلات الانطلاق من فرعك فقط');
      }
      return repos.trips.suggest(
        requireCompany(user),
        q.originBranchId,
        q.destBranchId,
        q.weightKg,
      );
    },

    async manifest(user, tripId) {
      const trip = await mustFindTrip(
        repos.trips,
        tripId,
        false,
        user.role === 'line_driver' ? user.id : undefined,
      );
      assertTripAccess(user, trip);
      const shipments = await repos.trips.manifest(tripId);
      return { trip, shipments, summary: matchManifest(shipments) };
    },

    async assign(user, tripId, shipmentId) {
      return transaction(async (tx) => {
        // Lock the trip first so two assignments cannot both pass the capacity check.
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);
        if (isBranchRole(user.role) && user.branchId !== trip.fromBranchId) {
          throw new AppError(403, 'FORBIDDEN', 'إسناد الشحنات متاح لفرع الانطلاق فقط');
        }
        if (trip.status !== 'scheduled' && trip.status !== 'loading') {
          throw new AppError(409, 'TRIP_NOT_OPEN', 'الرحلة مغلقة أمام الإسناد');
        }

        const shipment = await tx.shipments.findById(shipmentId, true);
        if (!shipment) throw new AppError(404, 'NOT_FOUND', 'الشحنة غير موجودة');
        if (shipment.companyId !== trip.companyId) {
          throw new AppError(403, 'FORBIDDEN', 'لا تملك صلاحية على هذه الشحنة');
        }
        if (
          shipment.originBranchId !== trip.fromBranchId ||
          shipment.destBranchId !== trip.toBranchId
        ) {
          throw new AppError(422, 'ROUTE_MISMATCH', 'مسار الشحنة لا يطابق مسار الرحلة');
        }
        if (shipment.tripId) throw new AppError(409, 'ALREADY_ASSIGNED', 'الشحنة مسندة لرحلة');
        if (shipment.status !== 'received') {
          throw new AppError(409, 'INVALID_STATE', 'يمكن إسناد الشحنات المستلمة فقط');
        }
        if (shipment.weightKg > trip.freeKg) {
          throw new AppError(409, 'CAPACITY_EXCEEDED', 'السعة المتبقية لا تكفي وزن الشحنة', {
            freeKg: trip.freeKg,
            weightKg: shipment.weightKg,
          });
        }

        await tx.trips.assignShipment(tripId, shipmentId);
        await tx.shipments.insertLog(shipmentId, 'received', 'إسناد إلى الرحلة ' + tripId, user.id);
        return mustFindTrip(tx.trips, tripId);
      });
    },

    async dispatch(user, tripId, body) {
      return transaction(async (tx) => {
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);
        if (user.role !== (body.action === 'resolve' ? 'system_admin' : 'line_driver'))
          throw new AppError(403, 'FORBIDDEN', 'الإجراء غير متاح لهذا الحساب');
        if (trip.status === 'closed' || trip.custodyComplete)
          throw new AppError(409, 'CLOSED', 'الرحلة مغلقة');
        let note: string | undefined;
        const moving = trip.status === 'in_transit' || trip.status === 'arrived';
        if (moving && (body.action === 'accept' || body.action === 'ready'))
          throw new AppError(
            409,
            'HANDOVER_REQUIRED',
            'الرحلة انطلقت بالفعل. حدّث البيان لتأكيد تسلّم العهدة',
          );
        switch (body.action) {
          case 'handover':
            if (!moving || trip.driverReadyAt)
              throw new AppError(409, 'INVALID_HANDOVER', 'تسلّم العهدة غير متاح في هذه المرحلة');
            await checkCrew(tx.trips, trip, 'handover');
            if (!trip.driverAcceptedAt)
              await tx.trips.event(trip.id, user.id, 'accept', 'قبول عهدة رحلة جارية');
            await tx.trips.event(trip.id, user.id, 'ready', 'تأكيد تسلم العهدة أثناء الرحلة');
            return mustFindTrip(tx.trips, trip.id);
          case 'accept':
            if (trip.driverAcceptedAt) throw new AppError(409, 'ACCEPTED', 'تم قبول الرحلة مسبقاً');
            break;
          case 'decline':
            if (trip.status !== 'scheduled' || trip.dispatchAlert)
              throw new AppError(409, 'IN_PROGRESS', 'تواصل مع المدير لتغيير السائق');
            note = body.note;
            break;
          case 'ready':
            if (body.branchId !== trip.fromBranchId || trip.driverReadyAt)
              throw new AppError(409, 'CHECK_ORIGIN', 'تحقق من نقطة انطلاق الرحلة أو حدّث الصفحة');
            await checkCrew(tx.trips, trip, 'ready');
            note = 'تأكيد الحضور في فرع الانطلاق';
            break;
          case 'report':
            if (trip.dispatchAlert) throw new AppError(409, 'OPEN_ALERT', 'هناك بلاغ مفتوح');
            note =
              { breakdown: 'عطل المركبة', delay: 'تأخير', accident: 'حادث', other: 'أخرى' }[
                body.category
              ] +
              ' · ' +
              body.note;
            break;
          case 'resolve':
            if (!trip.dispatchAlert) throw new AppError(409, 'NO_ALERT', 'لا يوجد بلاغ مفتوح');
            note = body.note;
            break;
        }
        await tx.trips.event(trip.id, user.id, body.action, note);
        return mustFindTrip(tx.trips, trip.id);
      });
    },
    async resources(user, tripId, body) {
      return transaction(async (tx) => {
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);
        if (user.role !== 'system_admin')
          throw new AppError(403, 'FORBIDDEN', 'التعديل للإدارة العامة فقط');
        const replacement = trip.status === 'in_transit' || trip.status === 'arrived';
        if (
          trip.status === 'closed' ||
          (replacement &&
            ((body.vehicleId && trip.vehicleId && body.vehicleId !== trip.vehicleId) ||
              (!(body.vehicleId && !trip.vehicleId) &&
                (!body.driverId || body.driverId === trip.driverId))))
        )
          throw new AppError(409, 'TRIP_NOT_OPEN', 'يمكن تغيير السائق فقط أثناء الرحلة');
        if (
          replacement &&
          trip.status === 'arrived' &&
          !trip.dispatchAlert &&
          !(await tx.trips.manifest(tripId)).some(
            (r) => !r.acceptedAt && r.status !== 'returned' && r.status !== 'delivered',
          )
        )
          throw new AppError(409, 'COMPLETE', 'سُلّمت العهدة بالفعل');
        if (
          body.vehicleId &&
          trip.vehicleId &&
          body.vehicleId !== trip.vehicleId &&
          (await tx.trips.manifest(tripId)).some((row) => row.loaded)
        )
          throw new AppError(409, 'ALREADY_LOADED', 'لا يمكن تبديل المركبة بعد تحميل الشحنات');
        const capacity = await validateResources(tx.trips, trip.companyId, {
          driverId: body.driverId ?? trip.driverId ?? undefined,
          vehicleId: body.vehicleId ?? trip.vehicleId ?? undefined,
          capacityKg:
            body.vehicleId && body.vehicleId !== trip.vehicleId ? undefined : trip.capacityKg,
        });
        if (capacity < trip.loadedKg)
          throw new AppError(409, 'CAPACITY_EXCEEDED', 'سعة المركبة أقل من الوزن المسند');
        await checkAvailability(
          tx.trips,
          {
            ...trip,
            driverId: body.driverId ?? trip.driverId,
            vehicleId: body.vehicleId ?? trip.vehicleId,
          },
          trip.status !== 'scheduled',
        );
        if (body.driverId && body.driverId !== trip.driverId)
          await tx.trips.event(
            tripId,
            user.id,
            'replace',
            (trip.driverId ?? '—') + ' → ' + body.driverId,
          );
        await tx.trips.updateResources(
          tripId,
          body.driverId ?? trip.driverId,
          body.vehicleId ?? trip.vehicleId,
          capacity,
        );
        return mustFindTrip(tx.trips, tripId);
      });
    },
    async unassign(user, tripId, shipmentId) {
      return transaction(async (tx) => {
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);
        if (
          user.role !== 'system_admin' &&
          !(isBranchRole(user.role) && user.branchId === trip.fromBranchId)
        )
          throw new AppError(403, 'FORBIDDEN', 'فك الإسناد متاح لفرع الانطلاق أو الإدارة العامة');
        if (trip.status !== 'scheduled' && trip.status !== 'loading')
          throw new AppError(409, 'TRIP_NOT_OPEN', 'انطلقت الرحلة بالفعل');
        const shipment = await tx.shipments.findById(shipmentId, true);
        if (!shipment || shipment.tripId !== tripId || shipment.companyId !== trip.companyId)
          throw new AppError(409, 'NOT_IN_TRIP', 'الشحنة غير مسندة لهذه الرحلة');
        if (shipment.status !== 'received' || (await tx.trips.hasScan(tripId, shipmentId, 'load')))
          throw new AppError(409, 'INVALID_STATE', 'يمكن فك إسناد الشحنة المستلمة قبل التحميل فقط');
        await tx.trips.assignShipment(null, shipmentId);
        await tx.shipments.insertLog(
          shipmentId,
          'received',
          'فك الإسناد عن الرحلة ' + tripId,
          user.id,
        );
        return mustFindTrip(tx.trips, tripId);
      });
    },
    async incident(user, tripId, body) {
      return transaction(async (tx) => {
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);
        if (user.role !== 'line_driver' || trip.status === 'closed')
          throw new AppError(403, 'FORBIDDEN', 'البلاغ لسائق الرحلة المفتوحة فقط');
        const s = await tx.shipments.findById(body.shipmentId, true);
        if (!s || s.companyId !== trip.companyId || s.tripId !== trip.id)
          throw new AppError(409, 'NOT_IN_TRIP', 'الشحنة خارج البيان');
        if (s.acceptedAt || !canTransition(s.status, 'issue'))
          throw new AppError(409, 'INVALID_STATE', 'لا يمكن تسجيل بلاغ في الحالة الحالية');
        const label = { damage: 'تلف', missing: 'فقدان', delay: 'تأخير', other: 'أخرى' }[
          body.category
        ];
        await tx.shipments.updateStatus(s.id, 'issue');
        await tx.shipments.insertLog(
          s.id,
          'issue',
          'بلاغ السائق · ' + label + ' · ' + body.note,
          user.id,
        );
      });
    },
    async scan(user, tripId, body) {
      const branchLoad = isBranchRole(user.role) && body.type === 'load';
      if (!branchLoad && user.role !== 'line_driver' && user.role !== 'system_admin') {
        throw new AppError(403, 'FORBIDDEN', 'المسح غير متاح لهذا الحساب');
      }
      return transaction(async (tx) => {
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);

        if (branchLoad && user.branchId !== trip.fromBranchId)
          throw new AppError(403, 'FORBIDDEN', 'التحميل متاح لفرع الإرسال فقط');
        const found = await tx.shipments.findByTracking(body.trackingNumber);
        if (!found || found.tripId !== tripId) {
          throw new AppError(409, 'NOT_IN_TRIP', 'هذه الشحنة ليست ضمن بيان الرحلة');
        }
        const shipment = (await tx.shipments.findById(found.id, true)) ?? found;

        // Scanning the same QR twice is harmless: nothing changes.
        if (await tx.trips.hasScan(tripId, shipment.id, body.type)) {
          return { duplicate: true, shipment };
        }

        if (shipment.status === 'issue')
          throw new AppError(409, 'UNRESOLVED_ISSUE', 'عالج مشكلة الشحنة قبل المسح');
        if (body.type === 'load' || trip.status === 'arrived') await checkCrew(tx.trips, trip);
        if (body.type === 'load') {
          if (trip.status !== 'scheduled' && trip.status !== 'loading') {
            throw new AppError(409, 'TRIP_NOT_LOADING', 'التحميل غير متاح في حالة الرحلة الحالية');
          }
          if (!canTransition(shipment.status, 'loaded')) {
            throw new AppError(409, 'INVALID_TRANSITION', 'انتقال الحالة غير مسموح');
          }
          if (trip.status === 'scheduled') await tx.trips.updateStatus(tripId, 'loading');
          await tx.shipments.updateStatus(shipment.id, 'loaded');
          await tx.shipments.insertLog(shipment.id, 'loaded', null, user.id);
        } else {
          if (trip.status !== 'arrived') {
            throw new AppError(409, 'TRIP_NOT_ARRIVING', 'أكّد وصول الرحلة قبل مسح التفريغ');
          }
          if (!(await tx.trips.hasScan(tripId, shipment.id, 'load'))) {
            throw new AppError(409, 'NOT_LOADED', 'الشحنة لم تُمسح عند التحميل');
          }
          if (!canTransition(shipment.status, 'arrived')) {
            throw new AppError(409, 'INVALID_TRANSITION', 'انتقال الحالة غير مسموح');
          }
          await tx.shipments.updateStatus(shipment.id, 'arrived');
          await tx.shipments.insertLog(shipment.id, 'arrived', null, user.id);
        }

        await tx.trips.insertScan(tripId, shipment.id, body.type, user.id);
        const updated = (await tx.shipments.findById(shipment.id)) ?? shipment;
        return { duplicate: false, shipment: updated };
      });
    },

    async changeStatus(user, tripId, next) {
      if (user.role !== 'line_driver' && user.role !== 'system_admin') {
        throw new AppError(403, 'FORBIDDEN', 'تغيير حالة الرحلة متاح للسائق أو الإدارة العامة');
      }
      return transaction(async (tx) => {
        const trip = await mustFindTrip(tx.trips, tripId, true);
        assertTripAccess(user, trip);
        if (user.role === 'line_driver' && next === 'closed') {
          throw new AppError(403, 'FORBIDDEN', 'إغلاق الرحلة من صلاحية الإدارة العامة فقط');
        }
        if (!canTripTransition(trip.status, next)) {
          throw new AppError(409, 'INVALID_TRANSITION', 'انتقال حالة الرحلة غير مسموح');
        }

        if (trip.dispatchAlert)
          throw new AppError(409, 'OPEN_ALERT', 'يجب معالجة بلاغ الرحلة أولاً');
        if (next !== 'closed') await checkCrew(tx.trips, trip);
        const rows = await tx.trips.manifest(tripId);
        if (next === 'in_transit') {
          const { notLoaded } = matchManifest(rows);
          if (notLoaded.length)
            throw new AppError(
              409,
              'INCOMPLETE_LOAD',
              'أكمل التحميل أو فك إسناد الشحنات المتبقية',
              { notLoaded },
            );
          const loaded = rows.filter((r) => r.loaded && r.status !== 'returned');
          if (loaded.length === 0) {
            throw new AppError(409, 'EMPTY_TRIP', 'لا توجد شحنات محمّلة في الرحلة');
          }
          for (const row of loaded) {
            const current = await tx.shipments.findById(row.id, true);
            if (current?.status !== 'loaded')
              throw new AppError(409, 'UNRESOLVED_ISSUE', 'عالج مشكلات الشحنات قبل الانطلاق');
          }
          for (const row of loaded) {
            await tx.shipments.updateStatus(row.id, 'in_transit');
            await tx.shipments.insertLog(row.id, 'in_transit', null, user.id);
          }
        }
        if (next === 'closed') {
          const { notLoaded, missing } = matchManifest(rows);
          if (notLoaded.length > 0 || missing.length > 0) {
            throw new AppError(
              409,
              'MANIFEST_MISMATCH',
              'لا يمكن إغلاق الرحلة قبل مطابقة جميع الشحنات المسندة',
              { notLoaded, missing },
            );
          }
          const pending = rows.filter(
            (r) =>
              r.status === 'issue' ||
              (r.arrived && !r.acceptedAt && r.status !== 'delivered' && r.status !== 'returned'),
          );
          if (pending.length)
            throw new AppError(
              409,
              'HANDOVER_REQUIRED',
              'أكمل تأكيد العهدة وعالج المشكلات قبل الإغلاق',
              { pending: pending.map((r) => r.trackingNumber) },
            );
        }
        await tx.trips.updateStatus(tripId, next);
        return mustFindTrip(tx.trips, tripId);
      });
    },
  };
}
