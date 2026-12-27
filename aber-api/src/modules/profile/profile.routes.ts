import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { Queryable } from '../../db/pool';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { AppError } from '../../shared/AppError';

export const passwordSchema = z
  .strictObject({
    current: z.string().min(1),
    next: z
      .string()
      .min(8)
      .refine((v) => Buffer.byteLength(v) <= 72),
  })
  .refine((v) => v.current !== v.next);
export function createProfileRouter(db: Queryable, auth: RequestHandler) {
  const r = Router();
  r.use(auth);
  r.get(
    '/',
    h(async (req, res) => {
      const user = req.user!;
      const info = await db.query(
        `SELECT u.full_name AS name,u.email,u.phone,u.created_at AS joined,b.name AS branch,c.name AS company,
 u.license_number AS license,to_char(u.license_until,'YYYY-MM-DD') AS expiry,
 u.license_until-(now() AT TIME ZONE 'Asia/Damascus')::date AS remaining
 FROM users u LEFT JOIN companies c ON u.company_id=c.id LEFT JOIN branches b ON b.id=u.branch_id WHERE u.id=$1`,
        [user.id],
      );
      const journeys =
        user.role === 'line_driver'
          ? await db.query(
              `SELECT t.id,t.status,t.created_at AS "createdAt",t.departure_at AS departure,v.plate_number AS plate,a.name AS origin,b.name AS destination,
 t.driver_ready_at IS NOT NULL AS ready, t.driver_accepted_at IS NOT NULL AS accepted,
 (SELECT count(*)::int FROM shipments WHERE trip_id=t.id) AS parcels
 FROM trips t JOIN branches a ON a.id=t.from_branch_id JOIN branches b ON b.id=t.to_branch_id
 LEFT JOIN vehicles v ON v.id=t.vehicle_id WHERE t.driver_id=$1 AND t.company_id=$2 ORDER BY t.created_at DESC,t.id DESC`,
              [user.id, user.companyId],
            )
          : { rows: [] };
      res.json({ data: { ...info.rows[0], trips: journeys.rows } });
    }),
  );
  r.patch(
    '/',
    h(async (req, res) => {
      const { phone } = z
        .strictObject({
          phone: z
            .string()
            .trim()
            .regex(/^\+?[0-9]{9,15}$/)
            .nullable(),
        })
        .parse(req.body);
      await db.query('UPDATE users SET phone=$2,updated_at=now() WHERE id=$1', [
        req.user!.id,
        phone,
      ]);
      res.status(204).end();
    }),
  );
  r.post(
    '/password',
    rateLimit({ windowMs: 600000, limit: 10 }),
    h(async (req, res) => {
      const { current, next } = passwordSchema.parse(req.body);
      const id = req.user!.id;
      const hash = (await db.query('SELECT password_hash FROM users WHERE id=$1', [id])).rows[0]
        .password_hash;
      if (!(await bcrypt.compare(current, hash)))
        throw new AppError(400, 'PASSWORD', 'كلمة المرور الحالية غير صحيحة');
      const updated = await db.query(
        'UPDATE users SET password_hash=$2,updated_at=now() WHERE id=$1 AND password_hash=$3',
        [id, await bcrypt.hash(next, 12), hash],
      );
      if (!updated.rowCount) throw new AppError(409, 'RETRY', 'أعد تسجيل الدخول');
      res.status(204).end();
    }),
  );
  r.get(
    '/drivers',
    authorize('system_admin'),
    h(async (req, res) => {
      res.json({
        data: (
          await db.query(
            `SELECT id,full_name AS name,license_number AS license,to_char(license_until,'YYYY-MM-DD') AS expiry FROM users WHERE company_id=$1 AND role='line_driver' ORDER BY full_name`,
            [req.user!.companyId],
          )
        ).rows,
      });
    }),
  );
  r.patch(
    '/drivers/:id',
    authorize('system_admin'),
    h(async (req, res) => {
      const { license, expiry } = z
        .strictObject({ license: z.string().trim().min(3).max(40), expiry: z.iso.date() })
        .parse(req.body);
      try {
        const saved = await db.query(
          `UPDATE users SET license_number=$3,license_until=$4,updated_at=now() WHERE company_id=$1 AND id=$2 AND role='line_driver'`,
          [req.user!.companyId, z.uuid().parse(req.params.id), license, expiry],
        );
        if (!saved.rowCount) throw new AppError(404, 'DRIVER', 'السائق غير موجود');
      } catch (e) {
        if ((e as { code?: string }).code === '23505')
          throw new AppError(409, 'LICENSE', 'رقم الرخصة مستخدم لسائق آخر');
        throw e;
      }
      res.status(204).end();
    }),
  );
  return r;
}
