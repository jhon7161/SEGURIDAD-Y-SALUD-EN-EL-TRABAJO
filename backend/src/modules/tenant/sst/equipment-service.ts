import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  CreateEquipmentEventInput,
  CreateEquipmentInput,
  CreateEquipmentItemInput,
  EquipmentExpirationsFilters,
  UpdateEquipmentInput,
  UpdateEquipmentItemInput,
} from './equipment-schemas.js';

export interface EquipmentActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface EquipmentFilters {
  search?: string;
  siteId?: string;
  areaId?: string;
  status?: 'active' | 'in_maintenance' | 'retired';
}

export interface EquipmentEventFilters {
  equipmentId?: string;
  kind?: 'inspection' | 'maintenance' | 'movement' | 'retirement';
  limit?: number;
}

async function ctx(client: PoolClient, actor: EquipmentActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function assertSite(
  client: PoolClient,
  tenantId: string,
  siteId: string | null | undefined,
): Promise<void> {
  if (!siteId) return;
  const result = await client.query(
    `SELECT 1 FROM core.sites
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [siteId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'La sede no pertenece a la empresa', 400);
  }
}

async function assertArea(
  client: PoolClient,
  tenantId: string,
  areaId: string | null | undefined,
  siteId: string | null | undefined,
): Promise<void> {
  if (!areaId) return;
  const result = await client.query<{ site_id: string | null }>(
    `SELECT site_id FROM core.areas
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [areaId, tenantId],
  );
  const area = result.rows[0];
  if (!area) {
    throw new AppError('bad_request', 'El área no pertenece a la empresa', 400);
  }
  if (siteId && area.site_id && area.site_id !== siteId) {
    throw new AppError(
      'bad_request',
      'El área seleccionada no pertenece a la sede',
      400,
    );
  }
}

async function getEquipment(
  client: PoolClient,
  tenantId: string,
  id: string,
) {
  const result = await client.query<{
    id: string;
    site_id: string | null;
    area_id: string | null;
    name: string;
    status: string;
    retired_at: string | null;
    retirement_reason: string | null;
  }>(
    `SELECT id, site_id, area_id, name, status, retired_at::text,
            retirement_reason
       FROM sst.equipment
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [id, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Equipo no encontrado', 404);
  }
  return row;
}

export async function listEquipment(
  pool: Pool,
  actor: EquipmentActor,
  filters: EquipmentFilters = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['e.tenant_id = $1', 'e.deleted_at IS NULL'];
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(e.name ILIKE $${params.length} OR coalesce(e.code, '') ILIKE $${params.length} OR coalesce(e.serial_number, '') ILIKE $${params.length})`,
        );
      }
      if (filters.siteId) {
        params.push(filters.siteId);
        where.push(`e.site_id = $${params.length}`);
      }
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`e.area_id = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`e.status = $${params.length}`);
      }
      const result = await client.query(
        `SELECT e.id, e.name, e.code, e.category, e.brand, e.model,
                e.serial_number, e.location_detail,
                e.acquisition_date::text, e.useful_life_years::float8,
                e.status, e.risk_level, e.risk_factors, e.other_risks,
                e.technical_sheet_path, e.technical_sheet_name,
                e.notes, e.site_id, s.name AS site_name,
                e.area_id, a.name AS area_name,
                e.details,
                e.retired_at::text, e.retirement_reason,
                e.created_at, e.updated_at,
                (SELECT count(*)::int FROM sst.equipment_events ev
                  WHERE ev.tenant_id = e.tenant_id
                    AND ev.equipment_id = e.id
                    AND ev.kind = 'inspection'
                    AND ev.deleted_at IS NULL) AS inspection_count,
                (SELECT max(ev.event_date)::text FROM sst.equipment_events ev
                  WHERE ev.tenant_id = e.tenant_id
                    AND ev.equipment_id = e.id
                    AND ev.kind = 'inspection'
                    AND ev.deleted_at IS NULL) AS last_inspection_at,
                (SELECT min(ev.next_date)::text FROM sst.equipment_events ev
                  WHERE ev.tenant_id = e.tenant_id
                    AND ev.equipment_id = e.id
                    AND ev.kind = 'inspection'
                    AND ev.next_date IS NOT NULL
                    AND ev.deleted_at IS NULL) AS next_inspection_at,
                (SELECT count(*)::int FROM sst.equipment_events ev
                  WHERE ev.tenant_id = e.tenant_id
                    AND ev.equipment_id = e.id
                    AND ev.kind = 'maintenance'
                    AND ev.deleted_at IS NULL) AS maintenance_count,
                (SELECT max(ev.event_date)::text FROM sst.equipment_events ev
                  WHERE ev.tenant_id = e.tenant_id
                    AND ev.equipment_id = e.id
                    AND ev.kind = 'maintenance'
                    AND ev.deleted_at IS NULL) AS last_maintenance_at,
                (SELECT min(ev.next_date)::text FROM sst.equipment_events ev
                  WHERE ev.tenant_id = e.tenant_id
                    AND ev.equipment_id = e.id
                    AND ev.kind = 'maintenance'
                    AND ev.next_date IS NOT NULL
                    AND ev.deleted_at IS NULL) AS next_maintenance_at,
                (SELECT count(*)::int FROM sst.equipment_items ei
                  WHERE ei.tenant_id = e.tenant_id
                    AND ei.equipment_id = e.id
                    AND ei.deleted_at IS NULL) AS item_count,
                (SELECT min(ei.expires_on)::text FROM sst.equipment_items ei
                  WHERE ei.tenant_id = e.tenant_id
                    AND ei.equipment_id = e.id
                    AND ei.expires_on IS NOT NULL
                    AND ei.deleted_at IS NULL) AS next_item_expiry
           FROM sst.equipment e
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.areas a ON a.id = e.area_id
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE e.status
              WHEN 'active' THEN 1
              WHEN 'in_maintenance' THEN 2
              ELSE 3
            END,
            e.name`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertEquipment(
  client: PoolClient,
  tenantId: string,
  equipmentId: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM sst.equipment
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [equipmentId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('not_found', 'Equipo no encontrado', 404);
  }
}

export async function listEquipmentItems(
  pool: Pool,
  actor: EquipmentActor,
  equipmentId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertEquipment(client, actor.tenantId, equipmentId);
      const result = await client.query(
        `SELECT id, equipment_id, name, quantity::float8, unit,
                expires_on::text, notes, created_at, updated_at
           FROM sst.equipment_items
          WHERE tenant_id = $1
            AND equipment_id = $2
            AND deleted_at IS NULL
          ORDER BY expires_on ASC NULLS LAST, name`,
        [actor.tenantId, equipmentId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEquipmentItem(
  pool: Pool,
  actor: EquipmentActor,
  equipmentId: string,
  input: CreateEquipmentItemInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertEquipment(client, actor.tenantId, equipmentId);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.equipment_items (
           tenant_id, equipment_id, name, quantity, unit, expires_on, notes,
           created_by, updated_by
         ) VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $8)
         RETURNING id`,
        [
          actor.tenantId,
          equipmentId,
          input.name,
          input.quantity,
          input.unit,
          input.expires_on ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEquipmentItem(
  pool: Pool,
  actor: EquipmentActor,
  equipmentId: string,
  itemId: string,
  input: UpdateEquipmentItemInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertEquipment(client, actor.tenantId, equipmentId);
      const fields: string[] = [];
      const params: unknown[] = [itemId, equipmentId, actor.tenantId];
      const push = (column: string, value: unknown, cast = '') => {
        params.push(value);
        fields.push(`${column} = $${params.length}${cast}`);
      };
      if (input.name !== undefined) push('name', input.name);
      if (input.quantity !== undefined) push('quantity', input.quantity);
      if (input.unit !== undefined) push('unit', input.unit);
      if (input.expires_on !== undefined) {
        push('expires_on', input.expires_on, '::date');
      }
      if (input.notes !== undefined) push('notes', input.notes);
      params.push(actor.userId);
      fields.push(`updated_by = $${params.length}`);
      const result = await client.query(
        `UPDATE sst.equipment_items
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $1
            AND equipment_id = $2
            AND tenant_id = $3
            AND deleted_at IS NULL`,
        params,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'El elemento no existe', 404);
      }
      return { id: itemId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteEquipmentItem(
  pool: Pool,
  actor: EquipmentActor,
  equipmentId: string,
  itemId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertEquipment(client, actor.tenantId, equipmentId);
      const result = await client.query(
        `UPDATE sst.equipment_items
            SET deleted_at = now(), updated_by = $4, updated_at = now()
          WHERE id = $1
            AND equipment_id = $2
            AND tenant_id = $3
            AND deleted_at IS NULL`,
        [itemId, equipmentId, actor.tenantId, actor.userId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'El elemento no existe', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listEquipmentExpirations(
  pool: Pool,
  actor: EquipmentActor,
  filters: EquipmentExpirationsFilters = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = [
        'ei.tenant_id = $1',
        'ei.deleted_at IS NULL',
        'e.deleted_at IS NULL',
        'ei.expires_on IS NOT NULL',
      ];
      if (!filters.include_expired) {
        where.push('ei.expires_on >= current_date');
      }
      if (filters.category) {
        params.push(`%${filters.category}%`);
        where.push(`coalesce(e.category, '') ILIKE $${params.length}`);
      }
      if (filters.within_days !== undefined) {
        params.push(filters.within_days);
        where.push(
          `ei.expires_on <= current_date + $${params.length}::int`,
        );
      }
      const result = await client.query(
        `SELECT ei.id, ei.equipment_id, e.name AS equipment_name,
                e.category, e.site_id, s.name AS site_name,
                e.area_id, a.name AS area_name, e.location_detail,
                ei.name, ei.quantity::float8, ei.unit,
                ei.expires_on::text, ei.notes,
                (ei.expires_on - current_date)::int AS days_to_expire
           FROM sst.equipment_items ei
           JOIN sst.equipment e ON e.id = ei.equipment_id
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.areas a ON a.id = e.area_id
          WHERE ${where.join(' AND ')}
          ORDER BY ei.expires_on ASC, e.name, ei.name`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEquipment(
  pool: Pool,
  actor: EquipmentActor,
  input: CreateEquipmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertSite(client, actor.tenantId, input.site_id);
      await assertArea(client, actor.tenantId, input.area_id, input.site_id);
      assertTenantStoragePath(actor.tenantId, input.technical_sheet_path);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.equipment (
           tenant_id, site_id, area_id, name, code, category, brand, model,
           serial_number, location_detail, acquisition_date, useful_life_years,
           status, risk_level, risk_factors, other_risks,
           technical_sheet_path, technical_sheet_name, notes, details,
           created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::date, $12,
           COALESCE($13, 'active'), $14, $15::jsonb, $16, $17, $18, $19,
           $20::jsonb, $21, $21
         ) RETURNING id`,
        [
          actor.tenantId,
          input.site_id ?? null,
          input.area_id ?? null,
          input.name,
          input.code ?? null,
          input.category ?? null,
          input.brand ?? null,
          input.model ?? null,
          input.serial_number ?? null,
          input.location_detail ?? null,
          input.acquisition_date ?? null,
          input.useful_life_years ?? null,
          input.status ?? 'active',
          input.risk_level ?? null,
          JSON.stringify(input.risk_factors ?? []),
          input.other_risks ?? null,
          input.technical_sheet_path ?? null,
          input.technical_sheet_name ?? null,
          input.notes ?? null,
          JSON.stringify(input.details ?? {}),
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEquipment(
  pool: Pool,
  actor: EquipmentActor,
  id: string,
  input: UpdateEquipmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await getEquipment(client, actor.tenantId, id);
      const merged = {
        ...current,
        ...input,
        risk_factors: input.risk_factors ?? undefined,
      };
      await assertSite(client, actor.tenantId, merged.site_id);
      await assertArea(client, actor.tenantId, merged.area_id, merged.site_id);
      assertTenantStoragePath(actor.tenantId, input.technical_sheet_path);

      if (
        (input.site_id !== undefined && input.site_id !== current.site_id) ||
        (input.area_id !== undefined && input.area_id !== current.area_id)
      ) {
        await client.query(
          `INSERT INTO sst.equipment_events (
             tenant_id, equipment_id, kind, event_date, from_site_id,
             from_area_id, to_site_id, to_area_id, actions, metadata, created_by
           ) VALUES ($1, $2, 'movement', current_date, $3, $4, $5, $6,
                     'Traslado registrado al editar la ubicación del equipo.',
                     $7::jsonb, $8)`,
          [
            actor.tenantId,
            id,
            current.site_id,
            current.area_id,
            merged.site_id,
            merged.area_id,
            JSON.stringify({ source: 'equipment_update' }),
            actor.userId,
          ],
        );
      }

      const retiredAt =
        input.status === 'retired'
          ? input.retired_at ?? current.retired_at ?? new Date().toISOString().slice(0, 10)
          : input.retired_at !== undefined
            ? input.retired_at
            : current.retired_at;
      const retirementReason =
        input.status === 'retired'
          ? input.retirement_reason ?? current.retirement_reason
          : input.retirement_reason !== undefined
            ? input.retirement_reason
            : current.retirement_reason;

      const fields: string[] = [];
      const params: unknown[] = [id, actor.tenantId];
      const push = (column: string, value: unknown, cast = '') => {
        params.push(value);
        fields.push(`${column} = $${params.length}${cast}`);
      };
      if (input.site_id !== undefined) push('site_id', input.site_id);
      if (input.area_id !== undefined) push('area_id', input.area_id);
      if (input.name !== undefined) push('name', input.name);
      if (input.code !== undefined) push('code', input.code);
      if (input.category !== undefined) push('category', input.category);
      if (input.brand !== undefined) push('brand', input.brand);
      if (input.model !== undefined) push('model', input.model);
      if (input.serial_number !== undefined) {
        push('serial_number', input.serial_number);
      }
      if (input.location_detail !== undefined) {
        push('location_detail', input.location_detail);
      }
      if (input.acquisition_date !== undefined) {
        push('acquisition_date', input.acquisition_date, '::date');
      }
      if (input.useful_life_years !== undefined) {
        push('useful_life_years', input.useful_life_years);
      }
      if (input.status !== undefined) push('status', input.status);
      if (input.risk_level !== undefined) push('risk_level', input.risk_level);
      if (input.risk_factors !== undefined) {
        push('risk_factors', JSON.stringify(input.risk_factors), '::jsonb');
      }
      if (input.other_risks !== undefined) push('other_risks', input.other_risks);
      if (input.technical_sheet_path !== undefined) {
        push('technical_sheet_path', input.technical_sheet_path);
      }
      if (input.technical_sheet_name !== undefined) {
        push('technical_sheet_name', input.technical_sheet_name);
      }
      if (input.notes !== undefined) push('notes', input.notes);
      if (input.details !== undefined) {
        push('details', JSON.stringify(input.details), '::jsonb');
      }
      if (input.status !== undefined || input.retired_at !== undefined) {
        push('retired_at', retiredAt, '::date');
      }
      if (
        input.status !== undefined ||
        input.retirement_reason !== undefined
      ) {
        push('retirement_reason', retirementReason);
      }
      params.push(actor.userId);
      fields.push(`updated_by = $${params.length}`);
      await client.query(
        `UPDATE sst.equipment
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        params,
      );
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listEquipmentEvents(
  pool: Pool,
  actor: EquipmentActor,
  filters: EquipmentEventFilters = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['ev.tenant_id = $1', 'ev.deleted_at IS NULL'];
      if (filters.equipmentId) {
        params.push(filters.equipmentId);
        where.push(`ev.equipment_id = $${params.length}`);
      }
      if (filters.kind) {
        params.push(filters.kind);
        where.push(`ev.kind = $${params.length}`);
      }
      params.push(filters.limit ?? 250);
      const result = await client.query(
        `SELECT ev.id, ev.equipment_id, e.name AS equipment_name,
                ev.kind, ev.event_date::text, ev.next_date::text, ev.result,
                ev.inspector_name, ev.provider, ev.cost::float8,
                ev.findings, ev.actions, ev.from_site_id, ev.from_area_id,
                ev.to_site_id, ev.to_area_id,
                fs.name AS from_site_name, fa.name AS from_area_name,
                ts.name AS to_site_name, ta.name AS to_area_name,
                ev.evidence_path, ev.evidence_name, ev.metadata,
                ev.created_at, ev.updated_at,
                s.name AS site_name, a.name AS area_name
           FROM sst.equipment_events ev
           JOIN sst.equipment e ON e.id = ev.equipment_id
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.areas a ON a.id = e.area_id
           LEFT JOIN core.sites fs ON fs.id = ev.from_site_id
           LEFT JOIN core.areas fa ON fa.id = ev.from_area_id
           LEFT JOIN core.sites ts ON ts.id = ev.to_site_id
           LEFT JOIN core.areas ta ON ta.id = ev.to_area_id
          WHERE ${where.join(' AND ')}
          ORDER BY ev.event_date DESC, ev.created_at DESC
          LIMIT $${params.length}`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEquipmentEvent(
  pool: Pool,
  actor: EquipmentActor,
  equipmentId: string,
  input: CreateEquipmentEventInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const equipment = await getEquipment(client, actor.tenantId, equipmentId);
      await assertSite(client, actor.tenantId, input.from_site_id);
      await assertArea(
        client,
        actor.tenantId,
        input.from_area_id,
        input.from_site_id,
      );
      await assertSite(client, actor.tenantId, input.to_site_id);
      await assertArea(
        client,
        actor.tenantId,
        input.to_area_id,
        input.to_site_id,
      );
      assertTenantStoragePath(actor.tenantId, input.evidence_path);
      const eventDate =
        input.event_date ?? new Date().toISOString().slice(0, 10);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.equipment_events (
           tenant_id, equipment_id, kind, event_date, next_date, result,
           inspector_name, provider, cost, findings, actions,
           from_site_id, from_area_id, to_site_id, to_area_id,
           evidence_path, evidence_name, metadata, created_by
         ) VALUES (
           $1, $2, $3, $4::date, $5::date, $6, $7, $8, $9, $10, $11,
           $12, $13, $14, $15, $16, $17, $18::jsonb, $19
         ) RETURNING id`,
        [
          actor.tenantId,
          equipmentId,
          input.kind,
          eventDate,
          input.next_date ?? null,
          input.result ?? null,
          input.inspector_name ?? null,
          input.provider ?? null,
          input.cost ?? null,
          input.findings ?? null,
          input.actions ?? null,
          input.from_site_id ?? equipment.site_id,
          input.from_area_id ?? equipment.area_id,
          input.to_site_id ?? null,
          input.to_area_id ?? null,
          input.evidence_path ?? null,
          input.evidence_name ?? null,
          JSON.stringify(input.metadata ?? {}),
          actor.userId,
        ],
      );
      if (input.kind === 'movement') {
        await client.query(
          `UPDATE sst.equipment
              SET site_id = COALESCE($3, site_id),
                  area_id = $4,
                  updated_by = $5,
                  updated_at = now()
            WHERE id = $1 AND tenant_id = $2`,
          [
            equipmentId,
            actor.tenantId,
            input.to_site_id ?? equipment.site_id,
            input.to_area_id ?? null,
            actor.userId,
          ],
        );
      }
      if (input.kind === 'retirement') {
        await client.query(
          `UPDATE sst.equipment
              SET status = 'retired',
                  retired_at = $3::date,
                  retirement_reason = $4,
                  updated_by = $5,
                  updated_at = now()
            WHERE id = $1 AND tenant_id = $2`,
          [
            equipmentId,
            actor.tenantId,
            eventDate,
            input.findings ?? input.actions ?? 'Equipo dado de baja',
            actor.userId,
          ],
        );
      }

      let actionId: string | null = null;
      const hasFindings = Boolean(
        input.findings?.trim() ||
          input.result === 'with_findings' ||
          input.result === 'critical',
      );
      if (
        hasFindings &&
        (input.kind === 'inspection' || input.kind === 'maintenance')
      ) {
        const maintenanceKind =
          typeof input.metadata?.maintenance_type === 'string'
            ? input.metadata.maintenance_type
            : '';
        const actionType =
          input.kind === 'maintenance'
            ? /correctivo/i.test(maintenanceKind)
              ? 'correctiva'
              : 'preventiva'
            : input.result === 'critical'
              ? 'correctiva'
              : 'preventiva';
        const title = `Acción ${actionType} · ${equipment.name}`;
        const description = [
          input.findings?.trim(),
          input.actions?.trim() ? `Acciones propuestas: ${input.actions.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        const action = await client.query<{ id: string }>(
          `INSERT INTO sst.management_records (
             tenant_id, site_id, record_type, standard_codes, title, description,
             start_date, due_date, status, progress, evidence_path, evidence_name,
             created_by, metadata
           ) VALUES (
             $1, $2, 'mejora', $3::text[], $4, $5, $6::date,
             COALESCE($7::date, current_date + 30), 'planned', 0, $8, $9, $10,
             $11::jsonb
           ) RETURNING id`,
          [
            actor.tenantId,
            equipment.site_id,
            ['7.1.1', '7.1.4'],
            title,
            description || 'Acción generada desde una inspección de equipo.',
            eventDate,
            input.next_date ?? null,
            input.evidence_path ?? null,
            input.evidence_name ?? null,
            actor.userId,
            JSON.stringify({
              source:
                input.kind === 'inspection'
                  ? 'equipment_inspection'
                  : 'equipment_maintenance',
              equipment_id: equipmentId,
              equipment_name: equipment.name,
              equipment_event_id: result.rows[0]!.id,
              action_type: actionType,
              inspection_result: input.result ?? null,
              findings: input.findings ?? null,
            }),
          ],
        );
        actionId = action.rows[0]!.id;
        await client.query(
          `UPDATE sst.equipment_events
              SET metadata = metadata || $3::jsonb
            WHERE id = $1 AND tenant_id = $2`,
          [
            result.rows[0]!.id,
            actor.tenantId,
            JSON.stringify({ action_id: actionId }),
          ],
        );
      }
      return { id: result.rows[0]!.id, action_id: actionId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteEquipmentEvent(
  pool: Pool,
  actor: EquipmentActor,
  equipmentId: string,
  eventId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `UPDATE sst.equipment_events
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1
            AND equipment_id = $2
            AND tenant_id = $3
            AND deleted_at IS NULL`,
        [eventId, equipmentId, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Evento del equipo no encontrado', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
