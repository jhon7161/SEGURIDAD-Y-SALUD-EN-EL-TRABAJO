import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import {
  deleteAuthUser,
  setAuthUserPassword,
  upsertAuthUser,
} from '../../../lib/auth-admin.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateTenantUserInput,
  TenantUserPasswordInput,
} from './schemas.js';

export interface TenantUserActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

/**
 * Roles que solo asigna el superadministrador de la plataforma. Un
 * administrador de empresa no puede crearlos ni cambiar su contraseña.
 */
const PLATFORM_ONLY_ROLE_CODES = [
  'company_admin',
  'national_hr_manager',
  'national_sst_coordinator',
  'auditor',
];

export interface TenantUserRole {
  role_id: string;
  code: string;
  name: string;
  site_id: string | null;
}

export interface TenantUserItem {
  membership_id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  status: string;
  roles: TenantUserRole[];
  employee_id: string | null;
  document_number: string | null;
  employee_site_id: string | null;
  employee_site_name: string | null;
  created_at: Date;
}

async function setContext(client: PoolClient, actor: TenantUserActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

function firstRow<T>(rows: T[], message: string): T {
  const row = rows[0];
  if (!row) {
    throw new AppError('not_found', message, 404);
  }
  return row;
}

export async function listTenantUsers(
  pool: Pool,
  actor: TenantUserActor,
): Promise<{ items: TenantUserItem[] }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setContext(client, actor);
      const result = await client.query<TenantUserItem>(
        `SELECT m.id AS membership_id,
                m.user_id,
                m.email::text AS email,
                m.full_name,
                m.status::text AS status,
                m.created_at,
                e.id AS employee_id,
                e.document_number,
                e.site_id AS employee_site_id,
                s.name AS employee_site_name,
                COALESCE(
                  (
                    SELECT jsonb_agg(
                      jsonb_build_object(
                        'role_id', r.id,
                        'code', r.code,
                        'name', r.name,
                        'site_id', mr.site_id
                      )
                      ORDER BY r.name
                    )
                    FROM core.membership_roles mr
                    JOIN core.roles r ON r.id = mr.role_id
                   WHERE mr.membership_id = m.id
                  ),
                  '[]'::jsonb
                ) AS roles
           FROM core.memberships m
           LEFT JOIN hr.employees e
             ON e.user_id = m.user_id
            AND e.tenant_id = m.tenant_id
            AND e.deleted_at IS NULL
           LEFT JOIN core.sites s ON s.id = e.site_id
          WHERE m.tenant_id = $1
            AND m.deleted_at IS NULL
          ORDER BY m.created_at DESC`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * Crea un usuario de la empresa con contraseña definida por el administrador,
 * le asigna un rol (y sede si el rol es de sede) y lo deja activo.
 */
export async function createTenantUser(
  pool: Pool,
  actor: TenantUserActor,
  input: CreateTenantUserInput,
): Promise<{
  membership_id: string;
  user_id: string;
  email: string;
  full_name: string;
}> {
  const role = await withTransaction(pool, async (client) => {
    await setContext(client, actor);
    const result = await client.query<{ code: string; scope: string }>(
      `SELECT code, scope::text AS scope
         FROM core.roles
        WHERE id = $1
          AND (tenant_id IS NULL OR tenant_id = $2)
          AND deleted_at IS NULL`,
      [input.role_id, actor.tenantId],
    );
    const r = firstRow(result.rows, 'El rol no existe');
    if (input.site_id) {
      const site = await client.query<{ id: string }>(
        `SELECT id FROM core.sites WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.site_id, actor.tenantId],
      );
      if (site.rowCount === 0) {
        throw new AppError('bad_request', 'La sede no existe en la empresa', 400);
      }
    }
    return r;
  });

  if (PLATFORM_ONLY_ROLE_CODES.includes(role.code)) {
    throw new AppError(
      'forbidden',
      'Solo el superadministrador puede asignar este rol',
      403,
    );
  }
  if (role.scope === 'site' && !input.site_id) {
    throw new AppError('bad_request', 'Selecciona la sede del usuario', 400);
  }

  if (input.employee_id) {
    const employee = await withTransaction(pool, async (client) => {
      await setContext(client, actor);
      return client.query<{ id: string; user_id: string | null; email: string | null; employment_status: string }>(
        `SELECT id, user_id, email::text AS email, employment_status::text AS employment_status
           FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
    });
    if (employee.rowCount === 0) {
      throw new AppError('bad_request', 'El colaborador no existe en la empresa', 400);
    }
    if (employee.rows[0]!.user_id) {
      throw new AppError('conflict', 'El colaborador ya tiene un usuario vinculado', 409);
    }
    if (employee.rows[0]!.employment_status === 'terminated') {
      throw new AppError('bad_request', 'No se puede crear usuario para un colaborador desvinculado', 400);
    }
    if (
      employee.rows[0]!.email &&
      employee.rows[0]!.email.toLowerCase() !== input.email.trim().toLowerCase()
    ) {
      throw new AppError(
        'bad_request',
        'El correo del usuario debe coincidir con el correo del colaborador',
        400,
      );
    }
    const onboarding = await withTransaction(pool, async (client) => {
      await setContext(client, actor);
      return client.query<{ complete: boolean }>(
        'SELECT app.employee_onboarding_complete($1,$2) AS complete',
        [actor.tenantId, input.employee_id],
      );
    });
    if (!onboarding.rows[0]?.complete) {
      throw new AppError(
        'conflict',
        'Faltan documentos de vinculación obligatorios (ARL, EPS, pensión, caja, inducción y certificado). Súbelos antes de crear el usuario.',
        409,
      );
    }
  }

  const auth = await upsertAuthUser({
    email: input.email,
    password: input.password,
    fullName: input.full_name,
  });

  try {
    const membershipId = await withTransaction(pool, async (client) => {
      await setContext(client, actor);
      const result = await client.query<{ membership_id: string }>(
        `SELECT app.provision_user_membership($1, $2, $3, $4, $5, $6)
           AS membership_id`,
        [
          actor.tenantId,
          auth.userId,
          input.full_name,
          input.role_id,
          input.site_id ?? null,
          input.employee_id ?? null,
        ],
      );
      return firstRow(result.rows, 'No se pudo crear el usuario')
        .membership_id;
    });

    return {
      membership_id: membershipId,
      user_id: auth.userId,
      email: input.email.trim().toLowerCase(),
      full_name: input.full_name,
    };
  } catch (error) {
    if (auth.created) await deleteAuthUser(auth.userId);
    throw mapPostgresError(error);
  }
}

/**
 * Cambia la contraseña de un usuario de la empresa. No aplica a usuarios con
 * roles reservados al superadministrador.
 */
export async function setTenantUserPassword(
  pool: Pool,
  actor: TenantUserActor,
  membershipId: string,
  input: TenantUserPasswordInput,
): Promise<{ membership_id: string; email: string }> {
  const target = await withTransaction(pool, async (client) => {
    await setContext(client, actor);
    const result = await client.query<{
      user_id: string | null;
      email: string;
      role_codes: string[];
    }>(
      `SELECT m.user_id,
              m.email::text AS email,
              COALESCE(
                array_agg(r.code) FILTER (WHERE r.code IS NOT NULL),
                '{}'
              ) AS role_codes
         FROM core.memberships m
         LEFT JOIN core.membership_roles mr ON mr.membership_id = m.id
         LEFT JOIN core.roles r ON r.id = mr.role_id
        WHERE m.id = $1
          AND m.tenant_id = $2
          AND m.deleted_at IS NULL
        GROUP BY m.id`,
      [membershipId, actor.tenantId],
    );
    return firstRow(result.rows, 'Usuario no encontrado');
  }).catch((error) => {
    throw mapPostgresError(error);
  });

  if (!target.user_id) {
    throw new AppError(
      'bad_request',
      'El usuario no tiene una cuenta vinculada',
      400,
    );
  }
  if (target.role_codes.some((code) => PLATFORM_ONLY_ROLE_CODES.includes(code))) {
    throw new AppError(
      'forbidden',
      'Solo el superadministrador puede cambiar la contraseña de este usuario',
      403,
    );
  }

  const writeAllowed = await withTransaction(pool, async (client) => {
    await setContext(client, actor);
    const r = await client.query<{ allowed: boolean }>(
      'SELECT app.tenant_write_allowed($1) AS allowed',
      [actor.tenantId],
    );
    return Boolean(r.rows[0]?.allowed);
  });
  if (!writeAllowed) {
    throw new AppError('forbidden', 'La empresa está en modo de solo lectura', 423);
  }

  await setAuthUserPassword(target.user_id, input.password);

  return { membership_id: membershipId, email: target.email };
}
