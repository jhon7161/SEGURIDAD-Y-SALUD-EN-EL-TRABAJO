import { z } from 'zod';

export const selfAssessmentQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const selfAssessmentYearSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
});

export const selfAssessmentItemParamsSchema = z.object({
  id: z.string().uuid(),
});

export const selfAssessmentItemStatusSchema = z.enum([
  'pending',
  'compliant',
  'partial',
  'non_compliant',
  'not_applicable',
]);

export const updateSelfAssessmentItemSchema = z.object({
  status: selfAssessmentItemStatusSchema,
  evidence: z.string().trim().max(4000).nullable().optional(),
  evidence_url: z.string().trim().max(600).nullable().optional(),
  responsible: z.string().trim().max(160).nullable().optional(),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export type UpdateSelfAssessmentItemInput = z.infer<
  typeof updateSelfAssessmentItemSchema
>;

// Admitir enteros y formularios de dígitos, sin convertir null, '' o false en cero.
const populationCountSchema = z.union([
  z.number(),
  z.string().trim().regex(/^\d+$/).transform(Number),
]).pipe(z.number().int().min(0).max(1_000_000));

export const updateSelfAssessmentPopulationSchema = z.object({
  independent_worker_count: populationCountSchema,
  cooperative_worker_count: populationCountSchema,
  student_worker_count: populationCountSchema,
  mission_worker_count: populationCountSchema,
  contractor_worker_count: populationCountSchema,
});

export type UpdateSelfAssessmentPopulationInput = z.infer<
  typeof updateSelfAssessmentPopulationSchema
>;
