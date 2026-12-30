import { z } from 'zod';
import { colombiaYear } from '../../../lib/dates.js';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuidSchema = z.string().uuid();
export const complianceAreaSchema = z.enum([
  'sst',
  'th',
  'nm',
  'jr',
  'convivencia',
  'pesv',
  'general',
]);
export const complianceStoredStatusSchema = z.enum([
  'pending',
  'in_progress',
  'done',
  'not_applicable',
]);
export const complianceEffectiveStatusSchema = z.enum([
  'pending',
  'in_progress',
  'done',
  'not_applicable',
  'overdue',
  'due_soon',
]);
export const complianceYearSchema = z.coerce
  .number()
  .int()
  .min(2020)
  .max(2100);

export const complianceYearQuerySchema = z.object({
  year: complianceYearSchema.default(() => colombiaYear()),
});

export const complianceListQuerySchema = z.object({
  year: complianceYearSchema.default(() => colombiaYear()),
  area: complianceAreaSchema.optional(),
  status: complianceEffectiveStatusSchema.optional(),
  responsible_user_id: uuidSchema.optional(),
  site_id: uuidSchema.optional(),
  search: z.string().trim().max(160).optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});

export const complianceInstanceParamsSchema = z.object({ id: uuidSchema });
export const complianceYearParamsSchema = z.object({
  year: complianceYearSchema,
});

