import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { colombiaYear } from '../../../lib/dates.js';
import type {
  CourseEvidenceInput,
  CourseReviewInput,
  ManagedCourseEvidenceInput,
} from './course-schemas.js';

export const COURSE_CODE = '1.2.3';
export const COURSE_NAME = 'Curso de 50 horas';

export interface CourseActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId?: string | null;
}

export type CourseStatus = 'pending' | 'uploaded' | 'approved' | 'rejected';
export type CourseOrigin = 'evidence' | 'sst_designation' | null;

export interface CourseRosterItem {
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  position_name: string | null;
  sources: string[];
  course: {
    id: string | null;
    status: CourseStatus;
    origin: CourseOrigin;
    file_path: string | null;
    file_name: string | null;
    issued_at: string | null;
    expires_at: string | null;
    certificate_number: string | null;
    hours: number | null;
    uploaded_at: string | null;
    approved_at: string | null;
    reviewed_by_name: string | null;
    review_notes: string | null;
  };
}

export interface CourseRosterResponse {
  year: number;
  items: CourseRosterItem[];
  summary: {
    total: number;
    approved: number;
    uploaded: number;
    pending: number;
    rejected: number;
  };
}

interface RosterRow {
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  position_name: string | null;
  sources: string[] | null;
  evidence_id: string | null;
  evidence_status: string | null;
  evidence_file_path: string | null;
  evidence_file_name: string | null;
  evidence_issued_at: string | null;
  evidence_expires_at: string | null;
  certificate_number: string | null;
  hours: number | null;
  uploaded_at: Date | string | null;
  approved_at: Date | string | null;
  review_notes: string | null;
  reviewed_by_name: string | null;
  sst_course_date: string | null;
  sst_course_expires_at: string | null;
  sst_course_file_path: string | null;
}

