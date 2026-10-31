import { z } from 'zod';

export const committeeTypeSchema = z.enum(['copasst', 'convivencia']);

export const committeesQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const createCommitteeSchema = z.object({
  type: committeeTypeSchema,
  year: z.coerce.number().int().min(2020).max(2100),
  period_start: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  period_end: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  force_voluntary: z.boolean().optional().default(false),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export const committeeParamsSchema = z.object({ id: z.string().uuid() });

export const committeeCandidateParamsSchema = z.object({
  id: z.string().uuid(),
  candidateId: z.string().uuid(),
});

export const createCandidateSchema = z.object({
  employee_id: z.string().uuid().optional(),
  photo_path: z.string().trim().max(600).nullable().optional(),
  photo_file_name: z.string().trim().max(255).nullable().optional(),
  bio: z.string().trim().max(2000).nullable().optional(),
  motivation: z.string().trim().max(2000).nullable().optional(),
  eligibility_declared: z.boolean().optional().default(false),
});

export const candidateParamsSchema = z.object({ id: z.string().uuid() });

export const candidateStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const voteSchema = z.object({
  candidate_id: z.string().uuid(),
});

export const employerMemberSchema = z.object({
  employee_id: z.string().uuid(),
  seat: z.enum(['principal', 'alternate']),
});

export const conformCommitteeSchema = z.object({
  employer_members: z.array(employerMemberSchema).max(20),
  president_employee_id: z.string().uuid(),
  secretary_employee_id: z.string().uuid(),
  act_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export const uploadActSchema = z.object({
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().max(255).nullable().optional(),
});

export const notifyCommitteeSchema = z.object({
  kind: z.enum(['nomination', 'voting']),
});

export type CreateCommitteeInput = z.infer<typeof createCommitteeSchema>;
export type CreateCandidateInput = z.infer<typeof createCandidateSchema>;
export type CandidateStatusInput = z.infer<typeof candidateStatusSchema>;
export type ConformCommitteeInput = z.infer<typeof conformCommitteeSchema>;
export type UploadActInput = z.infer<typeof uploadActSchema>;
export type NotifyCommitteeInput = z.infer<typeof notifyCommitteeSchema>;
