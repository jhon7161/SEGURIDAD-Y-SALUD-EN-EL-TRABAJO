import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const inductionKindSchema = z.enum(['induccion', 'reinduccion']);

export const inductionQuestionInputSchema = z.object({
  id: z.string().uuid().optional(),
  question: z.string().trim().min(5).max(1000),
  options: z.array(z.string().trim().min(1).max(300)).length(4),
  correct_index: z.number().int().min(0).max(3),
  sort_order: z.number().int().min(0).max(10_000).optional(),
});

export const createInductionCourseSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(3000).optional().nullable(),
  kind: inductionKindSchema.default('induccion'),
  passing_score: z.number().int().min(1).max(100).default(80),
  validity_months: z.number().int().min(1).max(120).default(12),
  is_active: z.boolean().default(true),
  material_path: z.string().trim().max(600).optional().nullable(),
  material_file_name: z.string().trim().max(255).optional().nullable(),
  questions: z.array(inductionQuestionInputSchema).default([]),
});

export const updateInductionCourseSchema = createInductionCourseSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const inductionCourseParamsSchema = z.object({ id: z.string().uuid() });

export const inductionAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string().uuid(),
        selected_index: z.number().int().min(0).max(3),
      }),
    )
    .min(1),
});

export const inductionCertificateParamsSchema = z.object({
  id: z.string().uuid(),
});

export const inductionCertificateQuerySchema = z.object({
  course_id: z.string().uuid().optional(),
  kind: inductionKindSchema.optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
});

export type CreateInductionCourseInput = z.infer<
  typeof createInductionCourseSchema
>;
export type UpdateInductionCourseInput = z.infer<
  typeof updateInductionCourseSchema
>;
export type InductionAttemptInput = z.infer<typeof inductionAttemptSchema>;
