import { z } from 'zod';

export const matrixColumnTypeSchema = z.enum([
  'text',
  'textarea',
  'number',
  'currency',
  'percent',
  'date',
  'select',
  'checkbox',
  'formula',
]);

export type MatrixColumnType = z.infer<typeof matrixColumnTypeSchema>;

const columnKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(
    /^[A-Za-z][A-Za-z0-9_]{0,79}$/,
    'La clave de la columna solo admite letras, números y guion bajo',
  );

export const matrixColumnSchema = z
  .object({
    key: columnKeySchema,
    label: z.string().trim().min(1).max(140),
    type: matrixColumnTypeSchema,
    width: z.coerce.number().int().min(60).max(700).optional(),
    options: z
      .array(z.string().trim().min(1).max(140))
      .max(100)
      .optional(),
    formula: z.string().trim().max(600).optional().nullable(),
    required: z.boolean().optional(),
  })
  .superRefine((column, ctx) => {
    if (column.type === 'select' && (!column.options || column.options.length === 0)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Las columnas de lista necesitan al menos una opción',
        path: ['options'],
      });
    }
    if (column.type === 'formula' && !column.formula?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'Las columnas de fórmula necesitan una expresión',
        path: ['formula'],
      });
    }
  });

export type MatrixColumn = z.infer<typeof matrixColumnSchema>;

const cellValueSchema = z.union([
  z.string().max(20000),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);

export const matrixAttachmentSchema = z.object({
  path: z.string().trim().min(1).max(600),
  name: z.string().trim().min(1).max(255),
  uploaded_at: z.string().trim().max(40).optional().nullable(),
});

export const matrixRowSchema = z.object({
  id: z.string().uuid().optional(),
  cells: z.record(z.string(), cellValueSchema).default({}),
  source_ref: z.string().trim().max(200).nullable().optional(),
  attachment: matrixAttachmentSchema.nullable().optional(),
});

export type MatrixRow = z.infer<typeof matrixRowSchema>;

function validateMatrixStructure(
  value: {
    columns: MatrixColumn[];
    rows: MatrixRow[];
  },
  ctx: z.RefinementCtx,
) {
  const keys = new Set<string>();
  for (const column of value.columns) {
    if (keys.has(column.key)) {
      ctx.addIssue({
        code: 'custom',
        message: `La columna ${column.key} está repetida`,
        path: ['columns'],
      });
    }
    keys.add(column.key);
  }

  for (const row of value.rows) {
    for (const key of Object.keys(row.cells)) {
      if (!keys.has(key)) {
        ctx.addIssue({
          code: 'custom',
          message: `La fila contiene una columna desconocida: ${key}`,
          path: ['rows'],
        });
      }
    }
  }
}

export const createMatrixSchema = z
  .object({
    name: z.string().trim().min(3).max(160),
    description: z.string().trim().max(4000).nullable().optional(),
    source_key: z.string().trim().max(80).nullable().optional(),
    source_label: z.string().trim().max(160).nullable().optional(),
    columns: z.array(matrixColumnSchema).min(1).max(40),
    rows: z.array(matrixRowSchema).max(2000),
  })
  .superRefine(validateMatrixStructure);

export const updateMatrixSchema = z
  .object({
    name: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    columns: z.array(matrixColumnSchema).min(1).max(40).optional(),
    rows: z.array(matrixRowSchema).max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.name && value.columns === undefined && value.rows === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'No hay cambios para guardar',
        path: ['name'],
      });
    }
    if (value.columns && value.rows) {
      validateMatrixStructure(
        { columns: value.columns, rows: value.rows },
        ctx,
      );
    }
  });

export type CreateMatrixInput = z.infer<typeof createMatrixSchema>;
export type UpdateMatrixInput = z.infer<typeof updateMatrixSchema>;

export const matrixParamsSchema = z.object({
  id: z.string().uuid(),
});

export const matrixSourceKeySchema = z.enum([
  'risks',
  'employees',
  'epp',
  'standards',
]);

export const previewMatrixSchema = z.object({
  source_key: matrixSourceKeySchema,
  fields: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
  search: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export type PreviewMatrixInput = z.infer<typeof previewMatrixSchema>;

export const matrixSourcesQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});
