import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { setPlatformContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { env } from '../../../config/env.js';
import {
  deleteAuthUser,
  setAuthUserPassword,
  upsertAuthUser,
} from '../../../lib/auth-admin.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateTenantInput,
  ListTenantsQuery,
  UpdateSubscriptionInput,
  UpdateTenantInput,
} from './schemas.js';

export interface PlatformActor {
  userId: string;
  requestId: string;
}

type RiskLevel = 'I' | 'II' | 'III' | 'IV' | 'V';

interface TenantRow {
  id: string;
  slug: string;
  legal_name: string;
  display_name: string;
  status: string;
  risk_level: string;
  worker_count: number;
  created_at: Date;
}

interface SubscriptionRow {
  id: string;
  plan_code: string;
  status: string;
  contracted_users: number;
  billing_cycle: string;
  current_period_end: Date | null;
  trial_ends_at: Date | null;
}

interface SiteRow {
  id: string;
  code: string;
  name: string;
  is_main: boolean;
  status: string;
}

interface TenantListItemRow {
  id: string;
  slug: string;
  legal_name: string;
  display_name: string;
  status: string;
  risk_level: string;
  worker_count: number;
  created_at: Date;
  plan_code: string | null;
  billing_status: string | null;
  billing_cycle: string | null;
  contracted_users: number | null;
  site_count: number;
  pesv_enabled: boolean;
}

interface TenantDetailRow {
  id: string;
  slug: string;
  legal_name: string;
  display_name: string;
  tax_id: string;
  tax_id_type: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  department: string | null;
  country_code: string;
  status: string;
  risk_level: string;
  worker_count: number;
  timezone: string;
  currency: string;
  created_at: Date;
  updated_at: Date;
  subscription_id: string | null;
  plan_code: string | null;
  billing_status: string | null;
  contracted_users: number | null;
  billing_cycle: string | null;
  current_period_end: Date | null;
  trial_ends_at: Date | null;
  sites: TenantSiteRow[];
}

interface TenantSiteRow {
  id: string;
  code: string;
  name: string;
  risk_level: string | null;
  is_main: boolean;
  status: string;
}

interface LicenseUsageRow {
  contracted_users: number;
  active_employees: number;
  usage_pct: string | null;
  warning: boolean;
  over_limit: boolean;
  status: string;
}

interface UpdatedTenantRow {
  id: string;
  slug: string;
  legal_name: string;
  display_name: string;
  status: string;
  risk_level: string;
  worker_count: number;
  updated_at: Date;
}

interface SubscriptionStateRow {
  id: string;
  plan_code: string;
  status: string;
  contracted_users: number;
  billing_cycle: string;
}

interface UpdatedSubscriptionRow {
  id: string;
  tenant_id: string;
  plan_code: string;
  status: string;
  contracted_users: number;
  billing_cycle: string;
  current_period_end: Date | null;
  trial_ends_at: Date | null;
  blocked_at: Date | null;
  blocked_by: string | null;
}

function firstRow<T extends QueryResultRow>(
  result: QueryResult<T>,
  message: string,
): T {
  const row = result.rows[0];
  if (!row) {
    throw new AppError('internal_error', message, 500);
  }
  return row;
}

function tenantUrls(slug: string) {
  // Los enlaces que abre el usuario en el navegador se construyen contra la
  // URL donde realmente se sirve el frontend (dominio principal).
  const base = env.APP_PUBLIC_URL;
  return {
    public_url: base,
    login_url: `${base}/login`,
    local_public_path: `/empresa/${slug}`,
    local_login_path: `/empresa/${slug}/login`,
  };
}

export interface TenantAdminAccount {
  user_id: string;
  membership_id: string;
  email: string;
  full_name: string;
  created: boolean;
}

async function systemRoleId(
  client: PoolClient,
  code: string,
): Promise<string> {
  const role = await client.query<{ id: string }>(
    `SELECT id
       FROM core.roles
      WHERE tenant_id IS NULL
        AND code = $1
        AND deleted_at IS NULL
      LIMIT 1`,
    [code],
  );
  return firstRow(role, `No está configurado el rol ${code}`).id;
}

