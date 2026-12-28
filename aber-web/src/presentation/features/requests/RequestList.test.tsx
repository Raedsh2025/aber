import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, afterEach } from 'vitest';
import { RequestList } from './RequestList';
const items = [
  { id: 'waiting', status: 'pending', progress: null, complaint: null, reply: null },
  { id: 'moving', status: 'accepted', progress: 'in_transit', complaint: 'test', reply: null },
  { id: 'done', status: 'accepted', progress: 'delivered', complaint: 'test', reply: 'resolved' },
] as const;
afterEach(cleanup);
function show(url: string, admin = false) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <RequestList items={[...items]} customer={!admin} admin={admin} reload={() => {}}>
        {(item) => <p key={item.id}>{item.id}</p>}
      </RequestList>
    </MemoryRouter>,
  );
}
it('opens the matching order only and returns to all orders', () => {
  show('/requests?request=moving');
  expect(screen.getByText('moving')).toBeTruthy();
  expect(screen.queryByText('done')).toBeNull();
  fireEvent.click(screen.getByText('كل الطلبات'));
  expect(screen.getByText('done')).toBeTruthy();
  expect(screen.queryByText('شكاوى بانتظار الرد')).toBeNull();
});
it('keeps active, pending, archived and unanswered complaints separate', () => {
  show('/requests?view=pending', true);
  expect(screen.getByText('waiting')).toBeTruthy();
  expect(screen.queryByText('moving')).toBeNull();
  fireEvent.click(screen.getByText('قيد الشحن'));
  expect(screen.queryByText('waiting')).toBeNull();
  expect(screen.getByText('moving')).toBeTruthy();
  fireEvent.click(screen.getByText('المنتهية'));
  expect(screen.getByText('done')).toBeTruthy();
  expect(screen.queryByText('moving')).toBeNull();
  fireEvent.click(screen.getByText('شكاوى بانتظار الرد'));
  expect(screen.queryByText('done')).toBeNull();
  expect(screen.getByText('moving')).toBeTruthy();
});

it('separates answered complaints and allows searching reply text', () => {
  show('/requests?view=answered', true);
  expect(screen.getByText('done')).toBeTruthy();
  expect(screen.queryByText('moving')).toBeNull();
  fireEvent.change(screen.getByLabelText('بحث في الطلبات'), { target: { value: 'RESOLVED' } });
  expect(screen.getByText('done')).toBeTruthy();
  fireEvent.click(screen.getByText('شكاوى بانتظار الرد'));
  expect(screen.getByText('لا توجد طلبات مطابقة للبحث.')).toBeTruthy();
  fireEvent.click(screen.getByText('مسح البحث'));
  expect(screen.getByText('moving')).toBeTruthy();
});

it('sorts by creation or update and distinguishes colliding references and archive outcomes', () => {
  const rows = [
    {
      ...items[0],
      id: '12345678-1',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-04',
      status: 'rejected' as const,
    },
    { ...items[0], id: '12345678-2', createdAt: '2026-01-03', status: 'cancelled' as const },
    { ...items[1], id: 'in-flight', createdAt: '2026-01-02', progress: 'issue' as const },
  ];
  render(
    <MemoryRouter initialEntries={['/requests?view=all']}>
      <RequestList items={rows} customer admin={false} reload={() => {}}>
        {(item, ref) => (
          <p data-testid="row" key={item.id}>
            {ref}
          </p>
        )}
      </RequestList>
    </MemoryRouter>,
  );
  const refs = () => screen.getAllByTestId('row').map((row) => row.textContent);
  expect(refs()).toEqual(['12345678-2', 'in-fligh', '12345678-1']);
  fireEvent.change(screen.getByLabelText('ترتيب الطلبات'), { target: { value: 'updated' } });
  expect(refs()[0]).toBe('12345678-1');
  fireEvent.click(screen.getByText('مشكلات مفتوحة'));
  expect(refs()).toEqual(['in-fligh']);
  fireEvent.click(screen.getByText('المنتهية'));
  fireEvent.change(screen.getByLabelText('نتيجة الطلب'), { target: { value: 'cancelled' } });
  expect(refs()).toEqual(['12345678-2']);
});
it('starts with ongoing customer orders and can search the archive without losing the query', () => {
  show('/requests');
  expect(screen.getByText('waiting')).toBeTruthy();
  expect(screen.getByText('moving')).toBeTruthy();
  expect(screen.queryByText('done')).toBeNull();
  fireEvent.change(screen.getByLabelText('بحث في الطلبات'), { target: { value: 'done' } });
  fireEvent.click(screen.getByText('البحث في كل الطلبات'));
  expect(screen.getByText('done')).toBeTruthy();
  expect(screen.queryByText('moving')).toBeNull();
});
it('requires confirmed custody before showing a parcel for pickup', () => {
  const arrived = { ...items[1], progress: 'arrived' as const };
  render(
    <MemoryRouter>
      <RequestList
        items={[arrived, { ...arrived, id: 'ready', readyForPickup: true }]}
        customer
        admin={false}
        reload={() => {}}
      >
        {(item) => <p key={item.id}>{item.id}</p>}
      </RequestList>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('جاهزة للاستلام'));
  expect(screen.getByText('ready')).toBeTruthy();
  expect(screen.queryByText('moving')).toBeNull();
});
it('retains the pending and shipping filters when the customer has both', () => {
  show('/requests');
  fireEvent.click(screen.getByText('بانتظار الفرع'));
  expect(screen.queryByText('moving')).toBeNull();
  fireEvent.click(screen.getByText('قيد الشحن'));
  expect(screen.getByText('moving')).toBeTruthy();
  expect(screen.queryByText('waiting')).toBeNull();
});
