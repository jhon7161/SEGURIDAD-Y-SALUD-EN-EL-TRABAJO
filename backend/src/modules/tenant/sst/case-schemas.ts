import { z } from 'zod';

export const caseAreaSchema = z.enum([
  'sst',
  'tic',
  'mantenimiento',
  'activos_fijos',
  'compras',
]);

export const caseStatusSchema = z.enum([
  'open',
  'in_progress',
  'waiting',
  'resolved',
  'closed',
  'cancelled',
]);

export const casePrioritySchema = z.enum([
  'low',
  'medium',
  'high',
  'critical',
]);

export const caseCategorySchema = z.enum([
  'infraestructura',
  'equipo',
  'tecnologia',
  'seguridad',
  'compras',
  'otro',
]);

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional();

export const createCaseSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(4000),
  current_area: caseAreaSchema.default('sst'),
  category: caseCategorySchema.default('otro'),
  priority: casePrioritySchema.default('medium'),
  site_id: z.string().uuid().nullable().optional(),
  area_id: z.string().uuid().nullable().optional(),
  asset_name: optionalText(180),
  asset_tag: optionalText(80),
  photo_path: optionalText(600),
  photo_name: optionalText(255),
});

export const updateCaseSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(5).max(4000).optional(),
    category: caseCategorySchema.optional(),
    priority: casePrioritySchema.optional(),
    status: caseStatusSchema.optional(),
    current_area: caseAreaSchema.optional(),
    site_id: z.string().uuid().nullable().optional(),
    area_id: z.string().uuid().nullable().optional(),
    asset_name: optionalText(180),
    asset_tag: optionalText(80),
    photo_path: optionalText(600),
    photo_name: optionalText(255),
    resolution: optionalText(4000),
    assigned_user_id: z.string().uuid().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const transferCaseSchema = z.object({
  to_area: caseAreaSchema,
  reason: z.string().trim().min(3).max(500),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const commentCaseSchema = z.object({
  body: z.string().trim().min(2).max(3000),
});

export const caseQuerySchema = z.object({
  area: caseAreaSchema.optional(),
  origin_area: caseAreaSchema.optional(),
  status: caseStatusSchema.optional(),
  priority: casePrioritySchema.optional(),
  site_id: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
  mine: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((value) => value === true || value === 'true')
    .optional(),
});

export const caseParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CaseArea = z.infer<typeof caseAreaSchema>;
export type CaseStatus = z.infer<typeof caseStatusSchema>;
export type CasePriority = z.infer<typeof casePrioritySchema>;
export type CaseCategory = z.infer<typeof caseCategorySchema>;
export type CreateCaseInput = z.infer<typeof createCaseSchema>;
export type UpdateCaseInput = z.infer<typeof updateCaseSchema>;
export type TransferCaseInput = z.infer<typeof transferCaseSchema>;
export type CommentCaseInput = z.infer<typeof commentCaseSchema>;
export type CaseQuery = z.infer<typeof caseQuerySchema>;
