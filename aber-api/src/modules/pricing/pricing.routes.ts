import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Queryable } from '../../db/pool';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { AppError } from '../../shared/AppError';

const price = z.number().min(0).max(999999999).multipleOf(0.01);
const governorate = z.string().regex(/^[A-Z]{3}$/);
export const tariff = z
  .strictObject({
    from: governorate,
    to: governorate,
    base: price,
    kg: price.max(250000),
    hours: z.number().min(0.1).max(999).multipleOf(0.1),
  })
  .refine((v) => v.from !== v.to);
export function createPricingRouter(db: Queryable, auth: RequestHandler) {
  const r = Router();
  r.use(auth, authorize('system_admin'));
  r.get(
    '/',
    h(async (_req, res) => {
      const places = (
        await db.query('SELECT code,name_ar AS name FROM governorates ORDER BY name_ar')
      ).rows;
      const prices = (
        await db.query(
          `SELECT from_governorate AS "from",to_governorate AS "to",base_price::float AS base,price_per_kg::float AS kg,est_hours::float AS hours FROM route_prices ORDER BY 1,2`,
        )
      ).rows;
      res.json({ data: { places, prices } });
    }),
  );
  r.put(
    '/',
    h(async (req, res) => {
      const v = tariff.parse(req.body);
      const result = await db.query(
        `INSERT INTO route_prices(from_governorate,to_governorate,base_price,price_per_kg,est_hours)
 SELECT a.code,b.code,$3,$4,$5 FROM governorates a CROSS JOIN governorates b WHERE a.code=$1 AND b.code=$2
 ON CONFLICT(from_governorate,to_governorate) DO UPDATE SET base_price=EXCLUDED.base_price,price_per_kg=EXCLUDED.price_per_kg,est_hours=EXCLUDED.est_hours`,
        [v.from, v.to, v.base, v.kg, v.hours],
      );
      if (!result.rowCount) throw new AppError(400, 'INVALID_ROUTE', 'تحقق من المحافظات');
      res.status(204).end();
    }),
  );
  return r;
}
