import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { getSupabaseAdmin } from '../../../lib/supabase.js';
import type {
  CreateInductionCourseInput,
  InductionAttemptInput,
  UpdateInductionCourseInput,
} from './schemas.js';

export interface InductionActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId?: string | null;
}

interface CourseRow {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  kind: string;
  passing_score: number;
  validity_months: number;
  material_path: string | null;
  material_file_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  attempts_count: number;
  certificates_count: number;
}

interface QuestionRow {
  id: string;
  course_id: string;
  question: string;
  options: string[];
  correct_index: number;
  sort_order: number;
}

interface CertificateRow {
  id: string;
  employee_id: string;
  employee_name: string;
  course_id: string;
  course_title: string;
  kind: string;
  certificate_number: string;
  score: number;
  issued_at: string;
  expires_at: string | null;
  file_path: string | null;
}

async function ctx(client: PoolClient, actor: InductionActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function ownEmployeeId(client: PoolClient, actor: InductionActor) {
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

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function certificateHtml(input: {
  company: string;
  employee: string;
  course: string;
  kind: string;
  score: number;
  issuedAt: string;
  expiresAt: string | null;
  number: string;
}): string {
  const kindLabel = input.kind === 'reinduccion' ? 'Reinducción' : 'Inducción';
  return `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Certificado ${escapeHtml(input.number)}</title>
<style>
body{font-family:Arial,sans-serif;background:#f4f7fa;margin:0;padding:40px;color:#0f172a}
.card{max-width:820px;margin:0 auto;background:#fff;border:8px solid #0047ab;padding:48px}
h1{color:#0047ab;margin:0 0 8px;font-size:32px}
h2{font-size:22px;margin:24px 0 8px}
p{line-height:1.6;font-size:16px}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:28px}
.meta div{background:#f1f5f9;padding:12px;border-radius:8px}
.small{color:#475569;font-size:13px;margin-top:32px}
</style></head>
<body><div class="card">
<h1>OPTIMUS</h1>
<p>${escapeHtml(input.company)} certifica que</p>
<h2>${escapeHtml(input.employee)}</h2>
<p>completó satisfactoriamente el proceso de <strong>${escapeHtml(kindLabel)}</strong>:</p>
<h2>${escapeHtml(input.course)}</h2>
<div class="meta">
<div><strong>Resultado</strong><br>${input.score}%</div>
<div><strong>Certificado</strong><br>${escapeHtml(input.number)}</div>
<div><strong>Fecha de emisión</strong><br>${escapeHtml(input.issuedAt)}</div>
<div><strong>Vigencia</strong><br>${input.expiresAt ? escapeHtml(input.expiresAt) : 'Sin vencimiento'}</div>
</div>
<p class="small">Este certificado queda registrado en el perfil del colaborador y puede imprimirse o guardarse como PDF.</p>
</div></body></html>`;
}

async function uploadCertificateHtml(
  client: PoolClient,
  actor: InductionActor,
  certificateId: string,
): Promise<string | null> {
  const info = await client.query<{
    company: string;
    employee: string;
    employee_id: string;
    site_id: string;
    course: string;
    kind: string;
    score: number;
    issued_at: string;
    expires_at: string | null;
    certificate_number: string;
  }>(
    `SELECT coalesce(t.display_name, 'Empresa') AS company,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee,
            e.id AS employee_id, e.site_id,
            c.title AS course, c.kind,
            cert.score::float8, cert.issued_at::text,
            cert.expires_at::text, cert.certificate_number
       FROM hr.induction_certificates cert
       JOIN hr.employees e ON e.id = cert.employee_id
       JOIN core.tenants t ON t.id = cert.tenant_id
       JOIN sst.induction_courses c ON c.id = cert.course_id
      WHERE cert.id = $1 AND cert.tenant_id = $2`,
    [certificateId, actor.tenantId],
  );
  const row = info.rows[0];
  if (!row) return null;
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;
  const path = `${actor.tenantId}/${row.site_id}/${row.employee_id}/induction/${certificateId}.html`;
  const html = certificateHtml({
    company: row.company,
    employee: row.employee,
    course: row.course,
    kind: row.kind,
    score: row.score,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    number: row.certificate_number,
  });
  const { error } = await supabase.storage
    .from('employee-documents')
    .upload(path, Buffer.from(html, 'utf8'), {
      contentType: 'text/html; charset=utf-8',
      upsert: true,
    });
  if (error) return null;
  const storedPath = path;
  await client.query(
    `UPDATE hr.induction_certificates SET file_path = $1 WHERE id = $2`,
    [storedPath, certificateId],
  );
  await client.query(
    `UPDATE hr.document_compliance
        SET file_path = $1, updated_at = now()
      WHERE tenant_id = $2
        AND employee_id = (
          SELECT employee_id FROM hr.induction_certificates WHERE id = $3
        )
        AND source_type = 'induction_certificate'
        AND source_id = $3
        AND deleted_at IS NULL`,
    [storedPath, actor.tenantId, certificateId],
  );
  return storedPath;
}

async function upsertPendingInductionCompliance(
  client: PoolClient,
  actor: InductionActor,
  employeeId: string,
  course: CourseRow,
  score: number,
) {
  const existing = await client.query<{
    id: string;
    file_path: string | null;
  }>(
    `SELECT id, file_path FROM hr.document_compliance
      WHERE tenant_id = $1 AND employee_id = $2
        AND document_type::text = 'induction'
        AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [actor.tenantId, employeeId],
  );
  if (existing.rows[0]?.file_path) {
    return;
  }
  const title = `${course.kind === 'reinduccion' ? 'Reinducción' : 'Inducción'} pendiente: ${course.title}`;
  if (existing.rows[0]) {
    await client.query(
      `UPDATE hr.document_compliance
          SET title = $1,
              responsible_area = 'sst',
              is_required = true,
              source_type = 'induction_course',
              source_id = $2,
              status = 'blocked'::app.compliance_status,
              notes = $3,
              updated_at = now()
        WHERE id = $4 AND tenant_id = $5`,
      [
        title,
        course.id,
        `No alcanzó el ${course.passing_score}% requerido. Resultado: ${score}%.`,
        existing.rows[0].id,
        actor.tenantId,
      ],
    );
    return;
  }
  await client.query(
    `INSERT INTO hr.document_compliance
       (tenant_id, employee_id, document_type, responsible_area, is_required,
        title, status, blocks_shift, source_type, source_id, notes, created_by)
     VALUES ($1,$2,'induction','sst',true,$3,'blocked'::app.compliance_status,
             true,'induction_course',$4,$5,$6)`,
    [
      actor.tenantId,
      employeeId,
      title,
      course.id,
      `No alcanzó el ${course.passing_score}% requerido. Resultado: ${score}%.`,
      actor.userId,
    ],
  );
}

async function upsertInductionCompliance(
  client: PoolClient,
  actor: InductionActor,
  employeeId: string,
  course: CourseRow,
  certificate: { id: string; issued_at: string; expires_at: string | null },
  certificatePath: string | null,
) {
  const existing = await client.query<{ id: string }>(
    `SELECT id FROM hr.document_compliance
      WHERE tenant_id = $1
        AND employee_id = $2
        AND document_type::text = 'induction'
        AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [actor.tenantId, employeeId],
  );
  if (existing.rows[0]) {
    await client.query(
      `UPDATE hr.document_compliance
          SET title = $1,
              responsible_area = 'sst',
              is_required = true,
              file_path = $2,
              issued_at = $3::date,
              expires_at = $4::date,
              last_uploaded_at = now(),
              source_type = 'induction_certificate',
              source_id = $5,
              updated_at = now()
        WHERE id = $6 AND tenant_id = $7`,
      [
        `${course.kind === 'reinduccion' ? 'Reinducción' : 'Inducción'}: ${course.title}`,
        certificatePath,
        certificate.issued_at,
        certificate.expires_at,
        certificate.id,
        existing.rows[0].id,
        actor.tenantId,
      ],
    );
  } else {
    await client.query(
      `INSERT INTO hr.document_compliance
         (tenant_id, employee_id, document_type, responsible_area, is_required,
          title, file_path, issued_at, expires_at, last_uploaded_at,
          source_type, source_id, created_by)
       VALUES ($1,$2,'induction','sst',true,$3,$4,$5::date,$6::date,now(),
               'induction_certificate',$7,$8)`,
      [
        actor.tenantId,
        employeeId,
        `${course.kind === 'reinduccion' ? 'Reinducción' : 'Inducción'}: ${course.title}`,
        certificatePath,
        certificate.issued_at,
        certificate.expires_at,
        certificate.id,
        actor.userId,
      ],
    );
  }
  await client.query('SELECT app.refresh_compliance_statuses($1)', [actor.tenantId]);
}

export async function listInductionCourses(
  pool: Pool,
  actor: InductionActor,
): Promise<Array<CourseRow & { questions: QuestionRow[] }>> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const courses = await client.query<CourseRow>(
        `SELECT c.id, c.tenant_id, c.title, c.description, c.kind,
                c.passing_score, c.validity_months, c.material_path,
                c.material_file_name, c.is_active,
                c.created_at::text, c.updated_at::text,
                (SELECT count(*)::int FROM hr.induction_attempts a
                  WHERE a.course_id = c.id) AS attempts_count,
                (SELECT count(*)::int FROM hr.induction_certificates cert
                  WHERE cert.course_id = c.id) AS certificates_count
           FROM sst.induction_courses c
          WHERE c.tenant_id = $1 AND c.deleted_at IS NULL
          ORDER BY c.created_at DESC`,
        [actor.tenantId],
      );
      const questions = await client.query<QuestionRow>(
        `SELECT id, course_id, question, options, correct_index, sort_order
           FROM sst.induction_questions
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY sort_order, created_at`,
        [actor.tenantId],
      );
      const byCourse = new Map<string, QuestionRow[]>();
      for (const question of questions.rows) {
        const list = byCourse.get(question.course_id) ?? [];
        list.push(question);
        byCourse.set(question.course_id, list);
      }
      return courses.rows.map((course) => ({
        ...course,
        questions: byCourse.get(course.id) ?? [],
      }));
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createInductionCourse(
  pool: Pool,
  actor: InductionActor,
  input: CreateInductionCourseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const created = await client.query<{ id: string }>(
        `INSERT INTO sst.induction_courses
           (tenant_id, title, description, kind, passing_score,
            validity_months, material_path, material_file_name, is_active,
            created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
         RETURNING id`,
        [
          actor.tenantId, input.title, input.description ?? null, input.kind,
          input.passing_score, input.validity_months,
          input.material_path ?? null, input.material_file_name ?? null,
          input.is_active, actor.userId,
        ],
      );
      const courseId = created.rows[0]!.id;
      for (const [index, question] of input.questions.entries()) {
        await client.query(
          `INSERT INTO sst.induction_questions
             (tenant_id, course_id, question, options, correct_index, sort_order)
           VALUES ($1,$2,$3,$4::jsonb,$5,$6)`,
          [
            actor.tenantId, courseId, question.question,
            JSON.stringify(question.options), question.correct_index,
            question.sort_order ?? index,
          ],
        );
      }
      return { id: courseId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateInductionCourse(
  pool: Pool,
  actor: InductionActor,
  courseId: string,
  input: UpdateInductionCourseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM sst.induction_courses
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [courseId, actor.tenantId],
      );
      if (!existing.rows[0]) {
        throw new AppError('not_found', 'Curso no encontrado', 404);
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      const add = (column: string, value: unknown) => {
        values.push(value);
        fields.push(`${column} = $${values.length}`);
      };
      if (input.title !== undefined) add('title', input.title);
      if (input.description !== undefined) add('description', input.description);
      if (input.kind !== undefined) add('kind', input.kind);
      if (input.passing_score !== undefined) add('passing_score', input.passing_score);
      if (input.validity_months !== undefined) add('validity_months', input.validity_months);
      if (input.material_path !== undefined) add('material_path', input.material_path);
      if (input.material_file_name !== undefined) add('material_file_name', input.material_file_name);
      if (input.is_active !== undefined) add('is_active', input.is_active);
      if (fields.length > 0) {
        add('updated_by', actor.userId);
        values.push(courseId, actor.tenantId);
        await client.query(
          `UPDATE sst.induction_courses
              SET ${fields.join(', ')}, updated_at = now()
            WHERE id = $${values.length - 1} AND tenant_id = $${values.length}`,
          values,
        );
      }
      if (input.questions !== undefined) {
        await client.query(
          `UPDATE sst.induction_questions
              SET deleted_at = now(), updated_at = now()
            WHERE tenant_id = $1 AND course_id = $2 AND deleted_at IS NULL`,
          [actor.tenantId, courseId],
        );
        for (const [index, question] of input.questions.entries()) {
          await client.query(
            `INSERT INTO sst.induction_questions
               (tenant_id, course_id, question, options, correct_index, sort_order)
             VALUES ($1,$2,$3,$4::jsonb,$5,$6)`,
            [
              actor.tenantId, courseId, question.question,
              JSON.stringify(question.options), question.correct_index,
              question.sort_order ?? index,
            ],
          );
        }
      }
      return { id: courseId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function deleteInductionCourse(
  pool: Pool,
  actor: InductionActor,
  courseId: string,
) {
  try {
    await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `UPDATE sst.induction_courses
            SET deleted_at = now(), updated_at = now(), updated_by = $3
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [courseId, actor.tenantId, actor.userId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Curso no encontrado', 404);
      }
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listMyInductionCourses(
  pool: Pool,
  actor: InductionActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employeeId = await ownEmployeeId(client, actor);
      const courses = await client.query<CourseRow>(
        `SELECT c.id, c.tenant_id, c.title, c.description, c.kind,
                c.passing_score, c.validity_months, c.material_path,
                c.material_file_name, c.is_active,
                c.created_at::text, c.updated_at::text,
                0 AS attempts_count, 0 AS certificates_count
           FROM sst.induction_courses c
          WHERE c.tenant_id = $1 AND c.deleted_at IS NULL AND c.is_active
          ORDER BY c.created_at DESC`,
        [actor.tenantId],
      );
      const questions = await client.query<QuestionRow>(
        `SELECT id, course_id, question, options, correct_index, sort_order
           FROM sst.induction_questions
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY sort_order, created_at`,
        [actor.tenantId],
      );
      const certificates = await client.query<{
        course_id: string;
        certificate_number: string;
        score: number;
        issued_at: string;
        expires_at: string | null;
      }>(
        `SELECT DISTINCT ON (course_id) course_id, certificate_number,
                score::float8, issued_at::text, expires_at::text
           FROM hr.induction_certificates
          WHERE tenant_id = $1 AND employee_id = $2
          ORDER BY course_id, issued_at DESC`,
        [actor.tenantId, employeeId],
      );
      const certByCourse = new Map(certificates.rows.map((row) => [row.course_id, row]));
      const byCourse = new Map<string, QuestionRow[]>();
      for (const question of questions.rows) {
        const list = byCourse.get(question.course_id) ?? [];
        list.push(question);
        byCourse.set(question.course_id, list);
      }
      return {
        items: courses.rows.map((course) => ({
          ...course,
          certificate: certByCourse.get(course.id) ?? null,
          questions: (byCourse.get(course.id) ?? []).map((question) => ({
            id: question.id,
            question: question.question,
            options: question.options,
            sort_order: question.sort_order,
          })),
        })),
      };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function submitInductionAttempt(
  pool: Pool,
  actor: InductionActor,
  courseId: string,
  input: InductionAttemptInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employeeId = await ownEmployeeId(client, actor);
      const courseResult = await client.query<CourseRow>(
        `SELECT id, tenant_id, title, description, kind, passing_score,
                validity_months, material_path, material_file_name, is_active,
                created_at::text, updated_at::text,
                0 AS attempts_count, 0 AS certificates_count
           FROM sst.induction_courses
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL AND is_active`,
        [courseId, actor.tenantId],
      );
      const course = courseResult.rows[0];
      if (!course) {
        throw new AppError('not_found', 'Curso no encontrado o inactivo', 404);
      }
      const questions = await client.query<QuestionRow>(
        `SELECT id, course_id, question, options, correct_index, sort_order
           FROM sst.induction_questions
          WHERE tenant_id = $1 AND course_id = $2 AND deleted_at IS NULL
          ORDER BY sort_order, created_at`,
        [actor.tenantId, courseId],
      );
      if (questions.rows.length === 0) {
        throw new AppError('bad_request', 'El curso no tiene preguntas configuradas', 400);
      }
      const answerByQuestion = new Map(
        input.answers.map((answer) => [answer.question_id, answer.selected_index]),
      );
      for (const question of questions.rows) {
        if (!answerByQuestion.has(question.id)) {
          throw new AppError('bad_request', 'Debes responder todas las preguntas', 400);
        }
      }
      let correct = 0;
      for (const question of questions.rows) {
        if (answerByQuestion.get(question.id) === question.correct_index) {
          correct += 1;
        }
      }
      const score = Math.round((correct / questions.rows.length) * 10000) / 100;
      const passed = score >= course.passing_score;
      const attempt = await client.query<{ id: string }>(
        `INSERT INTO hr.induction_attempts
           (tenant_id, employee_id, course_id, answers, score, passed)
         VALUES ($1,$2,$3,$4::jsonb,$5,$6)
         RETURNING id`,
        [actor.tenantId, employeeId, courseId, JSON.stringify(input.answers), score, passed],
      );
      const attemptId = attempt.rows[0]!.id;
      if (!passed) {
        await upsertPendingInductionCompliance(
          client,
          actor,
          employeeId,
          course,
          score,
        );
        return {
          attempt_id: attemptId,
          score,
          passed: false,
          passing_score: course.passing_score,
          certificate: null,
        };
      }

      const issuedAt = new Date().toISOString().slice(0, 10);
      const expiry = new Date();
      expiry.setUTCMonth(expiry.getUTCMonth() + course.validity_months);
      const expiresAt = expiry.toISOString().slice(0, 10);
      const certificateId = randomUUID();
      const certificateNumber = `IND-${Date.now().toString(36).toUpperCase()}-${certificateId.slice(0, 4).toUpperCase()}`;
      const certificate = await client.query<{ id: string }>(
        `INSERT INTO hr.induction_certificates
           (id, tenant_id, employee_id, course_id, attempt_id,
            certificate_number, score, issued_at, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::date)
         RETURNING id`,
        [
          certificateId, actor.tenantId, employeeId, courseId, attemptId,
          certificateNumber, score, issuedAt, expiresAt,
        ],
      );
      const certId = certificate.rows[0]!.id;
      let certificatePath: string | null;
      try {
        certificatePath = await uploadCertificateHtml(client, actor, certId);
      } catch {
        certificatePath = null;
      }
      await upsertInductionCompliance(
        client,
        actor,
        employeeId,
        course,
        { id: certId, issued_at: issuedAt, expires_at: expiresAt },
        certificatePath,
      );
      return {
        attempt_id: attemptId,
        score,
        passed: true,
        passing_score: course.passing_score,
        certificate: {
          id: certId,
          certificate_number: certificateNumber,
          issued_at: issuedAt,
          expires_at: expiresAt,
          file_path: certificatePath,
        },
      };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listMyInductionCertificates(
  pool: Pool,
  actor: InductionActor,
): Promise<CertificateRow[]> {  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employeeId = await ownEmployeeId(client, actor);
      const result = await client.query<CertificateRow>(
        `SELECT cert.id, cert.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                cert.course_id, c.title AS course_title, c.kind,
                cert.certificate_number, cert.score::float8,
                cert.issued_at::text, cert.expires_at::text, cert.file_path
           FROM hr.induction_certificates cert
           JOIN hr.employees e ON e.id = cert.employee_id
           JOIN sst.induction_courses c ON c.id = cert.course_id
          WHERE cert.tenant_id = $1 AND cert.employee_id = $2
          ORDER BY cert.issued_at DESC`,
        [actor.tenantId, employeeId],
      );
      return result.rows;
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listInductionCertificates(
  pool: Pool,
  actor: InductionActor,
  filters: { kind?: string; courseId?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<{
        id: string;
        employee_id: string;
        employee_name: string;
        document_number: string | null;
        position_name: string | null;
        area_name: string | null;
        site_name: string | null;
        course_id: string;
        course_title: string;
        kind: string;
        certificate_number: string;
        score: number;
        issued_at: string;
        expires_at: string | null;
        file_path: string | null;
      }>(
        `SELECT cert.id, cert.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                p.name AS position_name, a.name AS area_name, s.name AS site_name,
                cert.course_id, c.title AS course_title, c.kind,
                cert.certificate_number, cert.score::float8,
                cert.issued_at::text, cert.expires_at::text, cert.file_path
           FROM hr.induction_certificates cert
           JOIN hr.employees e ON e.id = cert.employee_id
           JOIN sst.induction_courses c ON c.id = cert.course_id
           LEFT JOIN core.positions p ON p.id = e.position_id
           LEFT JOIN core.areas a ON a.id = e.area_id
           LEFT JOIN core.sites s ON s.id = e.site_id
          WHERE cert.tenant_id = $1
            AND ($2::text IS NULL OR c.kind = $2)
            AND ($3::uuid IS NULL OR cert.course_id = $3)
          ORDER BY cert.issued_at DESC`,
        [actor.tenantId, filters.kind ?? null, filters.courseId ?? null],
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function listInductionCourseResults(
  pool: Pool,
  actor: InductionActor,
  courseId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `SELECT DISTINCT ON (cert.employee_id)
                cert.id, cert.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                cert.certificate_number, cert.score::float8,
                cert.issued_at::text, cert.expires_at::text, cert.file_path
           FROM hr.induction_certificates cert
           JOIN hr.employees e ON e.id = cert.employee_id
          WHERE cert.tenant_id = $1 AND cert.course_id = $2
          ORDER BY cert.employee_id, cert.issued_at DESC`,
        [actor.tenantId, courseId],
      );
      return { items: result.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}
