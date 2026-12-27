import type { BranchDailyReport } from '../entities/BranchDailyReport';

export interface BranchDailyQuery {
  fromDate?: string;
  date?: string;
  branchId?: string;
}

export interface Task {
  since?: string | null;
  kind: string;
  ref: string;
  label: string;
  date?: string;
}
export interface ReportRepository {
  tasks(): Promise<Task[]>;
  settle(id: string): Promise<void>;
  branchDaily(query: BranchDailyQuery): Promise<BranchDailyReport>;
}
