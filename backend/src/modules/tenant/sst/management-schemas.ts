import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const standardCodeSchema = z
  .string()
  .trim()
  .regex(/^\d+\.\d+\.\d+$/, 'Código de estándar inválido');

export const managementRecordTypeSchema = z.enum([
  'capacitacion',
  'plan_anual',
  'objetivo',
  'evaluacion_inicial',
  'matriz_legal',
  'archivo',
  'rendicion',
  'comunicacion',
  'compra',
  'proveedor',
  'gestion_cambio',
  'bienestar',
  'inspeccion',
  'mantenimiento',
  'procedimiento',
  'atel',
  'indicador',
  'emergencia',
  'brigada',
  'auditoria',
  'revision_direccion',
  'mejora',
  'otro',
]);

export const managementRecordStatusSchema = z.enum([
  'planned',
  'in_progress',
  'completed',
  'verified',
  'cancelled',
]);

export const managementRecordQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  record_type: managementRecordTypeSchema.optional(),
  status: managementRecordStatusSchema.optional(),
  standard_code: standardCodeSchema.optional(),
  risk_assessment_id: z.string().uuid().optional(),
  site_id: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
});

const standardCodesSchema = z
  .array(standardCodeSchema)
  .max(60)
  .default([])
  .transform((codes) => [...new Set(codes)]);

const managementRecordFields = {
  record_type: managementRecordTypeSchema.optional(),
  standard_codes: z.array(standardCodeSchema).max(60).optional(),
  title: z.string().trim().min(3).max(240).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  site_id: z.string().uuid().nullable().optional(),
  responsible_user_id: z.string().uuid().nullable().optional(),
  responsible_employee_id: z.string().uuid().nullable().optional(),
  start_date: dateSchema.nullable().optional(),
  due_date: dateSchema.nullable().optional(),
  status: managementRecordStatusSchema.optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  evidence_path: z.string().trim().max(600).nullable().optional(),
  evidence_name: z.string().trim().max(255).nullable().optional(),
  signed_date: dateSchema.nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
};

export const createManagementRecordSchema = z.object({
  ...managementRecordFields,
  record_type: managementRecordTypeSchema,
  title: z.string().trim().min(3).max(240),
  standard_codes: standardCodesSchema,
});

export const updateManagementRecordSchema = z
  .object(managementRecordFields)
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  })
  .refine(
    (value) =>
      value.standard_codes === undefined ||
      value.standard_codes.length === [...new Set(value.standard_codes)].length,
    { message: 'Los estándares no deben repetirse', path: ['standard_codes'] },
  );

export const managementRecordParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CreateManagementRecordInput = z.infer<
  typeof createManagementRecordSchema
>;
export type UpdateManagementRecordInput = z.infer<
  typeof updateManagementRecordSchema
>;
