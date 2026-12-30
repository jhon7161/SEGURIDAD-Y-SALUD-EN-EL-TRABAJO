import type { PoolClient } from 'pg';
import type { AutoResult } from './auto-evidence.js';
import { evidenceBlockSql, evidenceYearSql } from './evidence-policy.js';
import { AppError } from '../../../lib/errors.js';

export const planningCodes = [
  '2.2.1',
  '2.3.1',
  '2.4.1',
  '2.5.1',
  '2.6.1',
  '2.7.1',
];

// No exigir 2.3.1 como prerrequisito de sí mismo.
export const evaluationSql = `SELECT count(*)::int AS total,
  count(*) FILTER (WHERE i.status <> 'pending')::int AS evaluated
  FROM sst.self_assessments a
  JOIN sst.self_assessment_items i ON i.assessment_id=a.id AND i.tenant_id=a.tenant_id
  JOIN sst.standards_catalog sc ON sc.id=i.standard_id
  WHERE a.tenant_id=$1 AND a.year=$2 AND i.is_applicable AND sc.code <> '2.3.1'`;

export const planningSql = `WITH legal AS (
  SELECT DISTINCT ON (entry_id) payload FROM sst.annual_reviews
   WHERE tenant_id=$1 AND year=$2 AND kind='legal' ORDER BY entry_id,revision DESC
), records AS (
  SELECT standard_code, status, CASE standard_code
    WHEN '2.3.1' THEN payload->'initial_evaluation'
    WHEN '2.4.1' THEN jsonb_build_object('meta',payload->'annual_plan_meta','activities',payload->'annual_plan_activities')
    ELSE payload->'matrix_rows' END AS data
  FROM sst.standard_records_annual
  WHERE tenant_id=$1 AND year=$2 AND deleted_at IS NULL AND standard_code=ANY($3::text[])
)
SELECT evaluation.*,
  (SELECT jsonb_object_agg(standard_code,jsonb_build_object('status',status,'data',data)) FROM records) AS records,
  (SELECT count(*)::int FROM legal) AS legal_total,
  (SELECT count(*)::int FROM legal WHERE payload->'verified'='true'::jsonb
    AND payload->>'scope' IS DISTINCT FROM 'pending') AS legal_checked,
  ARRAY(SELECT DISTINCT e.standard_code FROM sst.standard_evidence e
    WHERE e.tenant_id=$1 AND e.deleted_at IS NULL AND e.standard_code IN ('2.4.1','2.6.1')
      AND ${evidenceYearSql}=$2 AND (${evidenceBlockSql}) IS NULL) AS files
FROM (${evaluationSql}) evaluation`;

type Fields = Record<string, unknown>;
type Evaluation = { total: number; evaluated: number };
export type Snapshot = Evaluation & {
  records: Record<string, { status: string; data: unknown }> | null;
  legal_total: number;
  legal_checked: number;
  files: string[];
};

const object = (v: unknown): Fields =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Fields) : {};
const list = (v: unknown): Fields[] => (Array.isArray(v) ? v.map(object) : []);
const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const fields = (row: Fields, ...keys: string[]) =>
  keys.every((key) => filled(row[key]));