export const updateComplianceInstanceSchema = z
  .object({
    status: complianceStoredStatusSchema.optional(),
    justification: z.string().trim().max(2000).nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    responsible_user_id: uuidSchema.nullable().optional(),
    responsible_employee_id: uuidSchema.nullable().optional(),
    responsible_name: z.string().trim().max(240).nullable().optional(),
    due_date: dateSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export const createComplianceInstanceSchema = z.object({
  title: z.string().trim().min(3).max(240),
  description: z.string().trim().max(4000).nullable().optional(),
  area: complianceAreaSchema,
  category: z.string().trim().max(120).nullable().optional(),
  due_date: dateSchema.refine((value) => {
    const year = Number(value.slice(0, 4));
    return year >= 2020 && year <= 2100;
  }, 'Año de vencimiento inválido'),
  legal_norm: z.string().trim().max(240).nullable().optional(),
  legal_article: z.string().trim().max(240).nullable().optional(),
  legal_url: z.string().trim().url().max(600).nullable().optional(),
  action_path: z.string().trim().max(400).nullable().optional(),
  evidence_hint: z.string().trim().max(1000).nullable().optional(),
  steps: z
    .array(z.string().trim().min(1).max(500))
    .max(20)
    .default([]),
  site_id: uuidSchema.nullable().optional(),
  responsible_user_id: uuidSchema.nullable().optional(),
  responsible_employee_id: uuidSchema.nullable().optional(),
  responsible_name: z.string().trim().max(240).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export const complianceEvidenceSchema = z.object({
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().min(1).max(255),
  mime_type: z.string().trim().max(120).optional().nullable(),
  size_bytes: z.coerce.number().int().min(0).max(104_857_600).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const complianceCommentSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const complianceCloseSchema = z.object({
  confirm_self_assessment: z.boolean().default(false),
  confirm_next_plan: z.boolean().default(false),
  notes: z.string().trim().max(4000).nullable().optional(),
  radicated_at: dateSchema.nullable().optional(),
  radication_number: z.string().trim().max(200).nullable().optional(),
});

const complianceTemplateSourceTypeSchema = z.enum([
  'standard',
  'legal',
  'sst',
  'pesv',
  'convivencia',
  'th',
  'nm',
  'jr',
  'general',
  'custom',
]);
const complianceTemplateRecurrenceSchema = z.enum([
  'annual',
  'monthly',
  'one_time',
]);
const complianceTemplateCodeSchema = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9_:-]+$/i, 'Código inválido');
const complianceTemplateStepsSchema = z
  .array(z.string().trim().min(1).max(500))
  .max(20);

export const complianceTemplateSchema = z.object({
  code: complianceTemplateCodeSchema,
  area: complianceAreaSchema,
  category: z.string().trim().max(120).nullable().optional(),
  title: z.string().trim().min(3).max(240),
  description: z.string().trim().max(4000).nullable().optional(),
  legal_norm: z.string().trim().max(240).nullable().optional(),
  legal_article: z.string().trim().max(240).nullable().optional(),
  legal_url: z.string().trim().url().max(600).nullable().optional(),
  source_type: complianceTemplateSourceTypeSchema.default('custom'),
  source_key: z.string().trim().max(120).nullable().optional(),
  responsible_role: z.string().trim().max(80).nullable().optional(),
  default_due_month: z.coerce.number().int().min(1).max(12).nullable().optional(),
  default_due_day: z.coerce.number().int().min(1).max(31).nullable().optional(),
  recurrence: complianceTemplateRecurrenceSchema.default('annual'),
  evidence_hint: z.string().trim().max(1000).nullable().optional(),
  action_path: z.string().trim().max(400).nullable().optional(),
  steps: complianceTemplateStepsSchema.default([]),
  active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
});

// Sin valores por defecto en actualización parcial: un PATCH de un campo no
// debe reiniciar los demás (por ejemplo, no borrar los pasos al desactivar).
export const complianceTemplateUpdateSchema = z
  .object({
    code: complianceTemplateCodeSchema.optional(),
    area: complianceAreaSchema.optional(),
    category: z.string().trim().max(120).nullable().optional(),
    title: z.string().trim().min(3).max(240).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    legal_norm: z.string().trim().max(240).nullable().optional(),
    legal_article: z.string().trim().max(240).nullable().optional(),
    legal_url: z.string().trim().url().max(600).nullable().optional(),
    source_type: complianceTemplateSourceTypeSchema.optional(),
    source_key: z.string().trim().max(120).nullable().optional(),
    responsible_role: z.string().trim().max(80).nullable().optional(),
    default_due_month: z.coerce.number().int().min(1).max(12).nullable().optional(),
    default_due_day: z.coerce.number().int().min(1).max(31).nullable().optional(),
    recurrence: complianceTemplateRecurrenceSchema.optional(),
    evidence_hint: z.string().trim().max(1000).nullable().optional(),
    action_path: z.string().trim().max(400).nullable().optional(),
    steps: complianceTemplateStepsSchema.optional(),
    active: z.boolean().optional(),
    sort_order: z.coerce.number().int().min(0).max(9999).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export const complianceTemplateParamsSchema = z.object({ id: uuidSchema });

export const convivenciaOverviewQuerySchema = z.object({
  year: complianceYearSchema.default(() => colombiaYear()),
});

export const convivenciaCaseCreateSchema = z.object({
  case_type: z.enum(['acoso_laboral', 'conflicto', 'otro']).default('conflicto'),
  description: z.string().trim().min(5).max(8000),
  opened_at: dateSchema.optional(),
});

export const convivenciaCaseUpdateSchema = z
  .object({
    status: z.enum(['open', 'in_followup', 'closed']).optional(),
    description: z.string().trim().min(5).max(8000).optional(),
    assigned_to: uuidSchema.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export const sexualHarassmentReportSchema = z.object({
  description: z.string().trim().min(10).max(8000),
  contact_preference: z.string().trim().max(300).optional().nullable(),
});

export const sexualHarassmentReportUpdateSchema = z.object({
  status: z.enum(['received', 'in_review', 'closed']),
});

export type ComplianceListQuery = z.infer<typeof complianceListQuerySchema>;
export type UpdateComplianceInstanceInput = z.infer<
  typeof updateComplianceInstanceSchema
>;
export type CreateComplianceInstanceInput = z.infer<
  typeof createComplianceInstanceSchema
>;
export type ComplianceEvidenceInput = z.infer<typeof complianceEvidenceSchema>;
export type ComplianceCloseInput = z.infer<typeof complianceCloseSchema>;
export type ComplianceTemplateInput = z.infer<typeof complianceTemplateSchema>;
export type ComplianceTemplateUpdateInput = z.infer<
  typeof complianceTemplateUpdateSchema
>;
export type ConvivenciaCaseCreateInput = z.infer<
  typeof convivenciaCaseCreateSchema
>;
export type ConvivenciaCaseUpdateInput = z.infer<
  typeof convivenciaCaseUpdateSchema
>;
export type SexualHarassmentReportInput = z.infer<
  typeof sexualHarassmentReportSchema
>;
export type SexualHarassmentReportUpdateInput = z.infer<
  typeof sexualHarassmentReportUpdateSchema
>;
