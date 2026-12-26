import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const listVehicles = vi.fn();
const create = vi.fn();
vi.mock('@/app/container', () => ({
  vehicleRepository: { list: () => listVehicles() },
  createVehicle: (...a: unknown[]) => create(...a),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const { VehiclesPage } = await import('./VehiclesPage');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VehiclesPage', () => {
  it('lists vehicles and shows an empty state', async () => {
    listVehicles.mockResolvedValueOnce([
      { id: 'v1', plateNumber: '123456', capacityKg: 1500, isActive: true },
    ]);
    render(<VehiclesPage />);
    expect(await screen.findByText('123456')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('البحث برقم اللوحة'), { target: { value: '777' } });
    expect(screen.getByText('لا توجد مركبات مطابقة')).toBeTruthy();
    expect(screen.queryByText('123456')).toBeNull();
    cleanup();
    listVehicles.mockResolvedValueOnce([]);
    render(<VehiclesPage />);
    expect(await screen.findByText('لا توجد مركبات بعد')).toBeTruthy();
  });

  it('validates the form before calling the use case', async () => {
    listVehicles.mockResolvedValue([]);
    render(<VehiclesPage />);
    await screen.findByText('لا توجد مركبات بعد');
    fireEvent.click(screen.getByText('تسجيل مركبة'));
    fireEvent.click(screen.getByText('إضافة مركبة'));
    expect(await screen.findByText('أدخل رقم اللوحة')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a vehicle and reloads the list', async () => {
    listVehicles.mockResolvedValue([]);
    create.mockResolvedValue({});
    render(<VehiclesPage />);
    await screen.findByText('لا توجد مركبات بعد');
    fireEvent.click(screen.getByText('تسجيل مركبة'));
    fireEvent.change(screen.getByLabelText('رقم اللوحة'), { target: { value: '777777' } });
    fireEvent.change(screen.getByLabelText('السعة (كغ)'), { target: { value: '2000' } });
    fireEvent.click(screen.getByText('إضافة مركبة'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    await waitFor(() => expect(listVehicles).toHaveBeenCalledTimes(2));
  });
});

it('combines capacity and activation filters and resets both', async () => {
  listVehicles.mockResolvedValueOnce([
    { id: 'one', plateNumber: 'AB01', capacityKg: 1000, isActive: true },
    { id: 'two', plateNumber: 'AB02', capacityKg: 2000, isActive: false },
  ]);
  render(<VehiclesPage />);
  await screen.findByText('AB01');
  fireEvent.change(screen.getByLabelText('أقل سعة (كغ)'), { target: { value: '1500' } });
  expect(screen.queryByText('AB01')).toBeNull();
  expect(screen.getByText('AB02')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('حالة المركبة'), { target: { value: 'active' } });
  expect(screen.getByText('لا توجد مركبات مطابقة')).toBeTruthy();
  fireEvent.click(screen.getByText('مسح الفلاتر'));
  expect(screen.getByText('AB01')).toBeTruthy();
  expect(screen.getByText('AB02')).toBeTruthy();
});