function date(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
function evaluationReady(
  meta: Fields,
  counts: Evaluation,
  year: number,
  today: string,
) {
  return (
    fields(meta, 'evaluator_name', 'evaluator_role') &&
    date(meta.evaluation_date) &&
    meta.evaluation_date.startsWith(year + '-') &&
    meta.evaluation_date <= today &&
    counts.total > 0 &&
    counts.evaluated === counts.total
  );
}
export async function assertEvaluationReady(
  client: PoolClient,
  tenant: string,
  year: number,
  meta: unknown,
  today: string,
) {
  const result = await client.query<Evaluation>(evaluationSql, [tenant, year]);
  if (
    !result.rows[0] ||
    !evaluationReady(object(meta), result.rows[0], year, today)
  )
    throw new AppError(
      'bad_request',
      'Registra evaluador, rol y fecha de la vigencia y evalúa los demás estándares aplicables.',
      400,
    );
}

export function planningResults(s: Snapshot, year: number, today: string) {
  const result = new Map<string, AutoResult>();
  const data = (code: string) => s.records?.[code]?.data;
  const rows = (code: string) =>
    list(data(code)).filter((r) =>
      Object.values(object(r.cells)).some(
        (v) => filled(v) || typeof v === 'number',
      ),
    );
  function add(
    code: string,
    valid: boolean,
    summary: string,
    metrics: Record<string, number>,
  ) {
    const record = s.records?.[code];
    const saved =
      record?.status === 'complete' || record?.status === 'verified';
    result.set('management_record:' + code, {
      status:
        valid && saved ? 'compliant' : record ? 'partial' : 'non_compliant',
      summary: summary + (saved ? '' : ' Guarda la ficha como completa.'),
      metrics,
    });
  }
  const objectives = rows('2.2.1');
  const complete = objectives.filter((r) => {
    const c = object(r.cells);
    return (
      fields(c, 'objective', 'indicator', 'period', 'responsible') &&
      (filled(c.goal) || typeof c.goal === 'number') &&
      Number.isFinite(Number(c.goal))
    );
  });
  const ids = new Set(complete.map((r) => r.id).filter(filled));
  const minimum = [1, 2, 3].filter((n) =>
    complete.some((r) => r.source_ref === 'decree-1072-objective-' + n),
  ).length;
  const objectiveReady = minimum === 3 && ids.size === objectives.length;
  add(
    '2.2.1',
    objectiveReady,
    `${minimum}/3 objetivos base y ${complete.length}/${objectives.length} filas con indicador, meta numérica, periodo y responsable.`,
    { minimum, total: objectives.length, complete: complete.length },
  );
  add(
    '2.3.1',
    evaluationReady(object(data('2.3.1')), s, year, today),
    `${s.evaluated}/${s.total} estándares restantes evaluados. Revisa evaluador, rol y fecha de ${year}.`,
    { evaluated: s.evaluated, total: s.total },
  );
  const plan = object(data('2.4.1')),
    meta = object(plan.meta),
    activities = list(plan.activities);
  const linked = activities.filter((a) => ids.has(a.objective_id)).length;
  const planned = activities.filter(
    (a) =>
      fields(a, 'activity', 'responsible', 'objective') &&
      (!filled(a.objective_id) || ids.has(a.objective_id)) &&
      date(a.start_date) &&
      date(a.end_date) &&
      a.start_date <= a.end_date &&
      a.start_date.startsWith(year + '-') &&
      a.end_date.startsWith(year + '-'),
  ).length;
  const approval =
    meta.year === year &&
    fields(meta, 'responsible', 'approved_by') &&
    date(meta.approval_date) &&
    meta.approval_date <= today;
  const support = s.files.includes('2.4.1');
  add(
    '2.4.1',
    approval && support && planned === activities.length && linked > 0,
    `${planned}/${activities.length} actividades con datos y fechas del año. ${linked} vinculadas a objetivos medibles.${approval ? '' : ' Revisa aprobación y vigencia.'}${support ? '' : ' Falta soporte vigente.'}`,
    { total: activities.length, planned, linked },
  );
  const docs = rows('2.5.1').map((r) => object(r.cells));
  const archived = docs.filter(
    (c) =>
      fields(c, 'document', 'document_type', 'responsible', 'retention') &&
      (filled(c.location) || filled(c.box)) &&
      date(c.date) &&
      c.date <= today,
  ).length;
  add(
    '2.5.1',
    archived > 0 && archived === docs.length,
    `${archived}/${docs.length} documentos con tipo, fecha, ubicación, retención y responsable.`,
    { total: docs.length, archived },
  );
  const reports = rows('2.6.1').map((r) => object(r.cells));
  const reported = reports.filter(
    (c) =>
      fields(
        c,
        'audience',
        'results',
        'decisions',
        'responsible',
        'evidence',
      ) &&
      date(c.report_date) &&
      c.report_date.startsWith(year + '-') &&
      c.report_date <= today,
  ).length;
  const proof = s.files.includes('2.6.1');
  add(
    '2.6.1',
    reported > 0 && reported === reports.length && proof,
    `${reported}/${reports.length} informes del año con audiencia, resultados, decisiones, responsable y evidencia.${proof ? '' : ' Falta soporte vigente.'}`,
    { total: reports.length, reported },
  );
  const norms = rows('2.7.1').map((r) => object(r.cells));
  const reviewed = norms.filter(
    (c) =>
      fields(c, 'norm', 'requirement', 'responsible', 'evidence') &&
      ['Cumple', 'Parcial', 'No cumple', 'No aplica'].includes(
        String(c.compliance),
      ),
  ).length;
  add(
    '2.7.1',
    reviewed > 0 &&
      reviewed === norms.length &&
      s.legal_checked === s.legal_total,
    `${reviewed}/${norms.length} requisitos evaluados con responsable y evidencia. ${s.legal_total - s.legal_checked} revisiones legales pendientes. Se verifica la evaluación, no el cumplimiento de cada norma.`,
    { total: norms.length, reviewed, pending: s.legal_total - s.legal_checked },
  );
  return result;
}
