import { it, expect } from 'vitest';
import { licenseStatus } from './licenseStatus';
it('includes the expiry day and the 30 day boundary in upcoming renewals', () => {
  const status = (expiry: string | null) => licenseStatus({ license: '123', expiry }, '2026-01-01');
  expect(status(null)).toBe('missing');
  expect(status('2025-12-31')).toBe('expired');
  expect(status('2026-01-01')).toBe('soon');
  expect(status('2026-01-31')).toBe('soon');
  expect(status('2026-02-01')).toBe('valid');
});
