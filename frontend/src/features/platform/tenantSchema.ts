import { z } from 'zod';

export const RISK_LEVELS = ['I', 'II', 'III', 'IV', 'V'] as const;
export const PLAN_CODES = ['basic', 'intermediate', 'premium'] as const;
export const BILLING_CYCLES = ['monthly', 'annual'] as const;
export const TAX_ID_TYPES = ['CC', 'CE', 'NIT', 'PASSPORT', 'OTHER'] as const;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const optionalEmail = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || emailPattern.test(value),
    'Ingresa un correo válido',
  );

export const createTenantFormSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3, 'El slug debe tener al menos 3 caracteres')
    .max(63, 'El slug no puede superar 63 caracteres')
    .regex(
      /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/,
      'Solo minúsculas, números y guiones; no puede empezar ni terminar con guion',
    ),
  legal_name: z
    .string()
    .trim()
    .min(2, 'La razón social es obligatoria')
    .max(200),
  display_name: z
    .string()
    .trim()
    .min(2, 'El nombre comercial es obligatorio')
    .max(200),
  tax_id: z
    .string()
    .trim()
    .min(5, 'El NIT o documento es obligatorio')
    .max(30),
  tax_id_type: z.enum(TAX_ID_TYPES),
  email: optionalEmail,
  phone: z.string().trim().max(30),
  address: z.string().trim().max(300),
  city: z.string().trim().max(100),
  department: z.string().trim().max(100),
  risk_level: z.enum(RISK_LEVELS),
  plan_code: z.enum(PLAN_CODES),
  contracted_users: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Ingresa un número entero')
    .refine((value) => {
      const users = Number(value);
      return users >= 1 && users <= 100000;
    }, 'Las licencias deben estar entre 1 y 100.000'),
  billing_cycle: z.enum(BILLING_CYCLES),
  site: z.object({
    code: z
      .string()
      .trim()
      .min(1, 'El código de sede es obligatorio')
      .max(30, 'Máximo 30 caracteres')
      .regex(
        /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/,
        'Solo letras, números, guiones y guiones bajos',
      ),
    name: z.string().trim().min(2, 'El nombre de la sede es obligatorio').max(200),
    address: z.string().trim().max(300),
    city: z.string().trim().max(100),
    department: z.string().trim().max(100),
    risk_level: z.union([z.literal(''), z.enum(RISK_LEVELS)]),
  }),
  admin: z.object({
    email: z
      .string()
      .trim()
      .regex(emailPattern, 'Ingresa un correo válido'),
    full_name: z
      .string()
      .trim()
      .min(2, 'El nombre del administrador es obligatorio')
      .max(200),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(72),
  }),
  activate: z.boolean().optional(),
  enable_pesv: z.boolean().optional(),
});

export type CreateTenantFormValues = z.infer<typeof createTenantFormSchema>;
