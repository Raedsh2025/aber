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
  ['system_admin', 'alert', 'معالجة بلاغ الرحلة', '/admin/trips/T'],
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

it.each([
  ['branch_manager', 'request', 'مراجعة طلب شحن', '/requests?request=T'],
  ['system_admin', 'complaint', 'الرد على شكوى', '/requests?request=T'],
  ['branch_staff', 'load', 'تأكيد تحميل الشحنة', '/branch/shipments/T'],
] as const)('takes %s to the exact %s record', async (role, kind, label, path) => {
  tasks.mockResolvedValueOnce([{ kind, ref: 'T', label: 'حلب' }]);
  render(
    <MemoryRouter>
      <TaskCenter role={role} />
    </MemoryRouter>,
  );
  expect((await screen.findByText(label)).closest('a')?.getAttribute('href')).toBe(path);
});

it('keeps urgent work visible before expanding the list', async () => {
  tasks.mockResolvedValueOnce([
    ...Array.from({ length: 4 }, (_, i) => ({ kind: 'assign', ref: 'AB' + i, label: 'حلب' })),
    { kind: 'issue', ref: 'urgent', label: 'دمشق' },
  ]);
  render(
    <MemoryRouter>
      <TaskCenter role="branch_staff" />
    </MemoryRouter>,
  );
  expect(await screen.findByText('urgent')).toBeTruthy();
  expect(screen.queryByText('AB3')).toBeNull();
  fireEvent.click(screen.getByText('عرض كل المهام (5)'));
  expect(screen.getByText('AB3')).toBeTruthy();
});
