import { z } from 'zod';

export const policyQuerySchema = z.object({
  standard_code: z
    .string()
    .trim()
    .regex(/^\d+\.\d+\.\d+$/)
    .default('2.1.1'),
});

export const acknowledgePolicySchema = z.object({
  standard_code: z
    .string()
    .trim()
    .regex(/^\d+\.\d+\.\d+$/)
    .default('2.1.1'),
});
