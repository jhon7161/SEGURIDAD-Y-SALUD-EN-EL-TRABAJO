import type { PoolClient } from 'pg';

// Conservar la clave histórica para coordinar versiones durante el despliegue.
export async function lockEppWorker(client: PoolClient, tenantId: string, employeeId: string) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1), 0)', [
    `epp_return:${tenantId}:${employeeId}`,
  ]);
}
