import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const stabilityCaseParamsSchema = z.object({
  id: z.string().uuid(),
});

const stabilityCaseFields = {
  case_type: z.string().trim().min(2).max(60),
  title: z.string().trim().max(200).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  start_date: dateSchema.optional(),
  expected_end_date: dateSchema.nullable().optional(),
  protection_start_date: dateSchema.nullable().optional(),
  protection_end_date: dateSchema.nullable().optional(),
  pregnancy_due_date: dateSchema.nullable().optional(),
  pension_expected_date: dateSchema.nullable().optional(),
  disability_type: z.string().trim().max(120).nullable().optional(),
  disability_percentage: z.coerce
    .number()
    .min(0)
    .max(100)
    .nullable()
    .optional(),
  support_document_path: z.string().trim().max(600).nullable().optional(),
  support_document_name: z.string().trim().max(255).nullable().optional(),
  support_document_mime: z
    .enum(['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
    .nullable()
    .optional(),
  support_document_size: z.number().int().nonnegative().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
};

export const createStabilityCaseSchema = z
  .object({
    ...stabilityCaseFields,
    employee_id: z.string().uuid().optional(),
  })
  .refine(
    (value) =>
      !value.expected_end_date ||
      !value.start_date ||
      value.expected_end_date >= value.start_date,
    {
      message: 'La fecha de fin no puede ser anterior a la fecha de inicio',
      path: ['expected_end_date'],
    },
  );

export const updateStabilityCaseSchema = z
  .object({
    ...stabilityCaseFields,
    status: z
      .enum(['reported', 'under_review', 'protected', 'closed', 'rejected'])
      .optional(),
    review_notes: z.string().trim().max(3000).nullable().optional(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const updateMyStabilityCaseSchema = z
  .object({
    title: stabilityCaseFields.title,
    description: stabilityCaseFields.description,
    start_date: stabilityCaseFields.start_date,
    expected_end_date: stabilityCaseFields.expected_end_date,
    protection_start_date: stabilityCaseFields.protection_start_date,
    protection_end_date: stabilityCaseFields.protection_end_date,
    pregnancy_due_date: stabilityCaseFields.pregnancy_due_date,
    pension_expected_date: stabilityCaseFields.pension_expected_date,
    disability_type: stabilityCaseFields.disability_type,
    disability_percentage: stabilityCaseFields.disability_percentage,
    support_document_path: stabilityCaseFields.support_document_path,
    support_document_name: stabilityCaseFields.support_document_name,
    support_document_mime: stabilityCaseFields.support_document_mime,
    support_document_size: stabilityCaseFields.support_document_size,
    metadata: stabilityCaseFields.metadata,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const listStabilityCasesQuerySchema = z.object({
  status: z
    .enum(['reported', 'under_review', 'protected', 'closed', 'rejected'])
    .optional(),
  case_type: z.string().trim().max(60).optional(),
  employee_id: z.string().uuid().optional(),
  site_id: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
});

export type CreateStabilityCaseInput = z.infer<
  typeof createStabilityCaseSchema
>;
export type UpdateStabilityCaseInput = z.infer<
  typeof updateStabilityCaseSchema
>;
export type UpdateMyStabilityCaseInput = z.infer<
  typeof updateMyStabilityCaseSchema
>;
