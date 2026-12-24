import { z } from 'zod';

export const affiliationParamsSchema = z.object({ id: z.string().uuid() });

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const assignAffiliationSchema = z.object({
  employee_id: z.string().uuid(),
  entity_type: z
    .enum(['eps', 'arl', 'pension', 'compensation_fund'])
    .default('arl'),
  entity_name: z.string().trim().min(2).max(160),
  affiliation_number: z.string().trim().max(80).nullable().optional(),
  start_date: dateSchema.optional(),
  document_path: z.string().trim().max(600).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type AssignAffiliationInput = z.infer<typeof assignAffiliationSchema>;

export const companyArlContractSchema = z.object({
  provider_name: z.string().trim().min(2).max(160),
  contract_number: z.string().trim().min(1).max(80),
  start_date: dateSchema,
  document_path: z.string().trim().max(600).nullable().optional(),
  document_name: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type CompanyArlContractInput = z.infer<
  typeof companyArlContractSchema
>;

export const updateAffiliationSchema = z
  .object({
    entity_name: z.string().trim().max(160).nullable().optional(),
    affiliation_number: z.string().trim().max(80).nullable().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    document_path: z.string().trim().max(600).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export type UpdateAffiliationInput = z.infer<typeof updateAffiliationSchema>;

export const terminateAffiliationSchema = z.object({
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type TerminateAffiliationInput = z.infer<
  typeof terminateAffiliationSchema
>;

export const affiliationListQuerySchema = z.object({
  employee_id: z.string().uuid().optional(),
  status: z
    .enum(['scheduled', 'active', 'pending_disaffiliation', 'terminated', 'rejected'])
    .optional(),
});
