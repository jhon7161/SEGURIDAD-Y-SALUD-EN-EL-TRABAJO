import { z } from 'zod';

export const jobRequirementKindSchema = z.enum([
  'diploma',
  'curso',
  'certificado',
  'experiencia',
  'otro',
]);

export type JobRequirementKind = z.infer<typeof jobRequirementKindSchema>;

export const jobProfileParamsSchema = z.object({
  id: z.string().uuid(),
});

export const jobProfileRequirementSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'El nombre del requisito es obligatorio').max(180),
  kind: jobRequirementKindSchema.default('otro'),
  description: z.string().trim().max(600).optional(),
  is_required: z.boolean().default(true),
  validity_months: z.number().int().min(1).max(120).nullable().optional(),
  sort_order: z.number().int().min(0).max(10_000).optional(),
});

export type JobProfileRequirementInput = z.infer<
  typeof jobProfileRequirementSchema
>;

export const createJobProfileSchema = z.object({
  name: z.string().trim().min(2, 'El nombre del perfil es obligatorio').max(160),
  description: z.string().trim().max(1000).optional(),
  is_active: z.boolean().default(true),
  pdf_path: z.string().trim().min(1).max(500).optional(),
  pdf_file_name: z.string().trim().min(1).max(255).optional(),
  pdf_size_bytes: z.number().int().nonnegative().max(10_485_760).optional(),
  requirements: z.array(jobProfileRequirementSchema).max(100).default([]),
});

export type CreateJobProfileInput = z.infer<typeof createJobProfileSchema>;

export const updateJobProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    is_active: z.boolean().optional(),
    pdf_path: z.string().trim().max(500).nullable().optional(),
    pdf_file_name: z.string().trim().max(255).nullable().optional(),
    pdf_size_bytes: z.number().int().nonnegative().max(10_485_760).nullable().optional(),
    requirements: z.array(jobProfileRequirementSchema).max(100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateJobProfileInput = z.infer<typeof updateJobProfileSchema>;
