import { z } from 'zod';

const nullableText = (max: number) =>
  z.string().trim().max(max).nullable().optional();

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'El color debe tener formato #RRGGBB');

const optionalUrl = z.url().nullable().optional();

const brandingSchema = z
  .object({
    logo_url: optionalUrl,
    primary_color: hexColorSchema.nullable().optional(),
    accent_color: hexColorSchema.nullable().optional(),
    favicon_url: optionalUrl,
  })
  .strict();

const contactSchema = z
  .object({
    email: z.email().nullable().optional(),
    phone: nullableText(30),
    address: nullableText(300),
    city: nullableText(100),
    department: nullableText(100),
  })
  .strict();

const socialSchema = z
  .object({
    website: optionalUrl,
    facebook: optionalUrl,
    instagram: optionalUrl,
    linkedin: optionalUrl,
    x: optionalUrl,
    youtube: optionalUrl,
    tiktok: optionalUrl,
    whatsapp: nullableText(30),
  })
  .strict();

const notificationsSchema = z
  .object({
    email_enabled: z.boolean().optional(),
    sms_enabled: z.boolean().optional(),
    license_warning: z.boolean().optional(),
    contract_expiry: z.boolean().optional(),
    invitation_created: z.boolean().optional(),
  })
  .strict();

export const updateTenantSettingsSchema = z
  .object({
    legal_name: z.string().trim().min(2).max(200).optional(),
    display_name: z.string().trim().min(2).max(200).optional(),
    email: z.email().nullable().optional(),
    phone: nullableText(30),
    address: nullableText(300),
    city: nullableText(100),
    department: nullableText(100),
    logo_url: optionalUrl,
    primary_color: hexColorSchema.nullable().optional(),
    branding: brandingSchema.optional(),
    contact: contactSchema.optional(),
    social: socialSchema.optional(),
    notifications: notificationsSchema.optional(),
    login_message: z.string().trim().max(500).nullable().optional(),
    employee_shift_board_scope: z
      .enum(['own_month', 'area_month', 'area_full'])
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateTenantSettingsInput = z.infer<
  typeof updateTenantSettingsSchema
>;
