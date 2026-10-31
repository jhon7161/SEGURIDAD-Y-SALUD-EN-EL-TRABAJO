import { z } from 'zod';

export const publicTenantParamsSchema = z.object({
  slug: z
    .string()
    .min(3)
    .max(63)
    .regex(
      /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/,
      'Slug de empresa inválido',
    ),
});

export const publicPageParamsSchema = z.object({
  slug: z.string().trim().min(1).max(80),
});
