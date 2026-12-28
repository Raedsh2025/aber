import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, it, expect, vi } from 'vitest';
import { TaskCenter } from './TaskCenter';
const tasks = vi.hoisted(() => vi.fn());
vi.mock('@/app/container', () => ({ reportRepository: { tasks } }));
afterEach(() => {
  cleanup();
  tasks.mockReset();
});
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
  expect(
    (await screen.findByRole('link', { name: new RegExp(title) }))
      .closest('a')
      ?.getAttribute('href'),
  ).toBe(url);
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

it('groups daily settlements and links the administrator to the matching review and trip', async () => {
  tasks.mockResolvedValueOnce([
    { kind: 'close', ref: 'T', label: 'حلب ← دمشق' },
    { kind: 'settlement', ref: 'b1', date: '2026-11-25', label: 'دمشق' },
    { kind: 'settlement', ref: 'b1', date: '2026-11-26', label: 'دمشق' },
  ]);
  render(
    <MemoryRouter>
      <TaskCenter role="system_admin" />
    </MemoryRouter>,
  );
  const close = await screen.findByText('مراجعة الرحلة وإغلاقها');
  expect(close.closest('a')?.getAttribute('href')).toBe('/admin/trips/T');
  fireEvent.click(screen.getByRole('button', { name: /التسويات/ }));
  expect(screen.queryByText('مراجعة الرحلة وإغلاقها')).toBeNull();
  expect(screen.getAllByText('مراجعة التحصيلات المعلّقة')).toHaveLength(2);
  expect(screen.getByText('2026-11-25').closest('a')?.getAttribute('href')).toBe(
    '/branch/report?branchId=b1&date=2026-11-25&view=pending',
  );
});
it.each(['branch_staff', 'branch_manager'] as const)(
  'separates operational queues and keeps issues first for %s',
  async (role) => {
    tasks.mockResolvedValueOnce(
      ['deliver', 'request', 'handover', 'load', 'issue', 'assign'].map((kind) => ({
        kind,
        ref: 'AB-' + kind,
        label: 'فرع حلب',
      })),
    );
    render(
      <MemoryRouter>
        <TaskCenter role={role} />
      </MemoryRouter>,
    );
    const links = await screen.findAllByRole('link');
    expect(links[0].getAttribute('href')).toBe('/branch/shipments/AB-issue');
    for (const [name, kind] of [
      ['التحميل', 'load'],
      ['استلام العهدة', 'handover'],
      ['التسليم', 'deliver'],
      ['الإسناد', 'assign'],
      ['استلام الطلبات', 'request'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
      expect(screen.getByRole('link').getAttribute('href')).toBe(
        (kind === 'request' ? '/requests?request=' : '/branch/shipments/') + 'AB-' + kind,
      );
    }
  },
);
it('separates dispatch alerts, parcel issues and complaints and keeps the selected queue on refresh failure', async () => {
  tasks
    .mockResolvedValueOnce(
      ['issue', 'alert', 'complaint', 'resources'].map((kind) => ({
        kind,
        ref: kind,
        label: 'حلب',
      })),
    )
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([{ kind: 'issue', ref: 'issue', label: 'حلب' }]);
  render(
    <MemoryRouter>
      <TaskCenter role="system_admin" />
    </MemoryRouter>,
  );
  const alerts = await screen.findByRole('button', { name: /بلاغات الرحلات/ });
  expect(screen.getAllByRole('link')[0].getAttribute('href')).toBe('/admin/trips/alert');
  for (const [title, href] of [
    ['مشكلات الشحن', '/branch/shipments/issue'],
    ['شكاوى العملاء', '/requests?request=complaint'],
    ['بلاغات الرحلات', '/admin/trips/alert'],
  ]) {
    fireEvent.click(screen.getByText(title));
    expect(screen.getByRole('link').getAttribute('href')).toBe(href);
  }
  fireEvent.click(screen.getByText('تحديث المهام'));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(alerts.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('link').getAttribute('href')).toBe('/admin/trips/alert');
  fireEvent.click(screen.getByText('تحديث المهام'));
  fireEvent.click(await screen.findByText('عرض بقية المهام'));
  expect(screen.getByRole('link').getAttribute('href')).toBe('/branch/shipments/issue');
});
