import { z } from 'zod';

const dateQuerySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD');

export const recruitmentMetricsQuerySchema = z
  .object({
    from: dateQuerySchema.optional(),
    to: dateQuerySchema.optional(),
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes debe tener formato AAAA-MM')
      .optional(),
  })
  .refine(
    (value) => !value.from || !value.to || value.from <= value.to,
    'La fecha inicial no puede ser posterior a la final',
  );

export type RecruitmentMetricsQuery = z.infer<
  typeof recruitmentMetricsQuerySchema
>;
