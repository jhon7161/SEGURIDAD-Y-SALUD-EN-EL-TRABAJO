import { z } from 'zod';

export const riskLevelSchema = z.enum(['I', 'II', 'III', 'IV', 'V']);
export const siteStatusSchema = z.enum(['active', 'inactive']);

const nullableText = (max: number) =>
  z.string().trim().max(max).nullable().optional();

const siteCodeSchema = z
  .string()
  .trim()
  .min(1, 'El código de sede es obligatorio')
  .max(30, 'El código de sede no puede superar 30 caracteres')
  .regex(
    /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/,
    'El código solo puede contener letras, números, guiones y guiones bajos',
  )
  .transform((value) => value.toUpperCase());

export const createSiteSchema = z.object({
  code: siteCodeSchema,
  name: z.string().trim().min(2).max(200),
  address: nullableText(300),
  city: nullableText(100),
  department: nullableText(100),
  risk_level: riskLevelSchema.nullable().optional(),
  status: siteStatusSchema.default('active'),
});

export type CreateSiteInput = z.infer<typeof createSiteSchema>;

export const updateSiteSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    address: nullableText(300),
    city: nullableText(100),
    department: nullableText(100),
    risk_level: riskLevelSchema.nullable().optional(),
    status: siteStatusSchema.optional(),
    is_main: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateSiteInput = z.infer<typeof updateSiteSchema>;

export const siteParamsSchema = z.object({
  id: z.string().uuid(),
});
