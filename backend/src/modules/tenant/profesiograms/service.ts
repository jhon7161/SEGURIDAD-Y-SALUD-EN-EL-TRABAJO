import { availableRiskSql, linkRisksSql } from './risk-links.js';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateParaclinicalExamInput,
  SaveProfesiogramInput,
} from './schemas.js';

export interface ProfesiogramActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface PositionRow {
  id: string;
  name: string;
  risk_level: string | null;
  status: string;
}

interface CompanyRow {
  legal_name: string;
  display_name: string;
  tax_id: string;
  address: string | null;
  city: string | null;
  department: string | null;
  phone: string | null;
  email: string | null;
}

interface ProfesiogramRow {
  id: string;
  position_id: string;
  version: number;
  effective_from: string;
  effective_to: string | null;
  status: string;
  notes: string | null;
  approved_at: string | null;
}

interface ExamRow {
  id: string;
  exam_type: string;
  frequency_months: number | null;
  is_required: boolean;
  paraclinicals: Array<{
    id: string;
    code: string;
    name: string;
    frequency_months: number | null;
    is_required: boolean;
  }>;
}

interface ComplianceRow {
  employee_id: string;
  employee_name: string;
  document_number: string;
  position_id: string | null;
  exam_id: string | null;
  performed_date: string | null;
  next_exam_date: string | null;
  concept: string | null;
  exam_status: string;
  has_restriction: boolean;
}

