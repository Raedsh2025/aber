import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, afterEach } from 'vitest';
import { CustomerRequest } from './CustomerRequest';

afterEach(cleanup);

it('guides new customers and preserves their draft while help or the form is toggled', () => {
  render(
    <MemoryRouter>
      <CustomerRequest fullName="أحمد علي" firstRequest branches={[]} done={() => {}} />
    </MemoryRouter>,
  );
  expect(screen.getByText(/لا توجد طلبات بعد/)).toBeTruthy();
  const help = screen.getByRole('button', { name: 'كيف أشحن؟' });
  expect(help.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(help);
  expect(screen.getByRole('list').children).toHaveLength(3);
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'طلب شحن جديد' }));
  open();
  fireEvent.change(screen.getByLabelText('اسم المستلم'), { target: { value: 'سارة' } });
  fireEvent.click(help);
  fireEvent.click(screen.getByRole('button', { name: 'إخفاء النموذج' }));
  expect(screen.queryByRole('textbox', { name: 'اسم المستلم' })).toBeNull();
  open();
  expect((screen.getByLabelText('اسم المستلم') as HTMLInputElement).value).toBe('سارة');
});
