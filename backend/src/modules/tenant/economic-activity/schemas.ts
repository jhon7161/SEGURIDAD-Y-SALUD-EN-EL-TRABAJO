import { z } from 'zod';

export const riskLevelSchema = z.enum(['I', 'II', 'III', 'IV', 'V']);

export const activityCodeSchema = z
  .string()
  .trim()
  .regex(/^[1-5]\d{6}$/, 'El código debe tener 7 dígitos e iniciar con la clase de riesgo');

export const activitySearchSchema = z.object({
  search: z.string().trim().max(160).optional(),
  risk: riskLevelSchema.optional(),
  section: z.string().trim().length(1).toUpperCase().optional(),
  division: z.string().trim().length(2).regex(/^\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  page_size: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const activityCodeParamsSchema = z.object({
  code: activityCodeSchema,
});

const nullableReason = z
  .string()
  .trim()
  .max(600)
  .nullable()
  .optional();

const riskOverrideSchema = z
  .object({
    risk_override: riskLevelSchema.nullable().optional(),
    risk_override_reason: nullableReason,
  })
  .superRefine((value, ctx) => {
    if (
      value.risk_override &&
      (!value.risk_override_reason ||
        value.risk_override_reason.trim().length < 10)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['risk_override_reason'],
        message:
          'El ajuste manual de riesgo requiere un motivo de al menos 10 caracteres',
      });
    }
  });

export const siteActivitySchema = z
  .object({
    site_id: z.string().uuid(),
    activity_code: activityCodeSchema.nullable().optional(),
    risk_override: riskLevelSchema.nullable().optional(),
    risk_override_reason: nullableReason,
  })
  .superRefine((value, ctx) => {
    if (
      value.risk_override &&
      (!value.risk_override_reason ||
        value.risk_override_reason.trim().length < 10)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['risk_override_reason'],
        message:
          'El ajuste manual de riesgo de la sede requiere un motivo de al menos 10 caracteres',
      });
    }
  });

export const updateTenantActivitySchema = z
  .object({
    main_activity_code: activityCodeSchema.nullable().optional(),
    use_activity_risk: z.boolean().optional().default(true),
    risk_override: riskLevelSchema.nullable().optional(),
    risk_override_reason: nullableReason,
    force_full_set_on_critical: z.boolean().optional().default(true),
    secondary_activity_codes: z
      .array(activityCodeSchema)
      .max(30)
      .optional()
      .default([]),
    sites: z.array(siteActivitySchema).max(100).optional().default([]),
  })
  .superRefine((value, ctx) => {
    if (
      value.risk_override &&
      (!value.risk_override_reason ||
        value.risk_override_reason.trim().length < 10)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['risk_override_reason'],
        message:
          'El ajuste manual de riesgo requiere un motivo de al menos 10 caracteres',
      });
    }

    const unique = new Set(value.secondary_activity_codes ?? []);
    if (unique.size !== (value.secondary_activity_codes ?? []).length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['secondary_activity_codes'],
        message: 'No se puede repetir una actividad secundaria',
      });
    }

    if (
      value.main_activity_code &&
      unique.has(value.main_activity_code)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['secondary_activity_codes'],
        message: 'La actividad principal no puede repetirse como secundaria',
      });
    }
  });

export const updateSiteActivitySchema = z
  .object({
    activity_code: activityCodeSchema.nullable().optional(),
    risk_override: riskLevelSchema.nullable().optional(),
    risk_override_reason: nullableReason,
  })
  .superRefine((value, ctx) => {
    if (
      value.risk_override &&
      (!value.risk_override_reason ||
        value.risk_override_reason.trim().length < 10)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['risk_override_reason'],
        message:
          'El ajuste manual de riesgo de la sede requiere un motivo de al menos 10 caracteres',
      });
    }
  });

export const criticalActivitySchema = z.object({
  activity_code: z.string().trim().regex(/^[A-Z0-9_]+$/),
  site_id: z.string().uuid().nullable().optional(),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  evidence_path: z.string().trim().max(600).nullable().optional(),
});

export const siteActivityParamsSchema = z.object({
  siteId: z.string().uuid(),
});

export const criticalActivityParamsSchema = z.object({
  id: z.string().uuid(),
});

export type ActivitySearchInput = z.infer<typeof activitySearchSchema>;
export type UpdateTenantActivityInput = z.infer<
  typeof updateTenantActivitySchema
>;
export type SiteActivityInput = z.infer<typeof siteActivitySchema>;
export type UpdateSiteActivityInput = z.infer<
  typeof updateSiteActivitySchema
>;
export type CriticalActivityInput = z.infer<typeof criticalActivitySchema>;
