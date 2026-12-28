import { createHash, randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createAuthenticate, type AuthUser, type Role } from '../../middlewares/authenticate';
import { errorHandler } from '../../middlewares/errorHandler';
import type { ShipmentStatus } from '../../shared/domain/shipmentStatus';
import type { NewCollection, ShipmentDto, ShipmentRepository } from './shipment.repository';
import { createShipmentRouters } from './shipment.routes';
import { createShipmentService, MAX_OTP_ATTEMPTS } from './shipment.service';

const secret = randomBytes(32).toString('hex');
const companyA = randomUUID();
const companyB = randomUUID();
const branchDam = randomUUID();
const branchAlp = randomUUID();
const branchOther = randomUUID();

interface Stored extends ShipmentDto {
  otpHash: string;
  attempts: number;
}

// In-memory repository: these tests do not touch a real database.
function createFakeRepo() {
  const shipments: Stored[] = [];
  const logs: { id: string; status: ShipmentStatus }[] = [];
  const collections: NewCollection[] = [];
  const repo: ShipmentRepository = {
    accept: async (id) => {
      shipments.find((s) => s.id === id)!.acceptedAt = new Date().toISOString();
    },
    replaceOtp: async (id, hash) => {
      const s = shipments.find((s) => s.id === id)!;
      s.otpHash = hash;
      s.attempts = 0;
      return true;
    },
    findById: (id) => Promise.resolve(shipments.find((s) => s.id === id)),
    findByTracking: (t) => Promise.resolve(shipments.find((s) => s.trackingNumber === t)),
    list: (_f, companyId, branchId) =>
      Promise.resolve(
        shipments.filter(
          (s) =>
            (!companyId || s.companyId === companyId) &&
            (!branchId || s.originBranchId === branchId || s.destBranchId === branchId),
        ),
      ),
    findBranches: (ids) =>
      Promise.resolve(
        [
          { id: branchDam, company_id: companyA, governorate_code: 'DA' },
          { id: branchAlp, company_id: companyA, governorate_code: 'AL' },
          { id: branchOther, company_id: companyB, governorate_code: 'HO' },
        ].filter((b) => ids.includes(b.id)),
      ),
    findRoutePrice: (from, to) =>
      Promise.resolve(
        from === 'DA' && to === 'AL'
          ? { base_price: 10_000, price_per_kg: 500, est_hours: 5 }
          : undefined,
      ),
    insert: (d) => {
      const id = randomUUID();
      shipments.push({
        id,
        trackingNumber: `AB26${String(shipments.length + 1).padStart(7, '0')}`,
        companyId: d.companyId,
        originBranchId: d.originBranchId,
        destBranchId: d.destBranchId,
        tripId: null,
        senderName: d.senderName,
        senderPhone: d.senderPhone,
        receiverName: d.receiverName,
        receiverPhone: d.receiverPhone,
        goodsType: d.goodsType,
        weightKg: d.weightKg,
        price: d.price,
        codAmount: d.codAmount,
        status: 'received',
        createdAt: new Date().toISOString(),
        otpHash: d.otpHash,
        attempts: 0,
      });
      return Promise.resolve(id);
    },
    updateStatus: (id, status) => {
      const s = shipments.find((x) => x.id === id);
      if (s) s.status = status;
      return Promise.resolve();
    },
    insertLog: (id, status) => {
      logs.push({ id, status });
      return Promise.resolve();
    },
    getOtpState: (id) => {
      const s = shipments.find((x) => x.id === id);
      return Promise.resolve(s ? { hash: s.otpHash, attempts: s.attempts } : undefined);
    },
    bumpOtpAttempts: (id, maxAttempts) => {
      const s = shipments.find((x) => x.id === id);
      if (!s || s.attempts >= maxAttempts) return Promise.resolve(undefined);
      s.attempts += 1;
      return Promise.resolve(s.attempts);
    },
    collectionStatus: async () => null,
    insertCollection: (c) => {
      collections.push(c);
      return Promise.resolve();
    },
    trackingDetails: (t) => {
      const s = shipments.find((x) => x.trackingNumber === t);
      return Promise.resolve(
        s
          ? {
              trackingNumber: s.trackingNumber,
              status: s.status,
              originGovernorate: 'دمشق',
              destGovernorate: 'حلب',
              history: [
                { status: s.status, changedAt: s.createdAt, note: 'private', actorName: 'موظف' },
              ],
            }
          : undefined,
      );
    },
  };
  return { repo, shipments, logs, collections };
}

const makeUser = (role: Role, over: Partial<AuthUser> = {}): AuthUser => ({
  id: randomUUID(),
  role,
  companyId: companyA,
  branchId: branchDam,
  ...over,
});

