import { z } from 'zod';

export const payrollConceptTypeSchema = z.enum([
  'earning',
  'deduction',
  'employer_contribution',
  'provision',
]);

export const payrollConceptFormulaSchema = z.enum([
  'fixed',
  'percentage',
  'quantity',
  'system',
]);

export const payrollSettingsSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  smmlv: z.coerce.number().positive(),
  transport_allowance: z.coerce.number().min(0),
  uvt: z.coerce.number().min(0).optional().default(0),
  health_employee_pct: z.coerce.number().min(0).max(100),
  pension_employee_pct: z.coerce.number().min(0).max(100),
  solidarity_pct: z.coerce.number().min(0).max(100),
  solidarity_threshold_smmlv: z.coerce.number().min(0),
  health_employer_pct: z.coerce.number().min(0).max(100),
  pension_employer_pct: z.coerce.number().min(0).max(100),
  arl_rates: z.record(z.string(), z.coerce.number().min(0).max(100)),
  sena_pct: z.coerce.number().min(0).max(100),
  icbf_pct: z.coerce.number().min(0).max(100),
  caja_pct: z.coerce.number().min(0).max(100),
  prima_pct: z.coerce.number().min(0).max(100),
  cesantias_pct: z.coerce.number().min(0).max(100),
  intereses_cesantias_pct: z.coerce.number().min(0).max(100),
  vacaciones_pct: z.coerce.number().min(0).max(100),
  ibc_min_smmlv: z.coerce.number().min(0),
  ibc_max_smmlv: z.coerce.number().positive(),
  payroll_day: z.coerce.number().int().min(1).max(31).optional().default(30),
  bank_format: z.string().trim().max(60).optional().default('csv_generic'),
});

export const payrollConceptSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Z0-9_]+$/),
  name: z.string().trim().min(2).max(160),
  concept_type: payrollConceptTypeSchema,
  formula_type: payrollConceptFormulaSchema,
  base: z.string().trim().max(40).optional().nullable(),
  rate: z.coerce.number().min(0).max(1000).optional().default(0),
  amount: z.coerce.number().min(0).optional().default(0),
  is_ibc: z.boolean().optional().default(false),
  is_taxable: z.boolean().optional().default(false),
  account_code: z.string().trim().max(40).optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export const payrollConceptUpdateSchema = payrollConceptSchema.partial();

export const payrollPeriodCreateSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
});

export const payrollPeriodParamsSchema = z.object({
  id: z.string().uuid(),
});

export const payrollItemParamsSchema = z.object({
  id: z.string().uuid(),
});

export const payrollConceptParamsSchema = z.object({
  id: z.string().uuid(),
});

export const payrollAdjustmentSchema = z.object({
  employee_id: z.string().uuid(),
  concept_code: z.string().trim().min(2).max(40),
  amount: z.coerce.number().refine((value) => value !== 0, {
    message: 'El ajuste no puede ser cero',
  }),
  reason: z.string().trim().min(5).max(500),
  evidence_path: z.string().trim().max(600).optional().nullable(),
});

export const payrollReopenSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});

export const payrollPeriodQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const payrollConceptQuerySchema = z.object({
  concept_type: payrollConceptTypeSchema.optional(),
  include_inactive: z.coerce.boolean().optional().default(false),
});

export type PayrollSettingsInput = z.infer<typeof payrollSettingsSchema>;
export type PayrollConceptInput = z.infer<typeof payrollConceptSchema>;
export type PayrollConceptUpdateInput = z.infer<
  typeof payrollConceptUpdateSchema
>;
export type PayrollPeriodCreateInput = z.infer<
  typeof payrollPeriodCreateSchema
>;
export type PayrollAdjustmentInput = z.infer<typeof payrollAdjustmentSchema>;
