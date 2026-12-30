import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { colombiaYear } from '../../../lib/dates.js';
import type {
  CreateMatrixInput,
  MatrixColumn,
  MatrixColumnType,
  MatrixRow,
  PreviewMatrixInput,
  UpdateMatrixInput,
} from './matrix-schemas.js';

export interface MatrixActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

type SourceKey = 'risks' | 'employees' | 'epp' | 'standards';

interface SourceField {
  key: string;
  label: string;
  type: MatrixColumnType;
  width: number;
  options?: string[];
}

interface SourceDefinition {
  key: SourceKey;
  label: string;
  description: string;
  fields: SourceField[];
}

interface MatrixSummaryRow {
  id: string;
  name: string;
  description: string | null;
  source_key: string | null;
  source_label: string | null;
  column_count: number;
  row_count: number;
  created_at: string;
  updated_at: string;
}

interface MatrixDetailRow extends MatrixSummaryRow {
  columns: MatrixColumn[];
  rows: MatrixRow[];
}

interface SourceRow {
  id?: string;
  code?: string;
  total_count: number;
  [key: string]: unknown;
}

const SOURCE_DEFINITIONS: SourceDefinition[] = [
  {
    key: 'risks',
    label: 'Matriz GTC 45',
    description:
      'Peligros, tareas, valoración y controles que ya existen en la matriz de riesgos.',
    fields: [
      { key: 'process', label: 'Proceso', type: 'text', width: 160 },
      { key: 'task', label: 'Tarea', type: 'textarea', width: 240 },
      { key: 'hazard', label: 'Peligro', type: 'text', width: 220 },
      { key: 'factor', label: 'Factor de riesgo', type: 'text', width: 160 },
      { key: 'probability', label: 'Probabilidad', type: 'number', width: 110 },
      { key: 'consequence', label: 'Consecuencia', type: 'number', width: 110 },
      { key: 'risk_score', label: 'Nivel de riesgo (P×C)', type: 'number', width: 140 },
      { key: 'risk_level', label: 'Nivel', type: 'text', width: 110 },
      { key: 'workers_exposed', label: 'Trabajadores expuestos', type: 'number', width: 130 },
      { key: 'existing_controls', label: 'Controles existentes', type: 'textarea', width: 260 },
      { key: 'controls_count', label: 'Controles registrados', type: 'number', width: 120 },
      { key: 'area', label: 'Área', type: 'text', width: 160 },
      { key: 'position', label: 'Cargo', type: 'text', width: 160 },
      { key: 'site', label: 'Sede', type: 'text', width: 140 },
      { key: 'evaluation_date', label: 'Fecha de evaluación', type: 'date', width: 140 },
      { key: 'review_date', label: 'Fecha de revisión', type: 'date', width: 140 },
      { key: 'status', label: 'Estado', type: 'text', width: 110 },
      { key: 'notes', label: 'Notas', type: 'textarea', width: 220 },
    ],
  },
  {
    key: 'employees',
    label: 'Colaboradores',
    description:
      'Trabajadores activos con documento, cargo, área y sede.',
    fields: [
      { key: 'full_name', label: 'Nombre completo', type: 'text', width: 220 },
      { key: 'document_number', label: 'Cédula', type: 'text', width: 130 },
      { key: 'position', label: 'Cargo', type: 'text', width: 180 },
      { key: 'area', label: 'Área', type: 'text', width: 160 },
      { key: 'site', label: 'Sede', type: 'text', width: 150 },
      { key: 'employment_status', label: 'Estado laboral', type: 'text', width: 130 },
      { key: 'hire_date', label: 'Fecha de ingreso', type: 'date', width: 140 },
    ],
  },
  {
    key: 'epp',
    label: 'EPP por cargo',
    description:
      'Elementos de protección asignados a cada cargo, cantidades y frecuencias de reposición.',
    fields: [
      { key: 'position', label: 'Cargo', type: 'text', width: 180 },
      { key: 'area', label: 'Área', type: 'text', width: 160 },
      { key: 'epp_code', label: 'Código EPP', type: 'text', width: 120 },
      { key: 'epp_name', label: 'Elemento de protección', type: 'text', width: 220 },
      { key: 'category', label: 'Categoría', type: 'text', width: 130 },
      { key: 'quantity', label: 'Cantidad', type: 'number', width: 100 },
      { key: 'replacement_frequency_days', label: 'Reposición (días)', type: 'number', width: 130 },
      { key: 'notes', label: 'Notas', type: 'textarea', width: 220 },
    ],
  },
  {
    key: 'standards',
    label: 'Estándares SST',
    description:
      'Los 60 estándares mínimos con estado de autoevaluación, responsable y vencimiento.',
    fields: [
      { key: 'code', label: 'Código', type: 'text', width: 90 },
      { key: 'title', label: 'Estándar', type: 'text', width: 280 },
      { key: 'group_name', label: 'Grupo', type: 'text', width: 180 },
      { key: 'cycle', label: 'Ciclo', type: 'text', width: 120 },
      { key: 'weight', label: 'Peso', type: 'number', width: 90 },
      { key: 'status', label: 'Estado', type: 'text', width: 120 },
      { key: 'responsible', label: 'Responsable', type: 'text', width: 180 },
      { key: 'due_date', label: 'Fecha compromiso', type: 'date', width: 140 },
      { key: 'evidence', label: 'Evidencia', type: 'textarea', width: 240 },
      { key: 'notes', label: 'Notas', type: 'textarea', width: 220 },
    ],
  },
];

