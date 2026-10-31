import type { FastifyPluginAsync } from 'fastify';

const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async () => ({
    status: 'ok',
    service: 'optimus-api',
    timestamp: new Date().toISOString(),
  }));

  app.get('/health/db', async (_request, reply) => {
    try {
      const result = await app.db.query<{
        user: string;
        database: string;
        now: Date;
      }>(
        'select current_user as "user", current_database() as database, now() as now',
      );

      return {
        status: 'ok',
        database: result.rows[0] ?? null,
      };
    } catch (error) {
      app.log.error({ err: error }, 'database health check failed');
      return reply.status(503).send({
        status: 'error',
        code: 'database_unavailable',
      });
    }
  });
};

export default healthRoutes;
