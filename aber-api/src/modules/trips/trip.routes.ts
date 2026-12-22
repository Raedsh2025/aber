import { Router, type RequestHandler } from 'express';
import { authorize } from '../../middlewares/authorize';
import { validateBody } from '../../middlewares/validateBody';
import { asyncHandler as h } from '../../shared/asyncHandler';
import { createTripController } from './trip.controller';
import {
  dispatchBody,
  incidentBody,
  resourcesBody,
  assignBody,
  createTripBody,
  scanBody,
  tripStatusBody,
} from './trip.schema';
import type { TripService } from './trip.service';

// authenticate is injected so the router can be tested without real secrets.
export function createTripRouter(service: TripService, authenticate: RequestHandler): Router {
  const c = createTripController(service);
  const router = Router();
  router.use(authenticate);

  const manager = authorize('system_admin');
  const staff = authorize('branch_staff', 'branch_manager', 'system_admin');
  const field = authorize('system_admin', 'line_driver');
  const operators = authorize('branch_staff', 'branch_manager', 'system_admin', 'line_driver');

  router.post('/', manager, validateBody(createTripBody), h(c.create));
  router.get('/', operators, h(c.list));
  // "/suggest" must be declared before "/:id" routes.
  router.get('/suggest', staff, h(c.suggest));
  router.get(
    '/:id/manifest',
    authorize('branch_staff', 'branch_manager', 'system_admin', 'line_driver'),
    h(c.manifest),
  );
  router.post('/:id/assign', staff, validateBody(assignBody), h(c.assign));
  router.post('/:id/unassign', staff, validateBody(assignBody), h(c.unassign));
  router.patch('/:id/resources', manager, validateBody(resourcesBody), h(c.resources));
  router.post('/:id/dispatch', field, validateBody(dispatchBody), h(c.dispatch));
  router.post('/:id/incident', authorize('line_driver'), validateBody(incidentBody), h(c.incident));
  router.post(
    '/:id/scan',
    authorize('system_admin', 'line_driver', 'branch_manager'),
    validateBody(scanBody),
    h(c.scan),
  );
  router.patch('/:id/status', field, validateBody(tripStatusBody), h(c.changeStatus));
  return router;
}
