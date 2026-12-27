import { z } from 'zod';

export const storageBucketSchema = z.enum([
  'job-profiles',
  'employee-documents',
  'sst-evidence',
]);

export const documentMimeSchema = z.enum([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export type DocumentMime = z.infer<typeof documentMimeSchema>;

const fileSchema = z.object({
  file_name: z.string().trim().min(1).max(255),
  mime_type: documentMimeSchema,
  size_bytes: z.number().int().min(1).max(10_485_760),
});

export const createUploadUrlSchema = z.discriminatedUnion('purpose', [
  fileSchema.extend({
    purpose: z.literal('job_profile_pdf'),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('requirement'),
    requirement_id: z.string().uuid(),
    employee_id: z.string().uuid().optional(),
  }),
  fileSchema.extend({
    purpose: z.literal('employee_request'),
    employee_id: z.string().uuid().optional(),
  }),
  fileSchema.extend({
    purpose: z.literal('affiliation_certificate'),
    employee_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema
    .extend({
      purpose: z.literal('employee_photo'),
      employee_id: z.string().uuid().optional(),
      mime_type: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    })
    .refine((value) => value.size_bytes <= 5_242_880, {
      message: 'La foto del perfil no puede superar 5 MB',
      path: ['size_bytes'],
    }),
  fileSchema.extend({
    purpose: z.literal('induction_material'),
    course_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('contract'),
    employee_id: z.string().uuid().optional(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('compliance'),
    employee_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('emo_candidate'),
    candidate_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('relocation'),
    employee_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('area_evidence'),
    area_id: z.string().uuid(),
  }),
  fileSchema
    .extend({
      purpose: z.literal('committee_candidate_photo'),
      committee_id: z.string().uuid(),
      employee_id: z.string().uuid().optional(),
      mime_type: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    })
    .refine((value) => value.size_bytes <= 5_242_880, {
      message: 'La foto del candidato no puede superar 5 MB',
      path: ['size_bytes'],
    }),
  fileSchema.extend({
    purpose: z.literal('committee_act'),
    committee_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('committee_training_evidence'),
    committee_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('committee_inspection_evidence'),
    committee_id: z.string().uuid(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('standard_evidence'),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('course_evidence'),
    employee_id: z.string().uuid().optional(),
    mime_type: z.literal('application/pdf'),
  }),
  fileSchema.extend({
    purpose: z.literal('stability_support'),
    employee_id: z.string().uuid().optional(),
  }),
  fileSchema.extend({
    purpose: z.literal('recruitment_evidence'),
    application_id: z.string().uuid(),
  }),
  fileSchema.extend({
    purpose: z.literal('emergency_evidence'),
    target_type: z.enum(['plan', 'brigade', 'member', 'drill']),
    target_id: z.string().uuid(),
  }),
  fileSchema.extend({
    purpose: z.literal('epp_photo'),
    mime_type: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  }),
  fileSchema.extend({
    purpose: z.literal('compliance_evidence'),
    instance_id: z.string().uuid(),
  }),
  fileSchema.extend({
    purpose: z.literal('pesv_evidence'),
  }),
  fileSchema.extend({
    purpose: z.literal('case_evidence'),
  }),
]);

export type CreateUploadUrlInput = z.infer<typeof createUploadUrlSchema>;

export const createDownloadUrlSchema = z.object({
  bucket: storageBucketSchema,
  path: z.string().trim().min(1).max(600),
  expires_in: z.number().int().min(60).max(3600).default(900),
});

export type CreateDownloadUrlInput = z.infer<
  typeof createDownloadUrlSchema
>;
