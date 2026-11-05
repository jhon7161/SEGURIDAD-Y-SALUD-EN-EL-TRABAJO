import { z } from 'zod';

export const documentTypeSchema = z.enum([
  'CC',
  'CE',
  'NIT',
  'PASSPORT',
  'OTHER',
]);

export const employmentStatusSchema = z.enum([
  'active',
  'on_leave',
  'suspended',
  'terminated',
  'inactive',
]);

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD');

export const employeeParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createEmployeeSchema = z.object({
  site_id: z.string().uuid(),
  first_name: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
  last_name: z.string().trim().max(120).optional(),
  document_type: documentTypeSchema,
  document_number: z.string().trim().min(3, 'El documento es obligatorio').max(40),
  email: z.string().trim().email('Correo inválido').max(255).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  hire_date: dateSchema.optional().nullable(),
  area_id: z.string().uuid().optional().nullable(),
  position_id: z.string().uuid().optional().nullable(),
  job_profile_id: z.string().uuid().optional().nullable(),
  coordinator_employee_id: z.string().uuid().optional().nullable(),
  employment_status: employmentStatusSchema.default('active'),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = z
  .object({
    site_id: z.string().uuid().optional(),
    first_name: z.string().trim().min(2).max(120).optional(),
    last_name: z.string().trim().max(120).nullable().optional(),
    document_type: documentTypeSchema.optional(),
    document_number: z.string().trim().min(3).max(40).optional(),
    email: z.string().trim().email('Correo inválido').max(255).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    hire_date: dateSchema.nullable().optional(),
    area_id: z.string().uuid().nullable().optional(),
    position_id: z.string().uuid().nullable().optional(),
    job_profile_id: z.string().uuid().nullable().optional(),
    coordinator_employee_id: z.string().uuid().nullable().optional(),
    employment_status: employmentStatusSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar',
  });

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const employeePhotoSchema = z.object({
  storage_path: z.string().trim().min(1).max(600),
  file_name: z.string().trim().min(1).max(255),
});

export type EmployeePhotoInput = z.infer<typeof employeePhotoSchema>;

export const employeePasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(72),
});

export type EmployeePasswordInput = z.infer<typeof employeePasswordSchema>;

export const listEmployeesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  site_id: z.string().uuid().optional(),
});

export const teamEmployeesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  area_id: z.string().uuid().optional(),
});

export const employeeMonthlyHistoryQuerySchema = z.object({
  months: z
    .string()
    .trim()
    .regex(
      /^\d{4}-\d{2}(,\d{4}-\d{2}){0,11}$/,
      'Usa hasta 12 meses en formato AAAA-MM separados por coma',
    ),
});

export const terminateEmployeeSchema = z.object({
  termination_date: dateSchema,
  termination_reason: z.string().trim().min(3).max(500),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export type TerminateEmployeeInput = z.infer<
  typeof terminateEmployeeSchema
>;

const contractTypeSchema = z.enum([
  'indefinido',
  'fijo',
  'obra_labor',
  'aprendizaje',
  'prestacion_servicios',
  'practicante',
]);

export const rehireEmployeeSchema = z
  .object({
    site_id: z.string().uuid(),
    area_id: z.string().uuid().nullable().optional(),
    position_id: z.string().uuid(),
    job_profile_id: z.string().uuid().nullable().optional(),
    coordinator_employee_id: z.string().uuid().nullable().optional(),
    contract_type: contractTypeSchema,
    contract_number: z.string().trim().max(80).optional().nullable(),
    start_date: dateSchema,
    end_date: dateSchema.nullable().optional(),
    salary: z.number().nonnegative().optional().nullable(),
    contract_file_path: z
      .string()
      .trim()
      .min(1, 'Sube el PDF del contrato firmado'),
    contract_file_name: z.string().trim().max(255).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
  })
  .refine(
    (value) => !value.end_date || value.end_date >= value.start_date,
    {
      message: 'La fecha de fin no puede ser anterior a la fecha de inicio',
      path: ['end_date'],
    },
  );

export type RehireEmployeeInput = z.infer<typeof rehireEmployeeSchema>;

export const registerEmployeeDocumentSchema = z.object({
  requirement_id: z.string().uuid(),
  file_name: z.string().trim().min(1).max(255),
  storage_path: z.string().trim().min(1).max(600),
  mime_type: z.enum([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
  ]),
  size_bytes: z.number().int().nonnegative().max(10_485_760),
  issued_at: dateSchema.optional().nullable(),
});

export type RegisterEmployeeDocumentInput = z.infer<
  typeof registerEmployeeDocumentSchema
>;