/**
 * Crea (o reutiliza) el usuario de Auth del administrador y le asigna la
 * membresía company_admin de la empresa. Se ejecuta después de crear la
 * empresa, fuera de la transacción principal.
 */
async function provisionTenantAccount(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
  input: { email: string; full_name: string; password: string },
  roleCode = 'company_admin',
): Promise<TenantAdminAccount> {
  // El superadmin es el único que puede definir la contraseña de una cuenta
  // existente (p. ej. al restablecer el acceso de un administrador).
  const auth = await upsertAuthUser(
    {
      email: input.email,
      password: input.password,
      fullName: input.full_name,
    },
    { allowExisting: false },
  );

  try {
    const membershipId = await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      const roleId = await systemRoleId(client, roleCode);
      const result = await client.query<{ membership_id: string }>(
        `SELECT app.provision_user_membership($1, $2, $3, $4, NULL, NULL)
           AS membership_id`,
        [tenantId, auth.userId, input.full_name, roleId],
      );
      return firstRow(result, 'No se pudo asignar el rol').membership_id;
    });

    return {
      user_id: auth.userId,
      membership_id: membershipId,
      email: input.email.trim().toLowerCase(),
      full_name: input.full_name,
      created: auth.created,
    };
  } catch (error) {
    if (auth.created) await deleteAuthUser(auth.userId);
    throw mapPostgresError(error);
  }
}

