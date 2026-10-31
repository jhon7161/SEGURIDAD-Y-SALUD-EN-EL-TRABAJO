import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const hygieneFactorSchema = z.enum([
  'illumination',
  'noise',
  'temperature',
  'thermal_stress',
  'vibration',
  'chemical',
  'ergonomic',
  'biological',
  'psychosocial',
  'non_ionizing',
]);

export const hygieneEvidenceKindSchema = z.enum([
  'photo',
  'inspection',
  'report',
  'other',
]);

export const characterizationSchema = z.object({
  is_radiation_area: z.boolean().default(false),
  process_description: z.string().trim().max(3000).optional().nullable(),
  worker_count: z.number().int().min(0).max(100000).optional().nullable(),
  work_schedule: z.string().trim().max(500).optional().nullable(),
  hazards: z.string().trim().max(3000).optional().nullable(),
  last_inspection_at: dateSchema.optional().nullable(),
  status: z
    .enum(['pending', 'characterized', 'requires_review'])
    .optional(),
});

export type CharacterizationInput = z.infer<typeof characterizationSchema>;

export const areaEvidenceSchema = z.object({
  kind: hygieneEvidenceKindSchema.default('photo'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().min(1).max(255),
  mime_type: z.enum([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
  ]),
  size_bytes: z.number().int().min(1).max(10_485_760),
  captured_at: dateSchema.optional().nullable(),
});

export type AreaEvidenceInput = z.infer<typeof areaEvidenceSchema>;

export const measurementSchema = z.object({
  area_id: z.string().uuid(),
  factor: hygieneFactorSchema,
  value: z.number().finite(),
  measured_at: dateSchema.optional().nullable(),
  measurement_point: z.string().trim().max(300).optional().nullable(),
  instrument: z.string().trim().max(300).optional().nullable(),
  method: z.string().trim().max(300).optional().nullable(),
  duration_minutes: z.number().int().min(1).max(1440).optional().nullable(),
  conditions: z.string().trim().max(1000).optional().nullable(),
  agent: z.string().trim().min(2).max(300).optional().nullable(),
  limit_value: z.number().positive().max(1_000_000).optional().nullable(),
  limit_reference: z.string().trim().max(500).optional().nullable(),
  unit: z.string().trim().min(1).max(50).optional(),
  evidence_path: z.string().trim().max(600).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export type MeasurementInput = z.infer<typeof measurementSchema>;

export const dosimetrySchema = z.object({
  area_id: z.string().uuid(),
  employee_id: z.string().uuid(),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  dose_msv: z.number().min(0).max(1000),
  measured_at: dateSchema.optional().nullable(),
  provider: z.string().trim().max(300).optional().nullable(),
  document_path: z.string().trim().max(600).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export type DosimetryInput = z.infer<typeof dosimetrySchema>;

export const acknowledgeAlertSchema = z.object({
  corrective_action: z.string().trim().min(5).max(3000),
});

export const closeAlertSchema = z.object({
  resolution_notes: z.string().trim().min(5).max(2000),
});

export const hygieneConfigSchema = z.object({
  enabled: z.array(z.string().trim().min(1).max(60)).max(50),
});

export const areaParamsSchema = z.object({
  areaId: z.string().uuid(),
});

export const alertParamsSchema = z.object({
  id: z.string().uuid(),
});

export const hygieneAreasQuerySchema = z.object({
  site_id: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
});

export const hygieneMeasurementsQuerySchema = z.object({
  area_id: z.string().uuid().optional(),
  factor: hygieneFactorSchema.optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const hygieneDosimetryQuerySchema = z.object({
  area_id: z.string().uuid().optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  employee_id: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
});

export const hygieneAlertsQuerySchema = z.object({
  status: z.enum(['open', 'acknowledged', 'closed']).optional(),
  severity: z.enum(['warning', 'critical']).optional(),
  area_id: z.string().uuid().optional(),
});

export const hygieneDashboardQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  area_id: z.string().uuid().optional(),
});
