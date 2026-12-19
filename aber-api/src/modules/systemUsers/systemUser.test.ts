import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import { createAuthenticate } from '../../middlewares/authenticate';
import { errorHandler } from '../../middlewares/errorHandler';
import type { SystemUserDto, SystemUserRepository } from './systemUser.repository';
import { createSystemUserRouter } from './systemUser.routes';
import { createSystemUserService } from './systemUser.service';

const secret = randomBytes(32).toString('hex');
const id = randomUUID();
const user: SystemUserDto = {
  id, fullName: 'مستخدم تجريبي', email: 'user@example.com', phone: null,
  role: 'company_admin', companyId: randomUUID(), companyName: 'شركة تجريبية',
  branchId: null, branchName: null, isActive: true, createdAt: new Date().toISOString(),
};
let active = true;
const repo: SystemUserRepository = {
  list: () => Promise.resolve([{ ...user, isActive: active }]),
  setActive: (userId, next) => {
    if (userId !== id) return Promise.resolve(undefined);
    active = next;
    return Promise.resolve({ ...user, isActive: active });
  },
};
const app = () => {
  const a = express();
  a.use(express.json());
  a.use('/api/admin/users', createSystemUserRouter(createSystemUserService(repo), createAuthenticate(secret)));
  a.use(errorHandler);
  return a;
};
const token = (role: string) => `Bearer ${jwt.sign({ role, companyId: null, branchId: null }, secret, { subject: randomUUID() })}`;

describe('/api/admin/users', () => {
  it('restricts access to system administrators', async () => {
    expect((await request(app()).get('/api/admin/users')).status).toBe(401);
    expect((await request(app()).get('/api/admin/users').set('Authorization', token('company_admin'))).status).toBe(403);
  });
  it('lists user accounts for system administrators', async () => {
    const response = await request(app()).get('/api/admin/users').set('Authorization', token('system_admin'));
    expect(response.status).toBe(200);
    expect((response.body as { data: SystemUserDto[] }).data[0]?.email).toBe(user.email);
  });
  it('activates and deactivates accounts with validated input', async () => {
    active = true;
    const patch = (body: object) => request(app()).patch(`/api/admin/users/${id}/status`)
      .set('Authorization', token('system_admin')).send(body);
    expect((await patch({ isActive: false })).status).toBe(200);
    expect(active).toBe(false);
    expect((await patch({ isActive: true })).status).toBe(200);
    expect(active).toBe(true);
    expect((await patch({ isActive: 'yes' })).status).toBe(400);
    expect((await request(app()).patch('/api/admin/users/not-a-uuid/status')
      .set('Authorization', token('system_admin')).send({ isActive: false })).status).toBe(400);
  });
});
