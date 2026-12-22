import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { errorHandler } from './middlewares/errorHandler';
import { AppError } from './shared/AppError';

const JSON_BODY_LIMIT = '100kb';

export interface AppConfig {
  corsOrigin: string;
  isTest: boolean;
  /** Runs `select 1`. Used by GET /health/db; it must not return any data. */
  dbPing?: () => Promise<void>;
}

export interface AppRouters {
  quickDispatchRouter?: Router;
  profileRouter?: Router;
  pricingRouter?: Router;
  requestsRouter?: Router;
  supportRouter?: Router;
  expensesRouter?: Router;
  authRouter: Router;
  publicRouter: Router;
  shipmentRouter: Router;
  tripRouter: Router;
  branchRouter: Router;
  vehicleRouter: Router;
  staffRouter: Router;
  reportRouter: Router;
  statsRouter: Router;
  estimateRouter: Router;
  systemUserRouter?: Router;
}

// Config and routers are passed in (not imported) so the app and its tests do not need
// database settings. server.ts wires the real implementations.
export function createApp(config: AppConfig, routers: AppRouters): Express {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin.split(',') }));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  if (!config.isTest) app.use(morgan('dev'));

  app.get('/health', (_req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  // Keep-alive / readiness check: touches the database, returns no data from it.
  app.get('/health/db', async (_req, res) => {
    try {
      if (!config.dbPing) throw new Error('no database check configured');
      await config.dbPing();
      res.json({ data: { status: 'ok' } });
    } catch {
      res.status(503).json({ data: { status: 'unavailable' } });
    }
  });

  if (routers.quickDispatchRouter) app.use('/api/quick-dispatch', routers.quickDispatchRouter);
  if (routers.profileRouter) app.use('/api/profile', routers.profileRouter);
  if (routers.pricingRouter) app.use('/api/pricing', routers.pricingRouter);
  if (routers.requestsRouter) app.use('/api/requests', routers.requestsRouter);
  if (routers.supportRouter) app.use('/api/support', routers.supportRouter);
  if (routers.expensesRouter) app.use('/api/expenses', routers.expensesRouter);
  app.use('/api/auth', routers.authRouter);
  app.use('/api/public', routers.publicRouter);
  app.use('/api/public', routers.estimateRouter);
  app.use('/api/shipments', routers.shipmentRouter);
  app.use('/api/trips', routers.tripRouter);
  app.use('/api/branches', routers.branchRouter);
  app.use('/api/vehicles', routers.vehicleRouter);
  app.use('/api/staff', routers.staffRouter);
  app.use('/api/admin/stats', routers.statsRouter);
  if (routers.systemUserRouter) app.use('/api/admin/users', routers.systemUserRouter);
  app.use('/api/reports', routers.reportRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'المسار غير موجود'));
  });
  app.use(errorHandler);
  return app;
}
