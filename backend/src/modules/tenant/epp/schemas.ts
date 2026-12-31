import { z } from 'zod';
import { colombiaToday } from '../../../lib/dates.js';

export const eppCategorySchema = z.enum([
  'cabeza',
  'visual',
  'auditivo',
  'respiratorio',
  'manos',
  'pies',
  'cuerpo',
  'alturas',
  'electrico',
  'radiacion',
  'otro',
]);

export const inspectionTypeSchema = z.enum([
  'visual',
  'funcional',
  'radiologica',
  'electrica',
  'calibracion',
]);

export const inspectionResultSchema = z.enum([
  'aprobado',
  'aprobado_con_observaciones',
  'rechazado',
]);

export const purchaseStatusSchema = z.enum([
  'solicitado',
  'cotizado',
  'aprobado',
  'comprado',
  'en_bodega',
  'cancelado',
]);

export const eppCatalogSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(160),
  category: eppCategorySchema,
  unit: z.string().trim().max(40).optional().default('unidad'),
  is_special: z.boolean().optional().default(false),
  is_returnable: z.boolean().optional().default(false),
  requires_serial: z.boolean().optional().default(false),
  requires_inspection: z.boolean().optional().default(false),
  inspection_frequency_days: z.coerce.number().int().min(1).max(3650).optional().nullable(),
  useful_life_days: z.coerce.number().int().min(1).max(3650).optional().nullable(),
  min_stock: z.coerce.number().int().min(0).optional().default(0),
  reorder_point: z.coerce.number().int().min(0).optional().default(0),
  reference_unit_cost: z.coerce.number().min(0).optional().default(0),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const eppCatalogUpdateSchema = eppCatalogSchema.partial();

export const eppCatalogReturnableSchema = z.object({
  is_returnable: z.boolean(),
});

