import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/);

export const shiftSettingsSchema = z.object({
  smmlv: z.coerce.number().positive(),
  monthly_hours: z.coerce.number().positive().max(300).default(210),
  transport_allowance: z.coerce.number().nonnegative(),
  transport_salary_cap_smmlv: z.coerce.number().positive(),
  eps_incapacity_pct: z.coerce.number().min(0).max(100),
  eps_incapacity_alt_pct: z.coerce.number().min(0).max(100),
  arl_pct: z.coerce.number().min(0).max(100),
  license_pct: z.coerce.number().min(0).max(100),
  employer_first_days: z.coerce.number().int().min(0).max(30),
  employer_first_days_pct: z.coerce.number().min(0).max(100),
  night_start_time: timeSchema.default('19:00'),
  night_end_time: timeSchema.default('06:00'),
  night_surcharge_pct: z.coerce.number().min(0).max(200).default(35),
  extra_day_pct: z.coerce.number().min(0).max(200).default(25),
  extra_night_pct: z.coerce.number().min(0).max(200).default(75),
  sunday_day_pct: z.coerce.number().min(0).max(200).default(90),
  sunday_night_pct: z.coerce.number().min(0).max(200).default(125),
  extra_sunday_day_pct: z.coerce.number().min(0).max(200).default(115),
  extra_sunday_night_pct: z.coerce.number().min(0).max(200).default(165),
  ensure_minimum_wage: z.boolean().default(true),
  incapacity_rules: z
    .array(
      z.object({
        from_day: z.coerce.number().int().min(1).max(2000),
        to_day: z.coerce.number().int().min(1).max(2000).nullable(),
        payer: z.enum(['Empleador', 'EPS', 'Fondo de pensiones', 'ARL']),
        percentage: z.coerce.number().min(0).max(100),
      }),
    )
    .min(1),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type ShiftSettingsInput = z.infer<typeof shiftSettingsSchema>;

export const shiftTemplateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/)
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(3).max(120),
  kind: z.enum(['oficina', 'operativo', 'especial', 'administrativo']).default('oficina'),
  start_time: timeSchema,
  end_time: timeSchema,
  break_minutes: z.coerce.number().int().min(0).max(240).default(0),
  days_of_week: z.string().trim().min(1).max(30).default('1,2,3,4,5'),
  legal_basis: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type ShiftTemplateInput = z.infer<typeof shiftTemplateSchema>;

export const shiftAssignmentSchema = z.object({
  employee_id: z.string().uuid(),
  site_id: z.string().uuid().nullable().optional(),
  shift_date: dateSchema,
  template_id: z.string().uuid().nullable().optional(),
  start_time: timeSchema,
  end_time: timeSchema,
  break_minutes: z.coerce.number().int().min(0).max(240).optional(),
  shift_kind: z
    .enum(['oficina', 'operativo', 'especial', 'administrativo'])
    .optional(),
  is_holiday: z.boolean().optional(),
  is_additional: z.boolean().optional(),
  extra_hours: z.coerce.number().min(0).max(2).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type ShiftAssignmentInput = z.infer<typeof shiftAssignmentSchema>;

export const shiftsQuerySchema = z.object({
  date: dateSchema.optional(),
  area_id: z.string().uuid().optional(),
});

export const shiftGridQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  area_id: z.string().uuid().optional(),
});

export const employeeSettlementQuerySchema = z.object({
  employee_id: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  area_id: z.string().uuid().optional(),
});

export const myShiftBoardQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const myPayrollQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const shiftGroupAutoAssignSchema = z.object({
  area_id: z.string().uuid().optional(),
});

export const shiftGroupAssignSchema = z.object({
  employee_id: z.string().uuid(),
  group_id: z.string().uuid(),
});

export type ShiftGroupAssignInput = z.infer<typeof shiftGroupAssignSchema>;

export const shiftSequenceFillSchema = z.object({
  employee_id: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  group_id: z.string().uuid().optional(),
});

export type ShiftSequenceFillInput = z.infer<
  typeof shiftSequenceFillSchema
>;

export const administrativeFillSchema = z.object({
  employee_id: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
});

export type AdministrativeFillInput = z.infer<typeof administrativeFillSchema>;
