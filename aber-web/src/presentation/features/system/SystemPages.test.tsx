import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { Company } from '@/domain/entities/Company';

const listCompanies = vi.fn();
const changeStatus = vi.fn();
const createCompany = vi.fn();
const platform = vi.fn();
vi.mock('@/app/container', () => ({
  companyRepository: { list: () => listCompanies() },
  changeCompanyStatus: (...a: unknown[]) => changeStatus(...a),
  createCompany: (...a: unknown[]) => createCompany(...a),
  statsRepository: { platform: () => platform() },
}));

const { CompaniesPage } = await import('./CompaniesPage');
const { SystemStatsPage } = await import('./SystemStatsPage');

const company = (id: string, name: string, status: Company['status']): Company => ({
  id,
  name,
  phone: null,
  status,
  createdAt: '2026-01-01T00:00:00Z',
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('CompaniesPage', () => {
  it('offers the right action for each status', async () => {
    listCompanies.mockResolvedValue([
      company('1', 'شركة أ', 'pending'),
      company('2', 'شركة ب', 'approved'),
      company('3', 'شركة ج', 'suspended'),
    ]);
    render(
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('اعتماد')).toBeTruthy();
    expect(screen.getByText('إيقاف')).toBeTruthy();
    expect(screen.getByText('إعادة تفعيل')).toBeTruthy();
  });

  it('submits company and administrator data together', async () => {
    listCompanies.mockResolvedValue([]);
    createCompany.mockResolvedValue({
      company: company('new', 'شركة جديدة', 'pending'),
      admin: { id: 'admin', fullName: 'مدير', email: 'admin@example.com' },
    });
    render(
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('إضافة شركة ومديرها'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.change(await screen.findByLabelText('اسم الشركة'), {
      target: { value: 'شركة جديدة' },
    });
    fireEvent.change(screen.getByLabelText('اسم المدير الكامل'), {
      target: { value: 'مدير الشركة' },
    });
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.change(screen.getByLabelText('كلمة مرور المدير'), {
      target: { value: 'secure-pass-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء الشركة وحساب المدير' }));
    await vi.waitFor(() =>
      expect(createCompany).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'شركة جديدة',
          admin: expect.objectContaining({
            email: 'admin@example.com',
            password: 'secure-pass-123',
          }),
        }),
      ),
    );
  });

  it('approves a pending company and reloads the list', async () => {
    const pending = company('1', 'شركة أ', 'pending');
    listCompanies.mockResolvedValue([pending]);
    changeStatus.mockResolvedValue({ ...pending, status: 'approved' });
    render(
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>,
    );
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(await screen.findByText('اعتماد'));
    expect(confirm).toHaveBeenCalled();
    await vi.waitFor(() => expect(changeStatus).toHaveBeenCalledWith(pending, 'approved'));
    await vi.waitFor(() => expect(listCompanies).toHaveBeenCalledTimes(2));
  });

  it('does not change company status when confirmation is cancelled', async () => {
    listCompanies.mockResolvedValue([company('1', 'شركة أ', 'pending')]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByText('اعتماد'));
    expect(confirm).toHaveBeenCalled();
    expect(changeStatus).not.toHaveBeenCalled();
  });

  it('shows empty and error states', async () => {
    listCompanies.mockResolvedValueOnce([]);
    render(
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('لا توجد شركات مطابقة')).toBeTruthy();
    cleanup();
    listCompanies.mockRejectedValueOnce(new Error('تعذّر تحميل الشركات'));
    render(
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('تعذّر تحميل الشركات')).toBeTruthy();
    expect(screen.getByText('إعادة المحاولة')).toBeTruthy();
  });
});

describe('SystemStatsPage', () => {
  it('shows the platform numbers', async () => {
    platform.mockResolvedValue({
      companies: { approved: 2, pending: 1 },
      users: 9,
      trips: 4,
      shipmentsTotal: 6,
      shipmentsByStatus: { received: 6 },
      totalRevenue: 12000,
      shipmentsPerDay: [
        { day: '2026-11-24', count: 2 },
        { day: '2026-11-25', count: 4 },
      ],
      cod: { collected: 900, settled: 400, pending: 500 },
    });
    render(<SystemStatsPage />);
    expect(await screen.findByText('إحصاءات المنصة')).toBeTruthy();
    expect(screen.getByText('12,000')).toBeTruthy();
    expect(screen.getByText('مستلمة')).toBeTruthy();
    expect(screen.getByText('900')).toBeTruthy();
    expect(screen.getByText('500')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'عدد الشحنات يوميًا خلال آخر 14 يومًا' })).toBeTruthy();
  });

  it('shows an empty message when there are no shipments in 14 days', async () => {
    platform.mockResolvedValue({
      companies: {},
      users: 0,
      trips: 0,
      shipmentsTotal: 0,
      shipmentsByStatus: {},
      totalRevenue: 0,
      shipmentsPerDay: [{ day: '2026-11-25', count: 0 }],
      cod: { collected: 0, settled: 0, pending: 0 },
    });
    render(<SystemStatsPage />);
    expect(await screen.findByText('لا توجد شحنات في هذه الفترة')).toBeTruthy();
  });

  it('shows an error with retry', async () => {
    platform.mockRejectedValue(new Error('تعذّر تحميل الإحصاءات'));
    render(<SystemStatsPage />);
    expect(await screen.findByText('تعذّر تحميل الإحصاءات')).toBeTruthy();
    expect(screen.getByText('إعادة المحاولة')).toBeTruthy();
  });
});
