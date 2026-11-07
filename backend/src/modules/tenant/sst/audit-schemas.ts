import { z } from 'zod';
import { standardCodeSchema } from './workspace-schemas.js';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const auditResultSchema = z.enum([
  'conforme',
  'conforme_con_observaciones',
  'no_conforme',
  'no_aplica',
]);

export const auditSeveritySchema = z.enum([
  'baja',
  'media',
  'alta',
  'critica',
]);

export const auditStatusSchema = z.enum(['issued', 'closed']);

export const auditQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  standard_code: standardCodeSchema.optional(),
});

export const auditParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createAuditSchema = z.object({
  standard_code: standardCodeSchema,
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  audit_date: dateSchema.optional(),
  result: auditResultSchema,
  severity: auditSeveritySchema.optional().nullable(),
  findings: z.string().trim().min(10).max(5000),
  recommendation: z.string().trim().min(10).max(5000),
  due_date: dateSchema.optional().nullable(),
  auditor_entity: z.string().trim().min(3).max(200).optional(),
});

export const updateAuditSchema = z
  .object({
    audit_date: dateSchema.optional(),
    result: auditResultSchema.optional(),
    severity: auditSeveritySchema.optional().nullable(),
    findings: z.string().trim().min(10).max(5000).optional(),
    recommendation: z.string().trim().min(10).max(5000).optional(),
    due_date: dateSchema.optional().nullable(),
    status: auditStatusSchema.optional(),
    auditor_entity: z.string().trim().min(3).max(200).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export type CreateAuditInput = z.infer<typeof createAuditSchema>;
export type UpdateAuditInput = z.infer<typeof updateAuditSchema>;
