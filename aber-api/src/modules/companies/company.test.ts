import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createAuthenticate } from '../../middlewares/authenticate';
import { errorHandler } from '../../middlewares/errorHandler';
import type { CompanyDto, CompanyRepository, CreatedCompanyDto, NewCompanyWithAdmin } from './company.repository';
import { DuplicateCompanyAdminEmailError } from './company.repository';
import { createCompanyRouter } from './company.routes';
import { createCompanyService } from './company.service';

const secret = randomBytes(32).toString('hex');
const known = randomUUID();
const company = (status: CompanyDto['status']): CompanyDto => ({
  id: known, name: 'شركة', phone: null, status, createdAt: new Date().toISOString(),
});
const created: NewCompanyWithAdmin[] = [];
let emailTaken = false;
const repo: CompanyRepository = {
  list: () => Promise.resolve([company('pending')]),
  createWithAdmin: async (input): Promise<CreatedCompanyDto> => {
    if (emailTaken) throw new DuplicateCompanyAdminEmailError();
    created.push(input);
    return {
      company: { ...company(input.status), name: input.name, phone: input.phone },
      admin: { id: randomUUID(), fullName: input.adminFullName, email: input.adminEmail },
    };
  },
  updateStatus: (id, status) => Promise.resolve(id === known ? company(status) : undefined),
};
const app = (): express.Express => {
  const a = express();
  a.use(express.json());
  a.use('/api/admin/companies', createCompanyRouter(createCompanyService(repo), createAuthenticate(secret)));
  a.use(errorHandler);
  return a;
};
const auth = (role: string): string =>
  `Bearer ${jwt.sign({ role, companyId: null, branchId: null }, secret, { subject: randomUUID() })}`;
const admin = { fullName: 'مدير الشركة', email: `manager-${randomUUID()}@example.com`, password: 'a-long-password' };
const createBody = { name: 'شركة شحن جديدة', phone: '+963944123456', status: 'pending', admin };

describe('/api/admin/companies', () => {
  it('requires a token and the system_admin role', async () => {
    expect((await request(app()).get('/api/admin/companies')).status).toBe(401);
    const res = await request(app()).get('/api/admin/companies').set('Authorization', auth('company_admin'));
    expect(res.status).toBe(403);
  });

  it('lists companies for the system admin', async () => {
    const res = await request(app()).get('/api/admin/companies').set('Authorization', auth('system_admin'));
    expect(res.status).toBe(200);
    expect((res.body as { data: unknown[] }).data).toHaveLength(1);
  });

  it('creates the company and linked company admin using a bcrypt hash', async () => {
    emailTaken = false;
    const res = await request(app()).post('/api/admin/companies').set('Authorization', auth('system_admin')).send(createBody);
    expect(res.status).toBe(201);
    const data = (res.body as { data: CreatedCompanyDto }).data;
    expect(data.company.name).toBe(createBody.name);
    expect(data.admin.email).toBe(admin.email);
    expect(JSON.stringify(res.body)).not.toContain(admin.password);
    const saved = created.at(-1);
    expect(saved?.adminPasswordHash).not.toBe(admin.password);
    expect(await bcrypt.compare(admin.password, saved?.adminPasswordHash ?? '')).toBe(true);
  });

  it('validates input, restricts the route and rejects duplicate administrator emails', async () => {
    const post = (role: string, body: object) =>
      request(app()).post('/api/admin/companies').set('Authorization', auth(role)).send(body);
    expect((await post('company_admin', createBody)).status).toBe(403);
    expect((await post('system_admin', { ...createBody, name: 'x' })).status).toBe(400);
    expect((await post('system_admin', { ...createBody, admin: { ...admin, password: 'short' } })).status).toBe(400);
    expect((await post('system_admin', { ...createBody, admin: { ...admin, email: 'invalid' } })).status).toBe(400);
    emailTaken = true;
    expect((await post('system_admin', createBody)).status).toBe(409);
    emailTaken = false;
  });

  it('updates status, validates input and reports unknown companies', async () => {
    const patch = (id: string, body: object) => request(app()).patch(`/api/admin/companies/${id}/status`)
      .set('Authorization', auth('system_admin')).send(body);
    const ok = await patch(known, { status: 'approved' });
    expect(ok.status).toBe(200);
    expect((ok.body as { data: { status: string } }).data.status).toBe('approved');
    expect((await patch(known, { status: 'bogus' })).status).toBe(400);
    expect((await patch('not-a-uuid', { status: 'approved' })).status).toBe(400);
    expect((await patch(randomUUID(), { status: 'approved' })).status).toBe(404);
  });
});
