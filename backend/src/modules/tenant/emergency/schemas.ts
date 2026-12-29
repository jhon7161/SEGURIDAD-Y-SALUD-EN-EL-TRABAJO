import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const dateTimeSchema = z.string().trim().min(10).max(40);

export const emergencyPlanSchema = z.object({
  site_id: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  version: z.string().trim().min(1).max(30).default('1.0'),
  status: z.enum(['draft', 'approved', 'active', 'archived']).default('draft'),
  scope: z.string().trim().max(4000).nullable().optional(),
  objectives: z.string().trim().max(4000).nullable().optional(),
  responsibilities: z.string().trim().max(8000).nullable().optional(),
  effective_date: dateSchema.nullable().optional(),
  review_date: dateSchema.nullable().optional(),
  document_path: z.string().trim().max(600).nullable().optional(),
  document_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateEmergencyPlanSchema = z.object({
  site_id: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(200).optional(),
  version: z.string().trim().min(1).max(30).optional(),
  status: z.enum(['draft', 'approved', 'active', 'archived']).optional(),
  scope: z.string().trim().max(4000).nullable().optional(),
  objectives: z.string().trim().max(4000).nullable().optional(),
  responsibilities: z.string().trim().max(8000).nullable().optional(),
  effective_date: dateSchema.nullable().optional(),
  review_date: dateSchema.nullable().optional(),
  document_path: z.string().trim().max(600).nullable().optional(),
  document_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type EmergencyPlanInput = z.infer<typeof emergencyPlanSchema>;

export const emergencyBrigadeSchema = z.object({
  site_id: z.string().uuid(),
  plan_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(3).max(160),
  brigade_type: z
    .enum([
      'evacuacion',
      'primeros_auxilios',
      'contra_incendios',
      'comunicaciones',
      'rescate',
      'mixta',
      'otra',
    ])
    .default('mixta'),
  status: z.enum(['draft', 'active', 'inactive']).default('draft'),
  formed_at: dateSchema.nullable().optional(),
  act_document_path: z.string().trim().max(600).nullable().optional(),
  act_document_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateEmergencyBrigadeSchema = z.object({
  site_id: z.string().uuid().optional(),
  plan_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(3).max(160).optional(),
  brigade_type: z
    .enum([
      'evacuacion',
      'primeros_auxilios',
      'contra_incendios',
      'comunicaciones',
      'rescate',
      'mixta',
      'otra',
    ])
    .optional(),
  status: z.enum(['draft', 'active', 'inactive']).optional(),
  formed_at: dateSchema.nullable().optional(),
  act_document_path: z.string().trim().max(600).nullable().optional(),
  act_document_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type EmergencyBrigadeInput = z.infer<typeof emergencyBrigadeSchema>;

export const emergencyBrigadeMemberSchema = z.object({
  brigade_id: z.string().uuid(),
  employee_id: z.string().uuid(),
  role: z
    .enum(['jefe_brigada', 'subjefe', 'coordinador', 'brigadista', 'suplente'])
    .default('brigadista'),
  hierarchy_level: z.coerce.number().int().min(1).max(20).default(1),
  start_date: dateSchema.nullable().optional(),
  end_date: dateSchema.nullable().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateEmergencyBrigadeMemberSchema = z.object({
  brigade_id: z.string().uuid().optional(),
  employee_id: z.string().uuid().optional(),
  role: z
    .enum(['jefe_brigada', 'subjefe', 'coordinador', 'brigadista', 'suplente'])
    .optional(),
  hierarchy_level: z.coerce.number().int().min(1).max(20).optional(),
  start_date: dateSchema.nullable().optional(),
  end_date: dateSchema.nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type EmergencyBrigadeMemberInput = z.infer<
  typeof emergencyBrigadeMemberSchema
>;

export const emergencyDrillSchema = z.object({
  site_id: z.string().uuid(),
  plan_id: z.string().uuid().nullable().optional(),
  brigade_id: z.string().uuid().nullable().optional(),
  drill_type: z.enum(['simulacro', 'emergencia_real']).default('simulacro'),
  title: z.string().trim().min(3).max(200),
  scheduled_date: dateSchema.nullable().optional(),
  executed_at: dateTimeSchema.nullable().optional(),
  status: z.enum(['planned', 'executed', 'cancelled']).default('planned'),
  scenario: z.string().trim().max(4000).nullable().optional(),
  participants_count: z.coerce.number().int().min(0).nullable().optional(),
  objective: z.string().trim().max(4000).nullable().optional(),
  response_time_seconds: z.coerce.number().int().min(0).max(86400).nullable().optional(),
  evacuation_time_seconds: z.coerce.number().int().min(0).max(86400).nullable().optional(),
  expected_participants: z.coerce.number().int().min(0).nullable().optional(),
  findings: z.string().trim().max(8000).nullable().optional(),
  actions: z.string().trim().max(8000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateEmergencyDrillSchema = z.object({
  site_id: z.string().uuid().optional(),
  plan_id: z.string().uuid().nullable().optional(),
  brigade_id: z.string().uuid().nullable().optional(),
  drill_type: z.enum(['simulacro', 'emergencia_real']).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  scheduled_date: dateSchema.nullable().optional(),
  executed_at: dateTimeSchema.nullable().optional(),
  status: z.enum(['planned', 'executed', 'cancelled']).optional(),
  scenario: z.string().trim().max(4000).nullable().optional(),
  participants_count: z.coerce.number().int().min(0).nullable().optional(),
  objective: z.string().trim().max(4000).nullable().optional(),
  response_time_seconds: z.coerce.number().int().min(0).max(86400).nullable().optional(),
  evacuation_time_seconds: z.coerce.number().int().min(0).max(86400).nullable().optional(),
  expected_participants: z.coerce.number().int().min(0).nullable().optional(),
  findings: z.string().trim().max(8000).nullable().optional(),
  actions: z.string().trim().max(8000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type EmergencyDrillInput = z.infer<typeof emergencyDrillSchema>;

export const emergencyEvidenceSchema = z.object({
  plan_id: z.string().uuid().nullable().optional(),
  brigade_id: z.string().uuid().nullable().optional(),
  member_id: z.string().uuid().nullable().optional(),
  drill_id: z.string().uuid().nullable().optional(),
  evidence_type: z.enum([
    'plan_document',
    'brigade_act',
    'course_certificate',
    'drill_evidence',
    'real_emergency_evidence',
    'other',
  ]),
  title: z.string().trim().min(3).max(200),
  course_name: z.string().trim().max(200).nullable().optional(),
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().min(1).max(255),
  issued_at: dateSchema.nullable().optional(),
  expires_at: dateSchema.nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type EmergencyEvidenceInput = z.infer<typeof emergencyEvidenceSchema>;

export const emergencyParamsSchema = z.object({
  id: z.string().uuid(),
});

export const emergencyOverviewQuerySchema = z.object({
  site_id: z.string().uuid().optional(),
});

export const emergencyContactSchema = z.object({
  site_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(160),
  contact_type: z
    .enum([
      'arl',
      'eps',
      'bomberos',
      'policia',
      'ambulancia',
      'defensa_civil',
      'interno',
      'otro',
    ])
    .default('otro'),
  phone: z.string().trim().min(3).max(60),
  available_24h: z.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).max(999).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const updateEmergencyContactSchema = emergencyContactSchema.partial();

export type EmergencyContactInput = z.infer<typeof emergencyContactSchema>;
