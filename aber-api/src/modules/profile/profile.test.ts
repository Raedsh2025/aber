import { expect, it } from 'vitest';
import { passwordSchema } from './profile.routes';
it('rejects unchanged, truncated or short passwords', () => {
  for (const next of ['previous', 'short', 'س'.repeat(37)])
    expect(passwordSchema.safeParse({ current: 'previous', next }).success).toBe(false);
  expect(passwordSchema.safeParse({ current: 'previous', next: 'new value' }).success).toBe(true);
});