const DEFAULT_SELECTED: Record<SourceKey, string[]> = {
  risks: [
    'process',
    'task',
    'hazard',
    'probability',
    'consequence',
    'risk_score',
    'risk_level',
    'existing_controls',
  ],
  employees: ['full_name', 'document_number', 'position', 'area'],
  epp: [
    'position',
    'area',
    'epp_name',
    'category',
    'quantity',
    'replacement_frequency_days',
  ],
  standards: ['code', 'title', 'status', 'responsible', 'due_date'],
};

const COLUMN_COUNT = `jsonb_array_length(columns)::int AS column_count`;
const ROW_COUNT = `jsonb_array_length(rows)::int AS row_count`;
const SUMMARY_COLUMNS = `id, name, description, source_key, source_label,
  ${COLUMN_COUNT}, ${ROW_COUNT}, created_at::text, updated_at::text`;
const DETAIL_COLUMNS = `${SUMMARY_COLUMNS}, columns, rows`;

function currentYear(): number {
  return colombiaYear();
}

function sourceDefinition(key: SourceKey): SourceDefinition {
  const definition = SOURCE_DEFINITIONS.find((source) => source.key === key);
  if (!definition) {
    throw new AppError('bad_request', 'La fuente de datos no existe', 400);
  }
  return definition;
}

function searchPattern(search?: string): string | null {
  const term = search?.trim();
  return term ? `%${term}%` : null;
}

function columnFromField(field: SourceField): MatrixColumn {
  return {
    key: field.key,
    label: field.label,
    type: field.type,
    width: field.width,
    ...(field.options ? { options: field.options } : {}),
  };
}

function normalizeRows(rows: MatrixRow[]): MatrixRow[] {
  return rows.map((row) => ({
    id: row.id ?? randomUUID(),
    cells: row.cells ?? {},
    source_ref: row.source_ref ?? null,
    attachment: row.attachment ?? null,
  }));
}

function mapRow(record: SourceRow, fields: SourceField[]): MatrixRow {
  const cells: MatrixRow['cells'] = {};
  for (const field of fields) {
    const value = record[field.key];
    if (value === null || value === undefined) {
      cells[field.key] = null;
    } else if (
      field.type === 'number' ||
      field.type === 'currency' ||
      field.type === 'percent'
    ) {
      const numeric = Number(value);
      cells[field.key] = Number.isFinite(numeric) ? numeric : null;
    } else {
      cells[field.key] = String(value);
    }
  }
  return {
    id: randomUUID(),
    source_ref: record.id ?? record.code ?? null,
    cells,
  };
}

