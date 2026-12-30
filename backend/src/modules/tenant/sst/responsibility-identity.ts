import type { PoolClient } from 'pg';
import { AppError } from '../../../lib/errors.js';

export interface ResponsibilityIdentity {
  employeeId: string | null;
  userId: string | null;
}

/**
 * Resuelve una sola persona para un responsable:
 * - si llegan ambos identificadores, deben pertenecer al mismo colaborador;
 * - si llega solo el colaborador, completa su usuario vinculado;
 * - si llega solo el usuario, completa el colaborador vinculado (si existe).
 */
export async function resolveResponsibilityIdentity(
  client: PoolClient,
  tenantId: string,
  employeeId?: string | null,
  userId?: string | null,
): Promise<ResponsibilityIdentity> {
  let resolvedEmployee = employeeId ?? null;
  let resolvedUser = userId ?? null;

  if (resolvedEmployee) {
    const result = await client.query<{ user_id: string | null }>(
      `SELECT user_id FROM hr.employees
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [resolvedEmployee, tenantId],
    );
    const employee = result.rows[0];
    if (!employee) {
      throw new AppError(
        'bad_request',
        'El colaborador no pertenece a la empresa.',
        400,
      );
    }
    if (resolvedUser && employee.user_id !== resolvedUser) {
      throw new AppError(
        'bad_request',
        'El usuario y el colaborador no corresponden a la misma persona.',
        400,
      );
    }
    if (!resolvedUser) resolvedUser = employee.user_id ?? null;
  }

  if (resolvedUser) {
    const membership = await client.query(
      `SELECT 1 FROM core.memberships
        WHERE user_id = $1 AND tenant_id = $2
          AND status = 'active' AND deleted_at IS NULL`,
      [resolvedUser, tenantId],
    );
    if (!membership.rowCount) {
      throw new AppError(
        'bad_request',
        'El usuario no pertenece a la empresa.',
        400,
      );
    }
    if (!resolvedEmployee) {
      const linked = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees
          WHERE tenant_id = $1 AND user_id = $2 AND deleted_at IS NULL
          ORDER BY (employment_status = 'active') DESC, created_at DESC
          LIMIT 1`,
        [tenantId, resolvedUser],
      );
      resolvedEmployee = linked.rows[0]?.id ?? null;
    }
  }

  return { employeeId: resolvedEmployee, userId: resolvedUser };
}
