import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { AreaInput, NeedInput, PositionInput } from './schemas.js';

export interface OrgActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

async function ctx(client: import('pg').PoolClient, actor: OrgActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

export async function listAreas(pool: Pool, actor: OrgActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `SELECT a.id, a.code, a.name, a.description, a.status::text AS status,
                a.site_id, s.name AS site_name,
                a.manager_employee_id,
                NULLIF(trim(coalesce(m.first_name, '') || ' ' || coalesce(m.last_name, '')), '') AS manager_name,
                a.parent_area_id
           FROM core.areas a
           LEFT JOIN core.sites s ON s.id = a.site_id
           LEFT JOIN hr.employees m
             ON m.id = a.manager_employee_id AND m.deleted_at IS NULL
          WHERE a.tenant_id = $1 AND a.deleted_at IS NULL
          ORDER BY s.name, a.name`,
        [actor.tenantId],
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createArea(pool: Pool, actor: OrgActor, input: AreaInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const site = await client.query<{ id: string }>(
        `SELECT id FROM core.sites WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.site_id, actor.tenantId],
      );
      if (site.rowCount === 0) throw new AppError('bad_request', 'La sede no existe en la empresa', 400);
      const r = await client.query<{ id: string }>(
        `INSERT INTO core.areas (tenant_id, site_id, code, name, description, manager_employee_id, parent_area_id, status, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::app.site_status,$9,$9)
         RETURNING id`,
        [actor.tenantId, input.site_id, input.code ?? null, input.name,
         input.description ?? null, input.manager_employee_id ?? null,
         input.parent_area_id ?? null, input.status ?? 'active', actor.userId],
      );
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateArea(pool: Pool, actor: OrgActor, id: string, input: Partial<AreaInput>) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      for (const key of ['name','description','code','site_id','manager_employee_id','parent_area_id'] as const) {
        if (input[key] !== undefined) { fields.push(`${key} = $${i++}`); vals.push(input[key]); }
      }
      if (input.status !== undefined) { fields.push(`status = $${i++}::app.site_status`); vals.push(input.status); }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query(
        `UPDATE core.areas SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL RETURNING id`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Área no encontrada', 404);
      return { id: r.rows[0].id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function deleteArea(pool: Pool, actor: OrgActor, id: string) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `UPDATE core.areas SET deleted_at = now() WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Área no encontrada', 404);
      return { ok: true };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listPositions(pool: Pool, actor: OrgActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `SELECT p.id, p.code, p.name, p.description,
                p.risk_level::text AS risk_level, p.status::text AS status,
                jp.id AS job_profile_id, jp.name AS job_profile_name
           FROM core.positions p
           LEFT JOIN hr.job_profiles jp ON jp.position_id = p.id AND jp.deleted_at IS NULL
          WHERE p.tenant_id = $1 AND p.deleted_at IS NULL
          ORDER BY p.name`,
        [actor.tenantId],
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createPosition(pool: Pool, actor: OrgActor, input: PositionInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query<{ id: string }>(
        `INSERT INTO core.positions (tenant_id, code, name, description, risk_level, status, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5::app.risk_level,$6::app.site_status,$7,$7)
         RETURNING id`,
        [actor.tenantId, input.code ?? null, input.name, input.description ?? null,
         input.risk_level ?? null, input.status ?? 'active', actor.userId],
      );
      const positionId = r.rows[0]!.id;
      if (input.job_profile_id) {
        const profile = await client.query<{ id: string }>(
          `SELECT id FROM hr.job_profiles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.job_profile_id, actor.tenantId],
        );
        if (profile.rowCount === 0) throw new AppError('bad_request', 'El perfil de cargo no existe', 400);
        await client.query(
          `UPDATE hr.job_profiles SET position_id = $1, updated_at = now() WHERE id = $2 AND tenant_id = $3`,
          [positionId, input.job_profile_id, actor.tenantId],
        );
      }
      return { id: positionId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updatePosition(pool: Pool, actor: OrgActor, id: string, input: Partial<PositionInput>) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      for (const key of ['name','description','code'] as const) {
        if (input[key] !== undefined) { fields.push(`${key} = $${i++}`); vals.push(input[key]); }
      }
      if (input.risk_level !== undefined) { fields.push(`risk_level = $${i++}::app.risk_level`); vals.push(input.risk_level); }
      if (input.status !== undefined) { fields.push(`status = $${i++}::app.site_status`); vals.push(input.status); }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query(
        `UPDATE core.positions SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL RETURNING id`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Cargo no encontrado', 404);
      if (input.job_profile_id !== undefined) {
        await client.query(
          `UPDATE hr.job_profiles SET position_id = NULL, updated_at = now()
            WHERE tenant_id = $1 AND position_id = $2 AND deleted_at IS NULL`,
          [actor.tenantId, id],
        );
        if (input.job_profile_id) {
          const profile = await client.query(
            `UPDATE hr.job_profiles SET position_id = $1, updated_at = now()
              WHERE id = $2 AND tenant_id = $3 AND deleted_at IS NULL`,
            [id, input.job_profile_id, actor.tenantId],
          );
          if (profile.rowCount === 0) {
            throw new AppError('bad_request', 'El perfil de cargo no existe', 400);
          }
        }
      }
      return { id: r.rows[0].id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function deletePosition(pool: Pool, actor: OrgActor, id: string) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `UPDATE core.positions SET deleted_at = now() WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Cargo no encontrado', 404);
      return { ok: true };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listPlantNeeds(pool: Pool, actor: OrgActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `SELECT n.id, n.area_id, a.name AS area_name, s.name AS site_name, n.position_id, p.name AS position_name,
                n.required_count,
                (SELECT count(*)::int FROM hr.employees e
                  WHERE e.tenant_id = n.tenant_id AND e.area_id = n.area_id
                    AND e.position_id = n.position_id AND e.deleted_at IS NULL
                    AND e.employment_status = 'active') AS current_count,
                GREATEST(n.required_count - (SELECT count(*)::int FROM hr.employees e
                  WHERE e.tenant_id = n.tenant_id AND e.area_id = n.area_id
                    AND e.position_id = n.position_id AND e.deleted_at IS NULL
                    AND e.employment_status = 'active'), 0) AS deficit,
                n.notes, n.status
           FROM core.area_position_needs n
           JOIN core.areas a ON a.id = n.area_id
           JOIN core.positions p ON p.id = n.position_id
           LEFT JOIN core.sites s ON s.id = a.site_id
          WHERE n.tenant_id = $1 AND n.deleted_at IS NULL
            AND a.deleted_at IS NULL AND p.deleted_at IS NULL
          ORDER BY a.name, p.name`,
        [actor.tenantId],
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function upsertPlantNeed(pool: Pool, actor: OrgActor, input: NeedInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const area = await client.query<{ id: string }>(
        `SELECT id FROM core.areas WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.area_id, actor.tenantId],
      );
      if (area.rowCount === 0) throw new AppError('bad_request', 'Área no encontrada', 400);
      const pos = await client.query<{ id: string }>(
        `SELECT id FROM core.positions WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.position_id, actor.tenantId],
      );
      if (pos.rowCount === 0) throw new AppError('bad_request', 'Cargo no encontrado', 400);
      const r = await client.query<{ id: string }>(
        `INSERT INTO core.area_position_needs (tenant_id, area_id, position_id, required_count, notes, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$6)
         ON CONFLICT (area_id, position_id) DO UPDATE
           SET required_count = EXCLUDED.required_count,
               notes = EXCLUDED.notes,
               deleted_at = NULL,
               status = 'active',
               updated_at = now()
         RETURNING id`,
        [actor.tenantId, input.area_id, input.position_id, input.required_count, input.notes ?? null, actor.userId],
      );
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function deletePlantNeed(pool: Pool, actor: OrgActor, id: string) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `UPDATE core.area_position_needs SET deleted_at = now() WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Necesidad no encontrada', 404);
      return { ok: true };
    });
  } catch (e) { throw mapPostgresError(e); }
}
