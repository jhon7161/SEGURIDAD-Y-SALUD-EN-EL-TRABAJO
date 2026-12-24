import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateSgsstRecordInput,
  SgsstRecordQuery,
  UpdateSgsstRecordInput,
} from './schemas.js';

export interface SgsstActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface ComponentRow {
  code: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  kind: 'functional' | 'service';
  sort_order: number;
  sync_key: string | null;
  sections: Array<{ code: string; title: string }>;
  record_count: number;
  completed_count: number;
  pending_count: number;
  last_update: string | null;
}

interface RecordRow {
  id: string;
  component_code: string;
  section_code: string;
  title: string;
  status: string;
  data: Record<string, unknown>;
  source_type: string | null;
  source_id: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  updated_by_name: string | null;
}

const COMPONENT_SELECT = `
  SELECT c.code, c.title, c.description, c.category, c.icon, c.kind,
         c.sort_order, c.sync_key, c.sections,
         count(r.id)::int AS record_count,
         count(r.id) FILTER (WHERE r.status = 'Completado')::int AS completed_count,
         count(r.id) FILTER (
           WHERE r.status IN ('Pendiente', 'En proceso', 'Vencido')
         )::int AS pending_count,
         max(r.updated_at)::text AS last_update
    FROM sst.sg_components c
    LEFT JOIN sst.sg_records r
      ON r.component_code = c.code
     AND r.tenant_id = $1
     AND r.deleted_at IS NULL
    LEFT JOIN sst.sg_component_settings cs
      ON cs.component_code = c.code
     AND cs.tenant_id = $1
`;

const RECORD_SELECT = `
  SELECT r.id, r.component_code, r.section_code, r.title, r.status, r.data,
         r.source_type, r.source_id, r.created_at::text, r.updated_at::text,
         r.created_by, r.updated_by,
         coalesce(m.full_name, m.email::text) AS updated_by_name
    FROM sst.sg_records r
    LEFT JOIN core.memberships m
      ON m.user_id = r.updated_by
     AND m.tenant_id = r.tenant_id
     AND m.deleted_at IS NULL
`;

async function ctx(client: PoolClient, actor: SgsstActor): Promise<void> {
  await setTenantContext(
    client,
    actor.tenantId,
    actor.userId,
    actor.requestId,
  );
}

async function getComponentDefinition(
  client: PoolClient,
  code: string,
  tenantId: string | null = null,
): Promise<ComponentRow | null> {
  const result = await client.query<ComponentRow>(
    `${COMPONENT_SELECT}
      WHERE c.code = $2
        AND coalesce(cs.is_active, c.is_active)
      GROUP BY c.code`,
    [tenantId, code],
  );
  return result.rows[0] ?? null;
}

function assertSection(component: ComponentRow, sectionCode: string): void {
  if (!component.sections.some((section) => section.code === sectionCode)) {
    throw new AppError(
      'bad_request',
      'La sección no existe en el componente.',
      400,
    );
  }
}

