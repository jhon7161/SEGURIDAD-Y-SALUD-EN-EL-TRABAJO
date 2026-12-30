import type { AutoResult } from './auto-evidence.js';
import { coverageDateSql } from './coverage-proof.js';
import { evidenceBlockSql, evidenceYearSql } from './evidence-policy.js';

// Comparte la población activa del cálculo anual. Solo devuelve agregados.
export const trainingProofSql = `
  WITH cutoff AS (
    SELECT ${coverageDateSql} AS day, make_date($2,1,1) AS first_day
  ), responsible AS (
    SELECT r.id, CASE WHEN ce.id IS NOT NULL THEN
      ce.status='approved' AND ce.hours >= 50 AND btrim(ce.file_path)<>''
      AND ce.issued_at <= day AND ce.expires_at >= day
    ELSE btrim(sr.course_file_path)<>'' AND sr.course_date <= day AND sr.course_expires_at >= day
    END AS valid
    FROM sst.responsibility_assignments r CROSS JOIN cutoff
    LEFT JOIN sst.sst_responsibles sr ON sr.tenant_id=r.tenant_id AND sr.id=r.id
    LEFT JOIN sst.course_evidences ce ON ce.tenant_id=r.tenant_id
      AND ce.employee_id=r.employee_id AND ce.course_code='1.2.3'
    WHERE r.tenant_id=$1 AND r.audience='sst_responsible' AND r.status='active'
      AND r.deleted_at IS NULL AND day >= first_day
  )
  SELECT
    (SELECT count(*)::int FROM sst.committee_trainings t
       JOIN sst.committees c ON c.id=t.committee_id AND c.tenant_id=t.tenant_id
       CROSS JOIN cutoff
      WHERE t.tenant_id=$1 AND c.type='copasst' AND c.deleted_at IS NULL
        AND c.status='conformed' AND t.deleted_at IS NULL
        AND t.training_date BETWEEN first_day AND day
        AND t.training_date BETWEEN c.period_start AND c.period_end
        AND t.duration_hours>0 AND t.participant_count>0 AND btrim(t.evidence_path)<>''
    ) AS committee_sessions,
    (SELECT count(DISTINCT cert.employee_id)::int
       FROM hr.induction_certificates cert JOIN active ON active.id=cert.employee_id
       JOIN hr.induction_attempts a ON a.id=cert.attempt_id AND a.tenant_id=cert.tenant_id
         AND a.course_id=cert.course_id AND a.employee_id=cert.employee_id
       CROSS JOIN cutoff
      WHERE cert.tenant_id=$1 AND a.passed AND a.score=cert.score
        AND (a.completed_at AT TIME ZONE 'America/Bogota')::date <= cert.issued_at
        AND cert.issued_at BETWEEN first_day AND day
        AND (cert.expires_at IS NULL OR cert.expires_at>=day)
        AND btrim(cert.certificate_number)<>''
    ) AS certified,
    (SELECT count(*)::int FROM responsible) AS assigned,
    (SELECT count(*)::int FROM responsible WHERE valid) AS qualified,
    (SELECT r.payload->'matrix_rows' FROM sst.standard_records_annual r
       WHERE r.tenant_id=$1 AND r.year=$2 AND r.standard_code='1.2.1' AND r.deleted_at IS NULL
       ORDER BY r.updated_at DESC LIMIT 1) AS program_rows,
    EXISTS (SELECT 1 FROM sst.standard_evidence e WHERE e.tenant_id=$1
      AND e.standard_code='1.2.1' AND e.deleted_at IS NULL AND ${evidenceYearSql}=$2
      AND (${evidenceBlockSql}) IS NULL) AS program_file`;

export interface TrainingProof {
  committee_sessions: number;
  certified: number;
  assigned: number;
  qualified: number;
  program_rows: unknown;
  program_file: boolean;
}

export function trainingResults(row: TrainingProof, employees: number, year: number, today: string) {
  const results = new Map<string,AutoResult>();
  const set = (code:string, done:boolean, progress:boolean, summary:string, metrics:Record<string,number>) =>
    results.set('management_record:' + code, {
      status: done ? 'compliant' : progress ? 'partial' : 'non_compliant', summary, metrics,
    });
  const sessions = row.committee_sessions;
  set('1.1.7', sessions > 0, false, sessions
    ? `${sessions} capacitación(es) de COPASST con duración, participantes y soporte en ${year}.`
    : 'Registra una capacitación del COPASST dentro de su periodo con duración, participantes y soporte.', {sessions});
  set('1.2.2', employees > 0 && row.certified === employees, row.certified > 0,
    `${row.certified} de ${employees} trabajadores activos con evaluación aprobada y certificado vigente emitido en ${year}.`,
    {total:employees, certified:row.certified});
  set('1.2.3', row.assigned > 0 && row.qualified === row.assigned, row.assigned > 0,
    `${row.qualified} de ${row.assigned} responsables SST con certificado vigente de 50 horas. Revisa aprobación, fechas, horas y archivo.`,
    {assigned:row.assigned, qualified:row.qualified});
  let total=0, executed=0;
  for (const item of Array.isArray(row.program_rows) ? row.program_rows : []) {
    const c = item?.cells;
    const filled = (v:unknown) => typeof v === 'string' && v.trim().length > 0;
    if (!c || (!filled(c.activity) && !filled(c.topic)) || c.status==='Cancelada') continue;
    total++;
    const date = c.scheduled_date;
    if (c.status !== 'Ejecutada' || ![c.responsible,c.audience,c.evidence].every(filled)
        || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
        || !date.startsWith(year+'-') || date > today) continue;
    const parsed=new Date(date);
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10)===date) executed++;
  }
  set('1.2.1',total>0 && total===executed && row.program_file,total>0,
    `${executed} de ${total} actividades no canceladas con ejecución, fecha, responsable, público y evidencia. ${row.program_file?'Soporte anual registrado.':'Falta soporte anual vigente.'}`,
    {total,executed,annual_file:Number(row.program_file)});
  return results;
}
