import { Router, type Request, type RequestHandler, type Response } from 'express';
import { authorize } from '../../middlewares/authorize';
import { validateBody } from '../../middlewares/validateBody';
import { AppError } from '../../shared/AppError';
import { asyncHandler } from '../../shared/asyncHandler';
import type { SystemUserService } from './systemUser.service';
import { z } from 'zod';
const paramsSchema = z.object({ id: z.uuid() });
const activeSchema = z.object({ isActive: z.boolean() });
export function createSystemUserRouter(service: SystemUserService, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate, authorize('system_admin'));
  router.get('/', asyncHandler(async (_req: Request, res: Response) => {
    res.json({ data: await service.list() });
  }));
  router.patch('/:id/status', validateBody(activeSchema), asyncHandler(async (req: Request, res: Response) => {
    const params = paramsSchema.safeParse(req.params);
    if (!params.success) throw new AppError(400, 'VALIDATION_ERROR', 'معرّف المستخدم غير صالح');
    if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'يلزم تسجيل الدخول');
    res.json({ data: await service.setActive(params.data.id, (req.body as z.infer<typeof activeSchema>).isActive, req.user.id) });
  }));
  return router;
}
