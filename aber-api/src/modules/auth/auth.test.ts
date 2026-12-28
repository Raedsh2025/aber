import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { errorHandler } from '../../middlewares/errorHandler';
import type { AuthRepository, UserRow } from './auth.repository';
import { createAuthRouter } from './auth.routes';
import { createAuthService } from './auth.service';

const TEST_BCRYPT_COST = 4; // low cost only to keep the tests fast
const secret = randomBytes(32).toString('hex');
const password = randomBytes(12).toString('hex');
let users: UserRow[];

// In-memory repository: these tests do not touch a real database.
const repo: AuthRepository = {
  findByEmail: (email) =>
    Promise.resolve(users.find((u) => u.email.toLowerCase() === email.toLowerCase())),
};

function buildApp(): express.Express {
  const app = express();
  app.use(express.json());
  const service = createAuthService(repo, { jwtSecret: secret, jwtExpiresIn: '1h' });
  app.use('/api/auth', createAuthRouter(service));
  app.use(errorHandler);
  return app;
}

const baseUser: UserRow = {
  id: 'u1',
  fullName: 'Test Admin',
  email: 'admin@example.test',
  role: 'system_admin',
  companyId: null,
  branchId: null,
  passwordHash: '',
  isActive: true,
};

beforeAll(() => {
  const passwordHash = bcrypt.hashSync(password, TEST_BCRYPT_COST);
  users = [
    { ...baseUser, passwordHash },
    { ...baseUser, id: 'c1', email: 'client@example.test', role: 'customer', passwordHash },
    { ...baseUser, id: 'u2', email: 'off@example.test', passwordHash, isActive: false },
  ];
});

const login = (body: object) => request(buildApp()).post('/api/auth/login').send(body);

describe('POST /api/auth/login', () => {
  it('returns a token and the user without secrets', async () => {
    const res = await login({ email: 'ADMIN@example.test', password });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: 'u1',
      fullName: 'Test Admin',
      email: 'admin@example.test',
      role: 'system_admin',
      companyId: null,
      branchId: null,
    });
    const payload = jwt.verify(res.body.data.token, secret) as jwt.JwtPayload;
    expect(payload.sub).toBe('u1');
    expect(payload.role).toBe('system_admin');
  });

  it('rejects a wrong password', async () => {
    const res = await login({ email: 'admin@example.test', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('BAD_CREDENTIALS');
  });

  it('rejects an unknown email with the same error', async () => {
    const res = await login({ email: 'nobody@example.test', password });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('BAD_CREDENTIALS');
  });

  it('rejects an inactive account', async () => {
    const res = await login({ email: 'off@example.test', password });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('BAD_CREDENTIALS');
  });

  it('rejects an account belonging to a suspended company', async () => {
    users = users.map((u) => (u.id === 'u1' ? { ...u, companyStatus: 'suspended' } : u));
    const res = await login({ email: 'admin@example.test', password });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('BAD_CREDENTIALS');
    users = users.map((u) => (u.id === 'u1' ? { ...u, companyStatus: undefined } : u));
  });

  it.each(['pending', 'approved', 'suspended'] as const)(
    'checks %s company at login',
    async (companyStatus) => {
      const email = companyStatus + '@example.test';
      users.push({ ...users[0], email, companyId: 'c1', role: 'system_admin', companyStatus });
      const res = await login({ email, password });
      expect(res.status).toBe(companyStatus === 'approved' ? 200 : 401);
    },
  );

  it('rejects an invalid body with a 400', async () => {
    const res = await login({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

it.each([
  ['admin@example.test', 'team', 'customer'],
  ['client@example.test', 'customer', 'team'],
])(
  'checks the selected portal for %s only after verifying credentials',
  async (email, portal, wrong) => {
    expect((await login({ email, password, portal })).status).toBe(200);
    const rejected = await login({ email, password, portal: wrong });
    expect(rejected.status).toBe(403);
    expect(rejected.body.code).toBe('WRONG_PORTAL');
    expect(rejected.body.data).toBeUndefined();
    expect((await login({ email, password: 'invalid', portal: wrong })).body.code).toBe(
      'BAD_CREDENTIALS',
    );
  },
);
