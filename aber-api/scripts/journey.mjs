// Run only on a brand new, isolated local demo database. Never clears a database.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import local from '../dist/scripts/localDatabase.js';
const { database } = local.localConfig(process.env.ABER_QA_URL);
if (!/^aber_qa_[a-z0-9_]+$/.test(database))
  throw Error('Use a new local aber_qa_* database in ABER_QA_URL');
const password = randomBytes(16).toString('hex');
Object.assign(process.env, {
  DATABASE_URL: process.env.ABER_QA_URL,
  DATABASE_SSL: 'false',
  DEMO_PASSWORD: password,
  JWT_SECRET: randomBytes(32).toString('hex'),
  NODE_ENV: 'test',
});
function run(file, ...args) {
  execFileSync(process.execPath, ['dist/scripts/' + file + '.js', ...args], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
run('local-db', '--init', '--create');
run('seed-demo');
run('local-db');
run('local-db');
const { app } = await import('../dist/src/server.js');
const { pool } = await import('../dist/src/db/pool.js');
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const root = 'http://127.0.0.1:' + server.address().port + '/api/';
async function call(t, path, body, method = body ? 'POST' : 'GET', expected) {
  const r = await fetch(root + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = r.status === 204 ? {} : await r.json();
  if (expected) {
    assert.equal(r.status, expected, path);
    return;
  }
  if (!r.ok) throw Error(path + ' ' + r.status);
  return json.data;
}
const login = async (name) =>
  (await call(null, 'auth/login', { email: name + '@aber.local', password })).token;

async function shipmentJourney() {
  const name = 'buyer' + Date.now(),
    email = name + '@aber.local';
  await call(null, 'requests/register', { name, email, password });
  const manager = await login('branch');
  const c = await login(name),
    s = await login('staff'),
    b = await login('staff2'),
    a = await login('admin');
  const { branches } = await call(c, 'requests');
  const branch = (code) => branches.find((x) => x.code === code).id;
  const data = {
    originBranchId: branch('ALP'),
    destBranchId: branch('DAM'),
    senderName: 'عميل حلب',
    receiverName: 'مستلم دمشق',
    senderPhone: '0990011234',
    receiverPhone: '0990011235',
    goodsType: 'fragile',
    weightKg: 4,
    codAmount: 500,
  };
  const { id } = await call(c, 'requests', data);
  const hasTask = async (token, kind, ref) =>
    (await call(token, 'reports/tasks')).some((t) => t.kind === kind && t.ref === ref);
  assert(await hasTask(s, 'request', id));
  assert(await hasTask(manager, 'request', id));
  assert(!(await hasTask(b, 'request', id)));
  const url = 'requests/' + id + '/accept',
    body = { weightKg: 5 };
  await call(b, url, body, 'POST', 409);
  await call(c, url, body, 'POST', 403);
  const results = await Promise.allSettled([call(manager, url, body), call(manager, url, body)]);
  const receipt = results.find((x) => x.status === 'fulfilled')?.value;
  assert(receipt, 'Request approval failed');
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1);
  const item = (await call(c, 'requests')).items[0];
  assert.equal(item.weight, 5);
  assert.equal(item.tracking, receipt.trackingNumber);
  assert(!JSON.stringify(item).includes(receipt.deliveryOtp));
  assert(!(await hasTask(s, 'request', id)));
  const path = 'support/' + id + '/';
  await call(c, path + 'rating', { rating: 5 }, 'POST', 409);
  await call(c, path + 'complaint', { message: 'تأخير الشحنة' });
  assert(
    (await call(a, 'support')).some((e) => e.kind === 'complaint' && e.title === item.tracking),
  );
  assert(await hasTask(a, 'complaint', id));
  assert(!(await hasTask(manager, 'complaint', id)));
  await call(s, path + 'reply', { message: 'test' }, 'POST', 403);
  await call(a, path + 'reply', { message: 'جار المتابعة' });
  assert(!(await hasTask(a, 'complaint', id)));
  const reply = (await call(c, 'support')).find((x) => x.kind === 'reply');
  assert(reply);
  assert.equal(reply.link, '/requests?request=' + id);
  await call(a, 'support/read', { key: reply.key });
  assert(!(await call(c, 'support')).find((x) => x.kind === 'reply').seen);
  await call(c, 'support/read', { key: reply.key });
  assert((await call(c, 'support')).find((x) => x.kind === 'reply').seen);
  const driver = 'pilot' + Date.now(),
    { id: driverId } = await call(a, 'staff', {
      fullName: 'سائق تجربة',
      role: 'line_driver',
      email: driver + '@aber.local',
      password,
    });
  const d = await login(driver),
    { id: vehicleId } = await call(a, 'vehicles', { plateNumber: driver, capacityKg: 100 });
  const fromBranchId = branch('ALP'),
    toBranchId = branch('DAM');
  const create = (hours, crew) =>
    call(a, 'trips', {
      fromBranchId,
      toBranchId,
      departureAt: new Date(Date.now() + 3600000 * hours).toISOString(),
      capacityKg: 100,
      ...crew,
    });
  const empty = await create(1, {}),
    t = await create(2, { driverId, vehicleId }),
    prefix = 'trips/' + t.id + '/';
  const vehicleState = async () => (await call(a, 'vehicles')).find((v) => v.id === vehicleId);
  assert.equal((await vehicleState()).committed, true);
  const tripAlert = async () =>
    (await call(d, 'support')).find((x) => x.link === '/driver/trips/' + t.id);
  assert.equal((await tripAlert()).stamp, t.createdAt);
  assert(Date.parse((await tripAlert()).stamp) < Date.parse(t.departureAt));
  const suggestions = (kg) =>
    call(
      s,
      'trips/suggest?originBranchId=' +
        fromBranchId +
        '&destBranchId=' +
        toBranchId +
        '&weightKg=' +
        kg,
    );
  assert(!(await suggestions(1)).some((x) => x.id === empty.id));
  const assigned = async () =>
    (await call(d, prefix + 'manifest')).shipments.find((row) => row.id === receipt.id);
  assert(!(await assigned()));
  await call(manager, prefix + 'assign', { shipmentId: receipt.id });
  assert.equal((await assigned()).status, 'received');
  await call(manager, prefix + 'unassign', { shipmentId: receipt.id });
  await call(manager, prefix + 'assign', { shipmentId: receipt.id });
  const progress = (await call(c, 'requests')).items[0];
  assert.deepEqual(
    progress.journey.map((x) => x.event),
    ['requested', 'received', 'assigned', 'released', 'assigned'],
  );
  assert(progress.assigned && !progress.tripId);
  assert.equal((await call(manager, 'requests')).items.find((x) => x.id === id).tripId, t.id);
  const load = { type: 'load', trackingNumber: item.tracking };
  assert(!(await hasTask(s, 'load', item.tracking)));
  await call(manager, prefix + 'scan', load, 'POST', 409);
  await call(s, prefix + 'scan', load, 'POST', 409);
  await call(b, prefix + 'scan', load, 'POST', 403);
  const other = 'manager' + Date.now();
  await call(a, 'staff', {
    fullName: 'مدير الوجهة',
    role: 'branch_manager',
    email: other + '@aber.local',
    password,
    branchId: toBranchId,
  });
  await call(await login(other), prefix + 'scan', load, 'POST', 403);
  await call(d, prefix + 'dispatch', { action: 'accept' });
  await call(d, prefix + 'dispatch', { action: 'ready', branchId: fromBranchId });
  assert((await suggestions(1)).some((x) => x.id === t.id && x.ready));
  assert(!(await suggestions(101)).some((x) => x.id === t.id));
  assert(await hasTask(s, 'load', item.tracking));
  assert(!(await hasTask(b, 'load', item.tracking)));
  await call(manager, prefix + 'scan', load);
  assert(!(await hasTask(s, 'load', item.tracking)));
  assert.equal((await assigned()).status, 'loaded');
  const scan = (type) => call(d, prefix + 'scan', { type, trackingNumber: item.tracking });
  const status = (status, token = d) => call(token, prefix + 'status', { status }, 'PATCH');
  assert.equal((await scan('load')).duplicate, true);
  await status('in_transit');
  await status('arrived');
  assert.equal((await tripAlert()).stamp, (await call(d, prefix + 'manifest')).trip.arrivedAt);
  const beforeScan = await call(null, 'public/track/' + receipt.trackingNumber);
  assert.equal(beforeScan.journey.at(-1).event, 'vehicle');
  assert.equal(beforeScan.readyForPickup, false);
  await call(manager, prefix + 'scan', { ...load, type: 'arrive' }, 'POST', 403);
  await scan('arrive');
  const shipment = 'shipments/' + receipt.id + '/';
  const track = () => call(null, 'public/track/' + receipt.trackingNumber);
  assert.equal((await track()).readyForPickup, false);
  const inQueue = async (token, direction) =>
    (await call(token, 'shipments?direction=' + direction)).some((x) => x.id === receipt.id);
  assert(await inQueue(b, 'pending'));
  assert(!(await inQueue(b, 'ready')));
  assert(await hasTask(b, 'handover', item.tracking));
  assert(!(await hasTask(a, 'close', t.id)));
  const arrivalNotice = (await call(c, 'support')).find(
    (x) => x.kind === 'accepted' && x.title === item.tracking,
  );
  assert.equal(arrivalNotice.progress, 'arrived');
  await call(c, 'support/read', { key: arrivalNotice.key });
  await call(b, shipment + 'accept', {});
  const readyNotice = (await call(c, 'support')).find(
    (x) => x.kind === 'ready' && x.title === item.tracking,
  );
  assert.equal(readyNotice.seen, false);
  assert.notEqual(readyNotice.key, arrivalNotice.key);
  assert(!(await hasTask(b, 'handover', item.tracking)));
  assert(await hasTask(b, 'deliver', item.tracking));
  assert(await hasTask(a, 'close', t.id));
  assert.equal((await vehicleState()).committed, false);
  const deliveryTask = (await call(b, 'reports/tasks')).find(
    (x) => x.kind === 'deliver' && x.ref === item.tracking,
  );
  assert.equal(
    Date.parse(deliveryTask.since),
    Date.parse((await track()).journey.at(-1).changedAt),
  );
  assert(!(await hasTask(b, 'close', t.id)));
  assert(!(await inQueue(b, 'pending')));
  assert(await inQueue(b, 'ready'));
  assert(!(await inQueue(s, 'ready')));
  assert.equal((await track()).readyForPickup, true);
  assert.equal((await call(c, 'requests')).items[0].readyForPickup, true);
  await call(b, shipment + 'deliver', { otp: receipt.deliveryOtp });
  assert(!(await inQueue(b, 'ready')));
  assert(!(await hasTask(b, 'deliver', item.tracking)));
  await status('closed', a);
  assert(!(await hasTask(a, 'close', t.id)));
  await call(c, path + 'rating', { rating: 5 });
  await call(c, path + 'rating', { rating: 4 }, 'POST', 409);
  const final = (await call(c, 'requests')).items[0];
  assert.equal(final.progress, 'delivered');
  const inStage = async (token, stage, number) =>
    (await call(token, 'shipments?stage=' + stage + '&search=' + number)).some(
      (row) => row.trackingNumber === number,
    );
  assert(await inStage(b, 'finished', item.tracking));
  assert(!(await inStage(b, 'active', item.tracking)));
  assert.equal(final.rating, 5);
  const journey = (await track()).journey;
  assert.deepEqual(
    journey.map((x) => x.event),
    [
      'requested',
      'received',
      'assigned',
      'released',
      'assigned',
      'loaded',
      'in_transit',
      'vehicle',
      'arrived',
      'custody',
      'delivered',
    ],
  );
  assert(journey.every((x) => Object.keys(x).sort().join(',') === 'changedAt,event'));
  assert.deepEqual(final.journey, journey);
  const reportPath = 'reports/branch-daily?branchId=' + toBranchId;
  const report = await call(a, reportPath),
    entry = report.collections.find((x) => x.trackingNumber === item.tracking);
  assert.equal(entry.amount, data.codAmount);
  const detailPath = 'shipments/by-tracking/' + item.tracking;
  const collected = (await call(b, detailPath)).collection;
  assert.equal(collected.amount, data.codAmount);
  assert.equal(collected.settled, false);
  assert.equal(collected.settledAt, null);
  assert(!('collection' in (await call(s, detailPath))));
  assert(!('collection' in (await track())));
  const review = async () =>
    (await call(a, 'reports/tasks')).find(
      (x) => x.kind === 'settlement' && x.ref === toBranchId && x.date === report.date,
    );
  assert(await review());
  assert(!(await hasTask(b, 'settlement', toBranchId)));
  assert(!(await hasTask(manager, 'settlement', toBranchId)));
  await call(a, 'reports/collections/' + entry.id + '/settle', {});
  const settled = (await call(a, detailPath)).collection;
  assert.equal(settled.settled, true);
  assert(settled.settledAt);
  const after = await call(a, reportPath);
  assert.equal(after.ledger.closing, report.ledger.closing - data.codAmount);
  assert.equal(
    Boolean(await review()),
    after.collections.some((x) => !x.settled),
  );
  const parcel = await call(manager, 'shipments', data);
  const endpoint = 'quick-dispatch/' + parcel.id;
  await call(b, endpoint, undefined, 'GET', 404);
  await call(c, endpoint, undefined, 'GET', 403);
  await call(await login(other), endpoint, undefined, 'GET', 404);
  const { option } = await call(s, endpoint);
  assert(option && !option.busy && option.capacity >= parcel.weightKg);
  const { driverId: pilot, vehicleId: car, departureAt, arrivalAt } = option;
  const booking = { driverId: pilot, vehicleId: car, departureAt, arrivalAt };
  await call(manager, endpoint, { ...booking, arrivalAt: departureAt }, 'POST', 409);
  const beforeCount = (await call(a, 'trips')).length;
  const attempts = await Promise.allSettled([
    call(s, endpoint, booking),
    call(s, endpoint, booking),
  ]);
  assert.equal(attempts.filter((x) => x.status === 'fulfilled').length, 1);
  const created = attempts.find((x) => x.status === 'fulfilled').value;
  assert.equal((await call(a, 'trips')).length, beforeCount + 1);
  assert.equal(created.driverId, driverId);
  assert(
    (await call(d, 'trips/' + created.id + '/manifest')).shipments.some((x) => x.id === parcel.id),
  );
  const route = 'trips/' + created.id + '/';
  await call(d, route + 'dispatch', { action: 'accept' });
  await call(d, route + 'dispatch', { action: 'ready', branchId: fromBranchId });
  const staffLoad = { type: 'load', trackingNumber: parcel.trackingNumber };
  await call(b, route + 'scan', staffLoad, 'POST', 403);
  await call(s, route + 'scan', { ...staffLoad, type: 'arrive' }, 'POST', 403);
  await call(s, route + 'scan', staffLoad);
  assert.equal((await call(d, route + 'manifest')).shipments[0].status, 'loaded');
  const next = await call(manager, 'shipments', data);
  assert.equal((await call(manager, 'quick-dispatch/' + next.id)).reason, 'existing');
  assert((await suggestions(4)).some((x) => x.id === created.id));
  const heavy = await call(manager, 'shipments', { ...data, weightKg: 20000 });
  assert.equal((await call(manager, 'quick-dispatch/' + heavy.id)).reason, 'vehicle');
  for (const status of ['issue', 'received', 'returned']) {
    await call(
      manager,
      'shipments/' + heavy.id + '/status',
      { status, note: 'تفاصيل خاصة' },
      'PATCH',
    );
  }
  assert(await inStage(manager, 'finished', heavy.trackingNumber));
  assert(!(await inStage(manager, 'active', heavy.trackingNumber)));
  assert(await inStage(manager, 'active', next.trackingNumber));
  assert(!(await inStage(manager, 'finished', next.trackingNumber)));
  const direct = await call(null, 'public/track/' + heavy.trackingNumber);
  assert.deepEqual(
    direct.journey.map((x) => x.event),
    ['received', 'issue', 'received', 'returned'],
  );
  assert(!JSON.stringify(direct).includes('تفاصيل خاصة'));
  const r1 = await call(c, 'requests', data),
    r2 = await call(c, 'requests', data);
  await call(c, 'requests/' + r1.id + '/close', {});
  await call(manager, 'requests/' + r2.id + '/close', { reason: 'غير مناسب' });
  assert.deepEqual(
    (await call(c, 'requests')).items.slice(0, 2).map((x) => [x.id, x.status]),
    [
      [r2.id, 'rejected'],
      [r1.id, 'cancelled'],
    ],
  );
  // One old active trip and 204 records sharing the exact same creation timestamp.
  await pool.query(
    `INSERT INTO trips(company_id,from_branch_id,to_branch_id,driver_id,departure_at,capacity_kg)
  SELECT company_id,from_branch_id,to_branch_id,driver_id,now()+n*interval '1 day',100
  FROM trips CROSS JOIN generate_series(1,204) n WHERE id=$1`,
    [created.id],
  );
  const first = await call(d, 'trips?status=scheduled'),
    last = await call(d, 'trips?status=scheduled&offset=200');
  assert.equal(first.length, 200);
  assert.equal(last.length, 4);
  const ids = [...first, ...last].map((x) => x.id);
  assert.equal(new Set(ids).size, 204);
  assert.deepEqual(ids, [...ids].sort().reverse());
  assert((await call(d, 'trips?offset=200')).some((x) => x.id === created.id));
  const open = await call(d, 'trips?open=1&offset=200');
  assert.equal(open.length, 5);
  assert(open.some((x) => x.id === created.id) && open.every((x) => x.status !== 'closed'));
  const recent = await call(manager, 'shipments?limit=1&order=newest');
  assert.equal(recent[0].id, heavy.id);
  assert.equal((await call(manager, 'shipments?limit=1&offset=1&order=newest'))[0].id, next.id);
}
async function pricingJourney() {
  const a = await login('admin'),
    s = await login('staff'),
    v = (await call(a, 'pricing')).prices.find((x) => x.from === 'ALP' && x.to === 'DAM');
  assert(v);
  await call(s, 'pricing', v, 'PUT', 403);
  const estimate = () => call(null, 'public/estimate?from=ALP&to=DAM&weightKg=10&goodsType=normal');
  const old = await estimate();
  try {
    await call(a, 'pricing', { ...v, base: v.base + 100 }, 'PUT');
    assert.equal((await estimate()).price, old.price + 100);
  } finally {
    await call(a, 'pricing', v, 'PUT');
  }
}
async function expenseJourney() {
  const a = await login('admin'),
    m = await login('branch'),
    s = await login('staff');
  const { branches } = await call(a, 'requests');
  const id = (code) => branches.find((x) => x.code === code).id;
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Damascus' }).format(new Date()),
    v = {
      branchId: id('ALP'),
      date,
      amount: 123.75,
      description: 'صيانة سيارة',
      voucher: 'R' + Date.now(),
    };
  await call(s, 'expenses', v, 'POST', 403);
  await call(m, 'expenses', { ...v, branchId: id('DAM') }, 'POST', 403);
  await call(m, 'expenses', v);
  await call(a, 'expenses', v, 'POST', 409);
  const report = 'reports/branch-daily?branchId=' + v.branchId + '&date=' + date;
  const r = await call(a, report),
    l = r.ledger;
  assert(l.expenses.some((x) => x.voucher === v.voucher && x.amount === v.amount));
  assert.equal(l.opening + r.collectedCod - l.paid, l.closing);
  assert(!(await call(s, report)).ledger);
}
try {
  await pricingJourney();
  await shipmentJourney();
  await expenseJourney();
  await driverQueue();
  console.log('PASS', database);
} finally {
  server.close();
  await pool.end();
}

async function driverQueue() {
  const d = await login('driver'),
    dest = await login('staff2');
  const trips = await call(d, 'trips');
  const current = trips.find((x) => x.status === 'in_transit'),
    next = trips.find((x) => x.status === 'scheduled');
  assert(current.driverReadyAt && current.departedAt);
  // Reproduce an installation upgraded from before driver confirmations.
  await pool.query('UPDATE trips SET driver_ready_at=NULL,driver_accepted_at=NULL WHERE id=$1', [
    current.id,
  ]);
  const manifest = (t) => call(d, 'trips/' + t.id + '/manifest');
  const dispatch = (t, action, expected) =>
    call(d, 'trips/' + t.id + '/dispatch', action, 'POST', expected);
  const ready = { action: 'ready', branchId: next.fromBranchId };
  const driverTask = async (trip) =>
    (await call(d, 'reports/tasks')).find((x) => x.ref === trip.id)?.kind;
  assert.equal(await driverTask(current), 'take_custody');
  assert.equal(await driverTask(next), 'accept');
  await dispatch(next, { action: 'accept' });
  assert.equal(await driverTask(next), undefined);
  await dispatch(next, ready, 409);
  assert.equal((await manifest(next)).trip.blockingTripId, current.id);
  await dispatch(current, { action: 'accept' }, 409);
  await dispatch(next, { action: 'handover' }, 409);
  // Legacy installations can have a second loading trip assigned to the same driver.
  const loading = (
    await pool.query(
      "UPDATE trips SET driver_id=$1 WHERE status='loading' AND driver_id=(SELECT id FROM users WHERE email='driver2@aber.local') RETURNING id",
      [current.driverId],
    )
  ).rows[0];
  assert.equal((await manifest(loading)).trip.blockingTripId, current.id);
  await dispatch(current, { action: 'handover' });
  await dispatch(current, { action: 'handover' }, 409);
  await call(d, 'trips/' + current.id + '/status', { status: 'arrived' }, 'PATCH');
  for (const row of (await manifest(current)).shipments) {
    await call(d, 'trips/' + current.id + '/scan', {
      type: 'arrive',
      trackingNumber: row.trackingNumber,
    });
    await dispatch(next, ready, 409);
    await call(dest, 'shipments/' + row.id + '/accept', {});
  }
  assert((await manifest(current)).trip.custodyComplete);
  assert.equal((await manifest(next)).trip.blockingTripId, loading.id);
  await pool.query(
    "UPDATE trips SET driver_id=(SELECT id FROM users WHERE email='driver2@aber.local') WHERE id=$1",
    [loading.id],
  );
  assert.equal(await driverTask(next), 'ready');
  await dispatch(next, ready);
  assert((await manifest(next)).trip.driverReadyAt);
}
