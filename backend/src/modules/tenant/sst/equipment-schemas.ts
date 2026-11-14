import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const equipmentRiskFactorSchema = z.enum([
  'vibration',
  'lighting',
  'radiation',
  'temperature',
  'noise',
  'electrical',
  'mechanical',
  'chemical',
  'biological',
  'ergonomic',
  'other',
]);

const equipmentFields = {
  site_id: z.string().uuid().nullable().optional(),
  area_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(200),
  code: z.string().trim().max(80).nullable().optional(),
  category: z.string().trim().max(120).nullable().optional(),
  brand: z.string().trim().max(120).nullable().optional(),
  model: z.string().trim().max(120).nullable().optional(),
  serial_number: z.string().trim().max(160).nullable().optional(),
  location_detail: z.string().trim().max(240).nullable().optional(),
  acquisition_date: dateSchema.nullable().optional(),
  useful_life_years: z.coerce.number().min(0).max(100).nullable().optional(),
  status: z.enum(['active', 'in_maintenance', 'retired']).optional(),
  risk_level: z.enum(['bajo', 'medio', 'alto', 'muy_alto']).nullable().optional(),
  risk_factors: z.array(equipmentRiskFactorSchema).max(20).optional(),
  other_risks: z.string().trim().max(3000).nullable().optional(),
  technical_sheet_path: z.string().trim().max(600).nullable().optional(),
  technical_sheet_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  retired_at: dateSchema.nullable().optional(),
  retirement_reason: z.string().trim().max(3000).nullable().optional(),
};

export const createEquipmentSchema = z.object(equipmentFields);

export const updateEquipmentSchema = z
  .object(equipmentFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const equipmentQuerySchema = z.object({
  search: z.string().trim().max(160).optional(),
  site_id: z.string().uuid().optional(),
  area_id: z.string().uuid().optional(),
  status: z.enum(['active', 'in_maintenance', 'retired']).optional(),
});

export const equipmentParamsSchema = z.object({
  id: z.string().uuid(),
});

export const equipmentEventParamsSchema = z.object({
  id: z.string().uuid(),
  eventId: z.string().uuid(),
});

export const createEquipmentEventSchema = z.object({
  kind: z.enum(['inspection', 'maintenance', 'movement', 'retirement']),
  event_date: dateSchema.optional(),
  next_date: dateSchema.nullable().optional(),
  result: z
    .enum(['ok', 'with_findings', 'critical', 'not_applicable'])
    .nullable()
    .optional(),
  inspector_name: z.string().trim().max(160).nullable().optional(),
  provider: z.string().trim().max(160).nullable().optional(),
  cost: z.coerce.number().min(0).nullable().optional(),
  findings: z.string().trim().max(5000).nullable().optional(),
  actions: z.string().trim().max(5000).nullable().optional(),
  from_site_id: z.string().uuid().nullable().optional(),
  from_area_id: z.string().uuid().nullable().optional(),
  to_site_id: z.string().uuid().nullable().optional(),
  to_area_id: z.string().uuid().nullable().optional(),
  evidence_path: z.string().trim().max(600).nullable().optional(),
  evidence_name: z.string().trim().max(255).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type CreateEquipmentEventInput = z.infer<
  typeof createEquipmentEventSchema
>;
