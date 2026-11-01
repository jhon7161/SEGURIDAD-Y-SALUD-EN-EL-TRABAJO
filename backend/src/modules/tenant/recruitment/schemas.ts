import { z } from 'zod';

export const requisitionStatusSchema = z.enum([
  'draft',
  'pending_approval',
  'approved',
  'rejected',
  'published',
  'closed',
]);

export const vacancyStatusSchema = z.enum(['draft', 'published', 'closed']);

export const applicationStatusSchema = z.enum([
  'received',
  'screening',
  'interview',
  'tests',
  'references',
  'selected',
  'rejected',
  'hired',
]);

export const needTypeSchema = z.enum([
  'vacante',
  'reemplazo',
  'ampliacion',
  'cargo_nuevo',
]);

export const createRequisitionSchema = z.object({
  site_id: z.string().uuid(),
  area_id: z.string().uuid(),
  position_id: z.string().uuid(),
  job_profile_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  positions_requested: z.number().int().min(1).max(999).default(1),
  need_type: needTypeSchema.default('vacante'),
  requested_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  salary_min: z.number().nonnegative().optional().nullable(),
  salary_max: z.number().nonnegative().optional().nullable(),
  justification: z.string().trim().max(2000).optional().nullable(),
});

export type CreateRequisitionInput = z.infer<typeof createRequisitionSchema>;

export const updateRequisitionSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    salary_min: z.number().nonnegative().nullable().optional(),
    salary_max: z.number().nonnegative().nullable().optional(),
    justification: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Envía al menos un campo' });

export type UpdateRequisitionInput = z.infer<typeof updateRequisitionSchema>;

export const createVacancySchema = z.object({
  requisition_id: z.string().uuid().nullable().optional(),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  requirements: z.string().trim().max(5000).optional().nullable(),
  benefits: z.string().trim().max(5000).optional().nullable(),
  closes_at: z.string().datetime().optional().nullable(),
});

export type CreateVacancyInput = z.infer<typeof createVacancySchema>;

export const candidateReferenceSchema = z.object({
  name: z.string().trim().min(2).max(160),
  company: z.string().trim().max(160).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  relationship: z.string().trim().max(120).optional().nullable(),
});

export type CandidateReferenceInput = z.infer<
  typeof candidateReferenceSchema
>;

export const applySchema = z.object({
  full_name: z.string().trim().min(2).max(200).optional(),
  document_type: z.enum(['CC', 'CE', 'NIT', 'PASSPORT', 'OTHER']),
  document_number: z.string().trim().min(3).max(40),
  first_name: z.string().trim().min(2).max(120),
  last_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).optional().nullable(),
  resume_path: z.string().trim().max(600).optional().nullable(),
  references: z.array(candidateReferenceSchema).max(3).optional(),
});

export type ApplyInput = z.infer<typeof applySchema>;

export const decisionSchema = z.object({
  decision: z.enum(['advance', 'reject']),
  reason: z.string().trim().max(2000).optional().nullable(),
});

export type DecisionInput = z.infer<typeof decisionSchema>;

export const stageSchema = z.object({
  stage_name: z.string().trim().min(2).max(100),
  stage_type: z
    .enum(['screening', 'interview', 'tests', 'references', 'offer', 'selected', 'other'])
    .optional(),
  stage_order: z.number().int().nonnegative().optional(),
  status: z.enum(['pending', 'passed', 'failed']).optional(),
  score: z.coerce.number().min(0).max(100).nullable().optional(),
  scheduled_at: z
    .string()
    .trim()
    .min(10)
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: 'La fecha programada no es válida',
    })
    .nullable()
    .optional(),
  completed_at: z
    .string()
    .trim()
    .min(10)
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: 'La fecha de realización no es válida',
    })
    .nullable()
    .optional(),
  evidence_path: z.string().trim().max(600).nullable().optional(),
  evidence_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(3000).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type StageInput = z.infer<typeof stageSchema>;

export const updateStageSchema = stageSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export type UpdateStageInput = z.infer<typeof updateStageSchema>;

export const stageParamsSchema = z.object({
  id: z.string().uuid(),
});

export const discDimensionSchema = z.enum(['D', 'I', 'S', 'C']);

export const discAnswerSchema = z
  .object({
    question_id: z.number().int().min(1).max(50),
    most: discDimensionSchema,
    least: discDimensionSchema,
  })
  .refine((answer) => answer.most !== answer.least, {
    message: '“Más” y “menos” deben ser opciones diferentes',
  });

export const submitDiscSchema = z.object({
  answers: z.array(discAnswerSchema).min(1).max(50),
});

export type SubmitDiscInput = z.infer<typeof submitDiscSchema>;

export const interpretDiscSchema = z.object({
  interpretation: z.string().trim().min(10).max(8000),
  strengths: z.string().trim().max(4000).nullable().optional(),
  risks: z.string().trim().max(4000).nullable().optional(),
  recommendation: z.enum(['advance', 'hold', 'reject']),
  score: z.coerce.number().min(0).max(100).nullable().optional(),
});

export type InterpretDiscInput = z.infer<typeof interpretDiscSchema>;

export const hireSchema = z
  .object({
    employee_id: z.string().uuid().optional().nullable(),
    employee: z
      .object({
        site_id: z.string().uuid(),
        area_id: z.string().uuid().nullable().optional(),
        position_id: z.string().uuid().nullable().optional(),
        job_profile_id: z.string().uuid().nullable().optional(),
        document_type: z.enum(['CC', 'CE', 'NIT', 'PASSPORT', 'OTHER']),
        document_number: z.string().trim().min(3).max(40),
        first_name: z.string().trim().min(2).max(120),
        last_name: z.string().trim().max(120).nullable().optional(),
        email: z.string().trim().email().max(255).nullable().optional(),
        phone: z.string().trim().max(40).nullable().optional(),
        hire_date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .optional(),
      })
      .optional(),
    contract_type: z.enum([
      'indefinido',
      'fijo',
      'obra_labor',
      'aprendizaje',
      'prestacion_servicios',
      'practicante',
    ]),
    contract_file_path: z.string().trim().min(1, 'Sube el PDF del contrato firmado'),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    end_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    salary: z.number().nonnegative().optional().nullable(),
  })
  .refine((v) => Boolean(v.employee_id || v.employee), {
    message: 'Debes indicar el colaborador o los datos para crearlo',
    path: ['employee'],
  });

export type HireInput = z.infer<typeof hireSchema>;

export const requisitionParamsSchema = z.object({ id: z.string().uuid() });
export const vacancyParamsSchema = z.object({ id: z.string().uuid() });
export const applicationParamsSchema = z.object({ id: z.string().uuid() });
export const candidateParamsSchema = z.object({ id: z.string().uuid() });
