import type { PoolClient } from 'pg';
import { AppError } from '../../../lib/errors.js';
import type {
  SstDesignationInput,
  SstRetirementInput,
} from './standards-schemas.js';
import type { StandardsActor } from './standards-service.js';
import { saveStandardRecordWithClient } from './workspace-service.js';
import { assertCycleEditable } from './year.js';
import { resolveResponsibilityIdentity } from './responsibility-identity.js';

export async function assertResponsibilityIdentity(
  client: PoolClient,
  tenantId: string,
  employeeId: string | null | undefined,
  userId: string | null | undefined,
) {
  await resolveResponsibilityIdentity(client, tenantId, employeeId, userId);
}

export async function lockSstResponsible(
  client: PoolClient,
  actor: StandardsActor,
) {
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `sst-responsible:${actor.tenantId}`,
  ]);
}

async function assertEditable(
  client: PoolClient,
  actor: StandardsActor,
  year: number,
) {
  await assertCycleEditable(
    client,
    actor.tenantId,
    year,
    `La vigencia ${year} está cerrada; el responsable SG-SST está en solo lectura.`,
  );
  const result = await client.query(
    `SELECT 1 FROM sst.self_assessments
      WHERE tenant_id = $1 AND year = $2 AND status = 'finalized'`,
    [actor.tenantId, year],
  );
  if (result.rowCount)
    throw new AppError(
      'conflict',
      'La autoevaluación está finalizada; el responsable está en solo lectura.',
      409,
    );
}

export async function assertNewDesignation(
  client: PoolClient,
  actor: StandardsActor,
) {
  const active = await client.query(
    `SELECT id FROM sst.responsibility_assignments
      WHERE tenant_id = $1 AND audience = 'sst_responsible' AND status = 'active' AND deleted_at IS NULL`,
    [actor.tenantId],
  );
  if (active.rowCount)
    throw new AppError(
      'conflict',
      'Retira al responsable vigente antes de designar a otra persona.',
      409,
    );
}

