import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { CreateSiteInput, UpdateSiteInput } from './schemas.js';

export interface SiteActor {
  tenantId: string;
  userId: string;
  requestId: string;
  tenantWide: boolean;
}

export type RiskLevel = 'I' | 'II' | 'III' | 'IV' | 'V';

const RISK_LEVEL_VALUES: readonly RiskLevel[] = ['I', 'II', 'III', 'IV', 'V'];

/**
 * node-postgres no parsea arreglos de tipos enum personalizados; los devuelve
 * como un string crudo ("{I,II,III}"). Esta función garantiza siempre un
 * arreglo real de RiskLevel, sea que llegue como arreglo, como string o como
 * null/undefined.
 */
function normalizeRiskLevels(value: unknown): RiskLevel[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is RiskLevel =>
      RISK_LEVEL_VALUES.includes(item as RiskLevel),
    );
  }
  if (value === null || value === undefined) {
    return [];
  }
  if (typeof value === 'string') {
    const body = value.trim().replace(/^\{/, '').replace(/\}$/, '');
    if (body === '') return [];
    return body
      .split(',')
      .map((part) => part.trim().replace(/^"|"$/g, ''))
      .filter((part): part is RiskLevel =>
        RISK_LEVEL_VALUES.includes(part as RiskLevel),
      );
  }
  return [];
}

interface SiteRow {
  id: string;
  code: string;
  name: string;
  address: string | null;
  city: string | null;
  department: string | null;
  risk_level: RiskLevel | null;
  is_main: boolean;
  status: string;
  created_at: Date;
  updated_at: Date;
}

interface CurrentSiteRow {
  id: string;
  is_main: boolean;
}

interface SitePlanLimitsRow {
  plan_code: string;
  plan_name: string;
  contracted_users: number;
  site_count: number;
  allowed_risk_levels: RiskLevel[];
}

export interface SitePlanLimits {
  plan_code: string;
  plan_name: string;
  max_sites: number;
  site_count: number;
  remaining_sites: number;
  allowed_risk_levels: RiskLevel[];
}

const SITE_COLUMNS = `id, code, name, address, city, department, risk_level,
                     is_main, status, created_at, updated_at`;

async function assertWriteAllowed(
  client: PoolClient,
  tenantId: string,
): Promise<void> {
  const result = await client.query<{ allowed: boolean }>(
    'SELECT app.tenant_write_allowed($1) AS allowed',
    [tenantId],
  );

  if (!result.rows[0]?.allowed) {
    throw new AppError(
      'tenant_read_only',
      'La empresa está en modo de solo lectura. No se pueden guardar cambios.',
      423,
    );
  }
}

async function fetchSitePlanLimits(
  client: PoolClient,
  tenantId: string,
): Promise<SitePlanLimits | null> {
  const result = await client.query<SitePlanLimitsRow>(
    `SELECT plan_code, plan_name, contracted_users, site_count,
            allowed_risk_levels
       FROM app.site_plan_limits($1)`,
    [tenantId],
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    plan_code: row.plan_code,
    plan_name: row.plan_name,
    max_sites: row.contracted_users,
    site_count: row.site_count,
    remaining_sites: Math.max(row.contracted_users - row.site_count, 0),
    allowed_risk_levels: normalizeRiskLevels(row.allowed_risk_levels),
  };
}

function assertRiskAllowed(
  limits: SitePlanLimits | null,
  riskLevel: RiskLevel | null | undefined,
): void {
  if (!limits) {
    throw new AppError(
      'subscription_required',
      'La empresa no tiene una suscripción activa',
      422,
    );
  }

  if (riskLevel && !limits.allowed_risk_levels.includes(riskLevel)) {
    throw new AppError(
      'site_risk_not_allowed',
      `El riesgo ${riskLevel} no está incluido en el plan ${limits.plan_name}. ` +
        `Tu plan permite los riesgos ${limits.allowed_risk_levels.join(', ')}. ` +
        'Si necesitas operar con un riesgo más alto, mejora tu plan y ponte en contacto con nuestro equipo comercial.',
      422,
      {
        requested_risk_level: riskLevel,
        allowed_risk_levels: limits.allowed_risk_levels,
        plan_code: limits.plan_code,
      },
    );
  }
}

