import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const contractTypeCategorySchema = z.enum([
  'laboral',
  'prestacion_servicios',
  'tercerizada',
  'aprendizaje',
  'otro',
]);

export const contractTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_]+$/, 'Usa letras minúsculas, números o guion bajo'),
  name: z.string().trim().min(3).max(120),
  category: contractTypeCategorySchema.default('laboral'),
  requires_end_date: z.boolean().default(true),
  max_term_months: z.coerce.number().int().min(1).max(120).nullable().optional(),
  is_active: z.boolean().optional(),
});

export type ContractTypeInput = z.infer<typeof contractTypeSchema>;

export const updateContractTypeSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  category: contractTypeCategorySchema.optional(),
  requires_end_date: z.boolean().optional(),
  max_term_months: z.coerce.number().int().min(1).max(120).nullable().optional(),
  is_active: z.boolean().optional(),
});

export type UpdateContractTypeInput = z.infer<
  typeof updateContractTypeSchema
>;

export const legalContractsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  expiry_state: z
    .enum([
      'all',
      'vigente',
      'proximo_vencer',
      'vencido_correccion',
      'bloqueado',
      'indefinido',
      'corregido',
    ])
    .optional(),
  contract_type_code: z.string().trim().max(40).optional(),
  employee_id: z.string().uuid().optional(),
});

export const createLegalContractSchema = z.object({
  employee_id: z.string().uuid(),
  contract_type_code: z.string().trim().toLowerCase().min(2).max(40),
  contract_number: z.string().trim().max(80).nullable().optional(),
  start_date: dateSchema,
  end_date: dateSchema.nullable().optional(),
  base_salary_cop: z.coerce.number().nonnegative().nullable().optional(),
  provider_name: z.string().trim().max(160).nullable().optional(),
  provider_nit: z.string().trim().max(40).nullable().optional(),
  provider_contact: z.string().trim().max(160).nullable().optional(),
  alert_days: z.coerce.number().int().min(0).max(365).default(30),
  correction_days: z.coerce.number().int().min(0).max(365).default(5),
  document_path: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type CreateLegalContractInput = z.infer<
  typeof createLegalContractSchema
>;

export const updateLegalContractSchema = z.object({
  contract_type_code: z.string().trim().toLowerCase().min(2).max(40).optional(),
  contract_number: z.string().trim().max(80).nullable().optional(),
  start_date: dateSchema.optional(),
  end_date: dateSchema.nullable().optional(),
  base_salary_cop: z.coerce.number().nonnegative().nullable().optional(),
  provider_name: z.string().trim().max(160).nullable().optional(),
  provider_nit: z.string().trim().max(40).nullable().optional(),
  provider_contact: z.string().trim().max(160).nullable().optional(),
  alert_days: z.coerce.number().int().min(0).max(365).optional(),
  correction_days: z.coerce.number().int().min(0).max(365).optional(),
  document_path: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type UpdateLegalContractInput = z.infer<
  typeof updateLegalContractSchema
>;

export const finalizeLegalContractSchema = z.object({
  end_date: dateSchema.optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type FinalizeLegalContractInput = z.infer<
  typeof finalizeLegalContractSchema
>;

export const legalContractParamsSchema = z.object({
  id: z.string().uuid(),
});

export type LegalContractParams = z.infer<typeof legalContractParamsSchema>;
