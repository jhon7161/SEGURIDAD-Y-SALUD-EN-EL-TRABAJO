import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

export interface FakeQuery {
  sql: string;
  params?: unknown[];
}

export type FakeQueryHandler = (
  sql: string,
  params?: unknown[],
) => QueryResult | Promise<QueryResult>;

export function ok<T extends QueryResultRow>(rows: T[] = []): QueryResult<T> {
  return {
    command: 'SELECT',
    rowCount: rows.length,
    oid: 0,
    fields: [],
    rows,
  };
}

export function createFakePool(handler: FakeQueryHandler): {
  pool: Pool;
  queries: FakeQuery[];
} {
  const queries: FakeQuery[] = [];

  const client = {
    query: async (sql: string, params?: unknown[]) => {
      queries.push({ sql, params });
      return handler(sql, params);
    },
    release: () => undefined,
  } as unknown as PoolClient;

  const pool = {
    connect: async () => client,
    query: async (sql: string, params?: unknown[]) => {
      queries.push({ sql, params });
      return handler(sql, params);
    },
  } as unknown as Pool;

  return { pool, queries };
}
