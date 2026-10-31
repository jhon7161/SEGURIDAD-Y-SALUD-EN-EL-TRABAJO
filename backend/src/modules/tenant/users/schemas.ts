import { z } from 'zod';

export const tenantUserParamsSchema = z.object({
  id: z.string().uuid(),
});

const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72);

export const createTenantUserSchema = z.object({
  email: z.string().trim().email('Correo inválido').max(255),
  full_name: z.string().trim().min(2, 'El nombre es obligatorio').max(200),
  password: passwordSchema,
  role_id: z.string().uuid(),
  site_id: z.string().uuid().nullable().optional(),
  employee_id: z.string().uuid().nullable().optional(),
});

export type CreateTenantUserInput = z.infer<typeof createTenantUserSchema>;

export const tenantUserPasswordSchema = z.object({
  password: passwordSchema,
});

export type TenantUserPasswordInput = z.infer<typeof tenantUserPasswordSchema>;
