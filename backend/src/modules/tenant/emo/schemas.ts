import { z } from 'zod';

export const emoTypeSchema = z.enum([
  'ingreso',
  'periodica',
  'post_incapacidad',
  'egreso',
  'reubicacion',
]);

export const emoStatusSchema = z.enum([
  'pending',
  'scheduled',
  'performed',
  'pending_result',
  'finished',
  'cancelled',
]);

export const emoConceptSchema = z.enum([
  'apto',
  'apto_con_restricciones',
  'no_apto',
  'aplazado',
]);

export const riskLevelSchema = z.enum(['I', 'II', 'III', 'IV', 'V']);

export const examDatesSchema = z.object({
exam_type: z.string(),
status: z.string(),
scheduled_date: z.string().nullable().optional(),
performed_date: z.string().nullable().optional(),
}).superRefine((value, ctx) => {
  if (value.exam_type !== 'egreso') return;
  for (const field of ['scheduled_date', 'performed_date'] as const) {
    const date = value[field];
    const required = field === 'scheduled_date'
      ? value.status === 'scheduled'
      : ['performed', 'pending_result', 'finished'].includes(value.status);
    if ((required && !date) || (date && !z.string().date().safeParse(date).success)) {
      ctx.addIssue({
        code: 'custom', path: [field],
        message: field === 'scheduled_date'
          ? 'Indica una fecha de programación válida.'
          : 'Indica una fecha de realización válida.',
      });
    }
  }
});

export const createExamSchema = z
  .object({
    employee_id: z.string().uuid().optional().nullable(),
    candidate_id: z.string().uuid().optional().nullable(),
    site_id: z.string().uuid().optional().nullable(),
    area_id: z.string().uuid().optional().nullable(),
    exam_type: emoTypeSchema,
    status: emoStatusSchema.default('pending'),
    scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    performed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    provider_name: z.string().trim().max(200).optional().nullable(),
    concept: emoConceptSchema.optional().nullable(),
    result_summary: z.string().trim().max(3000).optional().nullable(),
    document_path: z.string().trim().max(600).optional().nullable(),
    recommendations_document_path: z
      .string()
      .trim()
      .max(600)
      .optional()
      .nullable(),
    next_exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    notes: z.string().trim().max(3000).optional().nullable(),
  })
  .refine((value) => Boolean(value.employee_id || value.candidate_id), {
    message: 'Debes indicar el colaborador o el candidato',
    path: ['employee_id'],
  })
  .superRefine((value, ctx) => {
    const result = examDatesSchema.safeParse(value);
    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
      }
    }
  });

export type CreateExamInput = z.infer<typeof createExamSchema>;

export const updateExamSchema = z
  .object({
    status: emoStatusSchema.optional(),
    scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    performed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    provider_name: z.string().trim().max(200).nullable().optional(),
    concept: emoConceptSchema.nullable().optional(),
    result_summary: z.string().trim().max(3000).nullable().optional(),
    document_path: z.string().trim().max(600).nullable().optional(),
    recommendations_document_path: z
      .string()
      .trim()
      .max(600)
      .nullable()
      .optional(),
    next_exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    notes: z.string().trim().max(3000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export type UpdateExamInput = z.infer<typeof updateExamSchema>;

export const recommendationSchema = z.object({
  exam_id: z.string().uuid().optional().nullable(),
  employee_id: z.string().uuid(),
  kind: z.enum(['recommendation', 'restriction']),
  description: z.string().trim().min(3).max(2000),
  is_permanent: z.boolean().default(false),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  max_risk_level: riskLevelSchema.optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export type RecommendationInput = z.infer<typeof recommendationSchema>;

export const updateRecommendationSchema = z.object({
  description: z.string().trim().min(3).max(2000).optional(),
  is_permanent: z.boolean().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  max_risk_level: riskLevelSchema.nullable().optional(),
  status: z.enum(['active', 'expired', 'lifted']).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type UpdateRecommendationInput = z.infer<
  typeof updateRecommendationSchema
>;

export const emoParamsSchema = z.object({ id: z.string().uuid() });
export const recommendationParamsSchema = z.object({ id: z.string().uuid() });

export const emoListQuerySchema = z.object({
  employee_id: z.string().uuid().optional(),
  status: emoStatusSchema.optional(),
  employee_search: z.string().trim().max(120).optional(),
  exam_type: emoTypeSchema.optional(),
  concept: emoConceptSchema.optional(),
  pending: z.enum(['true', 'false']).optional(),
  with_restrictions: z.enum(['true', 'false']).optional(),
  with_recommendations: z.enum(['true', 'false']).optional(),
  track_access: z.enum(['true', 'false']).optional(),
});

export const recommendationListQuerySchema = z.object({
  employee_id: z.string().uuid().optional(),
  exam_id: z.string().uuid().optional(),
  kind: z.enum(['recommendation', 'restriction']).optional(),
  status: z.enum(['active', 'expired', 'lifted']).optional(),
  track_access: z.enum(['true', 'false']).optional(),
});

export const medicalAccessLogQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const emoPeopleQuerySchema = z.object({
  search: z.string().trim().min(2).max(120),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const notifyUpcomingExamsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});
