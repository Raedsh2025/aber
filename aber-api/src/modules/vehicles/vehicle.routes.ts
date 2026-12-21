import { Router, type Request, type RequestHandler, type Response } from 'express';
import { authorize } from '../../middlewares/authorize';
import { validateBody } from '../../middlewares/validateBody';
import { AppError } from '../../shared/AppError';
import { asyncHandler } from '../../shared/asyncHandler';
import { z } from 'zod';
import { updateVehicleBody, createVehicleBody, type CreateVehicleBody } from './vehicle.schema';
import type { VehicleService } from './vehicle.service';

const currentUser = (req: Request): NonNullable<Request['user']> => {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'يلزم تسجيل الدخول');
  return req.user;
};

export function createVehicleRouter(service: VehicleService, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate, authorize('company_admin'));

  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response): Promise<void> => {
      res.json({ data: await service.list(currentUser(req)) });
    }),
  );
  router.post(
    '/',
    validateBody(createVehicleBody),
    asyncHandler(async (req: Request, res: Response): Promise<void> => {
      res
        .status(201)
        .json({ data: await service.create(currentUser(req), req.body as CreateVehicleBody) });
    }),
  );
  router.patch(
    '/:id',
    authorize('company_admin'),
    validateBody(updateVehicleBody),
    asyncHandler(async (req, res) => {
      if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'يلزم تسجيل الدخول');
      await service.update(req.user, z.uuid().parse(req.params.id), req.body);
      res.status(204).end();
    }),
  );
  return router;
}
