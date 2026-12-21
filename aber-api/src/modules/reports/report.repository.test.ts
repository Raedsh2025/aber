import { describe, expect, it, vi } from 'vitest';
import type { Queryable } from '../../db/pool';
import { createReportRepository } from './report.repository';

describe('report repository COD totals', () => {
  it('separates declared COD from collections collected and settled at the branch', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({
        rows: [
          { status: 'received', count: 2, weight: 12, price: 100, cod: 80 },
          { status: 'delivered', count: 1, weight: 4, price: 50, cod: 30 },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ collected: 60, settled: 40, pending: 20, entries: [] }] })
      .mockResolvedValueOnce({ rows: [] });
    const repo = createReportRepository({ query } as unknown as Queryable);

    const result = await repo.branchDaily('company-1', 'branch-destination', '2026-12-19');

    expect(result).toMatchObject({
      shipmentsCount: 3,
      totalWeightKg: 16,
      totalPrice: 150,
      totalCod: 110,
      collectedCod: 60,
      settledCod: 40,
      pendingCod: 20,
      byStatus: { received: 2, delivered: 1 },
    });
    expect(query).toHaveBeenCalledTimes(3);
    expect(query.mock.calls[1]?.[0]).toContain('FROM collections');
    expect(query.mock.calls[1]?.[0]).toContain('WHERE c.branch_id = $1');
    expect(query.mock.calls[1]?.[1]).toEqual([
      'branch-destination',
      '2026-12-19',
      'company-1',
      '2026-12-19',
    ]);
  });

  it('returns zero collection totals when the branch has no collections for the date', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ collected: 0, settled: 0, pending: 0, entries: [] }] })
      .mockResolvedValueOnce({ rows: [] });
    const repo = createReportRepository({ query } as unknown as Queryable);

    const result = await repo.branchDaily('company-1', 'branch-1', '2026-12-19');

    expect(result).toMatchObject({ collectedCod: 0, settledCod: 0, pendingCod: 0 });
  });
});