async function getRecord(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<RecordRow> {
  const result = await client.query<RecordRow>(
    `${RECORD_SELECT}
      WHERE r.id = $1 AND r.tenant_id = $2 AND r.deleted_at IS NULL`,
    [id, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Registro no encontrado.', 404);
  }
  return row;
}

async function insertHistory(
  client: PoolClient,
  actor: SgsstActor,
  row: RecordRow,
  action: 'created' | 'updated' | 'deleted',
): Promise<void> {
  await client.query(
    `INSERT INTO sst.sg_record_history
       (record_id, tenant_id, component_code, section_code, title, status,
        data, action, changed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
    [
      row.id,
      actor.tenantId,
      row.component_code,
      row.section_code,
      row.title,
      row.status,
      JSON.stringify(row.data ?? {}),
      action,
      actor.userId,
    ],
  );
}

export async function listSgsstCatalog(
  pool: Pool,
  actor: SgsstActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<ComponentRow>(
        `${COMPONENT_SELECT}
          WHERE coalesce(cs.is_active, c.is_active)
          GROUP BY c.code
          ORDER BY c.kind, c.sort_order, c.code`,
        [actor.tenantId],
      );
      return {
        components: result.rows.filter((row) => row.kind === 'functional'),
        services: result.rows.filter((row) => row.kind === 'service'),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getSgsstComponent(
  pool: Pool,
  actor: SgsstActor,
  code: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const component = await getComponentDefinition(
        client,
        code,
        actor.tenantId,
      );
      if (!component) {
        throw new AppError('not_found', 'Componente no encontrado.', 404);
      }
      return { component };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listSgsstRecords(
  pool: Pool,
  actor: SgsstActor,
  query: SgsstRecordQuery,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<RecordRow>(
        `${RECORD_SELECT}
          WHERE r.tenant_id = $1
            AND r.component_code = $2
            AND r.deleted_at IS NULL
            AND ($3::text IS NULL OR r.section_code = $3)
            AND ($4::text IS NULL OR r.status = $4)
            AND (
              $5::text IS NULL
              OR r.title ILIKE '%' || $5 || '%'
              OR r.data::text ILIKE '%' || $5 || '%'
            )
          ORDER BY r.updated_at DESC, r.created_at DESC
          LIMIT 500`,
        [
          actor.tenantId,
          query.component,
          query.section ?? null,
          query.status ?? null,
          query.search ?? null,
        ],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createSgsstRecord(
  pool: Pool,
  actor: SgsstActor,
  input: CreateSgsstRecordInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const component = await getComponentDefinition(
        client,
        input.component_code,
        actor.tenantId,
      );
      if (!component) {
        throw new AppError('not_found', 'Componente no encontrado.', 404);
      }
      assertSection(component, input.section_code);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.sg_records
           (tenant_id, component_code, section_code, title, status, data,
            source_type, source_id, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $9)
         RETURNING id`,
        [
          actor.tenantId,
          input.component_code,
          input.section_code,
          input.title,
          input.status,
          JSON.stringify(input.data ?? {}),
          input.source_type ?? null,
          input.source_id ?? null,
          actor.userId,
        ],
      );
      const record = await getRecord(
        client,
        actor.tenantId,
        result.rows[0]!.id,
      );
      await insertHistory(client, actor, record, 'created');
      return record;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSgsstRecord(
  pool: Pool,
  actor: SgsstActor,
  id: string,
  input: UpdateSgsstRecordInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await getRecord(client, actor.tenantId, id);
      const component = await getComponentDefinition(
        client,
        existing.component_code,
        actor.tenantId,
      );
      if (!component) {
        throw new AppError('not_found', 'Componente no encontrado.', 404);
      }
      if (input.section_code) {
        assertSection(component, input.section_code);
      }
      await client.query(
        `UPDATE sst.sg_records
            SET title = coalesce($3, title),
                status = coalesce($4, status),
                data = coalesce($5::jsonb, data),
                section_code = coalesce($6, section_code),
                updated_by = $7,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [
          id,
          actor.tenantId,
          input.title ?? null,
          input.status ?? null,
          input.data === undefined ? null : JSON.stringify(input.data),
          input.section_code ?? null,
          actor.userId,
        ],
      );
      const record = await getRecord(client, actor.tenantId, id);
      await insertHistory(client, actor, record, 'updated');
      return record;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteSgsstRecord(
  pool: Pool,
  actor: SgsstActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await getRecord(client, actor.tenantId, id);
      await client.query(
        `UPDATE sst.sg_records
            SET deleted_at = now(), updated_by = $3
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId, actor.userId],
      );
      await insertHistory(client, actor, existing, 'deleted');
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

interface CatalogDefinitionRow {
  code: string;
  title: string;
  description: string;
  sort_order: number;
  item_count: number;
}

interface CatalogItemRow {
  id: string;
  tenant_id: string | null;
  catalog_code: string;
  item_code: string;
  label: string;
  parent_code: string | null;
  metadata: Record<string, unknown>;
  sort_order: number;
  is_active: boolean;
}

interface ComponentSettingRow {
  code: string;
  title: string;
  description: string;
  category: string;
  kind: string;
  sort_order: number;
  is_active: boolean;
}

export async function listSgsstCatalogs(pool: Pool, actor: SgsstActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<CatalogDefinitionRow>(
        `SELECT d.code, d.title, d.description, d.sort_order,
                count(i.id)::int AS item_count
           FROM sst.sg_catalog_definitions d
           LEFT JOIN sst.sg_catalog_items i
             ON i.catalog_code = d.code
            AND i.deleted_at IS NULL
            AND (i.tenant_id IS NULL OR i.tenant_id = $1)
          WHERE d.is_active
          GROUP BY d.code
          ORDER BY d.sort_order, d.code`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listSgsstCatalogItems(
  pool: Pool,
  actor: SgsstActor,
  code: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const catalog = await client.query(
        `SELECT 1 FROM sst.sg_catalog_definitions WHERE code = $1`,
        [code],
      );
      if (catalog.rowCount === 0) {
        throw new AppError('not_found', 'Catálogo no encontrado.', 404);
      }
      const result = await client.query<CatalogItemRow>(
        `SELECT id, tenant_id, catalog_code, item_code, label, parent_code,
                metadata, sort_order, is_active
           FROM sst.sg_catalog_items
          WHERE catalog_code = $2
            AND deleted_at IS NULL
            AND (tenant_id IS NULL OR tenant_id = $1)
          ORDER BY tenant_id NULLS FIRST, sort_order, label`,
        [actor.tenantId, code],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createSgsstCatalogItem(
  pool: Pool,
  actor: SgsstActor,
  code: string,
  input: {
    item_code: string;
    label: string;
    parent_code?: string | null;
    metadata?: Record<string, unknown>;
    sort_order?: number;
    is_active?: boolean;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const catalog = await client.query(
        `SELECT 1 FROM sst.sg_catalog_definitions WHERE code = $1`,
        [code],
      );
      if (catalog.rowCount === 0) {
        throw new AppError('not_found', 'Catálogo no encontrado.', 404);
      }
      const result = await client.query<CatalogItemRow>(
        `INSERT INTO sst.sg_catalog_items
           (tenant_id, catalog_code, item_code, label, parent_code, metadata,
            sort_order, is_active, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $9)
         RETURNING id, tenant_id, catalog_code, item_code, label, parent_code,
                   metadata, sort_order, is_active`,
        [
          actor.tenantId,
          code,
          input.item_code,
          input.label,
          input.parent_code ?? null,
          JSON.stringify(input.metadata ?? {}),
          input.sort_order ?? 0,
          input.is_active ?? true,
          actor.userId,
        ],
      );
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSgsstCatalogItem(
  pool: Pool,
  actor: SgsstActor,
  id: string,
  input: {
    item_code?: string;
    label?: string;
    parent_code?: string | null;
    metadata?: Record<string, unknown>;
    sort_order?: number;
    is_active?: boolean;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<CatalogItemRow>(
        `UPDATE sst.sg_catalog_items
            SET item_code = COALESCE($3, item_code),
                label = COALESCE($4, label),
                parent_code = CASE WHEN $5::boolean THEN $6 ELSE parent_code END,
                metadata = CASE WHEN $7::boolean THEN $8::jsonb ELSE metadata END,
                sort_order = COALESCE($9, sort_order),
                is_active = COALESCE($10, is_active),
                updated_by = $11,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          RETURNING id, tenant_id, catalog_code, item_code, label, parent_code,
                    metadata, sort_order, is_active`,
        [
          id,
          actor.tenantId,
          input.item_code ?? null,
          input.label ?? null,
          input.parent_code !== undefined,
          input.parent_code ?? null,
          input.metadata !== undefined,
          JSON.stringify(input.metadata ?? {}),
          input.sort_order ?? null,
          input.is_active ?? null,
          actor.userId,
        ],
      );
      if (result.rowCount === 0) {
        throw new AppError(
          'not_found',
          'Ítem de catálogo no encontrado o no editable.',
          404,
        );
      }
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteSgsstCatalogItem(
  pool: Pool,
  actor: SgsstActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `UPDATE sst.sg_catalog_items
            SET deleted_at = now(), updated_by = $3
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId, actor.userId],
      );
      if (result.rowCount === 0) {
        throw new AppError(
          'not_found',
          'Ítem de catálogo no encontrado o no editable.',
          404,
        );
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listSgsstComponentSettings(
  pool: Pool,
  actor: SgsstActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<ComponentSettingRow>(
        `SELECT c.code, c.title, c.description, c.category, c.kind,
                c.sort_order, coalesce(s.is_active, c.is_active) AS is_active
           FROM sst.sg_components c
           LEFT JOIN sst.sg_component_settings s
             ON s.component_code = c.code
            AND s.tenant_id = $1
          WHERE c.kind IN ('functional', 'service')
          ORDER BY c.sort_order, c.code`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSgsstComponentSetting(
  pool: Pool,
  actor: SgsstActor,
  code: string,
  isActive: boolean,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const component = await client.query(
        `SELECT 1 FROM sst.sg_components WHERE code = $1`,
        [code],
      );
      if (component.rowCount === 0) {
        throw new AppError('not_found', 'Componente no encontrado.', 404);
      }
      const result = await client.query<{
        component_code: string;
        is_active: boolean;
      }>(
        `INSERT INTO sst.sg_component_settings
           (tenant_id, component_code, is_active)
         VALUES ($1, $2, $3)
         ON CONFLICT (tenant_id, component_code)
         DO UPDATE SET is_active = EXCLUDED.is_active, updated_at = now()
         RETURNING component_code, is_active`,
        [actor.tenantId, code, isActive],
      );
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

interface SyncItem {
  sourceType: string;
  sourceId: string;
  sectionCode: string;
  title: string;
  status: string;
  data: Record<string, unknown>;
}

interface SyncResult {
  inserted: number;
  updated: number;
  total: number;
}

async function upsertSyncedRecord(
  client: PoolClient,
  actor: SgsstActor,
  componentCode: string,
  item: SyncItem,
): Promise<'inserted' | 'updated'> {
  const result = await client.query<{ inserted: boolean }>(
    `INSERT INTO sst.sg_records
       (tenant_id, component_code, section_code, title, status, data,
        source_type, source_id, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $9)
     ON CONFLICT (tenant_id, component_code, source_type, source_id)
     WHERE source_type IS NOT NULL
       AND source_id IS NOT NULL
       AND deleted_at IS NULL
     DO UPDATE SET
       section_code = EXCLUDED.section_code,
       title = EXCLUDED.title,
       status = EXCLUDED.status,
       data = sst.sg_records.data || EXCLUDED.data,
       updated_by = EXCLUDED.updated_by,
       updated_at = now()
     RETURNING (xmax = 0) AS inserted`,
    [
      actor.tenantId,
      componentCode,
      item.sectionCode,
      item.title,
      item.status,
      JSON.stringify(item.data),
      item.sourceType,
      item.sourceId,
      actor.userId,
    ],
  );
  return result.rows[0]?.inserted ? 'inserted' : 'updated';
}

async function syncSites(
  client: PoolClient,
  actor: SgsstActor,
): Promise<SyncResult> {
  const sites = await client.query<{
    id: string;
    name: string;
    code: string | null;
    address: string | null;
    city: string | null;
    department: string | null;
    risk_level: string | null;
    is_main: boolean;
    status: string;
  }>(
    `SELECT id, name, code, address, city, department,
            risk_level::text, is_main, status::text
       FROM core.sites
      WHERE tenant_id = $1 AND deleted_at IS NULL
      ORDER BY is_main DESC, name`,
    [actor.tenantId],
  );
  const areas = await client.query<{
    id: string;
    name: string;
    code: string | null;
    description: string | null;
    site_name: string | null;
    status: string;
  }>(
    `SELECT a.id, a.name, a.code, a.description, s.name AS site_name,
            a.status::text
       FROM core.areas a
       LEFT JOIN core.sites s ON s.id = a.site_id
      WHERE a.tenant_id = $1 AND a.deleted_at IS NULL
      ORDER BY a.name`,
    [actor.tenantId],
  );
  const items: SyncItem[] = [
    ...sites.rows.map((site) => ({
      sourceType: 'site',
      sourceId: site.id,
      sectionCode: 'sedes',
      title: site.name,
      status: site.status === 'active' ? 'Completado' : 'No aplica',
      data: {
        code: site.code,
        address: site.address,
        city: site.city,
        department: site.department,
        risk_class: site.risk_level,
        is_main: site.is_main,
      },
    })),
    ...areas.rows.map((area) => ({
      sourceType: 'area',
      sourceId: area.id,
      sectionCode: 'areas',
      title: area.name,
      status: area.status === 'active' ? 'Completado' : 'No aplica',
      data: {
        code: area.code,
        description: area.description,
        site: area.site_name,
      },
    })),
  ];
  const result: SyncResult = { inserted: 0, updated: 0, total: 0 };
  for (const item of items) {
    const action = await upsertSyncedRecord(client, actor, '02', item);
    result[action] += 1;
    result.total += 1;
  }
  return result;
}

async function syncEmployees(
  client: PoolClient,
  actor: SgsstActor,
): Promise<SyncResult> {
  const employees = await client.query<{
    id: string;
    document_number: string;
    first_name: string;
    last_name: string | null;
    employment_status: string;
    hire_date: string | null;
    email: string | null;
    position_name: string | null;
    area_name: string | null;
    site_name: string;
  }>(
    `SELECT e.id, e.document_number, e.first_name, e.last_name,
            e.employment_status::text, e.hire_date::text, e.email::text,
            p.name AS position_name, a.name AS area_name, s.name AS site_name
       FROM hr.employees e
       LEFT JOIN core.positions p ON p.id = e.position_id
       LEFT JOIN core.areas a ON a.id = e.area_id
       JOIN core.sites s ON s.id = e.site_id
      WHERE e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND e.employment_status NOT IN ('terminated', 'inactive')
      ORDER BY e.first_name, e.last_name`,
    [actor.tenantId],
  );
  const result: SyncResult = { inserted: 0, updated: 0, total: 0 };
  for (const employee of employees.rows) {
    const title =
      `${employee.first_name} ${employee.last_name ?? ''}`.trim();
    const action = await upsertSyncedRecord(client, actor, '03', {
      sourceType: 'employee',
      sourceId: employee.id,
      sectionCode: 'trabajadores',
      title,
      status: 'Completado',
      data: {
        document_number: employee.document_number,
        position: employee.position_name,
        area: employee.area_name,
        site: employee.site_name,
        hire_date: employee.hire_date,
        email: employee.email,
      },
    });
    result[action] += 1;
    result.total += 1;
  }
  return result;
}

async function syncRisks(
  client: PoolClient,
  actor: SgsstActor,
): Promise<SyncResult> {
  const risks = await client.query<{
    id: string;
    process: string | null;
    task: string;
    hazard_name: string;
    factor: string | null;
    risk_level: string;
    probability: number;
    consequence: number;
    existing_controls: string | null;
    evaluation_date: string;
    review_date: string | null;
    area_name: string | null;
    position_name: string | null;
    site_name: string | null;
  }>(
    `SELECT r.id, r.process, r.task, h.name AS hazard_name,
            h.factor::text, r.risk_level::text, r.probability,
            r.consequence, r.existing_controls, r.evaluation_date::text,
            r.review_date::text, a.name AS area_name,
            p.name AS position_name, s.name AS site_name
       FROM sst.risk_assessments r
       JOIN sst.hazard_catalog h ON h.id = r.hazard_id
       LEFT JOIN core.areas a ON a.id = r.area_id
       LEFT JOIN core.positions p ON p.id = r.position_id
       LEFT JOIN core.sites s ON s.id = r.site_id
      WHERE r.tenant_id = $1 AND r.deleted_at IS NULL
      ORDER BY r.risk_score DESC, r.created_at DESC`,
    [actor.tenantId],
  );
  const result: SyncResult = { inserted: 0, updated: 0, total: 0 };
  for (const risk of risks.rows) {
    const status =
      risk.risk_level === 'intolerable' || risk.risk_level === 'importante'
        ? 'En proceso'
        : 'Completado';
    const action = await upsertSyncedRecord(client, actor, '09', {
      sourceType: 'risk_assessment',
      sourceId: risk.id,
      sectionCode: 'matriz',
      title: risk.hazard_name,
      status,
      data: {
        process: risk.process,
        task: risk.task,
        hazard: risk.hazard_name,
        factor: risk.factor,
        risk_level: risk.risk_level,
        probability: risk.probability,
        consequence: risk.consequence,
        controls: risk.existing_controls,
        evaluation_date: risk.evaluation_date,
        review_date: risk.review_date,
        area: risk.area_name,
        position: risk.position_name,
        site: risk.site_name,
      },
    });
    result[action] += 1;
    result.total += 1;
  }
  return result;
}

async function syncAtel(
  client: PoolClient,
  actor: SgsstActor,
): Promise<SyncResult> {
  const records = await client.query<{
    id: string;
    title: string;
    status: string;
    start_date: string | null;
    signed_date: string | null;
    metadata: Record<string, unknown>;
    employee_name: string | null;
  }>(
    `SELECT m.id, m.title, m.status, m.start_date::text,
            m.signed_date::text, m.metadata,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name
       FROM sst.management_records m
       LEFT JOIN hr.employees e ON e.id = m.responsible_employee_id
      WHERE m.tenant_id = $1
        AND m.record_type = 'atel'
        AND m.deleted_at IS NULL
      ORDER BY m.start_date DESC NULLS LAST, m.created_at DESC`,
    [actor.tenantId],
  );
  const result: SyncResult = { inserted: 0, updated: 0, total: 0 };
  for (const record of records.rows) {
    const meta = record.metadata ?? {};
    const status =
      record.status === 'completed' || record.status === 'verified'
        ? 'Completado'
        : record.status === 'cancelled'
          ? 'No aplica'
          : record.status === 'in_progress'
            ? 'En proceso'
            : 'Pendiente';
    const action = await upsertSyncedRecord(client, actor, '13', {
      sourceType: 'atel_record',
      sourceId: record.id,
      sectionCode: 'reporte',
      title: record.title,
      status,
      data: {
        event_type:
          typeof meta.event_type === 'string' ? meta.event_type : 'AT',
        event_date: record.start_date,
        worker: record.employee_name || 'Trabajador sin asignar',
        severity: typeof meta.severity === 'string' ? meta.severity : null,
        lost_days:
          typeof meta.lost_days === 'number' ? meta.lost_days : null,
        arl_report:
          typeof meta.arl_report_number === 'string'
            ? meta.arl_report_number
            : null,
        report_date: record.signed_date,
      },
    });
    result[action] += 1;
    result.total += 1;
  }
  return result;
}

export async function syncSgsstComponent(
  pool: Pool,
  actor: SgsstActor,
  code: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const component = await getComponentDefinition(
        client,
        code,
        actor.tenantId,
      );
      if (!component) {
        throw new AppError('not_found', 'Componente no encontrado.', 404);
      }
      if (!component.sync_key) {
        throw new AppError(
          'bad_request',
          'Este componente no tiene una fuente automática de sincronización.',
          400,
        );
      }
      let result: SyncResult;
      if (component.sync_key === 'sites') {
        result = await syncSites(client, actor);
      } else if (component.sync_key === 'employees') {
        result = await syncEmployees(client, actor);
      } else if (component.sync_key === 'risks') {
        result = await syncRisks(client, actor);
      } else if (component.sync_key === 'atel') {
        result = await syncAtel(client, actor);
      } else {
        throw new AppError(
          'bad_request',
          'La fuente de sincronización no está implementada.',
          400,
        );
      }
      return {
        component_code: code,
        sync_key: component.sync_key,
        ...result,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