export async function saveSstDesignation(
  client: PoolClient,
  actor: StandardsActor,
  assignment: {
    id: string;
    employee_id: string | null;
    user_id: string | null;
    signed_date: string | null;
    evidence_path: string | null;
  },
  input: SstDesignationInput,
) {
  await assertEditable(client, actor, input.year);
  const identity = await resolveResponsibilityIdentity(
    client,
    actor.tenantId,
    assignment.employee_id,
    assignment.user_id,
  );
  if (!assignment.signed_date) {
    throw new AppError(
      'bad_request',
      'Registra una fecha de designación válida.',
      400,
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const missing: string[] = [];
  if (!assignment.evidence_path) missing.push('PDF del acto de designación');
  if (!input.license_number.trim()) missing.push('número de la licencia SST');
  if (!input.license_expires_at) missing.push('vigencia de la licencia SST');
  if (!input.license_file_path) missing.push('PDF de la licencia SST');
  if (!input.course_date) missing.push('fecha del curso de 50 horas');
  if (!input.course_expires_at) missing.push('vigencia del curso de 50 horas');
  if (!input.course_file_path) missing.push('PDF del curso de 50 horas');
  if (missing.length > 0) {
    throw new AppError(
      'bad_request',
      `Faltan soportes de la designación: ${missing.join(', ')}.`,
      400,
    );
  }
  if (input.license_expires_at! < today) {
    throw new AppError(
      'bad_request',
      'La licencia SST está vencida. Actualiza el soporte antes de guardar.',
      400,
    );
  }
  if (input.course_expires_at! < today) {
    throw new AppError(
      'bad_request',
      'El certificado de 50 horas está vencido. Actualiza el soporte antes de guardar.',
      400,
    );
  }
  if (input.course_expires_at! < input.course_date!) {
    throw new AppError(
      'bad_request',
      'La vigencia del curso de 50 horas no puede ser anterior a su fecha de realización.',
      400,
    );
  }

  await client.query(
    `INSERT INTO sst.sst_responsibles
       (id, tenant_id, employee_id, user_id, full_name, document_number, position_name,
        designation_date, license_number, license_expires_at, license_file_path,
        course_date, course_expires_at, course_file_path, change_notes, is_current, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9,$10::date,$11,$12::date,$13::date,$14,$15,true,$16)
     ON CONFLICT (id) DO UPDATE SET
       full_name = EXCLUDED.full_name, document_number = EXCLUDED.document_number,
       position_name = EXCLUDED.position_name, designation_date = EXCLUDED.designation_date,
       license_number = EXCLUDED.license_number, license_expires_at = EXCLUDED.license_expires_at,
       license_file_path = EXCLUDED.license_file_path, course_date = EXCLUDED.course_date,
       course_expires_at = EXCLUDED.course_expires_at, course_file_path = EXCLUDED.course_file_path,
       change_notes = EXCLUDED.change_notes, updated_at = now()
     WHERE sst.sst_responsibles.tenant_id = EXCLUDED.tenant_id`,
    [
      assignment.id,
      actor.tenantId,
      identity.employeeId,
      identity.userId,
      input.full_name,
      input.document_number,
      input.position_name,
      assignment.signed_date,
      input.license_number,
      input.license_expires_at,
      input.license_file_path,
      input.course_date,
      input.course_expires_at,
      input.course_file_path,
      input.notes,
      actor.userId,
    ],
  );
  const complete = Boolean(
    assignment.evidence_path && input.license_number && input.course_date,
  );
  await saveStandardRecordWithClient(
    client,
    actor,
    '1.1.1',
    {
      payload: {
        assignment_id: assignment.id,
        employee_id: identity.employeeId,
        full_name: input.full_name,
        responsible_name: input.full_name,
        document_number: input.document_number,
        position_name: input.position_name,
        designation_date: assignment.signed_date,
        license_number: input.license_number,
        license_expires_at: input.license_expires_at,
        license_file_path: input.license_file_path,
        course_date: input.course_date,
        course_expires_at: input.course_expires_at,
        course_file_path: input.course_file_path,
        act_file_path: assignment.evidence_path,
        change_notes: input.notes,
      },
      status: complete ? 'complete' : 'in_progress',
      summary: `Responsable del SG-SST: ${input.full_name}`,
      responsible_employee_id: identity.employeeId,
      responsible_user_id: identity.userId,
      due_date: assignment.signed_date,
    },
    input.year,
  );
}

export async function retireSstDesignation(
  client: PoolClient,
  actor: StandardsActor,
  id: string,
  input: SstRetirementInput,
) {
  await assertEditable(client, actor, input.year);
  const result = await client.query<{
    employee_id: string | null;
    user_id: string | null;
    full_name: string | null;
    document_number: string | null;
    position_name: string | null;
    signed_date: string | null;
    payload: Record<string, unknown> | null;
  }>(
    `SELECT r.employee_id, r.user_id, r.signed_date::text,
            coalesce(sr.full_name, trim(e.first_name || ' ' || coalesce(e.last_name, '')), m.full_name, m.email) AS full_name,
            coalesce(sr.document_number, e.document_number) AS document_number,
            coalesce(sr.position_name, p.name) AS position_name, rec.payload
       FROM sst.responsibility_assignments r
       LEFT JOIN sst.sst_responsibles sr ON sr.id = r.id AND sr.tenant_id = r.tenant_id
       LEFT JOIN hr.employees e ON e.id = r.employee_id
       LEFT JOIN core.positions p ON p.id = r.position_id
       LEFT JOIN core.memberships m ON m.user_id = r.user_id AND m.tenant_id = r.tenant_id
       LEFT JOIN sst.standard_records rec ON rec.tenant_id = r.tenant_id AND rec.standard_code = '1.1.1' AND rec.deleted_at IS NULL
      WHERE r.id = $1 AND r.tenant_id = $2 AND r.audience = 'sst_responsible' AND r.status = 'active' AND r.deleted_at IS NULL
      FOR UPDATE OF r`,
    [id, actor.tenantId],
  );
  const row = result.rows[0];
  if (!row)
    throw new AppError(
      'conflict',
      'La designación ya no está vigente. Recarga el historial.',
      409,
    );
  const payload = row.payload ?? {};
  const start = row.signed_date ?? String(payload.designation_date ?? '');
  if (!start)
    throw new AppError(
      'bad_request',
      'Registra la fecha de inicio antes de retirar al responsable.',
      400,
    );
  if (input.end_date < start)
    throw new AppError(
      'bad_request',
      'La fecha de retiro no puede ser anterior a la designación.',
      400,
    );
  await client.query(
    `INSERT INTO sst.sst_responsibles
       (id, tenant_id, employee_id, user_id, full_name, document_number, position_name,
        designation_date, end_date, change_reason, change_notes, is_current, created_by,
        license_number, license_expires_at, license_file_path, course_date, course_expires_at, course_file_path)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::date,$10,$11,false,$12,$13,$14::date,$15,$16::date,$17::date,$18)
     ON CONFLICT (id) DO UPDATE SET end_date = EXCLUDED.end_date,
       change_reason = EXCLUDED.change_reason, change_notes = EXCLUDED.change_notes,
       is_current = false, updated_at = now()
     WHERE sst.sst_responsibles.tenant_id = EXCLUDED.tenant_id`,
    [
      id,
      actor.tenantId,
      row.employee_id,
      row.user_id,
      row.full_name ?? payload.full_name ?? 'Responsable del SG-SST',
      row.document_number ?? payload.document_number ?? null,
      row.position_name ?? payload.position_name ?? null,
      start,
      input.end_date,
      input.reason,
      input.notes,
      actor.userId,
      payload.license_number ?? null,
      payload.license_expires_at || null,
      payload.license_file_path ?? null,
      payload.course_date || null,
      payload.course_expires_at || null,
      payload.course_file_path ?? null,
    ],
  );
}

export async function clearSstDesignation(
  client: PoolClient,
  actor: StandardsActor,
  year: number,
) {
  await saveStandardRecordWithClient(
    client,
    actor,
    '1.1.1',
    {
      payload: {},
      status: 'draft',
      summary: 'Sin responsable vigente del SG-SST',
      responsible_employee_id: null,
      responsible_user_id: null,
      due_date: null,
    },
    year,
  );
}
