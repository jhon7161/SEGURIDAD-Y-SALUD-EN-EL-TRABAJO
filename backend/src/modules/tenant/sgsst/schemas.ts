import { z } from 'zod';

export const sgsstComponentParamsSchema = z.object({
  code: z.string().trim().min(1).max(10),
});

export const sgsstRecordParamsSchema = z.object({
  id: z.string().uuid(),
});

export const sgsstRecordQuerySchema = z.object({
  component: z.string().trim().min(1).max(10),
  section: z.string().trim().max(80).optional(),
  search: z.string().trim().max(160).optional(),
  status: z.string().trim().max(40).optional(),
});

export const createSgsstRecordSchema = z.object({
  component_code: z.string().trim().min(1).max(10),
  section_code: z.string().trim().min(1).max(80),
  title: z.string().trim().min(2).max(240),
  status: z.string().trim().min(1).max(40).default('Pendiente'),
  data: z.record(z.string(), z.unknown()).default({}),
  source_type: z.string().trim().max(60).nullable().optional(),
  source_id: z.string().trim().max(200).nullable().optional(),
});

export const updateSgsstRecordSchema = createSgsstRecordSchema
  .omit({ component_code: true, source_type: true, source_id: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'EnvÃ­a al menos un campo',
  });

export type SgsstRecordQuery = z.infer<typeof sgsstRecordQuerySchema>;
export type CreateSgsstRecordInput = z.infer<
  typeof createSgsstRecordSchema
>;
export type UpdateSgsstRecordInput = z.infer<
  typeof updateSgsstRecordSchema
>;

export const sgsstCatalogParamsSchema = z.object({
  code: z.string().trim().min(1).max(20),
});

export const sgsstCatalogItemParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createSgsstCatalogItemSchema = z.object({
  item_code: z.string().trim().min(1).max(80),
  label: z.string().trim().min(2).max(200),
  parent_code: z.string().trim().max(80).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  sort_order: z.coerce.number().int().min(0).max(9999).optional(),
  is_active: z.boolean().optional(),
});

export const updateSgsstCatalogItemSchema = createSgsstCatalogItemSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Envía al menos un campo',
  });

export const updateSgsstComponentSettingSchema = z.object({
  is_active: z.boolean(),
});
