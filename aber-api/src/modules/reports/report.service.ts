import { isBranchRole } from '../../middlewares/authenticate';
import type { AuthUser } from '../../middlewares/authenticate';
import { AppError } from '../../shared/AppError';
import type { BranchDailyReport, ReportRepository } from './report.repository';
import type { BranchDailyQuery } from './report.schema';

export interface ReportService {
  tasks: ReportRepository['tasks'];
  settle(user: AuthUser, id: string): Promise<void>;
  branchDaily(user: AuthUser, query: BranchDailyQuery): Promise<BranchDailyReport>;
}

const TIME_ZONE = 'Asia/Damascus';
const today = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());

export function createReportService(
  repo: ReportRepository,
  now: () => string = today,
): ReportService {
  return {
    tasks: repo.tasks,
    async settle(user, id) {
      if (user.role !== 'system_admin' || !user.companyId)
        throw new AppError(403, 'FORBIDDEN', 'التسوية للإدارة العامة فقط');
      if (!(await repo.settle(user.companyId, user.id, id)))
        throw new AppError(409, 'COLLECTION_UNAVAILABLE', 'التحصيل غير متاح للتسوية. حدّث التقرير.');
    },
    async branchDaily(user, query) {
      if (!user.companyId) throw new AppError(403, 'FORBIDDEN', 'حسابك غير مرتبط بشركة');
      // A branch employee sees only their own branch. A company admin picks one of the company's branches.
      const branchId = isBranchRole(user.role) ? user.branchId : (query.branchId ?? user.branchId);
      if (!branchId) throw new AppError(400, 'BRANCH_REQUIRED', 'حدّد الفرع');
      if (isBranchRole(user.role) && query.branchId && query.branchId !== branchId) {
        throw new AppError(403, 'FORBIDDEN', 'لا تملك صلاحية هذا الفرع');
      }
      const branchName = await repo.findBranchName(user.companyId, branchId);
      if (!branchName) throw new AppError(404, 'BRANCH_NOT_FOUND', 'الفرع غير موجود');
      const date = query.date ?? now();
      const start = query.fromDate ?? date;
      const days = (Date.parse(date) - Date.parse(start)) / 86400000;
      if (days < 0 || days > 30)
        throw new AppError(400, 'INVALID_RANGE', 'اختر فترة مرتبة لا تتجاوز 31 يوماً');
      const totals = await repo.branchDaily(user.companyId, branchId, date, start);
      if (user.role === 'branch_staff') delete totals.ledger;
      return { date, fromDate: start, branchId, branchName, ...totals };
    },
  };
}
