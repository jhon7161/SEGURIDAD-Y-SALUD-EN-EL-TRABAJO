import type { QueryResult, QueryResultRow } from 'pg';
import { AppError } from '../../../lib/errors.js';
import { colombiaToday, colombiaYear } from '../../../lib/dates.js';

export { colombiaToday, colombiaYear };

interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<R>>;
}

/**
 * Vigencia solicitada o, si no se indica, el ciclo activo (o el borrador más
 * reciente) de la empresa. Solo al no existir ciclos usa el año de Colombia.
 */
export async function resolveSstYear(
  client: Queryable,
  tenantId: string,
  requestedYear?: number | null,
): Promise<number> {
  if (requestedYear) return requestedYear;
  const result = await client.query<{ year: number }>(
    `SELECT year FROM sst.cycles
      WHERE tenant_id = $1 AND status IN ('active', 'draft')
      ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, year DESC
      LIMIT 1`,
    [tenantId],
  );
  return result.rows[0]?.year ?? colombiaYear();
}

/** Indica si la vigencia está en cierre o cerrada (solo lectura). */
export async function isCycleLocked(
  client: Queryable,
  tenantId: string,
  year: number,
  lock = false,
): Promise<boolean> {
  const result = await client.query<{ status: string }>(
    `SELECT status::text AS status
       FROM sst.cycles
      WHERE tenant_id = $1 AND year = $2
      ${lock ? 'FOR SHARE' : ''}`,
    [tenantId, year],
  );
  const status = result.rows[0]?.status;
  return status === 'closed' || status === 'closing';
}

/** Impide modificar información de una vigencia en cierre o ya cerrada. */
export async function assertCycleEditable(
  client: Queryable,
  tenantId: string,
  year: number,
  message?: string,
): Promise<void> {
  if (await isCycleLocked(client, tenantId, year, true)) {
    throw new AppError(
      'conflict',
      message ??
        `La vigencia ${year} está cerrada y no admite cambios.`,
      409,
    );
  }
}

/** La ficha, los ajustes y los soportes comparten la vigencia y su estado de cierre. */
export async function assertStandardEditable(
  client: Queryable,
  tenantId: string,
  year: number,
): Promise<void> {
  await assertCycleEditable(client, tenantId, year);
  const assessment = await client.query<{ status: string }>(
    `SELECT status::text FROM sst.self_assessments
      WHERE tenant_id = $1 AND year = $2 FOR UPDATE`,
    [tenantId, year],
  );
  if (assessment.rows[0]?.status === 'finalized') {
    throw new AppError(
      'self_assessment_finalized',
      `La autoevaluación de ${year} está finalizada. Los estándares y sus evidencias son de solo lectura.`,
      409,
    );
  }
}
