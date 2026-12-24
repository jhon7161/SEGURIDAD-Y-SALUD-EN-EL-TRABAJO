import { z } from 'zod';

export const slugSchema = z
  .string()
  .min(3, 'El slug debe tener al menos 3 caracteres')
  .max(63, 'El slug no puede superar 63 caracteres')
  .regex(
    /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/,
    'El slug solo puede contener minúsculas, números y guiones, y no puede empezar ni terminar con guion',
  );

export const riskLevelSchema = z.enum(['I', 'II', 'III', 'IV', 'V']);
export const planCodeSchema = z.enum(['basic', 'intermediate', 'premium']);
export const billingCycleSchema = z.enum(['monthly', 'annual']);
export const taxIdTypeSchema = z.enum([
  'CC',
  'CE',
  'NIT',
  'PASSPORT',
  'OTHER',
]);

export const tenantStatusSchema = z.enum([
  'onboarding',
  'active',
  'suspended',
  'blocked',
  'archived',
]);

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const createTenantSchema = z.object({
  slug: slugSchema,
  legal_name: z.string().trim().min(2).max(200),
  display_name: z.string().trim().min(2).max(200),
  tax_id: z.string().trim().min(5).max(30),
  tax_id_type: taxIdTypeSchema.default('NIT'),
  email: z.email().optional(),
  phone: optionalText(30),
  address: optionalText(300),
  city: optionalText(100),
  department: optionalText(100),
  country_code: z
    .string()
    .trim()
    .length(2)
    .default('CO')
    .transform((value) => value.toUpperCase()),
  risk_level: riskLevelSchema,
  plan_code: planCodeSchema,
  contracted_users: z.coerce.number().int().min(1).max(100_000),
  billing_cycle: billingCycleSchema.default('monthly'),
  site: z.object({
    code: z.string().trim().min(1).max(30),
    name: z.string().trim().min(2).max(200),
    address: optionalText(300),
    city: optionalText(100),
    department: optionalText(100),
    risk_level: riskLevelSchema.optional(),
  }),
  admin: z.object({
    email: z.email(),
    full_name: z.string().trim().min(2).max(200),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(72),
  }),
  activate: z.boolean().optional().default(false),
  enable_pesv: z.boolean().optional().default(false),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;

export const platformFeatureSchema = z.enum(['pesv']);
export type PlatformFeature = z.infer<typeof platformFeatureSchema>;

export const tenantFeatureParamsSchema = z.object({
  id: z.string().uuid(),
  feature: platformFeatureSchema,
});

export const updateTenantFeatureSchema = z.object({
  enabled: z.boolean(),
});

export const listTenantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: tenantStatusSchema.optional(),
});

export type ListTenantsQuery = z.infer<typeof listTenantsQuerySchema>;

export const tenantParamsSchema = z.object({
  id: z.string().uuid(),
});

export const setAdminPasswordSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(72),
});

export type SetAdminPasswordInput = z.infer<typeof setAdminPasswordSchema>;

export const createTenantAdminSchema = z.object({
  email: z.email(),
  full_name: z.string().trim().min(2).max(200),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(72),
});

export type CreateTenantAdminInput = z.infer<typeof createTenantAdminSchema>;

const nullableText = (max: number) =>
  z.string().trim().max(max).nullable().optional();

export const updateTenantSchema = z
  .object({
    legal_name: z.string().trim().min(2).max(200).optional(),
    display_name: z.string().trim().min(2).max(200).optional(),
    tax_id: z.string().trim().min(5).max(30).optional(),
    tax_id_type: taxIdTypeSchema.optional(),
    email: z.email().nullable().optional(),
    phone: nullableText(30),
    address: nullableText(300),
    city: nullableText(100),
    department: nullableText(100),
    country_code: z
      .string()
      .trim()
      .length(2)
      .transform((value) => value.toUpperCase())
      .optional(),
    status: tenantStatusSchema.optional(),
    risk_level: riskLevelSchema.optional(),
    worker_count: z.coerce.number().int().min(0).max(100_000).optional(),
    timezone: z.string().trim().min(1).max(80).optional(),
    currency: z
      .string()
      .trim()
      .length(3)
      .transform((value) => value.toUpperCase())
      .optional(),
    logo_url: z.url().nullable().optional(),
    primary_color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'El color debe tener formato #RRGGBB')
      .nullable()
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;

export const updateSubscriptionSchema = z
  .object({
    plan_code: planCodeSchema.optional(),
    contracted_users: z.coerce.number().int().min(1).max(100_000).optional(),
    billing_cycle: billingCycleSchema.optional(),
    status: z.enum(['active', 'blocked']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