async function loadMatrixRow(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<MatrixDetailRow | null> {
  const result = await client.query<MatrixDetailRow>(
    `SELECT ${DETAIL_COLUMNS}
       FROM sst.custom_matrices
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [id, tenantId],
  );
  return result.rows[0] ?? null;
}

function normalizeDetail(row: MatrixDetailRow) {
  return {
    ...row,
    columns: Array.isArray(row.columns) ? row.columns : [],
    rows: normalizeRows(Array.isArray(row.rows) ? row.rows : []),
  };
}

async function queryRisks(
  client: PoolClient,
  tenantId: string,
  fields: SourceField[],
  search: string | null,
  limit: number,
): Promise<{ rows: MatrixRow[]; total: number }> {
  const result = await client.query<SourceRow>(
    `SELECT r.id, r.process, r.task, h.name AS hazard, h.factor::text AS factor,
            r.probability, r.consequence, r.risk_score,
            r.risk_level::text AS risk_level, r.workers_exposed,
            r.existing_controls, r.evaluation_date::text AS evaluation_date,
            r.review_date::text AS review_date, r.status, r.notes,
            a.name AS area, p.name AS position, s.name AS site,
            (SELECT count(*)::int FROM sst.risk_controls c
              WHERE c.risk_assessment_id = r.id) AS controls_count,
            count(*) OVER()::int AS total_count
       FROM sst.risk_assessments r
       JOIN sst.hazard_catalog h ON h.id = r.hazard_id
       LEFT JOIN core.areas a ON a.id = r.area_id
       LEFT JOIN core.positions p ON p.id = r.position_id
       LEFT JOIN core.sites s ON s.id = r.site_id
      WHERE r.tenant_id = $1 AND r.deleted_at IS NULL
        AND ($2::text IS NULL
          OR r.task ILIKE $2
          OR coalesce(r.process, '') ILIKE $2
          OR h.name ILIKE $2
          OR coalesce(a.name, '') ILIKE $2
          OR coalesce(p.name, '') ILIKE $2)
      ORDER BY r.created_at DESC
      LIMIT $3`,
    [tenantId, search, limit],
  );
  return {
    rows: result.rows.map((row) => mapRow(row, fields)),
    total: result.rows[0]?.total_count ?? 0,
  };
}

async function queryEmployees(
  client: PoolClient,
  tenantId: string,
  fields: SourceField[],
  search: string | null,
  limit: number,
): Promise<{ rows: MatrixRow[]; total: number }> {
  const result = await client.query<SourceRow>(
    `SELECT e.id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS full_name,
            e.document_number, e.employment_status::text AS employment_status,
            e.hire_date::text AS hire_date,
            p.name AS position, a.name AS area, s.name AS site,
            count(*) OVER()::int AS total_count
       FROM hr.employees e
       LEFT JOIN core.positions p ON p.id = e.position_id
       LEFT JOIN core.areas a ON a.id = e.area_id
       LEFT JOIN core.sites s ON s.id = e.site_id
      WHERE e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND e.employment_status NOT IN ('terminated', 'inactive')
        AND ($2::text IS NULL
          OR (e.first_name || ' ' || coalesce(e.last_name, '') || ' ' ||
              e.document_number) ILIKE $2
          OR coalesce(p.name, '') ILIKE $2
          OR coalesce(a.name, '') ILIKE $2)
      ORDER BY e.first_name, e.last_name
      LIMIT $3`,
    [tenantId, search, limit],
  );
  return {
    rows: result.rows.map((row) => mapRow(row, fields)),
    total: result.rows[0]?.total_count ?? 0,
  };
}

async function queryEpp(
  client: PoolClient,
  tenantId: string,
  fields: SourceField[],
  search: string | null,
  limit: number,
): Promise<{ rows: MatrixRow[]; total: number }> {
  const result = await client.query<SourceRow>(
    `SELECT m.id, p.name AS position, a.name AS area,
            e.code AS epp_code, e.name AS epp_name,
            e.category::text AS category, m.quantity,
            m.replacement_frequency_days, m.notes,
            count(*) OVER()::int AS total_count
       FROM sst.epp_position_matrix m
       JOIN core.positions p ON p.id = m.position_id
       LEFT JOIN core.areas a ON a.id = m.area_id
       JOIN sst.epp_catalog e ON e.id = m.epp_id
      WHERE m.tenant_id = $1
        AND ($2::text IS NULL
          OR p.name ILIKE $2
          OR coalesce(a.name, '') ILIKE $2
          OR e.code ILIKE $2
          OR e.name ILIKE $2)
      ORDER BY p.name, e.name
      LIMIT $3`,
    [tenantId, search, limit],
  );
  return {
    rows: result.rows.map((row) => mapRow(row, fields)),
    total: result.rows[0]?.total_count ?? 0,
  };
}

async function queryStandards(
  client: PoolClient,
  tenantId: string,
  fields: SourceField[],
  search: string | null,
  limit: number,
  year: number,
): Promise<{ rows: MatrixRow[]; total: number }> {
  const result = await client.query<SourceRow>(
    `SELECT sc.code, sc.title, sc.group_name, sc.cycle::text AS cycle,
            sc.weight::text AS weight,
            coalesce(i.status::text, 'pending') AS status,
            i.responsible, i.due_date::text AS due_date,
            i.evidence, i.notes,
            count(*) OVER()::int AS total_count
       FROM sst.tenant_standards ts
       JOIN sst.standards_catalog sc ON sc.id = ts.standard_id
       LEFT JOIN sst.self_assessments sa
         ON sa.tenant_id = ts.tenant_id AND sa.year = $2
       LEFT JOIN sst.self_assessment_items i
         ON i.assessment_id = sa.id AND i.standard_id = sc.id
      WHERE ts.tenant_id = $1
        AND ts.is_applicable
        AND sc.deleted_at IS NULL
        AND ($3::text IS NULL
          OR sc.code ILIKE $3
          OR sc.title ILIKE $3
          OR coalesce(sc.group_name, '') ILIKE $3
          OR coalesce(i.responsible, '') ILIKE $3)
      ORDER BY sc.sort_order
      LIMIT $4`,
    [tenantId, year, search, limit],
  );
  return {
    rows: result.rows.map((row) => mapRow(row, fields)),
    total: result.rows[0]?.total_count ?? 0,
  };
}

export async function listMatrixSources(
  pool: Pool,
  actor: MatrixActor,
  year = currentYear(),
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const counts = await client.query<{
        risks: number;
        employees: number;
        epp: number;
        standards: number;
      }>(
        `SELECT
           (SELECT count(*)::int FROM sst.risk_assessments
             WHERE tenant_id = $1 AND deleted_at IS NULL) AS risks,
           (SELECT count(*)::int FROM hr.employees
             WHERE tenant_id = $1 AND deleted_at IS NULL
               AND employment_status NOT IN ('terminated', 'inactive')) AS employees,
           (SELECT count(*)::int FROM sst.epp_position_matrix
             WHERE tenant_id = $1) AS epp,
           (SELECT count(*)::int FROM sst.tenant_standards ts
              JOIN sst.standards_catalog sc ON sc.id = ts.standard_id
             WHERE ts.tenant_id = $1 AND ts.is_applicable
               AND sc.deleted_at IS NULL) AS standards`,
        [actor.tenantId],
      );
      const row = counts.rows[0] ?? {
        risks: 0,
        employees: 0,
        epp: 0,
        standards: 0,
      };
      return {
        year,
        sources: SOURCE_DEFINITIONS.map((source) => ({
          key: source.key,
          label: source.label,
          description: source.description,
          count: row[source.key],
          fields: source.fields.map((field) => ({
            ...field,
            default_selected: DEFAULT_SELECTED[source.key].includes(field.key),
          })),
        })),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function previewMatrixSource(
  pool: Pool,
  actor: MatrixActor,
  input: PreviewMatrixInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const source = sourceDefinition(input.source_key);
      const requested = new Set(input.fields);
      const fields = source.fields.filter((field) => requested.has(field.key));
      if (fields.length === 0) {
        throw new AppError(
          'bad_request',
          'Selecciona al menos una columna de la fuente',
          400,
        );
      }
      const limit = input.limit ?? 500;
      const search = searchPattern(input.search);
      const year = input.year ?? currentYear();
      let loaded: { rows: MatrixRow[]; total: number };
      if (source.key === 'risks') {
        loaded = await queryRisks(
          client,
          actor.tenantId,
          fields,
          search,
          limit,
        );
      } else if (source.key === 'employees') {
        loaded = await queryEmployees(
          client,
          actor.tenantId,
          fields,
          search,
          limit,
        );
      } else if (source.key === 'epp') {
        loaded = await queryEpp(
          client,
          actor.tenantId,
          fields,
          search,
          limit,
        );
      } else {
        loaded = await queryStandards(
          client,
          actor.tenantId,
          fields,
          search,
          limit,
          year,
        );
      }
      return {
        source_key: source.key,
        source_label: source.label,
        columns: fields.map(columnFromField),
        rows: loaded.rows,
        total: loaded.total,
        truncated: loaded.total > loaded.rows.length,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listCustomMatrices(pool: Pool, actor: MatrixActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<MatrixSummaryRow>(
        `SELECT ${SUMMARY_COLUMNS}
           FROM sst.custom_matrices
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY updated_at DESC`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getCustomMatrix(
  pool: Pool,
  actor: MatrixActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const row = await loadMatrixRow(client, actor.tenantId, id);
      if (!row) {
        throw new AppError('not_found', 'Matriz no encontrada', 404);
      }
      return normalizeDetail(row);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCustomMatrix(
  pool: Pool,
  actor: MatrixActor,
  input: CreateMatrixInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const rows = normalizeRows(input.rows);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.custom_matrices (
           tenant_id, name, description, source_key, source_label,
           columns, rows, created_by, updated_by
         )
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $8)
         RETURNING id`,
        [
          actor.tenantId,
          input.name,
          input.description?.trim() || null,
          input.source_key || null,
          input.source_label || null,
          JSON.stringify(input.columns),
          JSON.stringify(rows),
          actor.userId,
        ],
      );
      const id = result.rows[0]?.id;
      if (!id) {
        throw new AppError('internal_error', 'No se pudo crear la matriz', 500);
      }
      const created = await loadMatrixRow(client, actor.tenantId, id);
      return normalizeDetail(created!);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCustomMatrix(
  pool: Pool,
  actor: MatrixActor,
  id: string,
  input: UpdateMatrixInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const existing = await loadMatrixRow(client, actor.tenantId, id);
      if (!existing) {
        throw new AppError('not_found', 'Matriz no encontrada', 404);
      }
      const sets: string[] = ['updated_by = $3'];
      const values: unknown[] = [id, actor.tenantId, actor.userId];
      if (input.name !== undefined) {
        values.push(input.name);
        sets.push(`name = $${values.length}`);
      }
      if (input.description !== undefined) {
        values.push(input.description?.trim() || null);
        sets.push(`description = $${values.length}`);
      }
      if (input.columns !== undefined) {
        values.push(JSON.stringify(input.columns));
        sets.push(`columns = $${values.length}::jsonb`);
      }
      if (input.rows !== undefined) {
        values.push(JSON.stringify(normalizeRows(input.rows)));
        sets.push(`rows = $${values.length}::jsonb`);
      }
      await client.query(
        `UPDATE sst.custom_matrices
            SET ${sets.join(', ')}
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        values,
      );
      const updated = await loadMatrixRow(client, actor.tenantId, id);
      if (!updated) {
        throw new AppError('not_found', 'Matriz no encontrada', 404);
      }
      return normalizeDetail(updated);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteCustomMatrix(
  pool: Pool,
  actor: MatrixActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{ id: string }>(
        `UPDATE sst.custom_matrices
            SET deleted_at = now(), updated_by = $3
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          RETURNING id`,
        [id, actor.tenantId, actor.userId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Matriz no encontrada', 404);
      }
      return { id, deleted: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
