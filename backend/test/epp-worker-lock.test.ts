import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { expect, it } from 'vitest';
import { lockEppWorker } from '../src/modules/tenant/epp/worker-lock.js';

// Requiere dos conexiones PostgreSQL. Solo utiliza claves sintéticas, sin tablas de negocio.
const connectionString = process.env.EPP_LOCK_TEST_DATABASE_URL;
it.skipIf(!connectionString)('serializa al mismo trabajador sin bloquear otro trabajador', async () => {
  const pool = new Pool({ connectionString, max: 2, connectionTimeoutMillis: 4000 });
  const worker = randomUUID();
  const first = await pool.connect();
  try {
    await first.query('BEGIN');
    await lockEppWorker(first, 'demo', worker);
    const second = await pool.connect();
    try {
      await second.query('BEGIN');
      const attempt = async (id: string) => {
        const result = await second.query<{ acquired: boolean }>(
          'SELECT pg_try_advisory_xact_lock(hashtext($1), 0) AS acquired',
          [`epp_return:demo:${id}`],
        );
        return result.rows[0]?.acquired;
      };
      expect(await attempt(worker)).toBe(false);
      expect(await attempt(randomUUID())).toBe(true);
      await first.query('COMMIT');
      expect(await attempt(worker)).toBe(true);
    } finally {
      await second.query('ROLLBACK').finally(() => second.release(true));
    }
  } finally {
    first.release(true);
    await pool.end();
  }
}, 15000);
