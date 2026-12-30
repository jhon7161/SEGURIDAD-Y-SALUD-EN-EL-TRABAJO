import { z } from 'zod';

export const riskFactorSchema = z.enum([
  'biologico',
  'fisico',
  'quimico',
  'psicosocial',
  'biomecanico',
  'seguridad',
  'fenomenos_naturales',
]);

export const riskLevelSchema = z.enum([
  'aceptable',
  'tolerable',
  'moderado',
  'importante',
  'intolerable',
]);

export const controlTypeSchema = z.enum([
  'eliminacion',
  'sustitucion',
  'ingenieria',
  'administrativo',
  'epp',
]);

export const riskAssessmentQuerySchema = z.object({
  assessment_id: z.string().uuid().optional(),
  area_id: z.string().uuid().optional(),
  position_id: z.string().uuid().optional(),
  level: riskLevelSchema.optional(),
  factor: riskFactorSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

const riskAssessmentBaseSchema = z.object({
  catalog_link: z
    .object({
      id: z.string().uuid(),
      proposal: z.string().trim().min(1).max(4000),
      revision: z.number().int().nonnegative(),
      expected_notes: z.string().nullable(),
    })
    .optional(),
  site_id: z.string().uuid().optional().nullable(),
  area_id: z.string().uuid().optional().nullable(),
  position_id: z.string().uuid().optional().nullable(),
  hazard_id: z.string().uuid(),
  process: z.string().trim().max(300).optional().nullable(),
  task: z.string().trim().min(3).max(500),
  exposure_route: z.string().trim().max(300).optional().nullable(),
  workers_exposed: z.coerce.number().int().min(1).max(100000).default(1),
  probability: z.coerce.number().int().min(1).max(5),
  consequence: z.coerce.number().int().min(1).max(5),
  existing_controls: z.string().trim().max(4000).optional().nullable(),
  evaluation_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  review_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  status: z.enum(['borrador', 'activo', 'revisado', 'cerrado']).optional(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

export const createRiskAssessmentSchema = riskAssessmentBaseSchema
  .extend({
    area_link: z
      .object({ profile: z.string().uuid(), task: z.string().uuid() })
      .optional(),
  })
  .refine((value) => Boolean(value.area_id || value.position_id), {
    message: 'Debes indicar el área o el cargo',
    path: ['area_id'],
  });

export const evaluation = z.object({
  year: z.number().int().min(2000).max(2200),
  revision: z.number().int().nonnegative(),
  nd: z.union([z.literal(10), z.literal(6), z.literal(2), z.literal('B')]),
  ne: z.number().int().min(1).max(4),
  nc: z.union([z.literal(100), z.literal(60), z.literal(25), z.literal(10)]),
  reason: z.string().trim().min(5).max(1000),
  controls: z.array(z.string().uuid()).max(100),
});
export const updateRiskAssessmentSchema = riskAssessmentBaseSchema
  .extend({ evaluation })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const riskParamsSchema = z.object({ id: z.string().uuid() });

export const createRiskControlSchema = z.object({
  control_type: controlTypeSchema,
  description: z.string().trim().min(3).max(3000),
  hierarchy_order: z.coerce.number().int().min(1).max(5),
  responsible: z.string().trim().max(160).optional().nullable(),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  status: z
    .enum([
      'pendiente',
      'en_ejecucion',
      'implementado',
      'verificado',
      'cerrado',
    ])
    .optional(),
  evidence_path: z.string().trim().max(600).optional().nullable(),
});

export const updateRiskControlSchema = createRiskControlSchema
  .partial()
  .extend({
    expected_status: createRiskControlSchema.shape.status,
    expected_evidence_path: z.string().max(600).nullable().optional(),
  })
  .refine((value) => Object.keys(value).some(key=>!key.startsWith('expected_')), {
    message: 'Envía al menos un campo',
  });

export type CreateRiskAssessmentInput = z.infer<
  typeof createRiskAssessmentSchema
>;
export type UpdateRiskAssessmentInput = z.infer<
  typeof updateRiskAssessmentSchema
>;
export type CreateRiskControlInput = z.infer<typeof createRiskControlSchema>;
export type UpdateRiskControlInput = z.infer<typeof updateRiskControlSchema>;
