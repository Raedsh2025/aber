import type { BranchDailyReport } from '../entities/BranchDailyReport';

export interface BranchDailyQuery {
  date?: string;
  branchId?: string;
}

export interface ReportRepository {
  settle(id: string): Promise<void>;
  branchDaily(query: BranchDailyQuery): Promise<BranchDailyReport>;
}
