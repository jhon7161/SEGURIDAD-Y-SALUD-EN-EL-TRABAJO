import { z } from 'zod';

export const RISK_LEVELS = ['I', 'II', 'III', 'IV', 'V'] as const;
export const SITE_STATUSES = ['active', 'inactive'] as const;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const urlPattern = /^https?:\/\/\S+$/i;
const colorPattern = /^#[0-9a-fA-F]{6}$/;

const optionalEmail = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || emailPattern.test(value),
    'Ingresa un correo válido',
  );

const optionalUrl = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || urlPattern.test(value), message);

const optionalColor = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || colorPattern.test(value),
    'Usa un color hexadecimal, por ejemplo #2dd4bf',
  );

export const tenantSettingsFormSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, 'El nombre comercial es obligatorio')
    .max(200),
  legal_name: z
    .string()
    .trim()
    .min(2, 'La razón social es obligatoria')
    .max(200),
  email: optionalEmail,
  phone: z.string().trim().max(30),
  address: z.string().trim().max(300),
  city: z.string().trim().max(100),
  department: z.string().trim().max(100),
  logo_url: optionalUrl('Ingresa una URL válida para el logo'),
  primary_color: optionalColor,
  login_message: z.string().trim().max(500),
  social: z.object({
    website: optionalUrl('Ingresa una URL válida'),
    instagram: optionalUrl('Ingresa una URL válida'),
    facebook: optionalUrl('Ingresa una URL válida'),
    linkedin: optionalUrl('Ingresa una URL válida'),
    whatsapp: z.string().trim().max(30),
  }),
  notifications: z.object({
    email_enabled: z.boolean(),
    sms_enabled: z.boolean(),
    license_warning: z.boolean(),
    contract_expiry: z.boolean(),
  }),
  employee_shift_board_scope: z.enum([
    'own_month',
    'area_month',
    'area_full',
  ]),
});

export type TenantSettingsFormValues = z.infer<
  typeof tenantSettingsFormSchema
>;

export const siteFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'El código es obligatorio')
    .max(30, 'Máximo 30 caracteres')
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/,
      'Solo letras, números, guiones y guiones bajos',
    ),
  name: z.string().trim().min(2, 'El nombre es obligatorio').max(200),
  address: z.string().trim().max(300),
  city: z.string().trim().max(100),
  department: z.string().trim().max(100),
  risk_level: z.union([z.literal(''), z.enum(RISK_LEVELS)]),
  status: z.enum(SITE_STATUSES),
});

export type SiteFormValues = z.infer<typeof siteFormSchema>;
