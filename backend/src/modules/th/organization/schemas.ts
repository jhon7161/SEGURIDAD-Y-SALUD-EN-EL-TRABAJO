import { z } from 'zod';

export const areaSchema = z.object({
  site_id: z.string().uuid(),
  code: z.string().trim().max(40).optional().nullable(),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  manager_employee_id: z.string().uuid().nullable().optional(),
  parent_area_id: z.string().uuid().nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export type AreaInput = z.infer<typeof areaSchema>;

export const positionSchema = z.object({
  code: z.string().trim().max(40).optional().nullable(),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  risk_level: z.enum(['I', 'II', 'III', 'IV', 'V']).nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  job_profile_id: z.string().uuid().nullable().optional(),
});

export type PositionInput = z.infer<typeof positionSchema>;

export const needSchema = z.object({
  area_id: z.string().uuid(),
  position_id: z.string().uuid(),
  required_count: z.number().int().min(0),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export type NeedInput = z.infer<typeof needSchema>;

export const paramsSchema = z.object({ id: z.string().uuid() });
