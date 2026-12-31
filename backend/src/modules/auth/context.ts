import type { Pool } from 'pg';
import {
  setTenantContext,
  setUserContext,
  withTransaction,
} from '../../lib/db.js';

export interface FreshAuthContext {
  tenant_slug: string;
  membership_id: string;
  roles: string[];
  permissions: string[];
  site_ids: string[];
  tenant_wide: boolean;
  employee_id: string | null;
  can_review_requests: boolean;
  enabled_features: string[];
}

interface ContextRow {
  tenant_slug: string;
  membership_id: string;
  roles: string[] | string | null;
  permissions: string[] | string | null;
  site_ids: string[] | string | null;
  tenant_wide: boolean;
}

interface EmployeeRow {
  id: string;
}

function normalizeArray(value: string[] | string | null): string[] {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  if (typeof value !== 'string') return [];

  const body = value.trim().replace(/^\{/, '').replace(/\}$/, '');
  if (body === '') return [];
  return body
    .split(',')
    .map((part) => part.trim().replace(/^"|"$/g, ''))
    .filter(Boolean);
}

/**
 * Recalcula roles, permisos, sedes y colaborador desde la base de datos.
 *
 * Los claims del JWT pueden quedar desactualizados después de una migración
 * o de una asignación de rol. /v1/auth/context usa esta función para que la
 * UI vea el estado real sin obligar al usuario a cerrar sesión.
 */
export async function getFreshAuthContext(
  pool: Pool,
  input: { tenantId: string; userId: string; requestId: string },
): Promise<FreshAuthContext | null> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        input.tenantId,
        input.userId,
        input.requestId,
      );

      const contextResult = await client.query<ContextRow>(
        `SELECT m.id AS membership_id, t.slug AS tenant_slug,
                COALESCE(
                  array_agg(DISTINCT r.code) FILTER (WHERE r.code IS NOT NULL),
                  ARRAY[]::text[]
                ) AS roles,
                COALESCE(
                  array_agg(DISTINCT rp.permission_code)
                    FILTER (WHERE rp.permission_code IS NOT NULL),
                  ARRAY[]::text[]
                ) AS permissions,
                COALESCE(
                  array_agg(DISTINCT mr.site_id)
                    FILTER (WHERE mr.site_id IS NOT NULL),
                  ARRAY[]::uuid[]
                ) AS site_ids,
                COALESCE(bool_or(mr.site_id IS NULL), false) AS tenant_wide
           FROM core.memberships m
           JOIN core.tenants t ON t.id = m.tenant_id AND t.deleted_at IS NULL
           LEFT JOIN core.membership_roles mr ON mr.membership_id = m.id
           LEFT JOIN core.roles r ON r.id = mr.role_id AND r.deleted_at IS NULL
           LEFT JOIN core.role_permissions rp ON rp.role_id = mr.role_id
          WHERE m.id = app.current_membership_id()
            AND m.tenant_id = $1
            AND m.user_id = $2
            AND m.status = 'active'
            AND m.deleted_at IS NULL
          GROUP BY m.id, t.slug`,
        [input.tenantId, input.userId],
      );

      const context = contextResult.rows[0];
      if (!context) return null;

      const employeeResult = await client.query<EmployeeRow>(
        `SELECT e.id
           FROM hr.employees e
          WHERE e.tenant_id = $1
            AND e.user_id = $2
            AND e.deleted_at IS NULL
          ORDER BY e.created_at
          LIMIT 1`,
        [input.tenantId, input.userId],
      );

      const reviewResult = await client.query<{ allowed: boolean }>(
        'SELECT app.can_review_employee_requests() AS allowed',
      );

      const featuresResult = await client.query<{ features: string[] | null }>(
        `SELECT COALESCE(array_agg(feature_code ORDER BY feature_code), ARRAY[]::text[]) AS features
           FROM core.tenant_features
          WHERE tenant_id = $1 AND enabled = true`,
        [input.tenantId],
      );

      return {
        tenant_slug: context.tenant_slug,
        membership_id: context.membership_id,
        roles: normalizeArray(context.roles),
        permissions: normalizeArray(context.permissions),
        site_ids: normalizeArray(context.site_ids),
        tenant_wide: Boolean(context.tenant_wide),
        employee_id: employeeResult.rows[0]?.id ?? null,
        can_review_requests: Boolean(reviewResult.rows[0]?.allowed),
        enabled_features: normalizeArray(featuresResult.rows[0]?.features ?? []),
      };
    });
  } catch {
    // Si el contexto no se puede recalcular, la ruta usa los claims del JWT.
    return null;
  }
}

/**
 * Recalcula si el usuario es superadministrador de plataforma.
 *
 * No se usa el tenant: un superadmin no pertenece a ninguna empresa. Sirve
 * para que un JWT emitido antes de crear/restaurar el registro de plataforma
 * no expulse al usuario del panel.
 */
export async function isPlatformAdminUser(
  pool: Pool,
  input: { userId: string; requestId: string },
): Promise<boolean> {
  try {
    return await withTransaction(pool, async (client) => {
      await setUserContext(client, input.userId, input.requestId);
      const result = await client.query<{ allowed: boolean }>(
        'SELECT app.is_platform_admin() AS allowed',
      );
      return Boolean(result.rows[0]?.allowed);
    });
  } catch {
    return false;
  }
}