export async function createTenant(
  pool: Pool,
  input: CreateTenantInput,
  actor: PlatformActor,
) {
  let created: {
    tenant: TenantRow;
    subscription: SubscriptionRow;
    site: SiteRow;
  };

  try {
    created = await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const allowedRiskResult = await client.query<{
        allowed_risk_levels: RiskLevel[];
      }>(
        `SELECT app.plan_allowed_risk_levels($1) AS allowed_risk_levels`,
        [input.plan_code],
      );
      const allowedRiskLevels =
        allowedRiskResult.rows[0]?.allowed_risk_levels ?? [];

      if (allowedRiskLevels.length === 0) {
        throw new AppError(
          'plan_eligibility_missing',
          'El plan no tiene elegibilidad de riesgo configurada',
          422,
        );
      }

      if (!allowedRiskLevels.includes(input.risk_level)) {
        throw new AppError(
          'plan_upgrade_required',
          `El riesgo ${input.risk_level} no es compatible con el plan ${input.plan_code}. Riesgos permitidos: ${allowedRiskLevels.join(', ')}.`,
          422,
        );
      }

      const siteRisk = input.site.risk_level ?? input.risk_level;
      if (!allowedRiskLevels.includes(siteRisk)) {
        throw new AppError(
          'site_risk_not_allowed',
          `El riesgo ${siteRisk} supera el permitido por el plan ${input.plan_code}. Riesgos permitidos: ${allowedRiskLevels.join(', ')}.`,
          422,
        );
      }

      await systemRoleId(client, 'company_admin');

      const tenantResult = await client.query<TenantRow>(
        `INSERT INTO core.tenants (
           slug, legal_name, display_name, tax_id, tax_id_type, email, phone,
           address, city, department, country_code, status, risk_level,
           created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
           $14, $12, $13, $13
         )
         RETURNING id, slug, legal_name, display_name, status, risk_level,
                   worker_count, created_at`,
        [
          input.slug,
          input.legal_name,
          input.display_name,
          input.tax_id,
          input.tax_id_type,
          input.email ?? null,
          input.phone ?? null,
          input.address ?? null,
          input.city ?? null,
          input.department ?? null,
          input.country_code,
          input.risk_level,
          actor.userId,
          input.activate ? 'active' : 'onboarding',
        ],
      );

      const tenant = firstRow(tenantResult, 'No se pudo crear la empresa');

      const subscriptionResult = await client.query<SubscriptionRow>(
        `INSERT INTO billing.subscriptions (
           tenant_id, plan_code, status, contracted_users, billing_cycle,
           starts_at, current_period_start, current_period_end, trial_ends_at,
           created_by, updated_by
         ) VALUES (
           $1, $2, $6, $3, $4,
           now(), now(), now() + interval '30 days',
           $7, $5, $5
         )
         RETURNING id, plan_code, status, contracted_users, billing_cycle,
                   current_period_end, trial_ends_at`,
        [
          tenant.id,
          input.plan_code,
          input.contracted_users,
          input.billing_cycle,
          actor.userId,
          input.activate ? 'active' : 'trialing',
          input.activate ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        ],
      );

      const subscription = firstRow(
        subscriptionResult,
        'No se pudo crear la suscripción',
      );

      const siteResult = await client.query<SiteRow>(
        `INSERT INTO core.sites (
           tenant_id, code, name, address, city, department, risk_level,
           is_main, status, created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, true, 'active', $8, $8
         )
         RETURNING id, code, name, is_main, status`,
        [
          tenant.id,
          input.site.code,
          input.site.name,
          input.site.address ?? null,
          input.site.city ?? null,
          input.site.department ?? null,
          input.site.risk_level ?? null,
          actor.userId,
        ],
      );

      const site = firstRow(siteResult, 'No se pudo crear la sede principal');

      await client.query(
        `INSERT INTO core.tenant_features
           (tenant_id, feature_code, enabled, enabled_by, enabled_at)
         VALUES ($1, 'pesv', $2, $3, CASE WHEN $2 THEN now() ELSE NULL END)
         ON CONFLICT (tenant_id, feature_code) DO UPDATE SET
           enabled = EXCLUDED.enabled,
           enabled_by = EXCLUDED.enabled_by,
           enabled_at = CASE WHEN EXCLUDED.enabled THEN now() ELSE core.tenant_features.enabled_at END,
           updated_at = now()`,
        [tenant.id, Boolean(input.enable_pesv), actor.userId],
      );

      return { tenant, subscription, site };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }

  let admin: TenantAdminAccount;
  try {
    admin = await provisionTenantAccount(pool, created.tenant.id, actor, {
      email: input.admin.email,
      full_name: input.admin.full_name,
      password: input.admin.password,
    });
  } catch (error) {
    // Sin administrador la empresa queda inutilizable: se revierte.
    await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      await client.query('DELETE FROM core.tenants WHERE id = $1', [
        created.tenant.id,
      ]);
    }).catch((rollbackError) => {
      console.error(
        `[platform] No se pudo revertir la empresa ${created.tenant.id}: ${rollbackError?.message ?? 'error desconocido'}`,
      );
    });
    throw error;
  }

  return {
    ...created,
    admin,
    ...tenantUrls(created.tenant.slug),
  };
}

/**
 * Lista los administradores (company_admin) de una empresa.
 */