function asIso(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function currentYear(year?: number): number {
  return year ?? colombiaYear();
}

async function ctx(client: PoolClient, actor: CourseActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function ownEmployeeId(client: PoolClient, actor: CourseActor) {
  if (actor.employeeId) return actor.employeeId;
  const result = await client.query<{ id: string }>(
    `SELECT id FROM hr.employees
      WHERE tenant_id = $1 AND user_id = $2 AND deleted_at IS NULL
      ORDER BY created_at
      LIMIT 1`,
    [actor.tenantId, actor.userId],
  );
  if (!result.rows[0]) {
    throw new AppError(
      'not_found',
      'Tu usuario no está vinculado a un colaborador de la empresa',
      404,
    );
  }
  return result.rows[0].id;
}

function mapRosterRow(row: RosterRow): CourseRosterItem {
  const evidenceStatus = row.evidence_status as CourseStatus | null;
  const hasSstCourse = Boolean(
    row.sst_course_file_path || row.sst_course_date,
  );
  const status: CourseStatus =
    evidenceStatus ?? (hasSstCourse ? 'approved' : 'pending');
  const origin: CourseOrigin = evidenceStatus
    ? 'evidence'
    : hasSstCourse
      ? 'sst_designation'
      : null;

  return {
    employee_id: row.employee_id,
    employee_name: row.employee_name,
    document_number: row.document_number,
    position_name: row.position_name,
    sources: row.sources ?? [],
    course: {
      id: row.evidence_id,
      status,
      origin,
      file_path: row.evidence_file_path ?? row.sst_course_file_path,
      file_name:
        row.evidence_file_name ??
        (row.sst_course_file_path ? 'Certificado registrado en 1.1.1' : null),
      issued_at: row.evidence_issued_at ?? row.sst_course_date,
      expires_at: row.evidence_expires_at ?? row.sst_course_expires_at,
      certificate_number: row.certificate_number,
      hours: row.hours ?? (hasSstCourse ? 50 : null),
      uploaded_at: asIso(row.uploaded_at),
      approved_at: asIso(row.approved_at),
      reviewed_by_name: row.reviewed_by_name,
      review_notes: row.review_notes,
    },
  };
}

function summarize(items: CourseRosterItem[]): CourseRosterResponse['summary'] {
  const summary = {
    total: items.length,
    approved: 0,
    uploaded: 0,
    pending: 0,
    rejected: 0,
  };
  for (const item of items) {
    summary[item.course.status] += 1;
  }
  return summary;
}

/**
 * Lista viva de personas que deben acreditar el curso. No se guarda una copia:
 * se recalcula con la designación vigente (1.1.1), los comités y las
 * responsabilidades. El certificado y su revisión viven en course_evidences.
 */
export async function loadCourseRoster(
  client: PoolClient,
  tenantId: string,
  year: number,
  employeeId: string | null = null,
): Promise<CourseRosterItem[]> {
  const result = await client.query<RosterRow>(
    `WITH source_people AS (
       SELECT r.employee_id, 'Responsable SST'::text AS source
         FROM sst.responsibility_assignments r
        WHERE r.tenant_id = $1
          AND r.deleted_at IS NULL
          AND r.status = 'active'
          AND r.audience = 'sst_responsible'
          AND r.employee_id IS NOT NULL

       UNION ALL

       SELECT m.employee_id,
              CASE c.type
                WHEN 'copasst' THEN 'COPASST'
                ELSE 'Comité de Convivencia'
              END AS source
         FROM sst.committee_members m
         JOIN sst.committees c ON c.id = m.committee_id
        WHERE m.tenant_id = $1
          AND m.is_active
          AND c.tenant_id = $1
          AND c.deleted_at IS NULL
          AND c.type IN ('copasst', 'convivencia')
          AND (
            c.year = $2
            OR (c.period_start <= CURRENT_DATE AND c.period_end >= CURRENT_DATE)
          )

       UNION ALL

       SELECT r.employee_id,
              CASE r.audience
                WHEN 'manager' THEN 'Gerencia'
                WHEN 'standard' THEN 'Responsable de estándar'
                ELSE 'Otra responsabilidad'
              END AS source
         FROM sst.responsibility_assignments r
        WHERE r.tenant_id = $1
          AND r.deleted_at IS NULL
          AND r.status = 'active'
          AND r.audience IN ('manager', 'standard', 'other')
          AND r.employee_id IS NOT NULL
     ),
     merged AS (
       SELECT employee_id,
              array_agg(DISTINCT source ORDER BY source) AS sources
         FROM source_people
        GROUP BY employee_id
     ),
     sst_course AS (
       SELECT DISTINCT ON (r.employee_id)
              r.employee_id,
              sr.course_date::text AS course_date,
              sr.course_expires_at::text AS course_expires_at,
              sr.course_file_path
         FROM sst.responsibility_assignments r
         JOIN sst.sst_responsibles sr
           ON sr.id = r.id AND sr.tenant_id = r.tenant_id
        WHERE r.tenant_id = $1
          AND r.deleted_at IS NULL
          AND r.status = 'active'
          AND r.audience = 'sst_responsible'
          AND r.employee_id IS NOT NULL
        ORDER BY r.employee_id, r.updated_at DESC
     )
     SELECT m.employee_id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number,
            coalesce(p.name, jp.name) AS position_name,
            m.sources,
            ce.id AS evidence_id,
            ce.status AS evidence_status,
            ce.file_path AS evidence_file_path,
            ce.file_name AS evidence_file_name,
            ce.issued_at::text AS evidence_issued_at,
            ce.expires_at::text AS evidence_expires_at,
            ce.certificate_number,
            ce.hours,
            ce.uploaded_at,
            ce.approved_at,
            ce.review_notes,
            reviewer.full_name AS reviewed_by_name,
            sc.course_date AS sst_course_date,
            sc.course_expires_at AS sst_course_expires_at,
            sc.course_file_path AS sst_course_file_path
       FROM merged m
       JOIN hr.employees e
         ON e.id = m.employee_id
        AND e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND e.employment_status::text NOT IN ('terminated', 'inactive')
       LEFT JOIN core.positions p ON p.id = e.position_id
       LEFT JOIN hr.job_profiles jp ON jp.id = e.job_profile_id
       LEFT JOIN sst.course_evidences ce
         ON ce.tenant_id = $1
        AND ce.employee_id = m.employee_id
        AND ce.course_code = $3
       LEFT JOIN sst_course sc ON sc.employee_id = m.employee_id
       LEFT JOIN LATERAL (
         SELECT coalesce(cm.full_name, cm.email) AS full_name
           FROM core.memberships cm
          WHERE cm.tenant_id = $1
            AND cm.user_id = ce.approved_by
          ORDER BY cm.created_at
          LIMIT 1
       ) reviewer ON true
      WHERE ($4::uuid IS NULL OR m.employee_id = $4)
      ORDER BY
        CASE
          WHEN 'Responsable SST' = ANY(m.sources) THEN 0
          WHEN 'COPASST' = ANY(m.sources) THEN 1
          WHEN 'Comité de Convivencia' = ANY(m.sources) THEN 2
          ELSE 3
        END,
        employee_name`,
    [tenantId, year, COURSE_CODE, employeeId],
  );

  return result.rows.map(mapRosterRow);
}

export async function listCourseRoster(
  pool: Pool,
  actor: CourseActor,
  yearInput?: number,
): Promise<CourseRosterResponse> {
  const year = currentYear(yearInput);
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const items = await loadCourseRoster(client, actor.tenantId, year);
      return { year, items, summary: summarize(items) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listMyCourses(
  pool: Pool,
  actor: CourseActor,
  yearInput?: number,
): Promise<CourseRosterResponse> {
  const year = currentYear(yearInput);
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employeeId = await ownEmployeeId(client, actor);
      const items = await loadCourseRoster(
        client,
        actor.tenantId,
        year,
        employeeId,
      );
      return { year, items, summary: summarize(items) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertAssignedEmployee(
  client: PoolClient,
  actor: CourseActor,
  employeeId: string,
  year: number,
) {
  const items = await loadCourseRoster(
    client,
    actor.tenantId,
    year,
    employeeId,
  );
  if (items.length === 0) {
    throw new AppError(
      'bad_request',
      'La persona no tiene un curso asignado por ser responsable SST, integrante de comité o responsable de un estándar.',
      400,
    );
  }
}

export async function registerCourseEvidence(
  pool: Pool,
  actor: CourseActor,
  input: CourseEvidenceInput | ManagedCourseEvidenceInput,
  options: { selfOnly?: boolean } = {},
): Promise<{ id: string }> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employeeId = options.selfOnly
        ? await ownEmployeeId(client, actor)
        : input.employee_id ?? (await ownEmployeeId(client, actor));

      if (
        input.employee_id &&
        input.employee_id !== employeeId &&
        !options.selfOnly
      ) {
        const permission = await client.query<{ allowed: boolean }>(
          `SELECT app.has_permission('sst.manage') AS allowed`,
        );
        if (!permission.rows[0]?.allowed) {
          throw new AppError(
            'forbidden',
            'No tienes permiso para cargar el certificado de otra persona',
            403,
          );
        }
      }

      await assertAssignedEmployee(
        client,
        actor,
        employeeId,
        input.year ?? currentYear(),
      );

      if (!input.storage_path.startsWith(`${actor.tenantId}/courses/${employeeId}/`)) {
        throw new AppError(
          'bad_request',
          'La ruta del certificado no corresponde a la persona seleccionada.',
          400,
        );
      }
      if (
        input.issued_at &&
        input.expires_at &&
        input.expires_at < input.issued_at
      ) {
        throw new AppError(
          'bad_request',
          'La vigencia del curso no puede ser anterior a la fecha del curso.',
          400,
        );
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.course_evidences
           (tenant_id, employee_id, course_code, course_name, status,
            file_path, file_name, issued_at, expires_at, certificate_number,
            hours, uploaded_by, uploaded_at, approved_by, approved_at, review_notes)
         VALUES ($1,$2,$3,$4,'uploaded',$5,$6,$7::date,$8::date,$9,$10,$11,now(),NULL,NULL,NULL)
         ON CONFLICT (tenant_id, employee_id, course_code) DO UPDATE SET
           course_name = EXCLUDED.course_name,
           status = 'uploaded',
           file_path = EXCLUDED.file_path,
           file_name = EXCLUDED.file_name,
           issued_at = EXCLUDED.issued_at,
           expires_at = EXCLUDED.expires_at,
           certificate_number = EXCLUDED.certificate_number,
           hours = EXCLUDED.hours,
           uploaded_by = EXCLUDED.uploaded_by,
           uploaded_at = now(),
           approved_by = NULL,
           approved_at = NULL,
           review_notes = NULL,
           updated_at = now()
         RETURNING id`,
        [
          actor.tenantId,
          employeeId,
          COURSE_CODE,
          COURSE_NAME,
          input.storage_path,
          input.file_name,
          input.issued_at || null,
          input.expires_at || null,
          input.certificate_number || null,
          input.hours ?? null,
          actor.userId,
        ],
      );
      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function reviewCourseEvidence(
  pool: Pool,
  actor: CourseActor,
  id: string,
  input: CourseReviewInput,
): Promise<{ id: string; status: CourseStatus }> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{
        id: string;
        status: CourseStatus;
        file_path: string | null;
      }>(
        `SELECT id, status, file_path
           FROM sst.course_evidences
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      const row = current.rows[0];
      if (!row) {
        throw new AppError(
          'not_found',
          'El certificado no existe o no pertenece a la empresa.',
          404,
        );
      }
      if (input.decision === 'approved' && !row.file_path) {
        throw new AppError(
          'bad_request',
          'No se puede aprobar un curso sin certificado cargado.',
          400,
        );
      }

      await client.query(
        `UPDATE sst.course_evidences
            SET status = $3,
                approved_by = $4,
                approved_at = now(),
                review_notes = $5,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId, input.decision, actor.userId, input.notes || null],
      );
      return { id, status: input.decision };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
