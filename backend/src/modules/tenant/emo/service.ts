import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  CreateExamInput,
  RecommendationInput,
  UpdateExamInput,
  UpdateRecommendationInput,
} from './schemas.js';

export interface EmoActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

/**
 * Una recomendación con fecha de fin pasada deja de estar vigente aunque
 * todavía no se haya actualizado su estado manualmente.
 */
const EFFECTIVE_RECOMMENDATION_STATUS = `CASE
  WHEN r.status = 'active'
   AND NOT r.is_permanent
   AND r.end_date IS NOT NULL
   AND r.end_date < CURRENT_DATE
  THEN 'expired'
  ELSE r.status
END`;

async function ctx(client: PoolClient, actor: EmoActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function refresh(client: PoolClient, tenantId: string) {
  await client.query('SELECT app.refresh_compliance_statuses($1)', [tenantId]);
}

async function syncExamCompliance(
  client: PoolClient,
  actor: EmoActor,
  examId: string,
  employeeId: string,
  input: {
    title: string;
    document_path?: string | null;
    next_exam_date?: string | null;
  },
) {
  const existing = await client.query<{ id: string }>(
    `SELECT id FROM hr.document_compliance
      WHERE tenant_id = $1 AND source_type = 'occupational_exam'
        AND source_id = $2 AND deleted_at IS NULL`,
    [actor.tenantId, examId],
  );

  if (existing.rows[0]) {
    await client.query(
      `UPDATE hr.document_compliance
          SET title = $1,
              file_path = COALESCE($2, file_path),
              expires_at = $3::date,
              grace_ends_at = CASE WHEN $3::date IS NULL THEN NULL ELSE $3::date + 30 END,
              blocks_shift = true,
              updated_at = now()
        WHERE id = $4`,
      [input.title, input.document_path ?? null, input.next_exam_date ?? null, existing.rows[0].id],
    );
    return;
  }

  await client.query(
    `INSERT INTO hr.document_compliance
       (tenant_id, employee_id, document_type, responsible_area, is_required,
        blocks_shift, title, file_path, expires_at, last_uploaded_at, created_by,
        source_type, source_id)
     VALUES ($1,$2,'occupational_exam','sst',true,true,$3,$4,$5::date,
             CASE WHEN $4::text IS NULL THEN NULL ELSE now() END,$6,
             'occupational_exam',$7)`,
    [actor.tenantId, employeeId, input.title, input.document_path ?? null,
     input.next_exam_date ?? null, actor.userId, examId],
  );
}

export async function listExams(
  pool: Pool,
  actor: EmoActor,
  filters: {
    employeeId?: string;
    status?: string;
    employeeSearch?: string;
    examType?: string;
    concept?: string;
    pending?: boolean;
    withRestrictions?: boolean;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['x.tenant_id = $1', 'x.deleted_at IS NULL'];
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`x.employee_id = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`x.status = $${params.length}::app.emo_status`);
      }
      if (filters.employeeSearch) {
        params.push(`%${filters.employeeSearch}%`);
        where.push(
          `(e.first_name ILIKE $${params.length} OR e.last_name ILIKE $${params.length} OR e.document_number ILIKE $${params.length})`,
        );
      }
      if (filters.examType) {
        params.push(filters.examType);
        where.push(`x.exam_type = $${params.length}::app.emo_type`);
      }
      if (filters.concept) {
        params.push(filters.concept);
        where.push(`x.concept = $${params.length}::app.emo_concept`);
      }
      if (filters.pending) {
        where.push(
          `(x.status IN ('pending','scheduled')
            OR (x.next_exam_date IS NOT NULL AND x.next_exam_date <= CURRENT_DATE))`,
        );
      }
      if (filters.withRestrictions) {
        where.push(
          `EXISTS (
             SELECT 1 FROM sst.occupational_recommendations rr
              WHERE rr.tenant_id = x.tenant_id
                AND rr.employee_id = x.employee_id
                AND rr.kind = 'restriction'
                AND rr.status = 'active'
                AND rr.deleted_at IS NULL
                AND (rr.is_permanent OR rr.end_date IS NULL OR rr.end_date >= CURRENT_DATE)
           )`,
        );
      }
      const columns = `x.id, x.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                e.document_number,
                x.site_id, s.name AS site_name,
                x.area_id, a.name AS area_name,
                x.exam_type::text AS exam_type,
                x.status::text AS status,
                x.scheduled_date::text AS scheduled_date,
                x.performed_date::text AS performed_date,
                x.provider_name, x.concept::text AS concept,
                x.result_summary, x.document_path,
                x.recommendations_document_path,
                x.next_exam_date::text AS next_exam_date, x.notes,
                x.created_at,
                (
                  SELECT count(*)::int FROM sst.occupational_recommendations rr
                   WHERE rr.tenant_id = x.tenant_id
                     AND rr.employee_id = x.employee_id
                     AND rr.kind = 'restriction'
                     AND rr.status = 'active'
                     AND rr.deleted_at IS NULL
                     AND (rr.is_permanent OR rr.end_date IS NULL OR rr.end_date >= CURRENT_DATE)
                ) AS active_restrictions`;
      const fromWhere = `FROM sst.occupational_exams x
           JOIN hr.employees e ON e.id = x.employee_id
           LEFT JOIN core.sites s ON s.id = x.site_id
           LEFT JOIN core.areas a ON a.id = x.area_id
          WHERE ${where.join(' AND ')}`;

      // Los filtros rápidos representan listas de trabajadores, no de
      // exámenes: se conserva solo el registro más reciente de cada uno.
      const orderBy = 'COALESCE(x.scheduled_date, x.created_at::date) DESC';
      const query =
        filters.pending || filters.withRestrictions
          ? `SELECT * FROM (
               SELECT DISTINCT ON (x.employee_id) ${columns}
               ${fromWhere}
               ORDER BY x.employee_id, ${orderBy}
             ) q
             ORDER BY q.scheduled_date DESC NULLS LAST, q.created_at DESC`
          : `SELECT ${columns} ${fromWhere} ORDER BY ${orderBy}`;

      const r = await client.query(query, params);
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createExam(
  pool: Pool,
  actor: EmoActor,
  input: CreateExamInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.document_path);
      assertTenantStoragePath(
        actor.tenantId,
        input.recommendations_document_path,
      );
      let siteId = input.site_id ?? null;
      let areaId = input.area_id ?? null;
      const employeeId = input.employee_id ?? null;

      if (employeeId) {
        const employee = await client.query<{ id: string; site_id: string; area_id: string | null }>(
          `SELECT id, site_id, area_id FROM hr.employees
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [employeeId, actor.tenantId],
        );
        if (employee.rowCount === 0) throw new AppError('bad_request', 'El colaborador no existe', 400);
        siteId = siteId ?? employee.rows[0]!.site_id;
        areaId = areaId ?? employee.rows[0]!.area_id;
      }

      let nextExamDate = input.next_exam_date ?? null;
      if (input.exam_type === 'periodica' && !nextExamDate && employeeId) {
        const risk = await client.query<{ risk_level: string | null }>(
          `SELECT COALESCE(p.risk_level::text, s.risk_level::text) AS risk_level
             FROM hr.employees e
             JOIN core.sites s ON s.id = e.site_id
             LEFT JOIN core.positions p ON p.id = e.position_id
            WHERE e.id = $1 AND e.tenant_id = $2`,
          [employeeId, actor.tenantId],
        );
        const level = risk.rows[0]?.risk_level;
        const months = level === 'IV' || level === 'V' ? 6 : 12;
        const base = input.performed_date
          ? new Date(`${input.performed_date}T00:00:00`)
          : new Date();
        base.setMonth(base.getMonth() + months);
        nextExamDate = base.toISOString().slice(0, 10);
      }

      const r = await client.query<{ id: string }>(
        `INSERT INTO sst.occupational_exams
           (tenant_id, employee_id, candidate_id, site_id, area_id, exam_type,
            status, scheduled_date, performed_date, provider_name, concept,
            result_summary, document_path, recommendations_document_path,
            next_exam_date, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6::app.emo_type,$7::app.emo_status,$8,$9,$10,
                 $11::app.emo_concept,$12,$13,$14,$15,$16,$17)
         RETURNING id`,
        [actor.tenantId, employeeId, input.candidate_id ?? null, siteId, areaId,
         input.exam_type, input.status, input.scheduled_date ?? null,
         input.performed_date ?? null, input.provider_name ?? null,
         input.concept ?? null, input.result_summary ?? null,
         input.document_path ?? null, input.recommendations_document_path ?? null,
         nextExamDate, input.notes ?? null, actor.userId],
      );
      const examId = r.rows[0]!.id;

      if (employeeId && (nextExamDate || input.document_path)) {
        const employeeName = await client.query<{ name: string }>(
          `SELECT first_name || ' ' || COALESCE(last_name, '') AS name
             FROM hr.employees WHERE id = $1`,
          [employeeId],
        );
        await syncExamCompliance(client, actor, examId, employeeId, {
          title: `EMO ${input.exam_type} · ${employeeName.rows[0]?.name ?? ''}`.trim(),
          document_path: input.document_path ?? null,
          next_exam_date: nextExamDate,
        });
      }
      await refresh(client, actor.tenantId);
      return { id: examId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateExam(
  pool: Pool,
  actor: EmoActor,
  id: string,
  input: UpdateExamInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.document_path);
      assertTenantStoragePath(
        actor.tenantId,
        input.recommendations_document_path,
      );
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      const simple: (keyof UpdateExamInput)[] = [
        'provider_name',
        'result_summary',
        'document_path',
        'recommendations_document_path',
        'notes',
      ];
      for (const key of simple) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (input.status !== undefined) {
        fields.push(`status = $${i++}::app.emo_status`);
        vals.push(input.status);
      }
      if (input.concept !== undefined) {
        fields.push(`concept = $${i++}::app.emo_concept`);
        vals.push(input.concept);
      }
      for (const key of ['scheduled_date','performed_date','next_exam_date'] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query<{
        id: string;
        employee_id: string | null;
        exam_type: string;
        next_exam_date: string | null;
      }>(
        `UPDATE sst.occupational_exams
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL
          RETURNING id, employee_id, exam_type::text AS exam_type,
                    next_exam_date::text AS next_exam_date`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Examen no encontrado', 404);
      const exam = r.rows[0]!;
      if (exam.employee_id && (input.next_exam_date !== undefined || input.document_path !== undefined)) {
        await syncExamCompliance(client, actor, exam.id, exam.employee_id, {
          title: `EMO ${exam.exam_type}`,
          document_path: input.document_path ?? null,
          next_exam_date:
            input.next_exam_date !== undefined
              ? input.next_exam_date
              : exam.next_exam_date,
        });
      }
      await refresh(client, actor.tenantId);
      return { id: exam.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listRecommendations(
  pool: Pool,
  actor: EmoActor,
  filters: {
    employeeId?: string;
    examId?: string;
    kind?: string;
    status?: string;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL'];
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`r.employee_id = $${params.length}`);
      }
      if (filters.examId) {
        params.push(filters.examId);
        where.push(`r.exam_id = $${params.length}`);
      }
      if (filters.kind) {
        params.push(filters.kind);
        where.push(`r.kind = $${params.length}::app.recommendation_kind`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`${EFFECTIVE_RECOMMENDATION_STATUS} = $${params.length}`);
      }
      const r = await client.query(
        `SELECT r.id, r.exam_id, r.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                r.kind::text AS kind, r.description, r.is_permanent,
                r.start_date::text AS start_date, r.end_date::text AS end_date,
                r.max_risk_level::text AS max_risk_level,
                ${EFFECTIVE_RECOMMENDATION_STATUS} AS status,
                r.notes, r.created_at,
                x.document_path AS ips_document_path,
                x.recommendations_document_path
           FROM sst.occupational_recommendations r
           JOIN hr.employees e ON e.id = r.employee_id
           LEFT JOIN sst.occupational_exams x
             ON x.id = r.exam_id
            AND x.tenant_id = r.tenant_id
            AND x.deleted_at IS NULL
          WHERE ${where.join(' AND ')}
          ORDER BY r.created_at DESC`,
        params,
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createRecommendation(
  pool: Pool,
  actor: EmoActor,
  input: RecommendationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query<{ id: string }>(
        `INSERT INTO sst.occupational_recommendations
           (tenant_id, exam_id, employee_id, kind, description, is_permanent,
            start_date, end_date, max_risk_level, notes, created_by)
         VALUES ($1,$2,$3,$4::app.recommendation_kind,$5,$6,$7,$8,
                 $9::app.risk_level,$10,$11)
         RETURNING id`,
        [actor.tenantId, input.exam_id ?? null, input.employee_id,
         input.kind, input.description, input.is_permanent,
         input.start_date ?? null, input.end_date ?? null,
         input.max_risk_level ?? null,
         input.notes ?? null, actor.userId],
      );
      const recId = r.rows[0]!.id;
      await client.query(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, document_type, responsible_area, is_required,
            blocks_shift, title, expires_at, created_by, source_type, source_id)
         VALUES ($1,$2,$3::app.compliance_document_type,'sst',false,false,$4,$5::date,$6,
                 'recommendation',$7)`,
        [actor.tenantId, input.employee_id,
         input.kind === 'restriction' ? 'restriction' : 'recommendation',
         input.description.slice(0, 200), input.end_date ?? null,
         actor.userId, recId],
      );
      await refresh(client, actor.tenantId);
      return { id: recId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateRecommendation(
  pool: Pool,
  actor: EmoActor,
  id: string,
  input: UpdateRecommendationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      for (const key of ['description','is_permanent','start_date','end_date','max_risk_level','status','notes'] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query(
        `UPDATE sst.occupational_recommendations
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL
          RETURNING id`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Recomendación no encontrada', 404);
      if (input.end_date !== undefined) {
        await client.query(
          `UPDATE hr.document_compliance
              SET expires_at = $1::date,
                  grace_ends_at = CASE WHEN $1::date IS NULL THEN NULL ELSE $1::date + 30 END,
                  status = CASE WHEN $1::date IS NULL THEN 'valid'::app.compliance_status ELSE status END,
                  updated_at = now()
            WHERE tenant_id = $2 AND source_type = 'recommendation'
              AND source_id = $3 AND deleted_at IS NULL`,
          [input.end_date, actor.tenantId, id],
        );
      }
      await refresh(client, actor.tenantId);
      return { id: r.rows[0].id };
    });
  } catch (e) { throw mapPostgresError(e); }
}
