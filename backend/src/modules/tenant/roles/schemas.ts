import { z } from 'zod';

export const roleScopeSchema = z.enum(['tenant', 'site']);

export const roleParamsSchema = z.object({
  id: z.string().uuid(),
});

export const permissionCodeSchema = z.string().trim().min(1).max(100);

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'El código debe tener al menos 2 caracteres')
    .max(60)
    .regex(
      /^[a-z0-9_]+$/,
      'Solo minúsculas, números y guiones bajos (sin espacios ni acentos)',
    ),
  name: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
  description: z.string().trim().max(400).optional(),
  scope: roleScopeSchema,
  is_read_only: z.boolean().optional(),
  permission_codes: z.array(permissionCodeSchema).default([]),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(400).nullable().optional(),
    scope: roleScopeSchema.optional(),
    is_read_only: z.boolean().optional(),
    permission_codes: z.array(permissionCodeSchema).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
