import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const courseRosterQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const courseEvidenceSchema = z.object({
  employee_id: z.string().uuid().optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  file_name: z.string().trim().min(1).max(255),
  storage_path: z.string().trim().min(1).max(1000),
  issued_at: dateSchema.optional().nullable(),
  expires_at: dateSchema.optional().nullable(),
  certificate_number: z.string().trim().max(160).optional().nullable(),
  hours: z.number().int().min(1).max(500).optional().nullable(),
});

export const managedCourseEvidenceSchema = courseEvidenceSchema.extend({
  employee_id: z.string().uuid(),
});

export const courseReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const courseEvidenceParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CourseEvidenceInput = z.infer<typeof courseEvidenceSchema>;
export type ManagedCourseEvidenceInput = z.infer<
  typeof managedCourseEvidenceSchema
>;
export type CourseReviewInput = z.infer<typeof courseReviewSchema>;