export async function listTenantAdmins(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      firstRow(
        await client.query<{ id: string }>(
          'SELECT id FROM core.tenants WHERE id = $1 AND deleted_at IS NULL',
          [tenantId],
        ),
        'Empresa no encontrada',
      );
      const result = await client.query<{
        user_id: string;
        email: string;
        full_name: string;
        status: string;
        is_owner: boolean;
        created_at: Date;
      }>(
        `SELECT DISTINCT m.user_id, m.email::text AS email, m.full_name,
                m.status::text AS status, m.is_owner, m.created_at
           FROM core.memberships m
           JOIN core.membership_roles mr ON mr.membership_id = m.id
           JOIN core.roles r ON r.id = mr.role_id
          WHERE m.tenant_id = $1
            AND m.deleted_at IS NULL
            AND r.code = 'company_admin'
          ORDER BY m.created_at`,
        [tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * El superadmin crea un administrador adicional para una empresa existente.
 */
export async function createTenantAdmin(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
  input: { email: string; full_name: string; password: string },
) {
  try {
    await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      firstRow(
        await client.query<{ id: string }>(
          'SELECT id FROM core.tenants WHERE id = $1 AND deleted_at IS NULL',
          [tenantId],
        ),
        'Empresa no encontrada',
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
  return provisionTenantAccount(pool, tenantId, actor, input, 'company_admin');
}

/**
 * Lista los auditores del Ministerio asignados a una empresa.
 */
export async function listTenantAuditors(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      firstRow(
        await client.query<{ id: string }>(
          'SELECT id FROM core.tenants WHERE id = $1 AND deleted_at IS NULL',
          [tenantId],
        ),
        'Empresa no encontrada',
      );
      const result = await client.query<{
        user_id: string;
        email: string;
        full_name: string;
        status: string;
        created_at: Date;
      }>(
        `SELECT DISTINCT m.user_id, m.email::text AS email, m.full_name,
                m.status::text AS status, m.created_at
           FROM core.memberships m
           JOIN core.membership_roles mr ON mr.membership_id = m.id
           JOIN core.roles r ON r.id = mr.role_id
          WHERE m.tenant_id = $1
            AND m.deleted_at IS NULL
            AND r.code = 'auditor'
          ORDER BY m.created_at`,
        [tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * El superadmin crea una cuenta de auditor externo para una empresa.
 */
export async function createTenantAuditor(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
  input: { email: string; full_name: string; password: string },
) {
  try {
    await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      firstRow(
        await client.query<{ id: string }>(
          'SELECT id FROM core.tenants WHERE id = $1 AND deleted_at IS NULL',
          [tenantId],
        ),
        'Empresa no encontrada',
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
  return provisionTenantAccount(pool, tenantId, actor, input, 'auditor');
}

/**
 * El superadmin cambia la contraseña de un administrador de la empresa.
 */
export async function setTenantAdminPassword(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
  input: { email: string; password: string },
) {
  const admin = await withTransaction(pool, async (client) => {
    await setPlatformContext(client, actor.userId, actor.requestId);
    const result = await client.query<{ user_id: string | null; full_name: string; status: string }>(
      `SELECT m.user_id, m.full_name, m.status::text AS status
         FROM core.memberships m
         JOIN core.membership_roles mr ON mr.membership_id = m.id
         JOIN core.roles r ON r.id = mr.role_id
        WHERE m.tenant_id = $1
          AND lower(m.email::text) = lower($2)
          AND r.code = 'company_admin'
          AND m.deleted_at IS NULL
        LIMIT 1`,
      [tenantId, input.email],
    );
    return result.rows[0] ?? null;
  }).catch((error: unknown) => {
    throw mapPostgresError(error);
  });

  if (!admin) {
    throw new AppError(
      'not_found',
      'El correo no corresponde a un administrador de esta empresa',
      404,
    );
  }
  if (!admin.user_id) {
    throw new AppError(
      'bad_request',
      'El administrador no tiene una cuenta vinculada',
      400,
    );
  }
  if (admin.status !== 'active') {
    throw new AppError(
      'bad_request',
      'El administrador no está activo',
      400,
    );
  }

  await setAuthUserPassword(admin.user_id!, input.password);

  return {
    email: input.email,
    message:
      'Contraseña actualizada. El administrador puede iniciar sesión con su correo y la nueva contraseña.',
  };
}

export async function listTenants(
  pool: Pool,
  input: ListTenantsQuery,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const search = input.search?.trim() || null;
      const status = input.status ?? null;
      const offset = (input.page - 1) * input.page_size;

      const itemsResult = await client.query<TenantListItemRow>(
        `SELECT t.id, t.slug, t.legal_name, t.display_name, t.status,
                t.risk_level, t.worker_count, t.created_at,
                s.plan_code, s.status AS billing_status, s.contracted_users,
                s.billing_cycle,
                EXISTS (
                  SELECT 1
                    FROM core.tenant_features tf
                   WHERE tf.tenant_id = t.id
                     AND tf.feature_code = 'pesv'
                     AND tf.enabled = true
                ) AS pesv_enabled,
                (
                  SELECT count(*)::int
                    FROM core.sites st
                   WHERE st.tenant_id = t.id
                     AND st.deleted_at IS NULL
                ) AS site_count
           FROM core.tenants t
           LEFT JOIN billing.subscriptions s ON s.tenant_id = t.id
          WHERE t.deleted_at IS NULL
            AND (
              $1::text IS NULL
              OR t.slug::text ILIKE '%' || $1 || '%'
              OR t.display_name ILIKE '%' || $1 || '%'
            )
            AND ($2::text IS NULL OR t.status::text = $2)
          ORDER BY t.created_at DESC
          LIMIT $3 OFFSET $4`,
        [search, status, input.page_size, offset],
      );

      const totalResult = await client.query<{ total: number }>(
        `SELECT count(*)::int AS total
           FROM core.tenants t
          WHERE t.deleted_at IS NULL
            AND (
              $1::text IS NULL
              OR t.slug::text ILIKE '%' || $1 || '%'
              OR t.display_name ILIKE '%' || $1 || '%'
            )
            AND ($2::text IS NULL OR t.status::text = $2)`,
        [search, status],
      );

      return {
        items: itemsResult.rows,
        total: totalResult.rows[0]?.total ?? 0,
        page: input.page,
        page_size: input.page_size,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getTenant(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const tenantResult = await client.query<TenantDetailRow>(
        `SELECT t.id, t.slug, t.legal_name, t.display_name, t.tax_id,
                t.tax_id_type, t.email, t.phone, t.address, t.city,
                t.department, t.country_code, t.status, t.risk_level,
                t.worker_count, t.timezone, t.currency, t.created_at,
                t.updated_at,
                s.id AS subscription_id, s.plan_code,
                s.status AS billing_status, s.contracted_users,
                s.billing_cycle, s.current_period_end, s.trial_ends_at,
                COALESCE((
                  SELECT json_agg(
                    json_build_object(
                      'id', st.id,
                      'code', st.code,
                      'name', st.name,
                      'risk_level', st.risk_level,
                      'is_main', st.is_main,
                      'status', st.status
                    )
                    ORDER BY st.is_main DESC, st.name
                  )
                    FROM core.sites st
                   WHERE st.tenant_id = t.id
                     AND st.deleted_at IS NULL
                ), '[]'::json) AS sites
           FROM core.tenants t
           LEFT JOIN billing.subscriptions s ON s.tenant_id = t.id
          WHERE t.id = $1
            AND t.deleted_at IS NULL`,
        [tenantId],
      );

      const tenant = tenantResult.rows[0];
      if (!tenant) {
        throw new AppError('not_found', 'Empresa no encontrada', 404);
      }

      const usageResult = await client.query<LicenseUsageRow>(
        `SELECT contracted_users, active_employees, usage_pct, warning,
                over_limit, status
           FROM app.license_usage($1)`,
        [tenantId],
      );

      const featuresResult = await client.query<{
        feature_code: string;
        enabled: boolean;
        enabled_at: Date | null;
      }>(
        `SELECT feature_code, enabled, enabled_at
           FROM core.tenant_features
          WHERE tenant_id = $1
          ORDER BY feature_code`,
        [tenantId],
      );

      return {
        ...tenant,
        license_usage: usageResult.rows[0] ?? null,
        features: featuresResult.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listTenantFeatures(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      const tenant = await client.query(
        'SELECT 1 FROM core.tenants WHERE id = $1 AND deleted_at IS NULL',
        [tenantId],
      );
      if (tenant.rowCount === 0) {
        throw new AppError('not_found', 'Empresa no encontrada', 404);
      }
      const result = await client.query<{
        feature_code: string;
        enabled: boolean;
        enabled_at: Date | null;
      }>(
        `SELECT feature_code, enabled, enabled_at
           FROM core.tenant_features
          WHERE tenant_id = $1
          ORDER BY feature_code`,
        [tenantId],
      );
      const byCode = new Map(
        result.rows.map((row) => [row.feature_code, row]),
      );
      const items = (['pesv'] as const).map((feature_code) => {
        const row = byCode.get(feature_code);
        return {
          feature_code,
          enabled: Boolean(row?.enabled),
          enabled_at: row?.enabled_at ?? null,
        };
      });
      return { items };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function setTenantFeature(
  pool: Pool,
  tenantId: string,
  feature: 'pesv',
  enabled: boolean,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      const tenant = await client.query(
        'SELECT 1 FROM core.tenants WHERE id = $1 AND deleted_at IS NULL',
        [tenantId],
      );
      if (tenant.rowCount === 0) {
        throw new AppError('not_found', 'Empresa no encontrada', 404);
      }
      const result = await client.query<{
        feature_code: string;
        enabled: boolean;
        enabled_at: Date | null;
      }>(
        `INSERT INTO core.tenant_features
           (tenant_id, feature_code, enabled, enabled_by, enabled_at)
         VALUES ($1, $2, $3, $4, CASE WHEN $3 THEN now() ELSE NULL END)
         ON CONFLICT (tenant_id, feature_code) DO UPDATE SET
           enabled = EXCLUDED.enabled,
           enabled_by = EXCLUDED.enabled_by,
           enabled_at = CASE WHEN EXCLUDED.enabled THEN now() ELSE core.tenant_features.enabled_at END,
           updated_at = now()
         RETURNING feature_code, enabled, enabled_at`,
        [tenantId, feature, enabled, actor.userId],
      );
      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getLicenseUsage(
  pool: Pool,
  tenantId: string,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const result = await client.query<LicenseUsageRow>(
        `SELECT contracted_users, active_employees, usage_pct, warning,
                over_limit, status
           FROM app.license_usage($1)`,
        [tenantId],
      );

      const usage = result.rows[0];
      if (!usage) {
        throw new AppError(
          'not_found',
          'La empresa no tiene una suscripción activa',
          404,
        );
      }

      return usage;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

const tenantColumnMap: Record<keyof UpdateTenantInput, string> = {
  legal_name: 'legal_name',
  display_name: 'display_name',
  tax_id: 'tax_id',
  tax_id_type: 'tax_id_type',
  email: 'email',
  phone: 'phone',
  address: 'address',
  city: 'city',
  department: 'department',
  country_code: 'country_code',
  status: 'status',
  risk_level: 'risk_level',
  worker_count: 'worker_count',
  timezone: 'timezone',
  currency: 'currency',
  logo_url: 'logo_url',
  primary_color: 'primary_color',
};

export async function updateTenant(
  pool: Pool,
  tenantId: string,
  input: UpdateTenantInput,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const values: unknown[] = [];
      const sets: string[] = [];

      for (const [key, value] of Object.entries(input)) {
        if (value === undefined) continue;
        values.push(value);
        sets.push(
          `${tenantColumnMap[key as keyof UpdateTenantInput]} = $${values.length}`,
        );
      }

      values.push(actor.userId);
      sets.push(`updated_by = $${values.length}`);
      values.push(tenantId);

      const result = await client.query<UpdatedTenantRow>(
        `UPDATE core.tenants
            SET ${sets.join(', ')}
          WHERE id = $${values.length}
            AND deleted_at IS NULL
        RETURNING id, slug, legal_name, display_name, status, risk_level,
                  worker_count, updated_at`,
        values,
      );

      const tenant = result.rows[0];
      if (!tenant) {
        throw new AppError('not_found', 'Empresa no encontrada', 404);
      }

      return tenant;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

const subscriptionColumnMap: Record<
  Exclude<keyof UpdateSubscriptionInput, 'status'>,
  string
> = {
  plan_code: 'plan_code',
  contracted_users: 'contracted_users',
  billing_cycle: 'billing_cycle',
};

export async function updateSubscription(
  pool: Pool,
  tenantId: string,
  input: UpdateSubscriptionInput,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const currentResult = await client.query<SubscriptionStateRow>(
        `SELECT id, plan_code, status, contracted_users, billing_cycle
           FROM billing.subscriptions
          WHERE tenant_id = $1
          FOR UPDATE`,
        [tenantId],
      );

      if (!currentResult.rows[0]) {
        throw new AppError(
          'not_found',
          'La empresa no tiene una suscripción',
          404,
        );
      }

      const siteCountResult = await client.query<{ site_count: number }>(
        `SELECT count(*)::int AS site_count
           FROM core.sites
          WHERE tenant_id = $1
            AND deleted_at IS NULL`,
        [tenantId],
      );
      const siteCount = siteCountResult.rows[0]?.site_count ?? 0;

      if (
        input.contracted_users !== undefined &&
        input.contracted_users < siteCount
      ) {
        throw new AppError(
          'site_limit_reached',
          `No puedes reducir a ${input.contracted_users} licencias: la empresa tiene ${siteCount} sedes registradas`,
          422,
        );
      }

      if (input.plan_code !== undefined) {
        const allowedRiskResult = await client.query<{
          allowed_risk_levels: RiskLevel[];
        }>(
          `SELECT app.plan_allowed_risk_levels($1) AS allowed_risk_levels`,
          [input.plan_code],
        );
        const allowedRiskLevels =
          allowedRiskResult.rows[0]?.allowed_risk_levels ?? [];

        if (allowedRiskLevels.length === 0) {
          throw new AppError(
            'plan_eligibility_missing',
            'El plan no tiene elegibilidad de riesgo configurada',
            422,
          );
        }

        const invalidSiteResult = await client.query<{
          code: string;
          risk_level: RiskLevel;
        }>(
          `SELECT code, risk_level
             FROM core.sites
            WHERE tenant_id = $1
              AND deleted_at IS NULL
              AND risk_level IS NOT NULL
              AND NOT (risk_level = ANY ($2::app.risk_level[]))
            ORDER BY created_at
            LIMIT 1`,
          [tenantId, allowedRiskLevels],
        );

        const invalidSite = invalidSiteResult.rows[0];
        if (invalidSite) {
          throw new AppError(
            'site_risk_not_allowed',
            `La sede ${invalidSite.code} tiene riesgo ${invalidSite.risk_level} y el plan ${input.plan_code} solo permite ${allowedRiskLevels.join(', ')}`,
            422,
          );
        }
      }

      if (input.contracted_users !== undefined) {
        const usageResult = await client.query<{
          active_employees: number;
        }>(
          `SELECT active_employees
             FROM app.license_usage($1)`,
          [tenantId],
        );
        const activeEmployees =
          usageResult.rows[0]?.active_employees ?? 0;

        if (input.contracted_users < activeEmployees) {
          throw new AppError(
            'license_limit_reached',
            `No puedes reducir a ${input.contracted_users} licencias: hay ${activeEmployees} colaboradores activos`,
            422,
          );
        }
      }

      const values: unknown[] = [];
      const sets: string[] = [];

      for (const [key, value] of Object.entries(input)) {
        if (value === undefined || key === 'status') continue;
        values.push(value);
        sets.push(
          `${subscriptionColumnMap[key as keyof typeof subscriptionColumnMap]} = $${values.length}`,
        );
      }

      if (input.status !== undefined) {
        values.push(input.status);
        sets.push(`status = $${values.length}`);

        if (input.status === 'blocked') {
          sets.push('blocked_at = now()');
          values.push(actor.userId);
          sets.push(`blocked_by = $${values.length}`);
        } else {
          sets.push('blocked_at = NULL');
          sets.push('blocked_by = NULL');
        }
      }

      values.push(actor.userId);
      sets.push(`updated_by = $${values.length}`);
      values.push(tenantId);

      const updatedResult = await client.query<UpdatedSubscriptionRow>(
        `UPDATE billing.subscriptions
            SET ${sets.join(', ')}
          WHERE tenant_id = $${values.length}
        RETURNING id, tenant_id, plan_code, status, contracted_users,
                  billing_cycle, current_period_end, trial_ends_at,
                  blocked_at, blocked_by`,
        values,
      );

      const subscription = updatedResult.rows[0];
      if (!subscription) {
        throw new AppError(
          'not_found',
          'La empresa no tiene una suscripción',
          404,
        );
      }

      const usageResult = await client.query<LicenseUsageRow>(
        `SELECT contracted_users, active_employees, usage_pct, warning,
                over_limit, status
           FROM app.license_usage($1)`,
        [tenantId],
      );

      return {
        subscription,
        license_usage: usageResult.rows[0] ?? null,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

