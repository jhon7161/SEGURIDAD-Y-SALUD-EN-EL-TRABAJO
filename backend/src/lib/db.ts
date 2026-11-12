import type { Pool, PoolClient } from 'pg';

export async function withTransaction<T>(
  pool: Pool,
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // La conexión pudo perderse; se conserva y propaga el error original.
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function setTenantContext(
  client: PoolClient,
  tenantId: string,
  userId: string,
  requestId: string,
): Promise<void> {
  await client.query('SELECT app.set_tenant_context($1, $2, $3)', [
    tenantId,
    userId,
    requestId,
  ]);
}

export async function setPlatformContext(
  client: PoolClient,
  userId: string,
  requestId: string,
): Promise<void> {
  await client.query('SELECT app.set_platform_context($1, $2)', [
    userId,
    requestId,
  ]);
}

export async function setUserContext(
  client: PoolClient,
  userId: string,
  requestId: string,
): Promise<void> {
  await client.query('SELECT app.set_user_context($1, $2)', [userId, requestId]);
}