function assertSiteLimit(limits: SitePlanLimits | null): void {
  if (!limits) {
    throw new AppError(
      'subscription_required',
      'La empresa no tiene una suscripción activa',
      422,
    );
  }

  if (limits.site_count >= limits.max_sites) {
    throw new AppError(
      'site_limit_reached',
      `La empresa alcanzó el límite de ${limits.max_sites} sedes permitido por su plan. Aumenta las licencias contratadas para registrar más sedes.`,
      422,
    );
  }
}

export async function listSites(pool: Pool, actor: SiteActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const result = await client.query<SiteRow>(
        `SELECT ${SITE_COLUMNS}
           FROM core.sites
          WHERE tenant_id = $1
            AND deleted_at IS NULL
          ORDER BY is_main DESC, name`,
        [actor.tenantId],
      );

      const limits = await fetchSitePlanLimits(client, actor.tenantId);

      return {
        items: result.rows,
        total: result.rows.length,
        limits,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createSite(
  pool: Pool,
  input: CreateSiteInput,
  actor: SiteActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      await assertWriteAllowed(client, actor.tenantId);

      const limits = await fetchSitePlanLimits(client, actor.tenantId);
      assertSiteLimit(limits);
      assertRiskAllowed(limits, input.risk_level ?? null);

      const result = await client.query<SiteRow>(
        `INSERT INTO core.sites (
           tenant_id, code, name, address, city, department, risk_level,
           is_main, status, created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, false, $8, $9, $9
         )
         RETURNING ${SITE_COLUMNS}`,
        [
          actor.tenantId,
          input.code,
          input.name,
          input.address ?? null,
          input.city ?? null,
          input.department ?? null,
          input.risk_level ?? null,
          input.status,
          actor.userId,
        ],
      );

      const site = result.rows[0];
      if (!site) {
        throw new AppError('internal_error', 'No se pudo crear la sede', 500);
      }
      return site;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSite(
  pool: Pool,
  siteId: string,
  input: UpdateSiteInput,
  actor: SiteActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      await assertWriteAllowed(client, actor.tenantId);

      const currentResult = await client.query<CurrentSiteRow>(
        `SELECT id, is_main
           FROM core.sites
          WHERE id = $1
            AND tenant_id = $2
            AND deleted_at IS NULL`,
        [siteId, actor.tenantId],
      );

      const current = currentResult.rows[0];
      if (!current) {
        throw new AppError('not_found', 'Sede no encontrada', 404);
      }

      const limits = await fetchSitePlanLimits(client, actor.tenantId);
      assertRiskAllowed(limits, input.risk_level ?? null);

      if (input.is_main !== undefined) {
        if (!actor.tenantWide) {
          throw new AppError(
            'forbidden',
            'Solo un usuario con alcance de empresa puede cambiar la sede principal',
            403,
          );
        }

        if (input.is_main === false && current.is_main) {
          throw new AppError(
            'unprocessable_entity',
            'Debe existir una sede principal. Marca otra sede como principal.',
            422,
          );
        }

        if (input.is_main) {
          await client.query(
            `UPDATE core.sites
                SET is_main = false,
                    updated_by = $3
              WHERE tenant_id = $1
                AND id <> $2
                AND is_main = true
                AND deleted_at IS NULL`,
            [actor.tenantId, siteId, actor.userId],
          );
        }
      }

      const values: unknown[] = [];
      const sets: string[] = [];
      const updatableFields = [
        'name',
        'address',
        'city',
        'department',
        'risk_level',
        'status',
        'is_main',
      ] as const;

      for (const field of updatableFields) {
        const value = input[field];
        if (value === undefined) continue;
        values.push(value);
        sets.push(`${field} = $${values.length}`);
      }

      values.push(actor.userId);
      sets.push(`updated_by = $${values.length}`);
      values.push(siteId);
      const siteIdIndex = values.length;
      values.push(actor.tenantId);
      const tenantIdIndex = values.length;

      const result = await client.query<SiteRow>(
        `UPDATE core.sites
            SET ${sets.join(', ')}
          WHERE id = $${siteIdIndex}
            AND tenant_id = $${tenantIdIndex}
            AND deleted_at IS NULL
        RETURNING ${SITE_COLUMNS}`,
        values,
      );

      const site = result.rows[0];
      if (!site) {
        throw new AppError('not_found', 'Sede no encontrada', 404);
      }
      return site;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
