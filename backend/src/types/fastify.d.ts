import type { Pool } from 'pg';
import type { AuthContext } from '../lib/jwt.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Pool;
  }

  interface FastifyRequest {
    auth?: AuthContext;
  }
}

export {};
