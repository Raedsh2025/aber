import { createQuickDispatchRouter } from './modules/trips/quickDispatch';
import { createExpensesRouter } from './modules/expenses/expenses.routes';
import { createSupportRouter } from './modules/support/support.routes';
import { createRequestsRouter } from './modules/requests/requests.routes';
import { createPricingRouter } from './modules/pricing/pricing.routes';
import { createProfileRouter } from './modules/profile/profile.routes';
import { createApp } from './app';
import { env } from './config/env';
import { pool, withTransaction } from './db/pool';
import { createAuthRepository } from './modules/auth/auth.repository';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createAuthService } from './modules/auth/auth.service';
import { createAuthenticate } from './middlewares/authenticate';
import { createShipmentRepository } from './modules/shipments/shipment.repository';
import { createShipmentRouters } from './modules/shipments/shipment.routes';
import { createBranchRepository } from './modules/branches/branch.repository';
import { createBranchRouter } from './modules/branches/branch.routes';
import { createBranchService } from './modules/branches/branch.service';
import { createTripRepository } from './modules/trips/trip.repository';
import { createTripRouter } from './modules/trips/trip.routes';
import { createTripService } from './modules/trips/trip.service';
import { createStaffRepository } from './modules/staff/staff.repository';
import { createStaffRouter } from './modules/staff/staff.routes';
import { createStaffService } from './modules/staff/staff.service';
import { createReportRepository } from './modules/reports/report.repository';
import { createReportRouter } from './modules/reports/report.routes';
import { createReportService } from './modules/reports/report.service';
import { createEstimateRepository } from './modules/estimate/estimate.repository';
import { createEstimateRouter } from './modules/estimate/estimate.routes';
import { createEstimateService } from './modules/estimate/estimate.service';
import { createStatsRepository } from './modules/stats/stats.repository';
import { createStatsRouter } from './modules/stats/stats.routes';
import { createVehicleRepository } from './modules/vehicles/vehicle.repository';
import { createVehicleRouter } from './modules/vehicles/vehicle.routes';
import { createVehicleService } from './modules/vehicles/vehicle.service';
import { createShipmentService } from './modules/shipments/shipment.service';
import { createSystemUserRepository } from './modules/systemUsers/systemUser.repository';
import { createSystemUserService } from './modules/systemUsers/systemUser.service';
import { createSystemUserRouter } from './modules/systemUsers/systemUser.routes';

// Composition root: the only place where real implementations are wired together.
const authenticate = createAuthenticate(
  env.JWT_SECRET,
  async (companyId) => {
    const { rows } = await pool.query<{ status: 'approved' | 'pending' | 'suspended' }>(
      'SELECT status FROM companies WHERE id = $1',
      [companyId],
    );
    return rows[0]?.status ?? null;
  },
  async (userId) => {
    const { rows } = await pool.query<{
      id: string;
      role: import('./middlewares/authenticate').Role;
      companyId: string | null;
      branchId: string | null;
    }>(
      `SELECT id, role,session_version AS "sessionVersion", company_id AS "companyId", branch_id AS "branchId"
         FROM users WHERE id = $1 AND is_active = true`,
      [userId],
    );
    return rows[0] ?? null;
  },
);

const authService = createAuthService(createAuthRepository(pool), {
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
});

const shipmentService = createShipmentService(createShipmentRepository(pool), (work) =>
  withTransaction((client) => work(createShipmentRepository(client))),
);
const { shipmentRouter, publicRouter } = createShipmentRouters(shipmentService, authenticate);

const tripService = createTripService(
  { trips: createTripRepository(pool), shipments: createShipmentRepository(pool) },
  (work) =>
    withTransaction((client) =>
      work({ trips: createTripRepository(client), shipments: createShipmentRepository(client) }),
    ),
);
const tripRouter = createTripRouter(tripService, authenticate);

const branchRouter = createBranchRouter(
  createBranchService(createBranchRepository(pool)),
  authenticate,
);

const vehicleRouter = createVehicleRouter(
  createVehicleService(
    createVehicleRepository(pool, (work) => withTransaction((client) => work(client))),
  ),
  authenticate,
);
const staffRouter = createStaffRouter(
  createStaffService(createStaffRepository(pool)),
  authenticate,
);

const reportRouter = createReportRouter(
  createReportService(createReportRepository(pool)),
  authenticate,
);

const statsRouter = createStatsRouter(createStatsRepository(pool), authenticate);

const estimateRouter = createEstimateRouter(createEstimateService(createEstimateRepository(pool)));
const systemUserRouter = createSystemUserRouter(
  createSystemUserService(
    createSystemUserRepository(pool, (work) => withTransaction((client) => work(client))),
  ),
  authenticate,
);

export const app = createApp(
  {
    corsOrigin: env.CORS_ORIGIN,
    isTest: env.NODE_ENV === 'test',
    dbPing: async () => {
      await pool.query('select 1');
    },
  },
  {
    quickDispatchRouter: createQuickDispatchRouter(pool, authenticate),
    profileRouter: createProfileRouter(pool, authenticate),
    pricingRouter: createPricingRouter(pool, authenticate),
    requestsRouter: createRequestsRouter(pool, authenticate),
    supportRouter: createSupportRouter(pool, authenticate),
    expensesRouter: createExpensesRouter(pool, authenticate),
    authRouter: createAuthRouter(authService),
    publicRouter,
    shipmentRouter,
    tripRouter,
    branchRouter,
    vehicleRouter,
    staffRouter,
    reportRouter,
    statsRouter,
    estimateRouter,
    systemUserRouter,
  },
);

async function start() {
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM companies
    WHERE to_regclass('public.aber_one_company') IS NOT NULL
AND to_regclass('public.shipping_requests') IS NOT NULL
AND to_regclass('public.event_reads') IS NOT NULL
AND to_regclass('public.branch_expenses') IS NOT NULL`);
  if (rows[0].n !== 1)
    throw new Error('يلزم تحديث قاعدة عابر إلى إصدار الإدارة العامة عبر npm run db:update');
  await pool.query('SELECT session_version, license_number FROM users LIMIT 0');
  app.listen(env.PORT, () => {
    console.log(`aber-api listening on port ${env.PORT}`);
  });
}
if (require.main === module)
  start().catch(async (error: unknown) => {
    console.error(error instanceof Error ? error.message : 'تعذّر بدء الخادم');
    await pool.end();
    process.exitCode = 1;
  });