const tokenFor = (user: AuthUser): string =>
  jwt.sign({ role: user.role, companyId: user.companyId, branchId: user.branchId }, secret, {
    subject: user.id,
  });

let fake: ReturnType<typeof createFakeRepo>;
let service: ReturnType<typeof createShipmentService>;

beforeEach(() => {
  fake = createFakeRepo();
  service = createShipmentService(fake.repo, (work) => work(fake.repo));
});

const body = {
  originBranchId: branchDam,
  destBranchId: branchAlp,
  senderName: 'Sender Name',
  senderPhone: '+963911111111',
  receiverName: 'Receiver Name',
  receiverPhone: '0922222222',
  goodsType: 'fragile' as const,
  weightKg: 20,
  codAmount: 5000,
};

describe('shipmentService.create', () => {
  it('computes the price on the server, logs "received" and returns the OTP once', async () => {
    const created = await service.create(makeUser('branch_staff'), body);
    expect(created.price).toBe(25_000);
    expect(created.status).toBe('received');
    expect(created.deliveryOtp).toMatch(/^[0-9]{6}$/);
    expect(fake.logs).toEqual([{ id: created.id, status: 'received' }]);
    expect(fake.shipments[0].otpHash).toMatch(/^\$2[aby]\$/);
  });

  it('refuses a branch staff member creating from another branch', async () => {
    const user = makeUser('branch_staff', { branchId: branchAlp });
    await expect(service.create(user, body)).rejects.toMatchObject({ status: 403 });
  });

  it('refuses a branch from another company', async () => {
    const user = makeUser('system_admin');
    await expect(
      service.create(user, { ...body, destBranchId: branchOther }),
    ).rejects.toMatchObject({ code: 'INVALID_BRANCH' });
  });

  it('refuses a route without a price', async () => {
    const user = makeUser('system_admin');
    await expect(
      service.create(user, { ...body, originBranchId: branchAlp, destBranchId: branchDam }),
    ).rejects.toMatchObject({ code: 'NO_ROUTE_PRICE' });
  });
});

