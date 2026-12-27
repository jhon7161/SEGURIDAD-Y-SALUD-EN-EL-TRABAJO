import type { FastifyRequest } from 'fastify';
import {
  authenticate,
  requirePermission,
  requireTenant,
} from '../../lib/auth.js';
import { setTenantContext, withTransaction } from '../../lib/db.js';
import { AppError } from '../../lib/errors.js';

export interface TenantRequestContext {
  tenantId: string;
  userId: string;
  requestId: string;
  tenantWide: boolean;
  permissions: string[];
  employeeId: string | null;
  siteIds: string[];
}

function ensureTenantContext(request: FastifyRequest): void {
  requireTenant(request);
}

/**
 * Solo exige sesión y empresa activa. Se usa para recursos propios del
 * colaborador (su perfil, sus novedades, sus notificaciones), donde el acceso
 * se determina por la relación con el registro y no por un permiso global.
 */
export function tenantSessionGuard() {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      ensureTenantContext(request);
    },
  };
}

export function tenantGuard(permission: string) {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      ensureTenantContext(request);
      requirePermission(request, permission);
    },
  };
}

/**
 * Igual que tenantGuard, pero valida el permiso contra la base de datos.
 *
 * El JWT solo se refresca cada cierto tiempo; tras una migración que agrega
 * permisos nuevos, el token del usuario puede seguir "viejo". Este guard
 * consulta app.has_permission() con el contexto de tenant y evita que el
 * usuario tenga que cerrar sesión para usar una función recién habilitada.
 */
export function tenantDbGuard(permission: string) {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      const tenantId = requireTenant(request);
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }

      const allowed = await withTransaction(request.server.db, async (client) => {
        await setTenantContext(
          client,
          tenantId,
          request.auth!.userId,
          request.id,
        );
        const result = await client.query<{ allowed: boolean }>(
          'SELECT app.has_permission($1) AS allowed',
          [permission],
        );
        return Boolean(result.rows[0]?.allowed);
      });

      if (!allowed) {
        throw new AppError(
          'forbidden',
          `Tu rol no tiene el permiso ${permission}`,
          403,
        );
      }
    },
  };
}

/**
 * Exige que la empresa tenga habilitada la bandera funcional indicada
 * (por ejemplo `pesv`). Debe ejecutarse después de autenticar y validar
 * el permiso correspondiente.
 */
export function tenantFeatureGuard(feature: string) {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      const tenantId = requireTenant(request);
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }
      const enabled = await withTransaction(request.server.db, async (client) => {
        await setTenantContext(
          client,
          tenantId,
          request.auth!.userId,
          request.id,
        );
        const result = await client.query<{ enabled: boolean }>(
          'SELECT app.tenant_feature_enabled($1) AS enabled',
          [feature],
        );
        return Boolean(result.rows[0]?.enabled);
      });
      if (!enabled) {
        throw new AppError(
          'module_disabled',
          `El módulo ${feature.toUpperCase()} no está habilitado para esta empresa.`,
          403,
        );
      }
    },
  };
}

/**
 * Igual que tenantDbGuard, pero permite el acceso si el rol tiene al menos
 * uno de los permisos indicados. Se usa en módulos compartidos entre talento
 * humano y SST, por ejemplo tallas o estabilidad laboral.
 */
export function tenantDbAnyGuard(permissions: string[]) {
  if (permissions.length === 0) {
    throw new Error('tenantDbAnyGuard requiere al menos un permiso');
  }
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      const tenantId = requireTenant(request);
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }

      const allowed = await withTransaction(request.server.db, async (client) => {
        await setTenantContext(
          client,
          tenantId,
          request.auth!.userId,
          request.id,
        );
        const expressions = permissions
          .map((_, index) => `app.has_permission($${index + 1})`)
          .join(' OR ');
        const result = await client.query<{ allowed: boolean }>(
          `SELECT ${expressions} AS allowed`,
          permissions,
        );
        return Boolean(result.rows[0]?.allowed);
      });

      if (!allowed) {
        throw new AppError(
          'forbidden',
          'Tu rol no tiene permisos para esta operación',
          403,
        );
      }
    },
  };
}

/**
 * Configuración sensible de la empresa: solo el rol company_admin puede
 * modificarla, aunque otros roles tengan sst.manage.
 */
export function tenantCompanyAdminGuard(permission?: string) {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      const tenantId = requireTenant(request);
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }
      const userId = request.auth.userId;

      const allowed = await withTransaction(request.server.db, async (client) => {
        await setTenantContext(
          client,
          tenantId,
          userId,
          request.id,
        );
        const result = await client.query<{ allowed: boolean }>(
          `SELECT EXISTS (
             SELECT 1
               FROM core.memberships m
               JOIN core.membership_roles mr ON mr.membership_id = m.id
               JOIN core.roles r ON r.id = mr.role_id
              WHERE m.tenant_id = $1
                AND m.user_id = $2
                AND m.status = 'active'
                AND m.deleted_at IS NULL
                AND r.code = 'company_admin'
                AND r.deleted_at IS NULL
           )
           AND ($3::text IS NULL OR app.has_permission($3)) AS allowed`,
          [tenantId, userId, permission ?? null],
        );
        return Boolean(result.rows[0]?.allowed);
      });

      if (!allowed) {
        throw new AppError(
          'forbidden',
          permission
            ? 'Solo el administrador de la empresa puede realizar esta acción'
            : 'Solo el administrador de la empresa puede configurar los factores de higiene',
          403,
        );
      }
    },
  };
}

/**
 * Permite revisar novedades al revisor global y también al coordinador
 * directo del colaborador, aunque este último no tenga un rol de revisión.
 */
export function tenantReviewGuard() {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      const tenantId = requireTenant(request);
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }

      const allowed = await withTransaction(request.server.db, async (client) => {
        await setTenantContext(
          client,
          tenantId,
          request.auth!.userId,
          request.id,
        );
        const result = await client.query<{ allowed: boolean }>(
          'SELECT app.can_review_employee_requests() AS allowed',
        );
        return Boolean(result.rows[0]?.allowed);
      });

      if (!allowed) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para revisar novedades',
          403,
        );
      }
    },
  };
}

/**
 * Bandeja de novedades: revisores y SST (sst.manage) pueden consultar las
 * novedades de la empresa para sincronizarlas con turnos e indicadores.
 * Aprobar o rechazar sigue exigiendo tenantReviewGuard.
 */
export function tenantEmployeeRequestListGuard() {
  return {
    preHandler: async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      const tenantId = requireTenant(request);
      if (!request.auth) {
        throw new AppError('unauthorized', 'No autenticado', 401);
      }

      const allowed = await withTransaction(request.server.db, async (client) => {
        await setTenantContext(
          client,
          tenantId,
          request.auth!.userId,
          request.id,
        );
        const result = await client.query<{ allowed: boolean }>(
          `SELECT (app.can_review_employee_requests()
                   OR app.has_permission('sst.manage')) AS allowed`,
        );
        return Boolean(result.rows[0]?.allowed);
      });

      if (!allowed) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para consultar novedades',
          403,
        );
      }
    },
  };
}

export function tenantContext(request: FastifyRequest): TenantRequestContext {
  if (!request.auth) {
    throw new AppError('unauthorized', 'No autenticado', 401);
  }

  return {
    tenantId: requireTenant(request),
    userId: request.auth.userId,
    requestId: request.id,
    tenantWide: request.auth.claims.tenant_wide ?? false,
    permissions: request.auth.claims.permissions ?? [],
    employeeId: request.auth.claims.employee_id ?? null,
    siteIds: request.auth.claims.site_ids ?? [],
  };
}
