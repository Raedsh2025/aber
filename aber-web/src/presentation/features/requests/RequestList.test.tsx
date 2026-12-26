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
