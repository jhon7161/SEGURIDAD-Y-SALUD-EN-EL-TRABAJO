import { z } from 'zod';

export const affiliationParamsSchema = z.object({ id: z.string().uuid() });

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
