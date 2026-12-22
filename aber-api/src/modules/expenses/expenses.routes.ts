import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Queryable } from '../../db/pool';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { AppError } from '../../shared/AppError';

export const expense = z.strictObject({
  branchId: z.uuid(),
  date: z.iso.date(),
  voucher: z.string().trim().min(1).max(60).toUpperCase(),
  amount: z.coerce.number().min(0.01).max(999999999).multipleOf(0.01),
  description: z.string().trim().min(3).max(250),
});
export function createExpensesRouter(db: Queryable, auth: RequestHandler) {
  const r = Router();
  r.post(
    '/',
    auth,
    authorize('system_admin', 'branch_manager'),
    h(async (req, res) => {
      const u = req.user!,
        v = expense.parse(req.body);
      if (u.role === 'branch_manager' && u.branchId !== v.branchId)
        throw new AppError(403, 'FORBIDDEN', 'اختر فرعك');
      const result = await db.query(
        `INSERT INTO branch_expenses(branch_id,recorded_by,voucher,amount,description,spent_on)
 SELECT id,$3,$4,$5,$6,$7::date FROM branches WHERE company_id=$1 AND id=$2 AND is_active AND $7::date<=(now() AT TIME ZONE 'Asia/Damascus')::date ON CONFLICT DO NOTHING`,
        [u.companyId, v.branchId, u.id, v.voucher, v.amount, v.description, v.date],
      );
      if (!result.rowCount)
        throw new AppError(
          409,
          'EXPENSE',
          'تحقق من عدم تكرار السند في الفرع ومن نشاط الفرع وتاريخ المصروف',
        );
      res.status(201).json({ data: true });
    }),
  );
  return r;
}
