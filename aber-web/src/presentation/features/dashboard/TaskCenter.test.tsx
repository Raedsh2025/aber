import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, it, expect, vi } from 'vitest';
import { TaskCenter } from './TaskCenter';
const tasks = vi.hoisted(() => vi.fn());
vi.mock('@/app/container', () => ({ reportRepository: { tasks } }));
afterEach(cleanup);
it.each([
  ['line_driver', 'accept', 'قبول التكليف', '/driver/trips/T'],
  ['branch_staff', 'handover', 'استلام العهدة', '/branch/shipments/T'],
  ['company_admin', 'alert', 'معالجة بلاغ الرحلة', '/admin/trips/T'],
  ['system_admin', 'approval', 'مراجعة طلب شركة', '/system/companies'],
] as const)('links %s and removes completed work', async (role, kind, title, url) => {
  tasks.mockResolvedValueOnce([{ kind, ref: 'T', label: 'فرع' }]).mockResolvedValueOnce([]);
  render(
    <MemoryRouter>
      <TaskCenter role={role} />
    </MemoryRouter>,
  );
  expect((await screen.findByText(title)).closest('a')?.getAttribute('href')).toBe(url);
  fireEvent.click(screen.getByText('تحديث المهام'));
  expect(await screen.findByText('لا توجد مهام معلّقة')).toBeTruthy();
});
