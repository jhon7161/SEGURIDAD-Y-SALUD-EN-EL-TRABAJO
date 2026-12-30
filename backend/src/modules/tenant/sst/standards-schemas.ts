import { z } from 'zod';

const dateSchema = z.iso.date();

export const standardCodeSchema = z
  .string()
  .trim()
  .regex(/^\d+\.\d+\.\d+$/, 'Código de estándar inválido');

export const standardEvidenceQuerySchema = z.object({
  standard_code: standardCodeSchema.optional(),
});

export const createStandardEvidenceSchema = z.object({
  year: z.number().int().min(2020).max(2100).optional(),
  standard_code: standardCodeSchema,
  title: z.string().trim().min(3).max(240),
  entity_name: z.string().trim().max(200).optional().nullable(),
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().max(255).optional().nullable(),
  signed_date: dateSchema.optional().nullable(),
  expires_at: dateSchema.optional().nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
  related_standard_codes: z.array(standardCodeSchema).max(12).optional(),
  source_type: z.string().trim().max(80).optional().nullable(),
  source_id: z.string().uuid().optional().nullable(),
}).refine(input => !input.signed_date || !input.expires_at || input.expires_at >= input.signed_date, {
  path: ['expires_at'], message: 'El vencimiento no puede ser anterior a la firma.',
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

export const sstDesignationSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  full_name: z.string().trim().min(3).max(200),
  document_number: z.string().trim().max(80),
  position_name: z.string().trim().max(200),
  license_number: z.string().trim().max(100),
  license_expires_at: z.iso.date().nullable(),
  license_file_path: z.string().max(600).nullable(),
  course_date: z.iso.date().nullable(),
  course_expires_at: z.iso.date().nullable(),
  course_file_path: z.string().max(600).nullable(),
  notes: z.string().trim().max(2000),
});

export const sstRetirementSchema = z
  .object({
    year: z.number().int().min(2020).max(2100),
    end_date: z.iso.date(),
    reason: z.enum([
      'Renuncia',
      'Terminación del contrato',
      'Reestructuración',
      'Cambio de responsable',
      'Otra causa',
    ]),
    notes: z.string().trim().max(2000),
  })
  .refine((value) => value.reason !== 'Otra causa' || value.notes.length > 0, {
    message: 'Describe la otra causa del retiro',
    path: ['notes'],
  });

export type SstDesignationInput = z.infer<typeof sstDesignationSchema>;
export type SstRetirementInput = z.infer<typeof sstRetirementSchema>;

export const replaceCommitteeResponsibilitiesSchema = z.object({
  delete_ids: z.array(z.string().uuid()).max(500).default([]),
  responsibilities: z
    .array(
      z.object({
        standard_code: standardCodeSchema.optional().nullable(),
        audience: z.enum(['manager', 'copasst', 'convivencia']),
        user_id: z.string().uuid().optional().nullable(),
        employee_id: z.string().uuid().optional().nullable(),
        position_id: z.string().uuid().optional().nullable(),
        responsibility: z.string().trim().min(5).max(3000),
        signed_date: dateSchema.optional().nullable(),
      }),
    )
    .max(500),
});

export type ReplaceCommitteeResponsibilitiesInput = z.infer<
  typeof replaceCommitteeResponsibilitiesSchema
>;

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
    designation: sstDesignationSchema.optional(),
  })
  .refine(
    (value) => value.audience !== 'standard' || Boolean(value.standard_code),
    {
      message:
        'Las responsabilidades por estándar requieren el código del estándar',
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
    designation: sstDesignationSchema.optional(),
    retirement: sstRetirementSchema.optional(),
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
