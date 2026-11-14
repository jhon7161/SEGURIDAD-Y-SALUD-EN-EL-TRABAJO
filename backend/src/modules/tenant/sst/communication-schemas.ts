import { z } from 'zod';

export const communicationChannelKindSchema = z.enum([
  'email',
  'whatsapp',
  'phone',
  'internal',
  'other',
]);

export const communicationChannelSchema = z.object({
  kind: communicationChannelKindSchema,
  label: z.string().trim().min(2).max(120),
  value: z.string().trim().min(2).max(300),
  description: z.string().trim().max(1000).optional().nullable(),
  sort_order: z.number().int().min(0).max(999).optional(),
});

export const updateCommunicationChannelSchema = communicationChannelSchema
  .partial()
  .extend({ is_active: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const communicationReportSchema = z.object({
  channel_id: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(3000),
});

export const updateCommunicationReportSchema = z
  .object({
    status: z.enum(['open', 'in_progress', 'closed']).optional(),
    response: z.string().trim().max(3000).optional().nullable(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const communicationReportQuerySchema = z.object({
  status: z.enum(['open', 'in_progress', 'closed']).optional(),
});

export const communicationParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CommunicationChannelInput = z.infer<
  typeof communicationChannelSchema
>;
export type UpdateCommunicationChannelInput = z.infer<
  typeof updateCommunicationChannelSchema
>;
export type CommunicationReportInput = z.infer<
  typeof communicationReportSchema
>;
export type UpdateCommunicationReportInput = z.infer<
  typeof updateCommunicationReportSchema
>;
