import { z } from 'zod';

export const listOnboardingQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  site_id: z.string().uuid().optional(),
  area_id: z.string().uuid().optional(),
  status: z.enum(['complete', 'in_progress', 'pending']).optional(),
});

export type ListOnboardingQuery = z.infer<typeof listOnboardingQuerySchema>;