async function ctx(
  client: PoolClient,
  actor: ProfesiogramActor,
): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function assertPosition(
  client: PoolClient,
  tenantId: string,
  positionId: string,
): Promise<void> {
  const result = await client.query<{ id: string }>(
    `SELECT id FROM core.positions
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [positionId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El cargo no pertenece a la empresa', 400);
  }
}

async function loadExams(
  client: PoolClient,
  profesiogramId: string,
): Promise<ExamRow[]> {
  const result = await client.query<{
    id: string;
    exam_type: string;
    frequency_months: number | null;
    is_required: boolean;
    paraclinicals: ExamRow['paraclinicals'];
  }>(
    `SELECT pe.id, pe.exam_type::text, pe.frequency_months, pe.is_required,
            coalesce(
              json_agg(
                json_build_object(
                  'id', pc.id,
                  'code', pc.code,
                  'name', pc.name,
                  'frequency_months', pcl.frequency_months,
                  'is_required', pcl.is_required
                )
              ) FILTER (WHERE pc.id IS NOT NULL),
              '[]'::json
            ) AS paraclinicals
       FROM sst.profesiogram_exams pe
       LEFT JOIN sst.profesiogram_paraclinicals pcl
         ON pcl.profesiogram_exam_id = pe.id
       LEFT JOIN sst.paraclinical_catalog pc ON pc.id = pcl.paraclinical_id
      WHERE pe.profesiogram_id = $1
      GROUP BY pe.id
      ORDER BY pe.exam_type`,
    [profesiogramId],
  );
  return result.rows as ExamRow[];
}

async function loadRisks(
  client: PoolClient,
  profesiogramId: string,
): Promise<Array<Record<string, unknown>>> {
  const result = await client.query(
    `SELECT r.id, r.site_id, r.area_id, r.position_id, r.status, r.evaluation_date::text,
            h.name AS hazard_name, h.factor::text AS factor,
            r.risk_level::text, r.risk_score, r.task,
            a.name AS area_name, p.name AS position_name
       FROM sst.profesiogram_risks pr
       JOIN sst.risk_assessments r ON r.id = pr.risk_assessment_id AND r.tenant_id = pr.tenant_id
       JOIN sst.hazard_catalog h ON h.id = r.hazard_id
       LEFT JOIN core.areas a ON a.id = r.area_id
       LEFT JOIN core.positions p ON p.id = r.position_id
      WHERE pr.profesiogram_id = $1
        AND r.deleted_at IS NULL
      ORDER BY r.risk_score DESC`,
    [profesiogramId],
  );
  return result.rows;
}

async function loadProfesiograms(
  client: PoolClient,
  tenantId: string,
  positionId?: string,
) {
  const params: unknown[] = [tenantId];
  let filter = '';
  if (positionId) {
    params.push(positionId);
    filter = ` AND position_id = $${params.length}`;
  }
  const result = await client.query<ProfesiogramRow>(
    `SELECT id, position_id, version, effective_from::text,
            effective_to::text, status, notes, approved_at
       FROM sst.profesiograms
      WHERE tenant_id = $1
        AND deleted_at IS NULL
        AND status = 'vigente'
        ${filter}
      ORDER BY position_id, version DESC`,
    params,
  );
  return Promise.all(
    result.rows.map(async (row) => ({
      ...row,
      exams: await loadExams(client, row.id),
      risks: await loadRisks(client, row.id),
    })),
  );
}

async function loadCompliance(
  client: PoolClient,
  tenantId: string,
  positionId?: string,
): Promise<ComplianceRow[]> {
  const params: unknown[] = [tenantId];
  let filter = '';
  if (positionId) {
    params.push(positionId);
    filter = ` AND e.position_id = $${params.length}`;
  }
  const result = await client.query<ComplianceRow>(
    `SELECT e.id AS employee_id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number,
            e.position_id, e.site_id, e.area_id, a.name AS area_name,
            x.id AS exam_id,
            x.performed_date::text,
            x.next_exam_date::text,
            x.concept::text,
            CASE
              WHEN x.id IS NULL OR x.exam_type = 'egreso' THEN 'sin_examen'
              WHEN x.next_exam_date IS NULL THEN 'sin_proximo'
              WHEN x.next_exam_date < (now() AT TIME ZONE 'America/Bogota')::date THEN 'vencido'
              WHEN x.next_exam_date <= (now() AT TIME ZONE 'America/Bogota')::date + 30 THEN 'por_vencer'
              ELSE 'al_dia'
            END AS exam_status,
            EXISTS (
              SELECT 1 FROM sst.occupational_recommendations r
               WHERE r.employee_id = e.id
                 AND r.tenant_id = e.tenant_id
                 AND r.kind = 'restriction'
                 AND r.status = 'active'
                 AND r.deleted_at IS NULL
                 AND (r.start_date IS NULL OR r.start_date <= (now() AT TIME ZONE 'America/Bogota')::date)
                 AND (r.end_date IS NULL OR r.end_date >= (now() AT TIME ZONE 'America/Bogota')::date)
            ) AS has_restriction
       FROM hr.employees e
       LEFT JOIN core.areas a ON a.id=e.area_id AND a.tenant_id=e.tenant_id AND a.deleted_at IS NULL
       LEFT JOIN LATERAL (
         SELECT x1.*
           FROM sst.occupational_exams x1
          WHERE x1.employee_id = e.id
            AND x1.tenant_id = e.tenant_id
            AND x1.deleted_at IS NULL
            AND x1.status = 'finished'
            AND x1.performed_date <= (now() AT TIME ZONE 'America/Bogota')::date
          ORDER BY x1.performed_date DESC NULLS LAST, x1.created_at DESC, x1.id DESC
          LIMIT 1
       ) x ON true
      WHERE e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND e.employment_status NOT IN ('terminated', 'inactive')
        ${filter}
      ORDER BY e.first_name, e.last_name`,
    params,
  );
  return result.rows;
}

export async function getProfesiogramOverview(
  pool: Pool,
  actor: ProfesiogramActor,
  positionId?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const company = await client.query<CompanyRow>(
        `SELECT legal_name, display_name, tax_id, address, city,
                department, phone, email
           FROM core.tenants
          WHERE id = $1 AND deleted_at IS NULL`,
        [actor.tenantId],
      );
      const positions = await client.query<PositionRow>(
        `SELECT id, name, risk_level::text, status::text
           FROM core.positions
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY name`,
        [actor.tenantId],
      );
      const paraclinicals = await client.query(
        `SELECT id, code, name, category, unit, reference_range, tenant_id
           FROM sst.paraclinical_catalog
          WHERE is_active
            AND (tenant_id IS NULL OR tenant_id = $1)
          ORDER BY tenant_id NULLS FIRST, name`,
        [actor.tenantId],
      );
      const risks = await client.query(
        `SELECT r.id, r.position_id, h.name AS hazard_name, h.factor::text AS factor,
                r.risk_level::text, r.risk_score, r.task,
                a.name AS area_name, p.name AS position_name
           FROM sst.risk_assessments r
           JOIN sst.hazard_catalog h ON h.id = r.hazard_id
           LEFT JOIN core.areas a ON a.id = r.area_id
           LEFT JOIN core.positions p ON p.id = r.position_id
          WHERE ${availableRiskSql}
          ORDER BY r.risk_score DESC, h.name, r.id`,
        [actor.tenantId],
      );
      const profesiograms = await loadProfesiograms(
        client,
        actor.tenantId,
        positionId,
      );
      const compliance = await loadCompliance(
        client,
        actor.tenantId,
        positionId,
      );
      return {
        company: company.rows[0] ?? null,
        positions: positions.rows,
        paraclinicals: paraclinicals.rows,
        risks: risks.rows,
        profesiograms,
        compliance,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function saveProfesiogram(
  pool: Pool,
  actor: ProfesiogramActor,
  input: SaveProfesiogramInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertPosition(client, actor.tenantId, input.position_id);

      const versionRow = await client.query<{ max_version: number | null }>(
        `SELECT max(version) AS max_version
           FROM sst.profesiograms
          WHERE tenant_id = $1 AND position_id = $2`,
        [actor.tenantId, input.position_id],
      );
      const version = (versionRow.rows[0]?.max_version ?? 0) + 1;

      await client.query(
        `UPDATE sst.profesiograms
            SET status = 'retirado', effective_to = current_date, updated_at = now()
          WHERE tenant_id = $1
            AND position_id = $2
            AND status = 'vigente'
            AND deleted_at IS NULL`,
        [actor.tenantId, input.position_id],
      );

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.profesiograms (
           tenant_id, position_id, version, effective_from, status,
           notes, created_by, updated_by
         ) VALUES ($1, $2, $3, COALESCE($4::date, current_date), 'vigente', $5, $6, $6)
         RETURNING id`,
        [
          actor.tenantId,
          input.position_id,
          version,
          input.effective_from ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      const profesiogramId = inserted.rows[0]!.id;

      for (const exam of input.exams) {
        const examInserted = await client.query<{ id: string }>(
          `INSERT INTO sst.profesiogram_exams (
             tenant_id, profesiogram_id, exam_type, frequency_months, is_required
           ) VALUES ($1, $2, $3::app.emo_type, $4, $5)
           RETURNING id`,
          [
            actor.tenantId,
            profesiogramId,
            exam.exam_type,
            exam.frequency_months ?? null,
            exam.is_required,
          ],
        );
        const examId = examInserted.rows[0]!.id;
        for (const paraclinicalId of exam.paraclinical_ids ?? []) {
          const catalog = await client.query<{ id: string }>(
            `SELECT id
               FROM sst.paraclinical_catalog
              WHERE id = $1
                AND is_active
                AND (tenant_id IS NULL OR tenant_id = $2)`,
            [paraclinicalId, actor.tenantId],
          );
          if (catalog.rowCount === 0) {
            throw new AppError(
              'bad_request',
              'El examen seleccionado no pertenece al catálogo de la empresa',
              400,
            );
          }
          await client.query(
            `INSERT INTO sst.profesiogram_paraclinicals (
               tenant_id, profesiogram_exam_id, paraclinical_id,
               frequency_months, is_required
             ) VALUES ($1, $2, $3, $4, true)
             ON CONFLICT (profesiogram_exam_id, paraclinical_id) DO NOTHING`,
            [
              actor.tenantId,
              examId,
              paraclinicalId,
              exam.frequency_months ?? null,
            ],
          );
        }
      }

      const riskIds = [...new Set(input.risk_ids ?? [])];
      if (riskIds.length) {
        const links = await client.query(linkRisksSql, [
          actor.tenantId, profesiogramId, riskIds, input.position_id,
        ]);
        if (links.rowCount !== riskIds.length) {
          throw new AppError(
            'bad_request',
            'Hay valoraciones no disponibles para este cargo. Actualiza la matriz y revisa la selección.',
            400,
          );
        }
      }

      const profesiograms = await loadProfesiograms(
        client,
        actor.tenantId,
        input.position_id,
      );
      return profesiograms.find((row) => row.id === profesiogramId) ?? null;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createParaclinicalExam(
  pool: Pool,
  actor: ProfesiogramActor,
  input: CreateParaclinicalExamInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);

      const existing = await client.query(
        `SELECT id, code, name, category, unit, reference_range, tenant_id
           FROM sst.paraclinical_catalog
          WHERE lower(name) = lower($2)
            AND (tenant_id IS NULL OR tenant_id = $1)
          ORDER BY tenant_id NULLS LAST
          LIMIT 1`,
        [actor.tenantId, input.name],
      );
      if (existing.rowCount && existing.rows[0]) {
        return existing.rows[0];
      }

      const inserted = await client.query(
        `INSERT INTO sst.paraclinical_catalog (
           tenant_id, code, name, category
         ) VALUES (
           $1,
           'CUSTOM-' || replace(gen_random_uuid()::text, '-', ''),
           $2,
           $3
         )
         RETURNING id, code, name, category, unit, reference_range, tenant_id`,
        [
          actor.tenantId,
          input.name,
          input.category?.trim() || 'personalizado',
        ],
      );
      return inserted.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
