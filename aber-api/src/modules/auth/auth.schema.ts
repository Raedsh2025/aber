import { z } from 'zod';

export const loginBody = z.object({
  portal: z.enum(['customer', 'team']).optional(),
  email: z.email(),
  password: z.string().min(1),
});

export type LoginBody = z.infer<typeof loginBody>;
