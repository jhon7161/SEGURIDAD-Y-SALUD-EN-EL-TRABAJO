import { z } from 'zod';

export const ecosystemYearSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
});

export const ecosystemYearQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const ecosystemCodeParamsSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d+\.\d+\.\d+$/, 'Código de estándar inválido'),
});

const standardCode = z.string().trim().regex(/^\d+\.\d+\.\d+$/);
const dateOrEmpty = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .or(z.literal(''))
  .optional()
  .nullable();

export const executionReviewSchema = z.object({
  date: z.string().date().refine(value => value <= new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date()), 'La ejecución no puede ser futura.'),
  outcome: z.enum(['pending', 'effective', 'ineffective', 'inconclusive']),
  note: z.string().trim().max(600),
}).refine(r => r.outcome === 'pending' || r.note.length >= 10, 'Justifica la valoración de eficacia con al menos 10 caracteres.');

const rescheduleSchema = z.object({
  at: z.string().trim().min(1).max(40),
  by: z.string().trim().max(200).optional(),
  previous: z
    .array(z.number().int().min(1).max(12))
    .max(12)
    .default([]),
  months: z.array(z.number().int().min(1).max(12)).max(12).default([]),
  reason: z.string().trim().min(3).max(500),
});

export const reevaluationSchema = z.object({
  action_id: z.string().trim().min(1).max(120),
  status: z.enum(['planned', 'in_progress', 'completed', 'verified', 'cancelled']),
  effectiveness: z.string().trim().max(120).optional(),
  follow_up: z.string().trim().max(600).optional(),
  evidence_path: z.string().trim().max(600).optional(),
  evidence_name: z.string().trim().max(255).optional(),
  due_date: z.string().trim().max(20).optional(),
  responsible: z.string().trim().max(200).optional(),
  updated_at: z.string().trim().max(40).optional(),
});

export type EcosystemReevaluation = z.infer<typeof reevaluationSchema>;

const sourceFields = {
  source: z.string().trim().max(40).optional(),
  source_ref: z.string().trim().max(160).optional(),
  evidence_path: z.string().trim().max(600).nullable().optional(),
  evidence_name: z.string().trim().max(255).nullable().optional(),
  reschedules: z.array(rescheduleSchema).max(30).optional(),
  cancel_reason: z.string().trim().max(500).optional(),
  cancelled_at: z.string().trim().max(40).optional(),
  cancel_source: z.enum(['user', 'origin']).optional(),
  reevaluation: reevaluationSchema.optional(),
};

const activityStatusSchema = z
  .enum(['planned', 'executed', 'cancelled'])
  .default('planned');

const planItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  activity: z.string().trim().min(1).max(260),
  standards: z.array(standardCode).max(24).default([]),
  responsible: z.string().trim().max(200).default(''),
  resource: z.string().trim().max(400).default(''),
  months: z.array(z.number().int().min(1).max(12)).max(12).default([]),
  status: activityStatusSchema,
  execution_review: executionReviewSchema.optional(),
  notify_user_id: z.string().uuid().optional(),
  progress: z.number().min(0).max(100).optional(),
  site_id: z.string().uuid().nullable().optional(),
  area_id: z.string().uuid().nullable().optional(),
  ...sourceFields,
});

const trainingItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  topic: z.string().trim().min(1).max(260),
  population: z.string().trim().max(200).default(''),
  standards: z.array(standardCode).max(24).default([]),
  facilitator: z.string().trim().max(200).default(''),
  months: z.array(z.number().int().min(1).max(12)).max(12).default([]),
  status: activityStatusSchema,
  execution_review: executionReviewSchema.optional(),
  notify_user_id: z.string().uuid().optional(),
  site_id: z.string().uuid().nullable().optional(),
  area_id: z.string().uuid().nullable().optional(),
  ...sourceFields,
});

const objectiveSchema = z.object({
  id: z.string().trim().min(1).max(90),
  title: z.string().trim().min(1).max(260),
  indicator: z.string().trim().max(260).default(''),
  target: z.string().trim().max(260).default(''),
  responsible: z.string().trim().max(200).default(''),
  due_date: dateOrEmpty,
});

const raciCellSchema = z
  .enum(['R', 'A', 'A/R', 'C', 'I', '-', ''])
  .transform((value) => (value === '' ? '-' : value));

// Solo esta ruta recibe el diseño completo en la primera carga.
export const DESIGN_BODY_LIMIT = 16 * 1024 * 1024;
const orderedIds = z.array(z.string().trim().min(1).max(120)).max(5_000);

export const ecosystemDesignSchema = z.object({
  expected_revision: z.string().min(1).max(64).optional(),
  plan_changes: z.object({ order: orderedIds, rows: z.array(planItemSchema).max(5_000) }).optional(),
  training_changes: z.object({ order: orderedIds, rows: z.array(trainingItemSchema).max(5_000) }).optional(),
  context: z
    .object({
      scope: z.string().trim().max(4000).optional(),
      sites: z.array(z.string().trim().max(200)).max(60).optional(),
      processes: z.array(z.string().trim().max(200)).max(120).optional(),
      worker_count: z.number().int().min(0).max(2_000_000).optional(),
      risk_level: z.enum(['I', 'II', 'III', 'IV', 'V']).optional(),
      standard_set: z
        .enum(['small_7', 'medium_21', 'large_60'])
        .optional(),
      responsible_name: z.string().trim().max(200).optional(),
      policy_date: dateOrEmpty,
      notes: z.string().trim().max(4000).optional(),
    })
    .partial()
    .optional(),
  direction: z
    .object({
      policy: z.string().trim().max(8000).optional(),
      policy_date: dateOrEmpty,
      responsible_name: z.string().trim().max(200).optional(),
      budget_cop: z.number().min(0).max(1_000_000_000_000).optional(),
      resources_notes: z.string().trim().max(4000).optional(),
      objectives: z.array(objectiveSchema).max(30).optional(),
    })
    .partial()
    .optional(),
  plan: z.array(planItemSchema).max(5_000).optional(),
  training: z.array(trainingItemSchema).max(5_000).optional(),
  raci: z
    .record(
      z.string().trim().max(200),
      z.record(z.string().trim().max(80), raciCellSchema),
    )
    .optional(),
  sector_packages: z.array(z.string().trim().max(80)).max(40).optional(),
});

export const coverageRuleInputSchema = z
  .object({
    require_self_assessment: z.boolean().optional(),
    require_verification: z.boolean().optional(),
    require_plan_activity: z.boolean().optional(),
    require_training_activity: z.boolean().optional(),
    require_indicator: z.boolean().optional(),
    notes: z.string().trim().max(600).optional(),
  })
  .strict();

export type EcosystemDesignInput = z.infer<typeof ecosystemDesignSchema>;
export type EcosystemPlanItemInput = z.infer<typeof planItemSchema>;
export type EcosystemTrainingItemInput = z.infer<typeof trainingItemSchema>;
