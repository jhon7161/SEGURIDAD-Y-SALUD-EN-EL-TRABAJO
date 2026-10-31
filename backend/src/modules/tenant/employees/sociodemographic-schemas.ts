import { z } from 'zod';

export const sociodemographicFieldTypeSchema = z.enum([
  'text',
  'textarea',
  'number',
  'date',
  'select',
  'boolean',
]);

const fieldCodeSchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_]{1,59}$/, 'Usa minúsculas, números y guion bajo');

const fieldBaseSchema = z.object({
  code: fieldCodeSchema,
  label: z.string().trim().min(2).max(160),
  field_type: sociodemographicFieldTypeSchema,
  options: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
  help_text: z.string().trim().max(500).nullable().optional(),
  is_required: z.boolean().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).max(999).optional(),
});

export const createSociodemographicFieldSchema = fieldBaseSchema.extend({
  options: z
    .array(z.string().trim().min(1).max(120))
    .max(50)
    .optional()
    .default([]),
  is_required: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
  sort_order: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const updateSociodemographicFieldSchema = fieldBaseSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const sociodemographicFieldParamsSchema = z.object({
  id: z.string().uuid(),
});

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const coreProfileSchema = z
  .object({
    birth_date: dateSchema.nullable().optional(),
    gender: z.enum(['M', 'F', 'OTHER', 'UNSPECIFIED']).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    home_address: z.string().trim().max(300).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    department: z.string().trim().max(120).nullable().optional(),
    emergency_contact_name: z.string().trim().max(160).nullable().optional(),
    emergency_contact_phone: z.string().trim().max(40).nullable().optional(),
  })
  .partial();

export const updateSociodemographicProfileSchema = z
  .object({
    core: coreProfileSchema.optional(),
    data: z.record(z.string(), z.unknown()).optional(),
    shirt_size: z.string().trim().max(20).nullable().optional(),
    pants_size: z.string().trim().max(20).nullable().optional(),
    boot_size: z.string().trim().max(20).nullable().optional(),
  })
  .refine(
    (value) =>
      value.core !== undefined ||
      value.data !== undefined ||
      value.shirt_size !== undefined ||
      value.pants_size !== undefined ||
      value.boot_size !== undefined,
    { message: 'Envía al menos un campo del perfil' },
  );

export const listSociodemographicQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  site_id: z.string().uuid().optional(),
  area_id: z.string().uuid().optional(),
  position_id: z.string().uuid().optional(),
  gender: z.enum(['M', 'F', 'OTHER', 'UNSPECIFIED']).optional(),
  completion: z.enum(['all', 'complete', 'pending']).optional().default('all'),
});

export const listSizesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  site_id: z.string().uuid().optional(),
  area_id: z.string().uuid().optional(),
  position_id: z.string().uuid().optional(),
  gender: z.enum(['M', 'F', 'OTHER', 'UNSPECIFIED']).optional(),
});

export type CreateSociodemographicFieldInput = z.infer<
  typeof createSociodemographicFieldSchema
>;
export type UpdateSociodemographicFieldInput = z.infer<
  typeof updateSociodemographicFieldSchema
>;
export type UpdateSociodemographicProfileInput = z.infer<
  typeof updateSociodemographicProfileSchema
>;
