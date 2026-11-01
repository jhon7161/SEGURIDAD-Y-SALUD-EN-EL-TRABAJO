import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { env } from '../../../config/env.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { UpdateTenantSettingsInput } from './schemas.js';

export interface TenantActor {
  tenantId: string;
  userId: string;
  requestId: string;
  canUpdateTenant: boolean;
}

interface TenantSettingsRow {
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
  logo_url: string | null;
  primary_color: string | null;
  created_at: Date;
  updated_at: Date;
  branding: Record<string, unknown> | null;
  contact: Record<string, unknown> | null;
  social: Record<string, unknown> | null;
  security: Record<string, unknown> | null;
  notifications: Record<string, unknown> | null;
  login_message: string | null;
  employee_shift_board_scope: string;
  settings_created_at: Date;
  settings_updated_at: Date;
}

const TENANT_FIELDS = [
  'legal_name',
  'display_name',
  'email',
  'phone',
  'address',
  'city',
  'department',
  'logo_url',
  'primary_color',
] as const;

const CONTACT_FIELDS = ['email', 'phone', 'address', 'city', 'department'] as const;

const BRANDING_FIELDS = ['logo_url', 'primary_color'] as const;

function accessUrls(slug: string) {
  const base = env.APP_PUBLIC_URL;
  const publicUrl = `${base}/empresa/${slug}`;
  return {
    domain: new URL(base).host,
    domain_url: publicUrl,
    reserved_domain: `${slug}.${env.APP_BASE_DOMAIN}`,
    public_url: publicUrl,
    login_url: `${publicUrl}/login`,
    local_public_path: `/empresa/${slug}`,
    local_login_path: `/empresa/${slug}/login`,
  };
}

function presentSettings(row: TenantSettingsRow) {
  return {
    company: {
      id: row.id,
      slug: row.slug,
      legal_name: row.legal_name,
      display_name: row.display_name,
      tax_id: row.tax_id,
      tax_id_type: row.tax_id_type,
      email: row.email,
      phone: row.phone,
      address: row.address,
      city: row.city,
      department: row.department,
      country_code: row.country_code,
      status: row.status,
      risk_level: row.risk_level,
      worker_count: row.worker_count,
      timezone: row.timezone,
      currency: row.currency,
      logo_url: row.logo_url,
      primary_color: row.primary_color,
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
    settings: {
      branding: row.branding ?? {},
      contact: row.contact ?? {},
      social: row.social ?? {},
      security: row.security ?? {},
      notifications: row.notifications ?? {},
      login_message: row.login_message,
      employee_shift_board_scope: row.employee_shift_board_scope,
      created_at: row.settings_created_at,
      updated_at: row.settings_updated_at,
    },
    access: accessUrls(row.slug),
  };
}

async function selectSettings(
  client: PoolClient,
  tenantId: string,
): Promise<TenantSettingsRow> {
  const result = await client.query<TenantSettingsRow>(
    `SELECT t.id, t.slug, t.legal_name, t.display_name, t.tax_id,
            t.tax_id_type, t.email, t.phone, t.address, t.city,
            t.department, t.country_code, t.status, t.risk_level,
            t.worker_count, t.timezone, t.currency, t.logo_url,
            t.primary_color, t.created_at, t.updated_at,
            s.branding, s.contact, s.social, s.security, s.notifications,
            s.login_message, s.employee_shift_board_scope,
            s.created_at AS settings_created_at,
            s.updated_at AS settings_updated_at
       FROM core.tenants t
       JOIN core.tenant_settings s ON s.tenant_id = t.id
      WHERE t.id = $1
        AND t.deleted_at IS NULL`,
    [tenantId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Configuración de empresa no encontrada', 404);
  }
  return row;
}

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

function addJsonMerge(
  values: unknown[],
  sets: string[],
  column: string,
  patch: Record<string, unknown>,
): void {
  if (Object.keys(patch).length === 0) return;
  values.push(JSON.stringify(patch));
  sets.push(
    `${column} = COALESCE(${column}, '{}'::jsonb) || $${values.length}::jsonb`,
  );
}

export async function getTenantSettings(
  pool: Pool,
  actor: TenantActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const row = await selectSettings(client, actor.tenantId);
      return presentSettings(row);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateTenantSettings(
  pool: Pool,
  input: UpdateTenantSettingsInput,
  actor: TenantActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const tenantChanges = TENANT_FIELDS.some(
        (field) => input[field] !== undefined,
      );

      if (tenantChanges && !actor.canUpdateTenant) {
        throw new AppError(
          'forbidden',
          'No tiene el permiso requerido: tenant.update',
          403,
        );
      }

      const contactPatch: Record<string, unknown> = {
        ...(input.contact ?? {}),
      };
      for (const field of CONTACT_FIELDS) {
        if (input[field] !== undefined) {
          contactPatch[field] = input[field];
        }
      }

      const brandingPatch: Record<string, unknown> = {
        ...(input.branding ?? {}),
      };
      for (const field of BRANDING_FIELDS) {
        if (input[field] !== undefined) {
          brandingPatch[field] = input[field];
        }
      }

      const hasSettingsChanges =
        Object.keys(contactPatch).length > 0 ||
        Object.keys(brandingPatch).length > 0 ||
        input.social !== undefined ||
        input.notifications !== undefined ||
        input.login_message !== undefined ||
        input.employee_shift_board_scope !== undefined;

      if (tenantChanges || hasSettingsChanges) {
        await assertWriteAllowed(client, actor.tenantId);
      }

      if (tenantChanges) {
        const values: unknown[] = [];
        const sets: string[] = [];

        for (const field of TENANT_FIELDS) {
          const value = input[field];
          if (value === undefined) continue;
          values.push(value);
          sets.push(`${field} = $${values.length}`);
        }

        values.push(actor.userId);
        sets.push(`updated_by = $${values.length}`);
        values.push(actor.tenantId);

        const updated = await client.query<{ id: string }>(
          `UPDATE core.tenants
              SET ${sets.join(', ')}
            WHERE id = $${values.length}
              AND deleted_at IS NULL
          RETURNING id`,
          values,
        );

        if (!updated.rows[0]) {
          throw new AppError('not_found', 'Empresa no encontrada', 404);
        }
      }

      if (hasSettingsChanges) {
        const values: unknown[] = [];
        const sets: string[] = [];

        addJsonMerge(values, sets, 'branding', brandingPatch);
        addJsonMerge(values, sets, 'contact', contactPatch);

        if (input.social !== undefined) {
          addJsonMerge(values, sets, 'social', input.social);
        }
        if (input.notifications !== undefined) {
          addJsonMerge(values, sets, 'notifications', input.notifications);
        }
        if (input.login_message !== undefined) {
          values.push(input.login_message);
          sets.push(`login_message = $${values.length}`);
        }
        if (input.employee_shift_board_scope !== undefined) {
          values.push(input.employee_shift_board_scope);
          sets.push(`employee_shift_board_scope = $${values.length}`);
        }

        values.push(actor.tenantId);

        const updated = await client.query<{ tenant_id: string }>(
          `UPDATE core.tenant_settings
              SET ${sets.join(', ')}
            WHERE tenant_id = $${values.length}
        RETURNING tenant_id`,
          values,
        );

        if (!updated.rows[0]) {
          throw new AppError(
            'not_found',
            'Configuración de empresa no encontrada',
            404,
          );
        }
      }

      const row = await selectSettings(client, actor.tenantId);
      return presentSettings(row);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
