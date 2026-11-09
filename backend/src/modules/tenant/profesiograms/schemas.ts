import { z } from 'zod';

export const profesiogramExamTypeSchema = z.enum([
  'ingreso',
  'periodica',
  'egreso',
  'post_incapacidad',
  'reubicacion',
]);

export const saveProfesiogramSchema = z.object({
  position_id: z.string().uuid(),
  effective_from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  notes: z.string().trim().max(4000).optional().nullable(),
  exams: z
    .array(
      z.object({
        exam_type: profesiogramExamTypeSchema,
        frequency_months: z.coerce.number().int().min(1).max(120).optional().nullable(),
        is_required: z.boolean().optional().default(true),
        paraclinical_ids: z.array(z.string().uuid()).max(30).optional().default([]),
      }),
    )
    .max(10),
  risk_ids: z.array(z.string().uuid()).max(200).optional().default([]),
});

export const createParaclinicalExamSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().max(80).optional().nullable(),
});

export const profesiogramQuerySchema = z.object({
  position_id: z.string().uuid().optional(),
});

export const profesiogramParamsSchema = z.object({
  id: z.string().uuid(),
});

export type SaveProfesiogramInput = z.infer<typeof saveProfesiogramSchema>;
export type CreateParaclinicalExamInput = z.infer<
  typeof createParaclinicalExamSchema
>;
