import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createAuthenticate } from '../../middlewares/authenticate';
import { errorHandler } from '../../middlewares/errorHandler';
import type { NewStaff, StaffRepository } from './staff.repository';
import { createStaffRouter } from './staff.routes';
import { createStaffService } from './staff.service';

const secret = randomBytes(32).toString('hex');
const companyA = randomUUID();
const ownBranch = randomUUID();
const otherBranch = randomUUID();
const inserted: NewStaff[] = [];
let emailTaken = false;

const ownId = randomUUID();
const repo: StaffRepository = {
  update: async (companyId, id) => companyId === companyA && id === ownId,
  listByCompany: () => Promise.resolve([]),
  branchBelongsToCompany: (branchId) => Promise.resolve(branchId === ownBranch),
  insert: (s) => {
    if (emailTaken) return Promise.resolve(undefined);
    inserted.push(s);
    return Promise.resolve({
      id: randomUUID(),
      fullName: s.fullName,
      email: s.email,
      phone: s.phone,
      role: s.role,
      branchId: s.branchId,
      isActive: true,
    });
  },
};

const app = (): express.Express => {
  const a = express();
  a.use(express.json());
  a.use('/api/staff', createStaffRouter(createStaffService(repo), createAuthenticate(secret)));
  a.use(errorHandler);
  return a;
};
const auth = (role: string): string =>
  `Bearer ${jwt.sign({ role, companyId: companyA, branchId: null }, secret, { subject: randomUUID() })}`;
const post = (role: string, body: object) =>
  request(app()).post('/api/staff').set('Authorization', auth(role)).send(body);

const driver = {
  fullName: 'سائق',
  email: 'driver@example.com',
  password: 'a-long-password',
  role: 'line_driver',
};

describe('/api/staff', () => {
  it('is only for company admins', async () => {
    expect((await post('branch_staff', driver)).status).toBe(403);
    const list = await request(app()).get('/api/staff').set('Authorization', auth('line_driver'));
    expect(list.status).toBe(403);
  });

  it('stores a bcrypt hash, never the password, and never returns it', async () => {
    emailTaken = false;
    const res = await post('system_admin', driver);
    expect(res.status).toBe(201);
    expect(JSON.stringify(res.body)).not.toContain('a-long-password');
    const stored = inserted.at(-1);
    expect(stored?.passwordHash).not.toBe('a-long-password');
    expect(await bcrypt.compare('a-long-password', stored?.passwordHash ?? '')).toBe(true);
    expect(stored?.companyId).toBe(companyA);
  });

  it('needs a branch for branch staff and refuses a branch of another company', async () => {
    const staff = { ...driver, role: 'branch_staff', email: 'staff@example.com' };
    expect((await post('system_admin', staff)).status).toBe(400);
    expect((await post('system_admin', { ...staff, branchId: otherBranch })).status).toBe(403);
    expect((await post('system_admin', { ...staff, branchId: ownBranch })).status).toBe(201);
  });

  it('rejects a short password and reports a duplicate email', async () => {
    expect((await post('system_admin', { ...driver, password: 'short' })).status).toBe(400);
    emailTaken = true;
    expect((await post('system_admin', driver)).status).toBe(409);
  });
});

it('scopes edits to the company manager and rejects extra fields', async () => {
  const data = { fullName: 'موظف الفرع', deactivate: true };
  const patch = (role: string, id: string, body: object) =>
    request(app())
      .patch('/api/staff/' + id)
      .set('Authorization', auth(role))
      .send(body);
  expect((await patch('branch_staff', ownId, data)).status).toBe(403);
  expect((await patch('system_admin', randomUUID(), data)).status).toBe(404);
  expect((await patch('system_admin', ownId, { ...data, role: 'system_admin' })).status).toBe(400);
  expect((await patch('system_admin', ownId, data)).status).toBe(204);
});

it('restricts a branch manager to ordinary staff in their own branch', async () => {
  const service = createStaffService(repo);
  const manager = {
    role: 'branch_manager' as const,
    id: randomUUID(),
    companyId: companyA,
    branchId: ownBranch,
  };
  const data = { ...driver, role: 'branch_staff' as const, branchId: ownBranch };
  for (const body of [
    { ...data, branchId: otherBranch },
    { ...data, role: 'branch_manager' as const },
    { ...data, role: 'line_driver' as const },
  ]) {
    await expect(service.create(manager, body)).rejects.toMatchObject({ status: 403 });
  }
  await expect(service.create({ ...manager, branchId: null }, data)).rejects.toMatchObject({
    status: 403,
  });
});
