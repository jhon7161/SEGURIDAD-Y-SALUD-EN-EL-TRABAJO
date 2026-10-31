import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const createRelocationSchema = z.object({
  employee_id: z.string().uuid(),
  destination_site_id: z.string().uuid(),
  destination_area_id: z.string().uuid(),
  destination_position_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
  effective_date: dateSchema.optional().nullable(),
  compatibility_confirmed: z.boolean().default(false),
  compatibility_notes: z.string().trim().max(2000).optional().nullable(),
  document_path: z.string().trim().max(600).optional().nullable(),
});

export type CreateRelocationInput = z.infer<typeof createRelocationSchema>;

export const relocationParamsSchema = z.object({ id: z.string().uuid() });

export const relocationContextQuerySchema = z.object({
  employee_id: z.string().uuid(),
  destination_site_id: z.string().uuid().optional(),
  destination_area_id: z.string().uuid().optional(),
  destination_position_id: z.string().uuid().optional(),
});

export const relocationListQuerySchema = z.object({
  status: z.enum(['pending', 'applied', 'cancelled']).optional(),
  employee_id: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
});
