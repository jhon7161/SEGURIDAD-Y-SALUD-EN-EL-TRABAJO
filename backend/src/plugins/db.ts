import fp from 'fastify-plugin';
import pg from 'pg';
import { env } from '../config/env.js';

export interface DbPluginOptions {
  pool?: pg.Pool;
}

export default fp<DbPluginOptions>(async (app, options) => {
  const ownsPool = !options.pool;
  const pool =
    options.pool ??
    new pg.Pool({
      connectionString: env.DATABASE_URL_APP_BACKEND,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });

  app.decorate('db', pool);

  if (ownsPool) {
    app.addHook('onClose', async () => {
      await pool.end();
    });
  }
});
