import { z } from 'zod';

export const complianceDocumentTypeSchema = z.enum([
  'contract',
  'commitment',
  'occupational_exam',
  'course',
  'vaccine',
  'recommendation',
  'restriction',
  'arl',
  'eps',
  'pension',
  'compensation_fund',
  'induction',
  'certificate',
  'diploma',
  'acta_compromiso',
  'other',
]);

export const complianceAreaSchema = z.enum(['th', 'sst', 'nm', 'jr']);

export const createComplianceSchema = z.object({
  employee_id: z.string().uuid(),
  contract_id: z.string().uuid().nullable().optional(),
  document_type: complianceDocumentTypeSchema.default('other'),
  responsible_area: complianceAreaSchema.default('th'),
  is_required: z.boolean().default(false),
  title: z.string().trim().min(2).max(200),
  file_path: z.string().trim().max(600).optional().nullable(),
  issued_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expires_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type CreateComplianceInput = z.infer<typeof createComplianceSchema>;

export const updateComplianceSchema = createComplianceSchema.partial().omit({ employee_id: true });

export type UpdateComplianceInput = z.infer<typeof updateComplianceSchema>;

export const selfComplianceUploadSchema = z.object({
  file_path: z.string().trim().min(1).max(600),
  issued_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export type SelfComplianceUploadInput = z.infer<
  typeof selfComplianceUploadSchema
>;

export const unlockComplianceSchema = z.object({
  expires_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(2000).nullable().optional(),
  commitment_file_path: z.string().trim().max(600).optional().nullable(),
});

export type UnlockComplianceInput = z.infer<typeof unlockComplianceSchema>;

export const complianceParamsSchema = z.object({ id: z.string().uuid() });

export const shiftAssignmentSchema = z.object({
  employee_id: z.string().uuid(),
  site_id: z.string().uuid().nullable().optional(),
  shift_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().regex(/^\d{2}:\d{2}$/),
  end_time: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type ShiftAssignmentInput = z.infer<typeof shiftAssignmentSchema>;

export const complianceListQuerySchema = z.object({
  employee_id: z.string().uuid().optional(),
  status: z
    .enum(['valid', 'expiring', 'grace', 'blocked', 'waived'])
    .optional(),
});

export const shiftsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
