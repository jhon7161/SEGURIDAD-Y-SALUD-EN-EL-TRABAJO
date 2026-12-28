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

const planItemSchema = z.object({
  id: z.string().trim().min(1).max(90),
  activity: z.string().trim().min(1).max(260),
  standards: z.array(standardCode).max(24).default([]),
  responsible: z.string().trim().max(200).default(''),
  resource: z.string().trim().max(400).default(''),
  months: z.array(z.number().int().min(1).max(12)).max(12).default([]),
  status: z.enum(['planned', 'executed']).default('planned'),
  execution_review: executionReviewSchema.optional(),
  notify_user_id: z.string().uuid().optional(),
  progress: z.number().min(0).max(100).optional(),
});

const trainingItemSchema = z.object({
  id: z.string().trim().min(1).max(90),
  topic: z.string().trim().min(1).max(260),
  population: z.string().trim().max(200).default(''),
  standards: z.array(standardCode).max(24).default([]),
  facilitator: z.string().trim().max(200).default(''),
  months: z.array(z.number().int().min(1).max(12)).max(12).default([]),
  status: z.enum(['planned', 'executed']).default('planned'),
  execution_review: executionReviewSchema.optional(),
  notify_user_id: z.string().uuid().optional(),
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
  .enum(['R', 'A', 'C', 'I', '-', ''])
  .transform((value) => (value === '' ? '-' : value));

export const ecosystemDesignSchema = z.object({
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
  plan: z.array(planItemSchema).max(150).optional(),
  training: z.array(trainingItemSchema).max(150).optional(),
  raci: z
    .record(
      z.string().trim().max(200),
      z.record(z.string().trim().max(80), raciCellSchema),
    )
    .optional(),
  sector_packages: z.array(z.string().trim().max(80)).max(40).optional(),
});

export type EcosystemDesignInput = z.infer<typeof ecosystemDesignSchema>;
export type EcosystemPlanItemInput = z.infer<typeof planItemSchema>;
export type EcosystemTrainingItemInput = z.infer<typeof trainingItemSchema>;
