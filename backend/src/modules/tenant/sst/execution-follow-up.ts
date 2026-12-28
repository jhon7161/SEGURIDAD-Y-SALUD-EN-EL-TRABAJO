import type { PoolClient } from 'pg';
import { AppError } from '../../../lib/errors.js';

type RecordInput = {
  record_type: string;
  metadata?: Record<string, unknown>;
  start_date?: string | null;
  due_date?: string | null;
  status?: string;
  evidence_path?: string | null;
};
export async function validateExecutionAction(
  client: PoolClient,
  tenant: string,
  input: RecordInput,
  previous?: RecordInput,
) {
  const meta = input.metadata;
  const old = previous?.metadata;
  if (meta?.source !== 'execution_review' && old?.source !== 'execution_review')
    return;
  if (
    previous &&
    (['source', 'plan_kind', 'item_id', 'execution_date', 'cycle_year'].some(
      (k) => old?.[k] !== meta?.[k],
    ) ||
      (previous.status === 'cancelled' && input.status !== 'cancelled'))
  )
    throw new AppError(
      'conflict',
      'No se puede cambiar el origen de la reevaluación.',
      409,
    );
  const kind = meta?.plan_kind,
    year = meta?.cycle_year,
    id = meta?.item_id,
    date = meta?.execution_date;
  if (
    input.record_type !== 'mejora' ||
    (kind !== 'plan' && kind !== 'training') ||
    typeof year !== 'number' ||
    !Number.isInteger(year) ||
    year < 2020 ||
    year > 2100 ||
    typeof id !== 'string' ||
    !id ||
    typeof date !== 'string' ||
    !date.startsWith(year + '-') ||
    date !== input.start_date ||
    !input.due_date ||
    input.due_date < date ||
    typeof meta?.responsible !== 'string' ||
    !meta.responsible.trim()
  )
    throw new AppError(
      'bad_request',
      'Revisa la actividad, el responsable y la fecha de reevaluación.',
      400,
    );
  if (!previous) {
    const cycle = await client.query(
      `SELECT design FROM sst.cycles WHERE tenant_id=$1 AND year=$2 AND status<>'closed' FOR UPDATE`,
      [tenant, year],
    );
    const items = cycle.rows[0]?.design?.[kind];
    if (
      !Array.isArray(items) ||
      !items.some(
        (item) =>
          item.id === id &&
          item.status === 'executed' &&
          item.execution_review?.date === date &&
          item.execution_review?.outcome === 'ineffective',
      )
    )
      throw new AppError(
        'conflict',
        'Guarda la valoración no eficaz en un ciclo abierto antes de programar la reevaluación.',
        409,
      );
    const found = await client.query(
      `SELECT id FROM sst.management_records WHERE tenant_id=$1 AND deleted_at IS NULL AND record_type='mejora' AND status<>'cancelled' AND metadata->>'source'='execution_review' AND metadata->>'plan_kind'=$2 AND metadata->>'item_id'=$3 AND metadata->>'execution_date'=$4 LIMIT 1`,
      [tenant, kind, id, date],
    );
    if (found.rows.length)
      throw new AppError(
        'conflict',
        'Ya existe una acción para esta ejecución.',
        409,
      );
  }
  if (
    (input.status === 'verified' || input.status === 'completed') &&
    (!input.evidence_path?.trim() ||
      meta.effectiveness !== 'Eficaz' ||
      typeof meta.follow_up !== 'string' ||
      !meta.follow_up.trim())
  )
    throw new AppError(
      'bad_request',
      'Documenta la reevaluación, adjunta evidencia y confirma la eficacia para cerrar.',
      400,
    );
}
