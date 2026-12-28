import type { PoolClient } from 'pg';
import { AppError } from '../../../lib/errors.js';

export async function validateDeadlineAccounts(
  client: PoolClient,
  tenant: string,
  accounts: (string | undefined)[],
) {
  const ids = [...new Set(accounts.filter((id): id is string => !!id))];
  if (!ids.length) return;
  const result = await client.query(
    `SELECT DISTINCT user_id FROM core.memberships WHERE tenant_id=$1 AND user_id=ANY($2::uuid[]) AND deleted_at IS NULL AND status='active'`,
    [tenant, ids],
  );
  if (result.rows.length !== ids.length)
    throw new AppError(
      'bad_request',
      'Selecciona cuentas activas de esta empresa para los avisos.',
      400,
    );
}
