import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { expect, it } from 'vitest';
import { lockEppWorker } from '../src/modules/tenant/epp/worker-lock.js';

// Solo claves sintéticas. No se consultan ni modifican tablas empresariales.
const connectionString = process.env.EPP_LOCK_TEST_DATABASE_URL;

it.skipIf(!connectionString).each(['COMMIT', 'ROLLBACK'] as const)(
  'el bloqueo de EPP aísla al trabajador y se libera tras %s',
  async end => {
    const pool = new Pool({ connectionString, max: 2, connectionTimeoutMillis: 4000 });
    const worker = randomUUID();
    try {
      const first = await pool.connect();
      try {
        const second = await pool.connect();
        try {
          await first.query('BEGIN');
          await second.query('BEGIN');
          const pid = 'SELECT pg_backend_pid() AS id';
          expect((await first.query(pid)).rows[0].id).not.toBe((await second.query(pid)).rows[0].id);
          await second.query("SET LOCAL lock_timeout = '500ms'");
          await lockEppWorker(first, 'demo', worker);
          await lockEppWorker(second, 'demo', randomUUID());
          await lockEppWorker(second, 'otra-demo', worker);
          await second.query('SAVEPOINT intento');
          await expect(lockEppWorker(second, 'demo', worker))
            .rejects.toMatchObject({ code: '55P03' });
          await second.query('ROLLBACK TO SAVEPOINT intento');
          await first.query(end);
          await lockEppWorker(second, 'demo', worker);
          await second.query('ROLLBACK');
        } finally {
          second.release(true);
        }
      } finally {
        first.release(true);
      }
    } finally {
      await pool.end();
    }
  },
  15000,
);
