import { z } from 'zod';

export const interviewTypeSchema = z.enum([
  'entrevista',
  'tecnica',
  'psicologica',
  'panel',
  'visita',
  'prueba',
  'otra',
]);

export const interviewPlatformSchema = z.enum([
  'google_meet',
  'zoom',
  'teams',
  'whatsapp',
  'telefono',
  'presencial',
  'otra',
]);

export const interviewStatusSchema = z.enum([
  'scheduled',
  'completed',
  'canceled',
  'no_show',
]);

export const interviewRecommendationSchema = z.enum(['advance', 'hold', 'reject']);

const dateTimeSchema = z
  .string()
  .trim()
  .min(10)
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'La fecha y hora no es válida',
  });

const meetingUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((value) => !value || /^https?:\/\//i.test(value), {
    message: 'El enlace debe iniciar con http:// o https://',
  })
  .nullable()
  .optional();

const interviewFields = {
  interview_type: interviewTypeSchema.optional(),
  platform: interviewPlatformSchema,
  meeting_url: meetingUrlSchema,
  meeting_code: z.string().trim().max(120).nullable().optional(),
  meeting_password: z.string().trim().max(120).nullable().optional(),
  location: z.string().trim().max(300).nullable().optional(),
  scheduled_at: dateTimeSchema,
  duration_minutes: z.coerce.number().int().min(15).max(480).optional(),
  interviewer_user_id: z.string().uuid().nullable().optional(),
  interviewer_employee_id: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(3000).nullable().optional(),
};

function validateMeetingContext(
  value: {
    platform: string;
    meeting_url?: string | null;
    meeting_code?: string | null;
    location?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (value.platform === 'presencial' && !value.location?.trim()) {
    ctx.addIssue({
      code: 'custom',
      message: 'Indica la dirección o lugar de la entrevista presencial',
      path: ['location'],
    });
  }
  if (
    value.platform !== 'presencial' &&
    !value.meeting_url &&
    !value.meeting_code
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'Agrega el enlace o código de la reunión',
      path: ['meeting_url'],
    });
  }
}

export const createSelectionInterviewSchema = z
  .object({
    ...interviewFields,
    platform: interviewPlatformSchema,
    scheduled_at: dateTimeSchema,
    interview_type: interviewTypeSchema.optional().default('entrevista'),
    duration_minutes: z.coerce
      .number()
      .int()
      .min(15)
      .max(480)
      .optional()
      .default(45),
  })
  .superRefine(validateMeetingContext);

export const updateSelectionInterviewSchema = z
  .object({
    ...interviewFields,
    platform: interviewPlatformSchema.optional(),
    scheduled_at: dateTimeSchema.optional(),
    status: interviewStatusSchema.optional(),
    candidate_confirmed: z.boolean().optional(),
    score: z.coerce.number().min(0).max(100).nullable().optional(),
    recommendation: interviewRecommendationSchema.nullable().optional(),
    strengths: z.string().trim().max(3000).nullable().optional(),
    concerns: z.string().trim().max(3000).nullable().optional(),
    feedback: z.string().trim().max(5000).nullable().optional(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const listSelectionInterviewsQuerySchema = z.object({
  application_id: z.string().uuid().optional(),
  status: interviewStatusSchema.optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  upcoming: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(120).optional(),
});

export const selectionInterviewParamsSchema = z.object({
  id: z.string().uuid(),
});

export const applicationInterviewsParamsSchema = z.object({
  applicationId: z.string().uuid(),
});

export type CreateSelectionInterviewInput = z.infer<
  typeof createSelectionInterviewSchema
>;
export type UpdateSelectionInterviewInput = z.infer<
  typeof updateSelectionInterviewSchema
>;
