import { z } from 'zod';

export const employeeRequestTypeSchema = z.enum([
  'incapacidad',
  'licencia',
  'permiso',
  'vacaciones',
  'soat',
  'calamidad',
  'otro',
]);

export const employeeRequestStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'canceled',
]);

export type EmployeeRequestType = z.infer<typeof employeeRequestTypeSchema>;
export type EmployeeRequestStatus = z.infer<
  typeof employeeRequestStatusSchema
>;

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD');

export const employeeRequestParamsSchema = z.object({
  id: z.string().uuid(),
});

export const notificationParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createEmployeeRequestSchema = z
  .object({
    employee_id: z.string().uuid().optional(),
    request_type: employeeRequestTypeSchema,
    subject: z.string().trim().max(180).optional(),
    description: z.string().trim().max(1500).optional(),
    start_date: dateSchema,
    end_date: dateSchema.optional().nullable(),
    document_path: z.string().trim().min(1).max(600).optional().nullable(),
    document_name: z.string().trim().min(1).max(255).optional().nullable(),
    document_mime: z
      .enum(['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
      .optional()
      .nullable(),
    document_size: z
      .number()
      .int()
      .nonnegative()
      .max(10_485_760)
      .optional()
      .nullable(),
    incapacity_origin: z.enum(['eps', 'arl']).optional(),
  })
  .refine(
    (value) => !value.end_date || value.end_date >= value.start_date,
    {
      message: 'La fecha final no puede ser anterior a la fecha inicial',
      path: ['end_date'],
    },
  );

export type CreateEmployeeRequestInput = z.infer<
  typeof createEmployeeRequestSchema
>;

export const reviewEmployeeRequestSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  review_notes: z.string().trim().max(1500).optional(),
  incapacity_origin: z.enum(['eps', 'arl']).optional(),
  payment_rule: z
    .enum(['eps_66', 'eps_50', 'arl_100', 'license_100', 'license_unpaid'])
    .optional(),
});

export type ReviewEmployeeRequestInput = z.infer<
  typeof reviewEmployeeRequestSchema
>;

const requestTypesQuerySchema = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;
    const items = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return items.length > 0 ? items : undefined;
  },
  z.array(employeeRequestTypeSchema).min(1).max(7).optional(),
);

export const listEmployeeRequestsQuerySchema = z.object({
  status: employeeRequestStatusSchema.optional(),
  request_type: employeeRequestTypeSchema.optional(),
  request_types: requestTypesQuerySchema,
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Usa el formato AAAA-MM')
    .optional(),
});

export type ListEmployeeRequestsQuery = z.infer<
  typeof listEmployeeRequestsQuerySchema
>;

export const listNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;