export const eppMatrixSchema = z.object({
  position_id: z.string().uuid(),
  area_id: z.string().uuid().optional().nullable(),
  epp_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(100).optional().default(1),
  is_required: z.boolean().optional().default(true),
  replacement_frequency_days: z.coerce.number().int().min(1).max(3650).optional().nullable(),
  risk_assessment_id: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const inventoryAdjustSchema = z.object({
  site_id: z.string().uuid(),
  epp_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(-100000).max(100000).refine((value) => value !== 0, {
    message: 'La cantidad no puede ser cero',
  }),
  unit_cost: z.coerce.number().min(0).optional().default(0),
  movement_type: z.enum(['entrada', 'ajuste', 'devolucion']).optional().default('entrada'),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const specialItemSchema = z.object({
  epp_id: z.string().uuid(),
  site_id: z.string().uuid(),
  serial_number: z.string().trim().min(1).max(120),
  asset_tag: z.string().trim().max(120).optional().nullable(),
  manufacture_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  expiration_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  inspection_frequency_days: z.coerce.number().int().min(1).max(3650),
  next_inspection_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  certificate_path: z.string().trim().max(600).optional().nullable(),
  photo_path: z.string().trim().max(600).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const specialItemUpdateSchema = z.object({
  state: z.enum(['operativo', 'en_inspeccion', 'retirado', 'vencido']).optional(),
  assigned_employee_id: z.string().uuid().nullable().optional(),
  serial_number: z.string().trim().min(1).max(120).optional(),
  asset_tag: z.string().trim().max(120).nullable().optional(),
  manufacture_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  expiration_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  inspection_frequency_days: z.coerce.number().int().min(1).max(3650).optional(),
  next_inspection_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  certificate_path: z.string().trim().max(600).nullable().optional(),
  photo_path: z.string().trim().max(600).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const inspectionSchema = z.object({
  inspection_type: inspectionTypeSchema,
  inspected_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  inspector_name: z.string().trim().min(2).max(160),
  result: inspectionResultSchema,
  findings: z.string().trim().max(3000).optional().nullable(),
  next_inspection_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  evidence_path: z.string().trim().max(600).optional().nullable(),
  certificate_number: z.string().trim().max(120).optional().nullable(),
});

export const purchaseRequestSchema = z.object({
  site_id: z.string().uuid().optional().nullable(),
  budget_id: z.string().uuid().optional().nullable(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  supplier: z.string().trim().max(160).optional().nullable(),
  quote_number: z.string().trim().max(80).optional().nullable(),
  expected_delivery: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
  items: z
    .array(
      z.object({
        epp_id: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(100000),
        unit_cost: z.coerce.number().min(0).default(0),
      }),
    )
    .min(1)
    .max(100),
});

export const purchaseStatusUpdateSchema = z.object({
  status: purchaseStatusSchema,
  site_id: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export const budgetSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  projected_amount: z.coerce.number().min(0),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export const biometricIdentifySchema = z
  .object({
    employee_id: z.string().uuid().optional(),
    document_number: z.string().trim().min(3).max(40).optional(),
    device_id: z.string().trim().min(1).max(160),
    device_model: z.string().trim().max(160).optional().nullable(),
    app_version: z.string().trim().max(40).optional().nullable(),
    provider: z.literal('mock').optional().default('mock'),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((value) => Boolean(value.employee_id || value.document_number), {
    message: 'Debes indicar el colaborador o el documento',
    path: ['employee_id'],
  });

export const eppDeliveryReasonSchema = z.enum([
  'ingreso',
  'dotacion',
  'reposicion',
  'cambio',
  'vencimiento',
  'otro',
]);

export type EppDeliveryReason = z.infer<typeof eppDeliveryReasonSchema>;

export const deliveryItemSchema = z.object({
  epp_id: z.string().uuid(),
  special_item_id: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(1000).default(1),
});

export const workerAcceptanceSchema = z
  .object({
    method: z.enum(['password', 'biometric']),
    identifier: z.string().trim().min(1).max(160).optional(),
    password: z.string().min(1).max(200).optional(),
    biometric_verification_id: z.string().uuid().optional().nullable(),
  })
  .refine(
    (value) =>
      value.method !== 'password' ||
      (Boolean(value.identifier) && Boolean(value.password)),
    {
      message:
        'Para aceptar con contraseña indica el usuario o documento y la contraseña.',
      path: ['identifier'],
    },
  );

export const workerAcceptanceVerifySchema = z.object({
  employee_id: z.string().uuid(),
  identifier: z.string().trim().min(1).max(160),
  password: z.string().min(1).max(200),
});

export const deliverySchema = z.object({
  idempotency_key: z.string().trim().min(8).max(120),
  employee_id: z.string().uuid(),
  site_id: z.string().uuid(),
  area_id: z.string().uuid().optional().nullable(),
  position_id: z.string().uuid().optional().nullable(),
  acceptance_mode: z.enum(['immediate', 'remote']).default('immediate'),
  biometric_verification_id: z.string().uuid().optional().nullable(),
  worker_acceptance: workerAcceptanceSchema.optional(),
  device_id: z.string().trim().max(160).optional().nullable(),
  app_version: z.string().trim().max(40).optional().nullable(),
  emo_acknowledged: z.boolean().optional().default(false),
  notes: z.string().trim().max(3000).optional().nullable(),
  delivery_reason: eppDeliveryReasonSchema,
  items: z.array(deliveryItemSchema).min(1).max(100),
  checklist: z
    .array(
      z.object({
        item_code: z.string().trim().min(1).max(80),
        completed: z.boolean(),
      }),
    )
    .min(1)
    .max(30),
});

export const eppReturnSchema = z.object({
  employee_id: z.string().uuid(),
  returned_at: z.iso.date()
    .refine(day => day <= colombiaToday(), 'La fecha de devolución no puede ser futura.')
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  items: z
    .array(
      z.object({
        epp_id: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(1000),
        condition: z
          .enum(['bueno', 'regular', 'malo'])
          .optional()
          .default('bueno'),
        notes: z.string().trim().max(1000).nullable().optional(),
      }),
    )
    .min(1)
    .max(100),
});

export type EppReturnInput = z.infer<typeof eppReturnSchema>;

export const eppClearanceSchema = z.object({
  observations: z.string().trim().max(2000).nullable().optional(),
});

export type EppClearanceInput = z.infer<typeof eppClearanceSchema>;

export const eppOverviewQuerySchema = z.object({
  site_id: z.string().uuid().optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const deliveryQuerySchema = z.object({
  employee_id: z.string().uuid().optional(),
  site_id: z.string().uuid().optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  area_id: z.string().uuid().optional(),
  position_id: z.string().uuid().optional(),
  search: z.string().trim().max(160).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional().default(1),
  page_size: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const eppWorkerSearchSchema = z.object({
  search: z.string().trim().max(120).optional(),
});

export const eppParamsSchema = z.object({ id: z.string().uuid() });

export const employeeParamsSchema = z.object({
  employeeId: z.string().uuid(),
});

export type EppCatalogInput = z.infer<typeof eppCatalogSchema>;
export type EppMatrixInput = z.infer<typeof eppMatrixSchema>;
export type InventoryAdjustInput = z.infer<typeof inventoryAdjustSchema>;
export type SpecialItemInput = z.infer<typeof specialItemSchema>;
export type SpecialItemUpdateInput = z.infer<
  typeof specialItemUpdateSchema
>;
export type InspectionInput = z.infer<typeof inspectionSchema>;
export type PurchaseRequestInput = z.infer<typeof purchaseRequestSchema>;
export type BiometricIdentifyInput = z.infer<typeof biometricIdentifySchema>;
export type DeliveryInput = z.infer<typeof deliverySchema>;
export type WorkerAcceptanceVerifyInput = z.infer<
  typeof workerAcceptanceVerifySchema
>;
