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

export const notifyCommitteeSchema = z.object({
  kind: z.enum(['nomination', 'voting']),
});

const committeeDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/);
const committeeTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .nullable()
  .optional();

export const committeeMeetingParamsSchema = z.object({
  id: z.string().uuid(),
  meetingId: z.string().uuid(),
});

export const createCommitteeMeetingSchema = z.object({
  meeting_date: committeeDateSchema,
  start_time: committeeTimeSchema,
  end_time: committeeTimeSchema,
  place: z.string().trim().max(300).nullable().optional(),
  meeting_type: z.enum(['ordinary', 'extraordinary']).default('ordinary'),
  agenda: z.string().trim().min(5).max(10_000),
  topics: z.string().trim().max(10_000).nullable().optional(),
  conclusions: z.string().trim().max(10_000).nullable().optional(),
  status: z.enum(['scheduled', 'held']).default('held'),
  attendee_employee_ids: z.array(z.string().uuid()).max(200).default([]),
});

// Actualización parcial sin valores por defecto: cambiar un campo no debe
// reiniciar estado, tipo de reunión ni asistentes.
export const updateCommitteeMeetingSchema = z
  .object({
    meeting_date: committeeDateSchema.optional(),
    start_time: committeeTimeSchema,
    end_time: committeeTimeSchema,
    place: z.string().trim().max(300).nullable().optional(),
    meeting_type: z.enum(['ordinary', 'extraordinary']).optional(),
    agenda: z.string().trim().min(5).max(10_000).optional(),
    topics: z.string().trim().max(10_000).nullable().optional(),
    conclusions: z.string().trim().max(10_000).nullable().optional(),
    status: z.enum(['scheduled', 'held', 'cancelled']).optional(),
    attendee_employee_ids: z
      .array(z.string().uuid())
      .max(200)
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo para actualizar',
  });

export const createCommitteeTrainingSchema = z.object({
  training_date: committeeDateSchema,
  topic: z.string().trim().min(5).max(500),
  trainer: z.string().trim().max(300).nullable().optional(),
  modality: z.enum(['presencial', 'virtual', 'mixta']).default('presencial'),
  duration_hours: z.coerce.number().min(0).max(200).default(0),
  participant_count: z.coerce.number().int().min(0).max(100_000).default(0),
  evidence_path: z.string().trim().max(600).nullable().optional(),
  evidence_file_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
});

export const committeeTrainingParamsSchema = z.object({
  id: z.string().uuid(),
  trainingId: z.string().uuid(),
});

export const createCommitteeInspectionSchema = z.object({
  inspection_date: committeeDateSchema,
  scope: z.string().trim().min(3).max(500),
  inspector_name: z.string().trim().max(300).nullable().optional(),
  findings: z.string().trim().min(5).max(10_000),
  risks_identified: z.string().trim().max(10_000).nullable().optional(),
  recommendations: z.string().trim().max(10_000).nullable().optional(),
  follow_up_date: committeeDateSchema.nullable().optional(),
  status: z.enum(['open', 'closed']).default('open'),
  evidence_path: z.string().trim().max(600).nullable().optional(),
  evidence_file_name: z.string().trim().max(255).nullable().optional(),
});

export const committeeInspectionParamsSchema = z.object({
  id: z.string().uuid(),
  inspectionId: z.string().uuid(),
});

export const updateCommitteeInspectionSchema = z
  .object({
    status: z.enum(['open', 'closed']).optional(),
    follow_up_date: committeeDateSchema.nullable().optional(),
    recommendations: z.string().trim().max(10_000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const uploadActSchema = z.object({
  file_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().max(255).nullable().optional(),
  act_id: z.string().uuid().optional(),
});

export type CreateCommitteeInput = z.infer<typeof createCommitteeSchema>;
export type CreateCommitteeMeetingInput = z.infer<
  typeof createCommitteeMeetingSchema
>;
export type UpdateCommitteeMeetingInput = z.infer<
  typeof updateCommitteeMeetingSchema
>;
export type CreateCommitteeTrainingInput = z.infer<
  typeof createCommitteeTrainingSchema
>;
export type CreateCommitteeInspectionInput = z.infer<
  typeof createCommitteeInspectionSchema
>;
export type UpdateCommitteeInspectionInput = z.infer<
  typeof updateCommitteeInspectionSchema
>;
export type CreateCandidateInput = z.infer<typeof createCandidateSchema>;
export type CandidateStatusInput = z.infer<typeof candidateStatusSchema>;
export type ConformCommitteeInput = z.infer<typeof conformCommitteeSchema>;
export type UploadActInput = z.infer<typeof uploadActSchema>;
export type NotifyCommitteeInput = z.infer<typeof notifyCommitteeSchema>;
