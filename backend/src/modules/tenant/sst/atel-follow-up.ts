import type { PoolClient } from 'pg';
import { z } from 'zod';
import { AppError } from '../../../lib/errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';

type Action = {
  record_type: string;
  standard_codes: string[];
  site_id?: string | null;
  metadata?: Record<string, unknown>;
  start_date?: string | null;
  due_date?: string | null;
  status?: string;
  evidence_path?: string | null;
};

const source = 'atel_follow_up';
const uuid = z.string().uuid();
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Derive the origin and the comparison point on the server, in the transaction that saves the action. */
export async function prepareAtelFollowUp(
  client: PoolClient,
  tenant: string,
  action: Action,
  previous?: Action,
) {
  const meta = action.metadata ?? {};
  const old = previous?.metadata;
  if (meta.source !== source && old?.source !== source) return;
  const year = meta.year;
  const event = text(meta.atel_event_id).toLowerCase();
  const risk = text(meta.risk_assessment_id).toLowerCase();
  if (
    previous &&
    (old?.source !== source ||
      meta.source !== source ||
      old.atel_event_id !== event ||
      old.risk_assessment_id !== risk ||
      old.year !== year ||
      previous.status === 'cancelled' ||
      action.start_date !== previous.start_date)
  ) {
    throw new AppError(
      'conflict',
      'No se puede cambiar el origen de la acción AT/EL ni reactivar una acción cancelada.',
      409,
    );
  }
  if (
    action.record_type !== 'mejora' ||
    !uuid.safeParse(event).success ||
    !uuid.safeParse(risk).success ||
    typeof year !== 'number' ||
    !Number.isInteger(year) ||
    year < 2020 ||
    year > 2100 ||
    !action.standard_codes.includes('7.1.3') ||
    !action.standard_codes.includes('7.1.4')
  ) {
    throw new AppError(
      'bad_request',
      'Revisa la investigación, la valoración y los estándares 7.1.3 y 7.1.4.',
      400,
    );
  }
  assertTenantStoragePath(tenant, action.evidence_path, tenant + '/standards/');
  if (previous && action.status === 'cancelled') {
    action.metadata = old;
    action.site_id = previous.site_id;
    return;
  }
  if (
    !action.start_date?.startsWith(year + '-') ||
    !action.due_date ||
    action.due_date < action.start_date ||
    !text(meta.responsible)
  ) {
    throw new AppError(
      'bad_request',
      'Indica el responsable, el inicio en la vigencia y un plazo válido.',
      400,
    );
  }
  const closing = ['completed', 'verified'].includes(action.status ?? '');
  if (!closing && meta.effectiveness === 'Eficaz') {
    throw new AppError(
      'bad_request',
      'Verifica la eficacia al cerrar la acción con su reevaluación residual.',
      400,
    );
  }
  if (!previous && (closing || action.status === 'cancelled')) {
    throw new AppError(
      'bad_request',
      'Primero registra la acción abierta y luego reevalúa el riesgo.',
      400,
    );
  }
  if (
    closing &&
    (!text(action.evidence_path) ||
      meta.effectiveness !== 'Eficaz' ||
      !text(meta.follow_up))
  ) {
    throw new AppError(
      'bad_request',
      'El cierre requiere evidencia, seguimiento y verificación de eficacia.',
      400,
    );
  }
  // Lock the investigation before checking for another action, including concurrent requests.
  const origin = await client.query<{
    site_id: string | null;
    hazard_name: string;
    task: string;
  }>(
    `SELECT coalesce(e.site_id,r.site_id) AS site_id,h.name AS hazard_name,r.task
       FROM sst.management_records e
       JOIN sst.risk_assessments r ON r.tenant_id=e.tenant_id AND r.id=$3
       JOIN sst.hazard_catalog h ON h.id=r.hazard_id
       JOIN sst.cycles c ON c.tenant_id=e.tenant_id AND c.year=$4 AND c.status IN ('active','draft')
      WHERE e.tenant_id=$1 AND e.id=$2 AND e.deleted_at IS NULL AND e.record_type='atel'
        AND e.status<>'cancelled' AND e.metadata->>'event_type' IN ('AT','EL','Incidente')
        AND e.start_date BETWEEN make_date($4,1,1) AND $5::date
        AND btrim(e.metadata->>'causes')<>'' AND btrim(e.metadata->>'actions')<>''
        AND r.deleted_at IS NULL AND r.status IN ('activo','revisado')
        AND r.evaluation_date<=make_date($4,12,31)
        AND (e.site_id IS NULL OR r.site_id IS NULL OR e.site_id=r.site_id)
        AND EXISTS (
          SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.metadata->'event_links')='array'
              THEN e.metadata->'event_links' ELSE '[]'::jsonb END) AS item
          WHERE item->>'key'='risk:' || r.id::text AND item->>'association'='Confirmada'
            AND coalesce(nullif(item->>'hazardId',''),r.hazard_id::text)=r.hazard_id::text
        )
      FOR UPDATE OF e FOR SHARE OF r`,
    [tenant, event, risk, year, action.start_date],
  );
  const row = origin.rows[0];
  if (!row || (action.site_id && action.site_id !== row.site_id)) {
    throw new AppError(
      'conflict',
      'Revisa el ciclo, la sede y la asociación confirmada con la valoración GTC 45 en la investigación.',
      409,
    );
  }
  if (!previous) {
    const duplicate = await client.query(
      `SELECT id FROM sst.management_records WHERE tenant_id=$1 AND record_type='mejora'
       AND deleted_at IS NULL AND status<>'cancelled' AND metadata->>'source'='atel_follow_up'
       AND metadata->>'atel_event_id'=$2 AND metadata->>'risk_assessment_id'=$3 LIMIT 1`,
      [tenant, event, risk],
    );
    if (duplicate.rows.length)
      throw new AppError(
        'conflict',
        'Ya existe una acción para esta investigación y valoración.',
        409,
      );
  }
  const evaluation = await client.query<{
    revision: number;
    nr: number | null;
    level: string;
    controlled: boolean;
  }>(
    `SELECT revision,data->'nr' AS nr,data->>'level' AS level,
      CASE WHEN jsonb_typeof(data->'controls')='array' THEN jsonb_array_length(data->'controls')>0 ELSE false END AS controlled
       FROM sst.gtc_evaluations WHERE tenant_id=$1 AND assessment_id=$2 AND year=$3
       ORDER BY revision DESC LIMIT 1`,
    [tenant, risk, year],
  );
  const latest = evaluation.rows[0];
  const baseline = old
    ? Number(old.baseline_revision)
    : (latest?.revision ?? 0);
  if (
    closing &&
    (!latest?.controlled ||
      latest.revision < 2 ||
      !(latest.revision > baseline))
  ) {
    throw new AppError(
      'conflict',
      'Guarda una nueva valoración residual con controles implementados en la GTC 45 de esta vigencia antes del cierre.',
      409,
    );
  }
  if (closing && meta.residual_revision !== latest?.revision) {
    throw new AppError(
      'conflict',
      'Confirma la última revisión residual de la GTC 45. Actualiza la matriz si cambió.',
      409,
    );
  }
  action.site_id = row.site_id;
  action.metadata = {
    ...meta,
    atel_event_id: event,
    risk_assessment_id: risk,
    risk_year: year,
    hazard_name: row.hazard_name,
    risk_task: row.task,
    baseline_revision: baseline,
    baseline_nr: old ? old.baseline_nr : (latest?.nr ?? null),
    residual_revision: closing ? latest?.revision : null,
    residual_nr: closing ? latest?.nr : null,
    residual_level: closing ? latest?.level : null,
  };
}
