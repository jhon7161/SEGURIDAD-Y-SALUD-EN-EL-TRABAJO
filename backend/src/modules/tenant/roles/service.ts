import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { CreateRoleInput, UpdateRoleInput } from './schemas.js';

export interface TenantActor {
  tenantId: string;
  userId: string;
  requestId: string;
  tenantWide: boolean;
}

export type RoleScope = 'tenant' | 'site';

export interface TenantRole {
  id: string;
  tenant_id: string | null;
  code: string;
  name: string;
  description: string | null;
  scope: RoleScope;
  is_system: boolean;
  is_read_only: boolean;
  permission_codes: string[];
  member_count: number;
}

export interface TenantPermission {
  code: string;
  module: string;
  action: string;
  description: string;
  scope: RoleScope;
  is_system: boolean;
}

interface TenantRoleRow {
  id: string;
  tenant_id: string | null;
  code: string;
  name: string;
  description: string | null;
  scope: RoleScope;
  is_system: boolean;
  is_read_only: boolean;
  permission_codes: string[] | string | null;
  member_count: number;
}

interface TenantPermissionRow {
  code: string;
  module: string;
  action: string;
  description: string;
  scope: RoleScope;
  is_system: boolean;
}

export async function listRoles(
  pool: Pool,
  actor: TenantActor,
): Promise<TenantRole[]> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const result = await client.query<TenantRoleRow>(
        `SELECT r.id, r.tenant_id, r.code, r.name, r.description, r.scope,
                r.is_system, r.is_read_only,
                COALESCE(
                  (SELECT array_agg(rp.permission_code ORDER BY rp.permission_code)
                     FROM core.role_permissions rp
                    WHERE rp.role_id = r.id),
                  ARRAY[]::text[]
                ) AS permission_codes,
                (
                  SELECT count(*)::int
                    FROM core.membership_roles mr
                   WHERE mr.role_id = r.id
                ) AS member_count
           FROM core.roles r
          WHERE r.deleted_at IS NULL
            AND (r.tenant_id IS NULL OR r.tenant_id = $1)
          ORDER BY r.is_system DESC, r.name`,
        [actor.tenantId],
      );

      return result.rows.map(normalizeRoleRow);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getPermissionsCatalog(
  pool: Pool,
  actor: TenantActor,
): Promise<TenantPermission[]> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const result = await client.query<TenantPermissionRow>(
        `SELECT code, module, action, description, scope, is_system
           FROM core.permissions
          ORDER BY module, action`,
      );

      return result.rows.map((row) => ({
        code: row.code,
        module: row.module,
        action: row.action,
        description: row.description,
        scope: row.scope,
        is_system: row.is_system,
      }));
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createRole(
  pool: Pool,
  input: CreateRoleInput,
  actor: TenantActor,
): Promise<TenantRole> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const conflict = await client.query<{ id: string }>(
        `SELECT id
           FROM core.roles
          WHERE code = $1
            AND (tenant_id IS NULL OR tenant_id = $2)
            AND deleted_at IS NULL`,
        [input.code, actor.tenantId],
      );
      if (conflict.rowCount && conflict.rowCount > 0) {
        throw new AppError(
          'unprocessable_entity',
          `Ya existe un rol con el código "${input.code}" en el catálogo o en tu empresa`,
          422,
        );
      }

      if (input.permission_codes.length > 0) {
        const valid = await client.query<{ code: string }>(
          `SELECT code FROM core.permissions WHERE code = ANY($1::text[])`,
          [input.permission_codes],
        );
        const validCodes = new Set(valid.rows.map((row) => row.code));
        const invalid = input.permission_codes.filter(
          (code) => !validCodes.has(code),
        );
        if (invalid.length > 0) {
          throw new AppError(
            'unprocessable_entity',
            `Permisos no reconocidos: ${invalid.join(', ')}`,
            422,
          );
        }
      }

      const roleResult = await client.query<TenantRoleRow>(
        `INSERT INTO core.roles
           (tenant_id, code, name, description, scope, is_system, is_read_only,
            created_by)
         VALUES ($1, $2, $3, $4, $5, false, COALESCE($6, false), $7)
         RETURNING id, tenant_id, code, name, description, scope, is_system,
                   is_read_only, ARRAY[]::text[] AS permission_codes,
                   0 AS member_count`,
        [
          actor.tenantId,
          input.code,
          input.name,
          input.description ?? null,
          input.scope,
          input.is_read_only ?? false,
          actor.userId,
        ],
      );

      const role = roleResult.rows[0]!;

      if (input.permission_codes.length > 0) {
        await client.query(
          `INSERT INTO core.role_permissions (role_id, permission_code)
           SELECT $1, unnest($2::text[])`,
          [role.id, input.permission_codes],
        );
      }

      return normalizeRoleRow(role);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateRole(
  pool: Pool,
  roleId: string,
  input: UpdateRoleInput,
  actor: TenantActor,
): Promise<TenantRole> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const existing = await client.query<{ tenant_id: string | null }>(
        `SELECT tenant_id
           FROM core.roles
          WHERE id = $1
            AND deleted_at IS NULL`,
        [roleId],
      );
      if (existing.rowCount === 0) {
        throw new AppError('not_found', 'Rol no encontrado', 404);
      }
      if (existing.rows[0]!.tenant_id === null) {
        throw new AppError(
          'forbidden',
          'Los roles del sistema no se pueden editar',
          403,
        );
      }
      if (existing.rows[0]!.tenant_id !== actor.tenantId) {
        throw new AppError(
          'forbidden',
          'No tienes acceso a este rol',
          403,
        );
      }

      if (input.permission_codes && input.permission_codes.length > 0) {
        const valid = await client.query<{ code: string }>(
          `SELECT code FROM core.permissions WHERE code = ANY($1::text[])`,
          [input.permission_codes],
        );
        const validCodes = new Set(valid.rows.map((row) => row.code));
        const invalid = input.permission_codes.filter(
          (code) => !validCodes.has(code),
        );
        if (invalid.length > 0) {
          throw new AppError(
            'unprocessable_entity',
            `Permisos no reconocidos: ${invalid.join(', ')}`,
            422,
          );
        }
      }

      const sets: string[] = [];
      const values: unknown[] = [];
      for (const [key, value] of Object.entries(input)) {
        if (value === undefined) continue;
        if (key === 'permission_codes') continue;
        values.push(value);
        sets.push(
          `${roleColumnMap[key as keyof UpdateRoleInput]} = $${values.length}`,
        );
      }

      values.push(actor.userId);
      sets.push(`updated_by = $${values.length}`);
      values.push(roleId);

      if (sets.length > 0) {
        await client.query(
          `UPDATE core.roles
              SET ${sets.join(', ')}
            WHERE id = $${values.length}`,
          values,
        );
      }

      if (input.permission_codes) {
        await client.query(
          `DELETE FROM core.role_permissions WHERE role_id = $1`,
          [roleId],
        );
        if (input.permission_codes.length > 0) {
          await client.query(
            `INSERT INTO core.role_permissions (role_id, permission_code)
             SELECT $1, unnest($2::text[])`,
            [roleId, input.permission_codes],
          );
        }
      }

      const result = await client.query<TenantRoleRow>(
        `SELECT r.id, r.tenant_id, r.code, r.name, r.description, r.scope,
                r.is_system, r.is_read_only,
                COALESCE(
                  (SELECT array_agg(rp.permission_code ORDER BY rp.permission_code)
                     FROM core.role_permissions rp
                    WHERE rp.role_id = r.id),
                  ARRAY[]::text[]
                ) AS permission_codes,
                (
                  SELECT count(*)::int
                    FROM core.membership_roles mr
                   WHERE mr.role_id = r.id
                ) AS member_count
           FROM core.roles r
          WHERE r.id = $1
            AND r.deleted_at IS NULL`,
        [roleId],
      );

      const role = result.rows[0];
      if (!role) {
        throw new AppError('not_found', 'Rol no encontrado', 404);
      }
      return normalizeRoleRow(role);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteRole(
  pool: Pool,
  roleId: string,
  actor: TenantActor,
): Promise<void> {
  try {
    await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const existing = await client.query<{ tenant_id: string | null }>(
        `SELECT tenant_id
           FROM core.roles
          WHERE id = $1
            AND deleted_at IS NULL`,
        [roleId],
      );
      if (existing.rowCount === 0) {
        throw new AppError('not_found', 'Rol no encontrado', 404);
      }
      if (existing.rows[0]!.tenant_id === null) {
        throw new AppError(
          'forbidden',
          'Los roles del sistema no se pueden eliminar',
          403,
        );
      }
      if (existing.rows[0]!.tenant_id !== actor.tenantId) {
        throw new AppError(
          'forbidden',
          'No tienes acceso a este rol',
          403,
        );
      }

      const usage = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM core.membership_roles
          WHERE role_id = $1`,
        [roleId],
      );
      if ((usage.rows[0]?.count ?? 0) > 0) {
        throw new AppError(
          'conflict',
          'No se puede eliminar el rol: tiene miembros asignados. Reasigna o revoca el rol antes de eliminarlo.',
          409,
        );
      }

      await client.query(
        `DELETE FROM core.roles WHERE id = $1`,
        [roleId],
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

const roleColumnMap: Record<keyof UpdateRoleInput, string> = {
  name: 'name',
  description: 'description',
  scope: 'scope',
  is_read_only: 'is_read_only',
  permission_codes: 'permission_codes',
};

function normalizeRoleRow(row: TenantRoleRow): TenantRole {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    code: row.code,
    name: row.name,
    description: row.description,
    scope: row.scope,
    is_system: row.is_system,
    is_read_only: row.is_read_only,
    permission_codes: normalizeTextArray(row.permission_codes),
    member_count: row.member_count,
  };
}

function normalizeTextArray(value: string[] | string | null): string[] {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  if (typeof value === 'string') {
    const body = value.trim().replace(/^\{/, '').replace(/\}$/, '');
    if (body === '') return [];
    return body.split(',').map((part) => part.trim().replace(/^"|"$/g, ''));
  }
  return [];
}
