import { z } from 'zod';

export const standardCodeSchema = z
  .string()
  .trim()
  .regex(/^\d+\.\d+\.\d+$/, 'Código de estándar inválido');

export const workspaceParamsSchema = z.object({
  code: standardCodeSchema,
});

export const workspaceQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const standardRecordStatusSchema = z.enum([
  'draft',
  'in_progress',
  'complete',
  'verified',
]);

export const selfAssessmentStatusSchema = z.enum([
  'pending',
  'compliant',
  'partial',
  'non_compliant',
  'not_applicable',
]);

export const resourceApprovalSchema = z.object({
  approved_by_name: z.string().trim().min(3).max(160),
  approved_date: z.iso.date(),
  evidence_id: z.string().uuid(),
});

export const saveStandardRecordSchema = z.object({
  resource_approval: resourceApprovalSchema.optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  status: standardRecordStatusSchema.optional(),
  summary: z.string().trim().max(4000).nullable().optional(),
  responsible_user_id: z.string().uuid().nullable().optional(),
  responsible_employee_id: z.string().uuid().nullable().optional(),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export const overrideStandardSchema = z.object({
  status: selfAssessmentStatusSchema.nullable(),
  reason: z.string().trim().min(10).max(1000),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export type SaveStandardRecordInput = z.infer<typeof saveStandardRecordSchema>;
export type OverrideStandardInput = z.infer<typeof overrideStandardSchema>;
