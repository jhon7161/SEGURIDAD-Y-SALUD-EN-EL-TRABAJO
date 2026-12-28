import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type { CreateRelocationInput } from './schemas.js';

export interface RelocationActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface ActiveRestriction {
  id: string;
  description: string;
  is_permanent: boolean;
  end_date: string | null;
  max_risk_level: string | null;
}

export interface CompatibilityAssessment {
  blocked: boolean;
  reasons: string[];
  risk_increase: boolean;
  requires_confirmation: boolean;
}

interface EmployeePlacement {
  id: string;
  full_name: string;
  document_number: string;
  employment_status: string;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  risk_level: string | null;
}

interface DestinationPlacement {
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  risk_level: string | null;
}

const RISK_RANK: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
};

function riskRank(level: string | null | undefined): number | null {
  return level ? RISK_RANK[level] ?? null : null;
}

/**
 * Regla de compatibilidad: una restricción con riesgo máximo permite puestos
 * cuyo riesgo resuelto (cargo → sede → empresa) no supere ese nivel. Si hay
 * restricciones activas, SST debe confirmar y justificar la compatibilidad.
 */
export function assessRelocationCompatibility(
  originRisk: string | null,
  destinationRisk: string | null,
  restrictions: ActiveRestriction[],
): CompatibilityAssessment {
  const reasons: string[] = [];
  const originRank = riskRank(originRisk);
  const destinationRank = riskRank(destinationRisk);
  const riskIncrease = Boolean(
    originRank && destinationRank && destinationRank > originRank,
  );

  for (const restriction of restrictions) {
    const maxRank = riskRank(restriction.max_risk_level);
    if (maxRank && destinationRank && destinationRank > maxRank) {
      reasons.push(
        `${restriction.description}: el puesto destino tiene riesgo ` +
          `${destinationRisk}, superior al máximo ${restriction.max_risk_level} ` +
          'admitido por la restricción.',
      );
    }
  }

  return {
    blocked: reasons.length > 0,
    reasons,
    risk_increase: riskIncrease,
    requires_confirmation: restrictions.length > 0,
  };
}

