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
  '2.8.1',
  '2.9.1',
  '2.10.1',
  '2.11.1',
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
  ARRAY(SELECT label FROM sst.communication_channels
    WHERE tenant_id=$1 AND deleted_at IS NULL AND is_active AND btrim(value)<>'') AS channels,
  (SELECT payload->'procurement_documents' FROM sst.standard_records_annual
    WHERE tenant_id=$1 AND year=$2 AND deleted_at IS NULL AND standard_code='2.10.1') AS providers,
  ARRAY(SELECT DISTINCT code FROM sst.management_records r
    CROSS JOIN LATERAL unnest(r.standard_codes) AS link(code)
    WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.record_type='mejora'
      AND code IN ('2.8.1','2.9.1','2.10.1','2.11.1')
      AND r.status NOT IN ('completed','verified','cancelled')
      AND r.due_date < (now() AT TIME ZONE 'America/Bogota')::date
      AND coalesce(CASE WHEN r.metadata->>'year' ~ '^[0-9]{4}$' THEN (r.metadata->>'year')::int END,
        extract(year FROM r.due_date)::int)=$2) AS overdue_codes,
  (SELECT jsonb_object_agg(standard_code,jsonb_build_object('status',status,'data',data)) FROM records) AS records,
  (SELECT count(*)::int FROM legal) AS legal_total,
  (SELECT count(*)::int FROM legal WHERE payload->'verified'='true'::jsonb
    AND payload->>'scope' IS DISTINCT FROM 'pending') AS legal_checked,
  ARRAY(SELECT DISTINCT e.standard_code FROM sst.standard_evidence e
    WHERE e.tenant_id=$1 AND e.deleted_at IS NULL AND e.standard_code IN ('2.4.1','2.6.1','2.8.1','2.9.1','2.10.1','2.11.1')
      AND ${evidenceYearSql}=$2 AND (${evidenceBlockSql}) IS NULL) AS files
FROM (${evaluationSql}) evaluation`;

type Fields = Record<string, unknown>;
type Evaluation = { total: number; evaluated: number };
export type Snapshot = Evaluation & {
  records: Record<string, { status: string; data: unknown }> | null;
  legal_total: number;
  legal_checked: number;
  files: string[];
  channels: string[];
  providers: unknown;
  overdue_codes: string[];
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
  const cutoff = today < year + '-12-31' ? today : year + '-12-31';
  const inYear = (v: unknown) =>
    date(v) && v.startsWith(year + '-') && v <= cutoff;
  const normalized = (v: unknown) =>
    typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').toLowerCase() : '';
  const channels = new Set(s.channels.map(normalized));
  const key = (name: unknown, number: unknown) =>
    JSON.stringify([normalized(name), normalized(number)]);
  const documents = new Map<string, Fields | null>();
  for (const doc of list(s.providers)) {
    const id = key(doc.provider_legal_name, doc.document_number);
    documents.set(id, documents.has(id) ? null : doc);
  }
  function providerChecked(c: Fields) {
    if (c.result === 'Rechazado') return c.status === 'Cerrado';
    if (
      !filled(c.contract) ||
      !['Aprobado', 'Aprobado con condiciones'].includes(String(c.result))
    )
      return false;
    const d = documents.get(key(c.provider, c.contract));
    if (
      !d ||
      d.legal_status !== 'Verificado' ||
      !fields(d, 'provider_tax_id', 'file_path') ||
      !date(d.document_date) ||
      d.document_date > cutoff ||
      !date(d.legal_verified_at) ||
      d.legal_verified_at > cutoff
    )
      return false;
    const paths = new Set(
      list(d.legal_documents)
        .filter((f) => filled(f.path))
        .map((f) => f.kind),
    );
    if (!['chamber', 'rut', 'sgsst'].every((k) => paths.has(k))) return false;
    const type =
      d.provider_type ||
      (d.document_type === 'Factura' ? 'Proveedor' : 'Contratista');
    if (
      !['Proveedor', 'Contratista', 'Proveedor y contratista'].includes(
        String(type),
      )
    )
      return false;
    if (
      type !== 'Proveedor' &&
      (!paths.has('arl') ||
        !fields(d, 'work_plan_path', 'social_security_path'))
    )
      return false;
    if (
      type !== 'Contratista' &&
      (d.product_registration_required === true ||
        d.product_registration_required === 'true')
    ) {
      if (
        !fields(
          d,
          'product_registration_path',
          'product_registration_number',
          'product_registration_entity',
        )
      )
        return false;
      const until = d.product_registration_valid_until;
      if (until && (!date(until) || until < cutoff)) return false;
    }
    return true;
  }
  function check(
    code: string,
    test: (c: Fields) => boolean,
    hint: string,
    extra = true,
  ) {
    const entries = rows(code);
    const checked = entries.filter((r) => {
      const c = object(r.cells);
      return (
        filled(c.responsible) &&
        (filled(object(r.attachment).path) ||
          (filled(c.evidence) && s.files.includes(code))) &&
        test(c)
      );
    }).length;
    const overdue = s.overdue_codes.includes(code);
    const ready =
      checked > 0 && checked === entries.length && extra && !overdue;
    add(
      code,
      ready,
      `${checked}/${entries.length} filas verificadas. ${ready ? '' : hint + ' Adjunta el soporte por fila o registra la evidencia y el PDF anual.'}${overdue ? ' Hay acciones de mejora vencidas vinculadas a este estándar.' : ''}`,
      { total: entries.length, checked, overdue: Number(overdue) },
    );
  }
  check(
    '2.8.1',
    (c) =>
      fields(c, 'channel', 'purpose', 'frequency') &&
      ['Sí', 'No', 'Parcial'].includes(String(c.auto_report)),
    'Vincula al menos un canal de autorreporte con el mismo nombre de un canal activo.',
    rows('2.8.1').some(
      (r) =>
        object(r.cells).auto_report === 'Sí' &&
        channels.has(normalized(object(r.cells).channel)),
    ),
  );
  check(
    '2.9.1',
    (c) =>
      inYear(c.request_date) &&
      fields(
        c,
        'item',
        'intended_use',
        'need',
        'sst_specifications',
        'alternatives',
        'evaluation',
      ) &&
      ['Aprobada', 'Aprobada con condiciones', 'Rechazada'].includes(
        String(c.decision),
      ),
    'Revisa fecha, necesidad, uso, especificaciones SST, alternativas, evaluación y decisión.',
  );
  check(
    '2.10.1',
    (c) =>
      inYear(c.evaluation_date) &&
      fields(c, 'provider', 'service', 'criteria') &&
      ['Vigente', 'En seguimiento', 'Cerrado'].includes(String(c.status)) &&
      providerChecked(c),
    'Comprueba razón social, número de documento y expediente verificado. Los rechazos deben quedar cerrados.',
  );
  check(
    '2.11.1',
    (c) =>
      inYear(c.change_date) &&
      fields(
        c,
        'change',
        'change_type',
        'origin',
        'impact',
        'actions',
        'approval',
      ) &&
      ['Alto', 'Medio', 'Bajo'].includes(String(c.impact_level)) &&
      ((c.status === 'Cerrado' &&
        ['Aprobado', 'Aprobado con condiciones'].includes(
          String(c.approval_status),
        )) ||
        (c.status === 'Cancelado' && c.approval_status === 'Rechazado')),
    'Revisa impacto, controles, responsable y aprobación antes de cerrar el cambio.',
  );
  return result;
}
