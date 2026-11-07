import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const standardCodeSchema = z
  .string()
  .trim()
  .regex(/^\d+\.\d+\.\d+$/, 'Código de estándar inválido');

export const standardEvidenceQuerySchema = z.object({
  standard_code: standardCodeSchema.optional(),
});

export const createStandardEvidenceSchema = z.object({
  standard_code: standardCodeSchema,
  title: z.string().trim().min(3).max(240),
  entity_name: z.string().trim().max(200).optional().nullable(),
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().max(255).optional().nullable(),
  signed_date: dateSchema.optional().nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export const standardEvidenceParamsSchema = z.object({
  id: z.string().uuid(),
});

export const responsibilityAudienceSchema = z.enum([
  'sst_responsible',
  'manager',
  'all_workers',
  'standard',
  'other',
  'arl',
  'copasst',
  'convivencia',
  'contractor',
  'management',
]);

export const responsibilityQuerySchema = z.object({
  standard_code: standardCodeSchema.optional(),
  audience: responsibilityAudienceSchema.optional(),
});

export const createResponsibilitySchema = z
  .object({
    standard_code: standardCodeSchema.optional().nullable(),
    audience: responsibilityAudienceSchema,
    user_id: z.string().uuid().optional().nullable(),
    employee_id: z.string().uuid().optional().nullable(),
    position_id: z.string().uuid().optional().nullable(),
    responsibility: z.string().trim().min(5).max(3000),
    evidence_path: z.string().trim().max(600).optional().nullable(),
    signed_date: dateSchema.optional().nullable(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .refine(
    (value) => value.audience !== 'standard' || Boolean(value.standard_code),
    {
      message: 'Las responsabilidades por estándar requieren el código del estándar',
      path: ['standard_code'],
    },
  );

export const updateResponsibilitySchema = z
  .object({
    standard_code: standardCodeSchema.optional().nullable(),
    audience: responsibilityAudienceSchema.optional(),
    user_id: z.string().uuid().nullable().optional(),
    employee_id: z.string().uuid().nullable().optional(),
    position_id: z.string().uuid().nullable().optional(),
    responsibility: z.string().trim().min(5).max(3000).optional(),
    evidence_path: z.string().trim().max(600).nullable().optional(),
    signed_date: dateSchema.nullable().optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const responsibilityParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CreateStandardEvidenceInput = z.infer<
  typeof createStandardEvidenceSchema
>;
export type CreateResponsibilityInput = z.infer<
  typeof createResponsibilitySchema
>;
export type UpdateResponsibilityInput = z.infer<
  typeof updateResponsibilitySchema
>;