describe('shipmentService.changeStatus', () => {
  it('requires manifest scans for loaded, in-transit and arrived states', async () => {
    const user = makeUser('branch_staff');
    const s = await service.create(user, body);
    await expect(service.changeStatus(user, s.id, 'loaded')).rejects.toMatchObject({
      status: 409,
      code: 'SCAN_REQUIRED',
    });
    await expect(service.changeStatus(user, s.id, 'arrived')).rejects.toMatchObject({
      status: 409,
      code: 'SCAN_REQUIRED',
    });
  });

  it('rejects a skipped stage with 409', async () => {
    const user = makeUser('branch_staff');
    const s = await service.create(user, body);
    await expect(service.changeStatus(user, s.id, 'arrived')).rejects.toMatchObject({
      status: 409,
      code: 'SCAN_REQUIRED',
    });
  });

  it('restores the recorded stage after an incident without inventing a scan', async () => {
    const user = makeUser('branch_staff');
    const s = await service.create(user, body);
    fake.shipments[0].status = 'loaded';
    await service.changeStatus(user, s.id, 'issue', 'تلف');
    const get = fake.repo.trackingDetails;
    fake.repo.trackingDetails = async (number) => {
      const data = await get(number);
      data?.history.unshift({ status: 'loaded', changedAt: s.createdAt, note: null });
      return data;
    };
    await expect(service.changeStatus(user, s.id, 'arrived')).rejects.toMatchObject({
      code: 'RESOLVE_ISSUE',
    });
    await expect(service.changeStatus(user, s.id, 'returned')).rejects.toMatchObject({
      code: 'RESOLVE_ISSUE',
    });
    await expect(service.changeStatus(user, s.id, 'loaded', '  ')).rejects.toMatchObject({
      code: 'RESOLUTION_REQUIRED',
    });
    expect((await service.changeStatus(user, s.id, 'loaded', 'تم فحص الطرد')).status).toBe(
      'loaded',
    );
  });

  it('forces delivery through the OTP endpoint', async () => {
    const user = makeUser('branch_staff');
    const s = await service.create(user, body);
    await expect(service.changeStatus(user, s.id, 'delivered')).rejects.toMatchObject({
      code: 'USE_DELIVER',
    });
  });

  it('limits a driver to driver statuses', async () => {
    const staff = makeUser('branch_staff');
    const s = await service.create(staff, body);
    await expect(
      service.changeStatus(makeUser('line_driver'), s.id, 'returned'),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('limits branch staff to shipments connected to their branch', async () => {
    const created = await service.create(makeUser('branch_staff'), body);
    const remoteStaff = makeUser('branch_staff', { branchId: branchOther });
    await expect(service.list(remoteStaff, {})).resolves.toEqual([]);
    await expect(service.list(makeUser('branch_staff'), {})).resolves.toHaveLength(1);
    await expect(service.getByTracking(remoteStaff, created.trackingNumber)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('rejects shipment listing for operators without a company', async () => {
    await service.create(makeUser('branch_staff'), body);
    for (const role of ['system_admin', 'branch_staff'] as const) {
      await expect(service.list(makeUser(role, { companyId: null }), {})).rejects.toMatchObject({
        status: 403,
      });
    }
    await expect(
      service.list(makeUser('system_admin', { companyId: companyB }), {}),
    ).resolves.toEqual([]);
  });

  it('blocks users from another company', async () => {
    const s = await service.create(makeUser('branch_staff'), body);
    const stranger = makeUser('system_admin', { companyId: companyB });
    await expect(service.changeStatus(stranger, s.id, 'loaded')).rejects.toMatchObject({
      status: 403,
    });
  });
});

describe('shipmentService.deliver', () => {
  async function arrivedShipment(): Promise<{
    id: string;
    otp: string;
    originUser: AuthUser;
    destinationUser: AuthUser;
  }> {
    const originUser = makeUser('branch_staff');
    const s = await service.create(originUser, body);
    fake.shipments[0]!.status = 'arrived';
    const destinationUser = makeUser('branch_staff', { branchId: branchAlp });
    await service.accept(destinationUser, s.id);
    return { id: s.id, otp: s.deliveryOtp, originUser, destinationUser };
  }

  it('refuses delivery before arrival', async () => {
    const originUser = makeUser('branch_staff');
    const s = await service.create(originUser, body);
    const destinationUser = makeUser('branch_staff', { branchId: branchAlp });
    await expect(service.deliver(destinationUser, s.id, s.deliveryOtp)).rejects.toMatchObject({
      code: 'NOT_ARRIVED',
    });
  });

  it('delivers with the right OTP and records the COD collection', async () => {
    const { id, otp, destinationUser } = await arrivedShipment();
    const done = await service.deliver(destinationUser, id, otp);
    expect(done.status).toBe('delivered');
    expect(fake.collections).toEqual([
      { shipmentId: id, branchId: branchAlp, amount: 5000, collectedBy: destinationUser.id },
    ]);
  });

  it('rechecks the attempt limit after acquiring the shipment lock', async () => {
    const { id, otp, destinationUser } = await arrivedShipment();
    const concurrentService = createShipmentService(fake.repo, async (work) => {
      fake.shipments[0]!.attempts = MAX_OTP_ATTEMPTS;
      return work(fake.repo);
    });
    await expect(concurrentService.deliver(destinationUser, id, otp)).rejects.toMatchObject({
      status: 429,
      code: 'OTP_LOCKED',
    });
    expect(fake.shipments[0]!.status).toBe('arrived');
    expect(fake.collections).toHaveLength(0);
  });

  it('still delivers shipments created with the legacy digest', async () => {
    const { id, otp, destinationUser } = await arrivedShipment();
    fake.shipments[0].otpHash = createHash('sha256').update(otp).digest('hex');
    expect((await service.deliver(destinationUser, id, otp)).status).toBe('delivered');
  });

  it('rejects a wrong OTP and locks after the maximum attempts', async () => {
    const { id, otp, destinationUser } = await arrivedShipment();
    const wrong = otp === '000000' ? '111111' : '000000';
    for (let i = 0; i < MAX_OTP_ATTEMPTS - 1; i += 1) {
      await expect(service.deliver(destinationUser, id, wrong)).rejects.toMatchObject({
        code: 'WRONG_OTP',
      });
    }
    await expect(service.deliver(destinationUser, id, wrong)).rejects.toMatchObject({
      code: 'OTP_LOCKED',
    });
    await expect(service.deliver(destinationUser, id, otp)).rejects.toMatchObject({
      status: 429,
      code: 'OTP_LOCKED',
    });
  });
});

describe('shipmentService.trackPublic', () => {
  it('returns only public fields', async () => {
    const s = await service.create(makeUser('branch_staff'), body);
    const data = await service.trackPublic(s.trackingNumber);
    expect(data.history).toEqual([{ status: s.status, changedAt: s.createdAt }]);
    const detail = await service.getByTracking(makeUser('branch_staff'), s.trackingNumber);
    expect(detail.tracking.history[0].note).toBe('private');
    expect(Object.keys(data).sort()).toEqual(
      [
        'assigned',
        'readyForPickup',
        'destGovernorate',
        'history',
        'originGovernorate',
        'status',
        'trackingNumber',
      ].sort(),
    );
  });
  it('returns 404 for an unknown number', async () => {
    await expect(service.trackPublic('nope')).rejects.toMatchObject({ status: 404 });
  });
});

describe('shipment routes', () => {
  function buildApp(): express.Express {
    const app = express();
    app.use(express.json());
    const { shipmentRouter, publicRouter } = createShipmentRouters(
      service,
      createAuthenticate(secret),
    );
    app.use('/api/public', publicRouter);
    app.use('/api/shipments', shipmentRouter);
    app.use(errorHandler);
    return app;
  }
  const auth = (u: AuthUser): [string, string] => ['Authorization', `Bearer ${tokenFor(u)}`];

  it('requires a token', async () => {
    const res = await request(buildApp()).get('/api/shipments');
    expect(res.status).toBe(401);
  });

  it('forbids a driver from creating a shipment', async () => {
    const res = await request(buildApp())
      .post('/api/shipments')
      .set(...auth(makeUser('line_driver')))
      .send(body);
    expect(res.status).toBe(403);
  });

  it('validates the body', async () => {
    const res = await request(buildApp())
      .post('/api/shipments')
      .set(...auth(makeUser('branch_staff')))
      .send({ ...body, weightKg: -1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('creates a shipment (201) and rejects an invalid id with 400', async () => {
    const user = makeUser('branch_staff');
    const created = await request(buildApp())
      .post('/api/shipments')
      .set(...auth(user))
      .send(body);
    expect(created.status).toBe(201);
    expect(created.headers['cache-control']).toBe('no-store');
    expect(created.body.data.deliveryOtp).toMatch(/^[0-9]{6}$/);

    const bad = await request(buildApp())
      .patch('/api/shipments/not-a-uuid/status')
      .set(...auth(user))
      .send({ status: 'loaded' });
    expect(bad.status).toBe(400);
  });

  it('serves public tracking without a token', async () => {
    const s = await service.create(makeUser('branch_staff'), body);
    const res = await request(buildApp()).get(`/api/public/track/${s.trackingNumber}`);
    expect(res.status).toBe(200);
    expect(res.body.data.trackingNumber).toBe(s.trackingNumber);
    expect(res.body.data.senderPhone).toBeUndefined();
  });
});

it('requires destination custody, records it once, and invalidates the previous code', async () => {
  const origin = makeUser('branch_staff'),
    dest = makeUser('branch_staff', { branchId: branchAlp }),
    manager = makeUser('system_admin');
  const s = await service.create(origin, body);
  await expect(service.accept(dest, s.id)).rejects.toMatchObject({ code: 'NOT_ARRIVED' });
  fake.shipments[0].status = 'arrived';
  await expect(service.deliver(manager, s.id, s.deliveryOtp)).rejects.toMatchObject({
    code: 'HANDOVER_REQUIRED',
  });
  await expect(service.accept(origin, s.id)).rejects.toMatchObject({ status: 403 });
  await expect(
    service.accept(makeUser('branch_staff', { companyId: companyB, branchId: branchAlp }), s.id),
  ).rejects.toMatchObject({ status: 403 });
  await service.accept(dest, s.id);
  await service.accept(dest, s.id);
  expect(fake.logs.filter((l) => l.status === 'arrived')).toHaveLength(1);
  const input = { identityChecked: true, reason: 'locked' } as const;
  await expect(service.reissue(dest, s.id, input)).rejects.toMatchObject({ status: 403 });
  fake.shipments[0].attempts = 5;
  const code = await service.reissue(manager, s.id, input);
  await expect(service.deliver(dest, s.id, s.deliveryOtp)).rejects.toMatchObject({
    code: 'WRONG_OTP',
  });
  expect((await service.deliver(dest, s.id, code.deliveryOtp)).status).toBe('delivered');
  await expect(service.reissue(manager, s.id, input)).rejects.toMatchObject({ status: 409 });
});
it('requires reasons and restricts pre-loading returns to the origin', async () => {
  const origin = makeUser('branch_staff'),
    s = await service.create(origin, body);
  await expect(service.changeStatus(origin, s.id, 'returned')).rejects.toMatchObject({
    code: 'REASON_REQUIRED',
  });
  await expect(
    service.changeStatus(
      makeUser('branch_staff', { branchId: branchAlp }),
      s.id,
      'returned',
      'رفض',
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect((await service.changeStatus(origin, s.id, 'returned', 'إلغاء')).status).toBe('returned');
});