async function ctx(
  client: PoolClient,
  actor: RelocationActor,
): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function getEmployeePlacement(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeePlacement | null> {
  const result = await client.query<EmployeePlacement>(
    `SELECT e.id,
            e.first_name || ' ' || COALESCE(e.last_name, '') AS full_name,
            e.document_number,
            e.employment_status::text AS employment_status,
            e.site_id, s.name AS site_name,
            e.area_id, a.name AS area_name,
            e.position_id, p.name AS position_name,
            COALESCE(p.risk_level, s.risk_level, t.risk_level)::text AS risk_level
       FROM hr.employees e
       JOIN core.sites s ON s.id = e.site_id
       JOIN core.tenants t ON t.id = e.tenant_id
       LEFT JOIN core.areas a ON a.id = e.area_id
       LEFT JOIN core.positions p ON p.id = e.position_id
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  return result.rows[0] ?? null;
}

async function getActiveRestrictions(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<ActiveRestriction[]> {
  const result = await client.query<ActiveRestriction>(
    `SELECT rr.id,
            rr.description,
            rr.is_permanent,
            rr.end_date::text AS end_date,
            rr.max_risk_level::text AS max_risk_level
       FROM sst.occupational_recommendations rr
      WHERE rr.tenant_id = $1
        AND rr.employee_id = $2
        AND rr.kind = 'restriction'
        AND rr.status = 'active'
        AND rr.deleted_at IS NULL
        AND (rr.start_date IS NULL OR rr.start_date <= (now() AT TIME ZONE 'America/Bogota')::date)
        AND (rr.is_permanent OR rr.end_date IS NULL OR rr.end_date >= (now() AT TIME ZONE 'America/Bogota')::date)
      ORDER BY rr.created_at DESC`,
    [tenantId, employeeId],
  );
  return result.rows;
}

async function getDestination(
  client: PoolClient,
  tenantId: string,
  input: {
    siteId: string;
    areaId?: string | null;
    positionId?: string | null;
  },
): Promise<DestinationPlacement> {
  const site = await client.query<{
    id: string;
    name: string;
    status: string;
    site_risk: string | null;
    tenant_risk: string | null;
  }>(
    `SELECT s.id, s.name, s.status::text AS status,
            s.risk_level::text AS site_risk,
            t.risk_level::text AS tenant_risk
       FROM core.sites s
       JOIN core.tenants t ON t.id = s.tenant_id
      WHERE s.id = $1
        AND s.tenant_id = $2
        AND s.deleted_at IS NULL`,
    [input.siteId, tenantId],
  );
  const siteRow = site.rows[0];
  if (!siteRow || siteRow.status !== 'active') {
    throw new AppError(
      'not_found',
      'La sede destino no existe o está inactiva',
      404,
    );
  }

  let area: { id: string; name: string; site_id: string | null } | null = null;
  if (input.areaId) {
    const areaResult = await client.query<{
      id: string;
      name: string;
      site_id: string | null;
      status: string;
    }>(
      `SELECT id, name, site_id, status::text AS status
         FROM core.areas
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [input.areaId, tenantId],
    );
    const areaRow = areaResult.rows[0];
    if (!areaRow || areaRow.status !== 'active') {
      throw new AppError(
        'not_found',
        'El área destino no existe o está inactiva',
        404,
      );
    }
    if (areaRow.site_id && areaRow.site_id !== input.siteId) {
      throw new AppError(
        'bad_request',
        'El área destino no pertenece a la sede seleccionada',
        400,
      );
    }
    area = areaRow;
  }

  let position: { id: string; name: string; risk_level: string | null } | null =
    null;
  if (input.positionId) {
    const positionResult = await client.query<{
      id: string;
      name: string;
      risk_level: string | null;
      status: string;
    }>(
      `SELECT id, name, risk_level::text AS risk_level, status::text AS status
         FROM core.positions
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [input.positionId, tenantId],
    );
    const positionRow = positionResult.rows[0];
    if (!positionRow || positionRow.status !== 'active') {
      throw new AppError(
        'not_found',
        'El cargo destino no existe o está inactivo',
        404,
      );
    }
    position = positionRow;
  }

  return {
    site_id: siteRow.id,
    site_name: siteRow.name,
    area_id: area?.id ?? null,
    area_name: area?.name ?? null,
    position_id: position?.id ?? null,
    position_name: position?.name ?? null,
    risk_level:
      position?.risk_level ?? siteRow.site_risk ?? siteRow.tenant_risk ?? null,
  };
}

async function assertEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeePlacement> {
  const employee = await getEmployeePlacement(client, tenantId, employeeId);
  if (!employee) {
    throw new AppError('not_found', 'El colaborador no existe', 404);
  }
  return employee;
}

function restrictionSignature(restrictions: ActiveRestriction[]): string {
  return restrictions
    .map((item) => JSON.stringify([item.id, item.max_risk_level, item.description, item.is_permanent, item.end_date]))
    .sort()
    .join('|');
}

export async function getRelocationContext(
  pool: Pool,
  actor: RelocationActor,
  input: {
    employeeId: string;
    destinationSiteId?: string;
    destinationAreaId?: string;
    destinationPositionId?: string;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await assertEmployee(
        client,
        actor.tenantId,
        input.employeeId,
      );
      const restrictions = await getActiveRestrictions(
        client,
        actor.tenantId,
        input.employeeId,
      );

      const destination = input.destinationSiteId
        ? await getDestination(client, actor.tenantId, {
            siteId: input.destinationSiteId,
            areaId: input.destinationAreaId,
            positionId: input.destinationPositionId,
          })
        : null;

      return {
        employee,
        restrictions,
        destination,
        compatibility: assessRelocationCompatibility(
          employee.risk_level,
          destination?.risk_level ?? null,
          restrictions,
        ),
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function listRelocations(
  pool: Pool,
  actor: RelocationActor,
  filters: {
    status?: string;
    employeeId?: string;
    search?: string;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL'];

      if (filters.status) {
        params.push(filters.status);
        where.push(`r.status = $${params.length}::app.relocation_status`);
      }
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`r.employee_id = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search.trim()}%`);
        where.push(
          `(e.first_name ILIKE $${params.length}
            OR e.last_name ILIKE $${params.length}
            OR e.document_number ILIKE $${params.length})`,
        );
      }

      const result = await client.query(
        `SELECT r.id, r.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                e.document_number,
                r.origin_site_id, os.name AS origin_site_name,
                r.origin_area_id, oa.name AS origin_area_name,
                r.origin_position_id, op.name AS origin_position_name,
                r.destination_site_id, ds.name AS destination_site_name,
                r.destination_area_id, da.name AS destination_area_name,
                r.destination_position_id, dp.name AS destination_position_name,
                r.origin_snapshot, r.destination_snapshot,
                r.restriction_snapshot,
                jsonb_array_length(r.restriction_snapshot) AS restriction_count,
                r.risk_increase, r.compatibility_confirmed,
                r.compatibility_notes, r.reason, r.document_path,
                r.status::text AS status,
                r.effective_date::text AS effective_date,
                r.applied_at, r.created_at
           FROM hr.job_relocations r
           JOIN hr.employees e ON e.id = r.employee_id
           LEFT JOIN core.sites os ON os.id = r.origin_site_id
           LEFT JOIN core.areas oa ON oa.id = r.origin_area_id
           LEFT JOIN core.positions op ON op.id = r.origin_position_id
           LEFT JOIN core.sites ds ON ds.id = r.destination_site_id
           LEFT JOIN core.areas da ON da.id = r.destination_area_id
           LEFT JOIN core.positions dp ON dp.id = r.destination_position_id
          WHERE ${where.join(' AND ')}
          ORDER BY r.created_at DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function createRelocation(
  pool: Pool,
  actor: RelocationActor,
  input: CreateRelocationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await assertEmployee(
        client,
        actor.tenantId,
        input.employee_id,
      );
      if (employee.employment_status !== 'active') {
        throw new AppError(
          'bad_request',
          'Solo se pueden reubicar colaboradores activos',
          400,
        );
      }

      const destination = await getDestination(client, actor.tenantId, {
        siteId: input.destination_site_id,
        areaId: input.destination_area_id,
        positionId: input.destination_position_id,
      });

      if (
        employee.site_id === destination.site_id &&
        employee.area_id === destination.area_id &&
        employee.position_id === destination.position_id
      ) {
        throw new AppError(
          'bad_request',
          'El destino es igual a la ubicación actual del colaborador',
          400,
        );
      }

      const restrictions = await getActiveRestrictions(
        client,
        actor.tenantId,
        employee.id,
      );
      const compatibility = assessRelocationCompatibility(
        employee.risk_level,
        destination.risk_level,
        restrictions,
      );

      if (compatibility.blocked) {
        throw new AppError(
          'unprocessable_entity',
          'El puesto destino no es compatible con las restricciones médicas activas',
          422,
          { reasons: compatibility.reasons },
        );
      }

      if (compatibility.requires_confirmation) {
        if (!input.compatibility_confirmed) {
          throw new AppError(
            'bad_request',
            'Debes confirmar que el puesto destino es compatible con las restricciones activas',
            400,
          );
        }
        if (
          !input.compatibility_notes ||
          input.compatibility_notes.trim().length < 10
        ) {
          throw new AppError(
            'bad_request',
            'Explica brevemente por qué el puesto destino es compatible (mínimo 10 caracteres)',
            400,
          );
        }
      }

      assertTenantStoragePath(actor.tenantId, input.document_path);
      const originSnapshot = {
        site_id: employee.site_id,
        site_name: employee.site_name,
        area_id: employee.area_id,
        area_name: employee.area_name,
        position_id: employee.position_id,
        position_name: employee.position_name,
        risk_level: employee.risk_level,
      };
      const destinationSnapshot = {
        site_id: destination.site_id,
        site_name: destination.site_name,
        area_id: destination.area_id,
        area_name: destination.area_name,
        position_id: destination.position_id,
        position_name: destination.position_name,
        risk_level: destination.risk_level,
      };

      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.job_relocations
           (tenant_id, employee_id,
            origin_site_id, origin_area_id, origin_position_id,
            destination_site_id, destination_area_id, destination_position_id,
            origin_snapshot, destination_snapshot, restriction_snapshot,
            risk_increase, compatibility_confirmed, compatibility_notes,
            reason, document_path, effective_date, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,
                 $12,$13,$14,$15,$16,COALESCE($17::date, CURRENT_DATE),$18)
         RETURNING id`,
        [
          actor.tenantId,
          employee.id,
          employee.site_id,
          employee.area_id,
          employee.position_id,
          destination.site_id,
          destination.area_id,
          destination.position_id,
          JSON.stringify(originSnapshot),
          JSON.stringify(destinationSnapshot),
          JSON.stringify(restrictions),
          compatibility.risk_increase,
          input.compatibility_confirmed,
          input.compatibility_notes ?? null,
          input.reason,
          input.document_path ?? null,
          input.effective_date ?? null,
          actor.userId,
        ],
      );

      return { id: result.rows[0]!.id };
    });
  } catch (e) {
    const pg = e as { code?: string; constraint?: string };
    if (
      pg.code === '23505' &&
      pg.constraint === 'uq_job_relocations_pending_employee'
    ) {
      throw new AppError(
        'conflict',
        'Ya existe una reubicación pendiente para este colaborador',
        409,
      );
    }
    throw mapPostgresError(e);
  }
}

export async function applyRelocation(
  pool: Pool,
  actor: RelocationActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const relocationResult = await client.query<{
        id: string;
        employee_id: string;
        status: string;
        destination_site_id: string;
        destination_area_id: string;
        destination_position_id: string;
        restriction_snapshot: ActiveRestriction[];
        compatibility_confirmed: boolean;
      }>(
        `SELECT id, employee_id, status::text AS status,
                destination_site_id, destination_area_id, destination_position_id,
                restriction_snapshot, compatibility_confirmed
           FROM hr.job_relocations
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      const relocation = relocationResult.rows[0];
      if (!relocation) {
        throw new AppError('not_found', 'Reubicación no encontrada', 404);
      }
      if (relocation.status !== 'pending') {
        throw new AppError(
          'conflict',
          'Solo se pueden aplicar reubicaciones pendientes',
          409,
        );
      }

      const employee = await assertEmployee(
        client,
        actor.tenantId,
        relocation.employee_id,
      );
      const destination = await getDestination(client, actor.tenantId, {
        siteId: relocation.destination_site_id,
        areaId: relocation.destination_area_id,
        positionId: relocation.destination_position_id,
      });
      const currentRestrictions = await getActiveRestrictions(
        client,
        actor.tenantId,
        relocation.employee_id,
      );
      const snapshot = Array.isArray(relocation.restriction_snapshot)
        ? relocation.restriction_snapshot
        : [];
      if (
        restrictionSignature(snapshot) !==
        restrictionSignature(currentRestrictions)
      ) {
        throw new AppError(
          'conflict',
          'Las restricciones del colaborador cambiaron desde que se creó la reubicación. Cancélala y registra una nueva.',
          409,
        );
      }

      if (
        currentRestrictions.length > 0 &&
        !relocation.compatibility_confirmed
      ) {
        throw new AppError(
          'bad_request',
          'La reubicación no tiene la confirmación de compatibilidad exigida por las restricciones activas',
          400,
        );
      }

      const compatibility = assessRelocationCompatibility(
        employee.risk_level,
        destination.risk_level,
        currentRestrictions,
      );
      if (compatibility.blocked) {
        throw new AppError(
          'unprocessable_entity',
          'El puesto destino ya no es compatible con las restricciones activas',
          422,
          { reasons: compatibility.reasons },
        );
      }

      const result = await client.query<{
        result: {
          ok: boolean;
          error?: string;
          relocation_id?: string;
          employee_id?: string;
        };
      }>('SELECT app.apply_job_relocation($1) AS result', [id]);
      const outcome = result.rows[0]?.result;

      if (!outcome?.ok) {
        switch (outcome?.error) {
          case 'not_found':
            throw new AppError('not_found', 'Reubicación no encontrada', 404);
          case 'invalid_status':
            throw new AppError(
              'conflict',
              'La reubicación ya fue aplicada o cancelada',
              409,
            );
          case 'employee_not_found':
            throw new AppError('not_found', 'El colaborador no existe', 404);
          case 'origin_changed':
            throw new AppError(
              'conflict',
              'El colaborador cambió de sede, área o cargo desde que se creó la reubicación',
              409,
            );
          case 'tenant_read_only':
            throw new AppError(
              'tenant_read_only',
              'La empresa está en solo lectura',
              409,
            );
          case 'forbidden':
            throw new AppError(
              'forbidden',
              'No tienes permiso para aplicar reubicaciones',
              403,
            );
          default:
            throw new AppError(
              'internal_error',
              'No se pudo aplicar la reubicación',
              500,
            );
        }
      }

      return { id, status: 'applied' };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function cancelRelocation(
  pool: Pool,
  actor: RelocationActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{ id: string; status: string }>(
        `SELECT id, status::text AS status
           FROM hr.job_relocations
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      const relocation = existing.rows[0];
      if (!relocation) {
        throw new AppError('not_found', 'Reubicación no encontrada', 404);
      }
      if (relocation.status !== 'pending') {
        throw new AppError(
          'conflict',
          'Solo se pueden cancelar reubicaciones pendientes',
          409,
        );
      }

      await client.query(
        `UPDATE hr.job_relocations
            SET status = 'cancelled', updated_at = now()
          WHERE id = $1`,
        [id],
      );
      return { id, status: 'cancelled' };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}
