import { checkControlVersion, validateControlEvidence } from './control-evidence.js';
import { recordProposal } from './catalog-sync.js';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { syncStandard412 } from './standard-sync.js';
import { syncControlToPlan } from '../sst/plan-sync.js';
import { assertCycleEditable } from '../sst/year.js';
import { colombiaToday } from '../../../lib/dates.js';
import type {
  CreateRiskAssessmentInput,
  CreateRiskControlInput,
  UpdateRiskAssessmentInput,
  UpdateRiskControlInput,
} from './schemas.js';

export interface RiskActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface AssessmentRow {
  area_profile_id: string | null;
  area_task_id: string | null;
  id: string;
  site_id: string | null;
  area_id: string | null;
  position_id: string | null;
  hazard_id: string;
  hazard_code: string;
  hazard_name: string;
  factor: string;
  area_name: string | null;
  position_name: string | null;
  site_name: string | null;
  process: string | null;
  task: string;
  exposure_route: string | null;
  workers_exposed: number;
  probability: number;
  consequence: number;
  risk_score: number;
  risk_level: string;
  existing_controls: string | null;
  evaluation_date: string;
  review_date: string | null;
  status: string;
  notes: string | null;
  control_count: number;
  evaluations: { year: number; revision: number }[];
  catalog_history: { item_id: string; revision: number }[];
}

async function ctx(client: PoolClient, actor: RiskActor): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

const assessmentSelect = `
  SELECT r.id,r.area_profile_id,r.area_task_id, r.site_id, r.area_id, r.position_id, r.hazard_id,
         h.code AS hazard_code, h.name AS hazard_name, h.factor::text,
         a.name AS area_name, p.name AS position_name, s.name AS site_name,
         r.process, r.task, r.exposure_route, r.workers_exposed,
         r.probability, r.consequence, r.risk_score, r.risk_level::text,
         r.existing_controls, r.evaluation_date::text,
         r.review_date::text, r.status, r.notes,
         COALESCE((SELECT jsonb_agg(e.data || jsonb_build_object('year',e.year,'revision',e.revision,'at',e.recorded_at,'author',e.author_id) ORDER BY e.year DESC,e.revision DESC)
         FROM sst.gtc_evaluations e WHERE e.tenant_id=r.tenant_id AND e.assessment_id=r.id),'[]'::jsonb) AS evaluations,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('revision',v.revision,'item_id',v.item_id,'code',v.item_code,'proposal',v.proposal,'before',v.previous_notes,'after',v.accepted_notes,'at',v.recorded_at,'author',v.author_id) ORDER BY v.revision DESC)
          FROM sst.risk_catalog_revisions v WHERE v.tenant_id=r.tenant_id AND v.assessment_id=r.id),'[]'::jsonb) AS catalog_history,
         (SELECT count(*)::int FROM sst.risk_controls c
            WHERE c.risk_assessment_id = r.id) AS control_count
    FROM sst.risk_assessments r
    JOIN sst.hazard_catalog h ON h.id = r.hazard_id
    LEFT JOIN core.areas a ON a.id = r.area_id
    LEFT JOIN core.positions p ON p.id = r.position_id
    LEFT JOIN core.sites s ON s.id = r.site_id
`;

async function getAssessment(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<AssessmentRow> {
  const result = await client.query<AssessmentRow>(
    `${assessmentSelect}
      WHERE r.id = $1 AND r.tenant_id = $2 AND r.deleted_at IS NULL`,
    [id, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(
      'risk_assessment_not_found',
      'Evaluación de riesgo no encontrada',
      404,
    );
  }
  return row;
}

async function assertHazard(
  client: PoolClient,
  hazardId: string,
): Promise<void> {
  const result = await client.query<{ id: string }>(
    `SELECT id FROM sst.hazard_catalog WHERE id = $1 AND is_active`,
    [hazardId],
  );
  if (result.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'El peligro no existe o está inactivo',
      400,
    );
  }
}

async function assertScope(
  client: PoolClient,
  tenantId: string,
  areaId?: string | null,
  positionId?: string | null,
  siteId?: string | null,
): Promise<void> {
  if (areaId) {
    const area = await client.query<{ id: string }>(
      `SELECT id FROM core.areas
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [areaId, tenantId],
    );
    if (area.rowCount === 0) {
      throw new AppError(
        'bad_request',
        'El área no pertenece a la empresa',
        400,
      );
    }
  }
  if (positionId) {
    const position = await client.query<{ id: string }>(
      `SELECT id FROM core.positions
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [positionId, tenantId],
    );
    if (position.rowCount === 0) {
      throw new AppError(
        'bad_request',
        'El cargo no pertenece a la empresa',
        400,
      );
    }
  }
  if (siteId) {
    const site = await client.query<{ id: string }>(
      `SELECT id FROM core.sites
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [siteId, tenantId],
    );
    if (site.rowCount === 0) {
      throw new AppError(
        'bad_request',
        'La sede no pertenece a la empresa',
        400,
      );
    }
  }
}

export async function listRiskMatrix(
  pool: Pool,
  actor: RiskActor,
  filters: {
    assessmentId?: string;
    areaId?: string;
    positionId?: string;
    level?: string;
    factor?: string;
    search?: string;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      // Conservar la conciliación de participantes al abrir la matriz completa.
      // Los filtros solo leen datos. Las mutaciones sincronizan 4.1.2 al guardar.
      const catalog = await client.query<{
        manage: boolean;
        levels: {level:string; min_score:number; max_score:number;color:string;interpretation:string|null;requires_action:boolean}[];
        hazards: {id:string;code:string;name:string;factor:string;description:string|null}[];
      }>(`SELECT app.has_permission('sst.manage') AS manage,
        COALESCE((SELECT json_agg(l ORDER BY min_score) FROM (
          SELECT level::text, min_score, max_score, color, interpretation, requires_action
          FROM sst.risk_matrix_levels WHERE tenant_id=$1
        ) l),'[]') AS levels,
        COALESCE((SELECT json_agg(h ORDER BY h.factor,h.code) FROM (
          SELECT id,code,name,factor,description FROM sst.hazard_catalog
          WHERE is_active AND (owner_tenant_id IS NULL OR owner_tenant_id=$1)
        ) h),'[]') AS hazards`,[actor.tenantId]);
      const {levels,hazards,manage}=catalog.rows[0]!;
      if (manage && !Object.values(filters).some(Boolean)) {
        await syncStandard412(client,actor.tenantId,actor.userId);
      }

      const params: unknown[] = [actor.tenantId];
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL'];
      if (filters.assessmentId) {
        params.push(filters.assessmentId);
        where.push(`r.id = $${params.length}`);
      }
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`r.area_id = $${params.length}`);
      }
      if (filters.positionId) {
        params.push(filters.positionId);
        where.push(`r.position_id = $${params.length}`);
      }
      if (filters.level) {
        params.push(filters.level);
        where.push(`r.risk_level = $${params.length}::sst.risk_level`);
      }
      if (filters.factor) {
        params.push(filters.factor);
        where.push(`h.factor = $${params.length}::sst.risk_factor`);
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(h.name ILIKE $${params.length} OR r.task ILIKE $${params.length} OR r.process ILIKE $${params.length})`,
        );
      }

      const assessments = await client.query<AssessmentRow>(
        `${assessmentSelect}
          WHERE ${where.join(' AND ')}
          ORDER BY r.risk_score DESC, r.created_at DESC`,
        params,
      );

      const byLevel = new Map<string,number>();
      const byFactor = new Map<string,number>();
      for (const row of assessments.rows) {
        byLevel.set(row.risk_level,(byLevel.get(row.risk_level) ?? 0)+1);
        byFactor.set(row.factor,(byFactor.get(row.factor) ?? 0)+1);
      }
      return {
        levels, hazards, assessments: assessments.rows,
        summary: {
          total: assessments.rows.length,
          by_level: levels.map(({level,color})=>({level,color,count:byLevel.get(level) ?? 0})),
          by_factor: Array.from(byFactor,([factor,count])=>({factor,count})),
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createRiskAssessment(
  pool: Pool,
  actor: RiskActor,
  input: CreateRiskAssessmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertHazard(client, input.hazard_id);
      await assertScope(
        client,
        actor.tenantId,
        input.area_id,
        input.position_id,
        input.site_id,
      );
      const evaluationDate = input.evaluation_date ?? colombiaToday();
      const evaluationYear = Number(evaluationDate.slice(0, 4));
      await assertCycleEditable(
        client,
        actor.tenantId,
        evaluationYear,
        `La vigencia ${evaluationYear} está cerrada; la matriz GTC 45 no admite cambios.`,
      );

      if (input.area_link) {
        const source = await client.query(
          `SELECT p.id FROM sst.area_profiles p
 JOIN core.areas a ON a.tenant_id=p.tenant_id AND a.id=p.area_id
 JOIN sst.cycles c ON c.tenant_id=p.tenant_id AND c.year=p.year
 CROSS JOIN LATERAL jsonb_array_elements(p.data->'tasks') t
 WHERE p.tenant_id=$1 AND p.area_id=$2 AND p.id=$3 AND a.site_id=$4 AND c.status IN ('active','draft')
 AND p.year=extract(year from $5::date) AND t->>'id'=$6 AND t->'positions' ? $7 AND t->>'process'=$8 AND t->>'task'=$9
 AND NOT EXISTS(SELECT 1 FROM sst.area_profiles n WHERE n.tenant_id=p.tenant_id AND n.area_id=p.area_id AND n.year=p.year AND n.revision>p.revision) FOR SHARE OF c`,
          [
            actor.tenantId,
            input.area_id,
            input.area_link.profile,
            input.site_id,
            evaluationDate,
            input.area_link.task,
            input.position_id,
            input.process,
            input.task,
          ],
        );
        if (!source.rowCount)
          throw new AppError(
            'conflict',
            'Revisa la vigencia, el cargo y la tarea en la ficha vigente del área.',
            409,
          );
      }
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.risk_assessments (
           tenant_id, site_id, area_id, position_id, hazard_id, process, task,
           exposure_route, workers_exposed, probability, consequence,
           existing_controls, evaluation_date, review_date, status, evaluated_by, notes,area_profile_id,area_task_id
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
           $13::date, $14::date, COALESCE($15, 'activo'),
           $16, $17, $18, $19
         ) RETURNING id`,
        [
          actor.tenantId,
          input.site_id ?? null,
          input.area_id ?? null,
          input.position_id ?? null,
          input.hazard_id,
          input.process ?? null,
          input.task,
          input.exposure_route ?? null,
          input.workers_exposed,
          input.probability,
          input.consequence,
          input.existing_controls ?? null,
          evaluationDate,
          input.review_date ?? null,
          input.status ?? 'activo',
          actor.userId,
          input.notes ?? null,
          input.area_link?.profile ?? null,
          input.area_link?.task ?? null,
        ],
      );

      if (input.catalog_link)
        await recordProposal(
          client,
          actor,
          result.rows[0]!.id,
          input.hazard_id,
          input.catalog_link,
          null,
          input.notes ?? null,
        );
      await syncStandard412(client, actor.tenantId, actor.userId);
      return getAssessment(client, actor.tenantId, result.rows[0]!.id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateRiskAssessment(
  pool: Pool,
  actor: RiskActor,
  id: string,
  input: UpdateRiskAssessmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await client.query(
        'SELECT id FROM sst.risk_assessments WHERE tenant_id=$1 AND id=$2 FOR UPDATE',
        [actor.tenantId, id],
      );
      const existing = await getAssessment(client, actor.tenantId, id);
      if (input.evaluation) {
        const e = input.evaluation;
        const last = existing.evaluations.find((x) => x.year === e.year);
        const cycle = await client.query(
          'SELECT status FROM sst.cycles WHERE tenant_id=$1 AND year=$2 FOR SHARE',
          [actor.tenantId, e.year],
        );
        if (
          !['active', 'draft'].includes(cycle.rows[0]?.status) ||
          e.year < Number(existing.evaluation_date.slice(0, 4)) ||
          existing.status === 'cerrado'
        )
          throw new AppError(
            'conflict',
            'Revisa la vigencia y el estado de la valoración.',
            409,
          );
        if (
          (last?.revision ?? 0) !== e.revision ||
          Object.keys(input).some(
            (k) => k !== 'evaluation' && !['workers_exposed'].includes(k),
          )
        )
          throw new AppError(
            'conflict',
            'Recarga la matriz antes de guardar.',
            409,
          );
        const controls = await client.query(
          `SELECT id,description,status,control_type,responsible,due_date::text,evidence_path,verified_at FROM sst.risk_controls
          WHERE tenant_id=$1 AND risk_assessment_id=$2 AND id=ANY($3::uuid[]) AND status IN ('implementado','verificado','cerrado') FOR SHARE`,
          [actor.tenantId, id, e.controls],
        );
        if (
          controls.rows.length !== e.controls.length ||
          Boolean(last) !== Boolean(e.controls.length)
        )
          throw new AppError(
            'conflict',
            'La valoración residual requiere controles implementados de este registro.',
            409,
          );
        const { np, nr, level } = scoreGtc(e);
        const snapshot = {
          ...e,
          np,
          nr,
          level,
          controls: controls.rows,
          hazard: existing.hazard_name,
          task: existing.task,
          area: existing.area_name,
          position: existing.position_name,
          site: existing.site_name,
          existing: existing.existing_controls,
        };
        await client.query(
          'INSERT INTO sst.gtc_evaluations(tenant_id,assessment_id,year,revision,author_id,data) VALUES($1,$2,$3,$4,$5,$6)',
          [actor.tenantId, id, e.year, e.revision + 1, actor.userId, snapshot],
        );
        return getAssessment(client, actor.tenantId, id);
      }
      if (!input.evaluation) {
        const currentYear = Number(existing.evaluation_date.slice(0, 4));
        await assertCycleEditable(
          client,
          actor.tenantId,
          currentYear,
          `La vigencia ${currentYear} está cerrada; la matriz GTC 45 no admite cambios.`,
        );
      }
      // La aceptación solo puede actualizar la propuesta. No reutilizar valores
      // de exposición de una pestaña antigua ni aplicar defaults del esquema.
      const merged = input.catalog_link
        ? { ...existing, notes: input.notes ?? existing.notes }
        : { ...existing, ...input };

      if (
        existing.area_profile_id &&
        (merged.site_id !== existing.site_id ||
          merged.area_id !== existing.area_id ||
          merged.position_id !== existing.position_id ||
          merged.process !== existing.process ||
          merged.task !== existing.task ||
          merged.evaluation_date.slice(0, 4) !==
            existing.evaluation_date.slice(0, 4))
      )
        throw new AppError(
          'conflict',
          'Para cambiar el origen crea una valoración desde la ficha del área.',
          409,
        );
      if (
        (existing.catalog_history.length || existing.evaluations.length) &&
        merged.hazard_id !== existing.hazard_id
      )
        throw new AppError(
          'conflict',
          'Crea una nueva valoración para cambiar el peligro vinculado.',
          409,
        );
      if (input.catalog_link)
        await recordProposal(
          client,
          actor,
          id,
          merged.hazard_id,
          input.catalog_link,
          existing.notes,
          merged.notes,
        );
      await assertHazard(client, merged.hazard_id);
      await assertScope(
        client,
        actor.tenantId,
        merged.area_id,
        merged.position_id,
        merged.site_id,
      );

      await client.query(
        `UPDATE sst.risk_assessments SET
           site_id = $2, area_id = $3, position_id = $4, hazard_id = $5,
           process = $6, task = $7, exposure_route = $8, workers_exposed = $9,
           probability = $10, consequence = $11, existing_controls = $12,
           evaluation_date = $13::date, review_date = $14::date,
           status = $15, notes = $16, updated_at = now()
         WHERE id = $1 AND tenant_id = $17`,
        [
          id,
          merged.site_id,
          merged.area_id,
          merged.position_id,
          merged.hazard_id,
          merged.process,
          merged.task,
          merged.exposure_route,
          merged.workers_exposed,
          merged.probability,
          merged.consequence,
          merged.existing_controls,
          merged.evaluation_date,
          merged.review_date,
          merged.status,
          merged.notes,
          actor.tenantId,
        ],
      );

      await syncStandard412(client, actor.tenantId, actor.userId);
      return getAssessment(client, actor.tenantId, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteRiskAssessment(
  pool: Pool,
  actor: RiskActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{ evaluation_date: string }>(
        `SELECT evaluation_date::text
           FROM sst.risk_assessments
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      if (!existing.rows[0]) {
        throw new AppError(
          'risk_assessment_not_found',
          'Evaluación de riesgo no encontrada',
          404,
        );
      }
      const year = Number(existing.rows[0].evaluation_date.slice(0, 4));
      await assertCycleEditable(
        client,
        actor.tenantId,
        year,
        `La vigencia ${year} está cerrada; la matriz GTC 45 no admite cambios.`,
      );
      await client.query(
        `UPDATE sst.risk_assessments
            SET deleted_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      await syncStandard412(client, actor.tenantId, actor.userId);
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listRiskControls(
  pool: Pool,
  actor: RiskActor,
  assessmentId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await getAssessment(client, actor.tenantId, assessmentId);
      const result = await client.query(
        `SELECT id, control_type::text, description, hierarchy_order,
                responsible, due_date::text, status, evidence_path,
                verified_at, created_at
           FROM sst.risk_controls
          WHERE tenant_id = $1 AND risk_assessment_id = $2
          ORDER BY hierarchy_order, created_at`,
        [actor.tenantId, assessmentId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listAllRiskControls(pool: Pool, actor: RiskActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `SELECT c.id, c.risk_assessment_id, c.control_type::text,
                c.description, c.hierarchy_order, c.responsible,
                c.due_date::text, c.status, c.evidence_path,
                c.verified_at, c.created_at,
                r.process, r.task, r.probability, r.consequence,
                r.risk_level::text, r.evaluation_date::text,
                h.name AS hazard_name, h.factor::text,
                a.name AS area_name, p.name AS position_name,
                s.name AS site_name
           FROM sst.risk_controls c
           JOIN sst.risk_assessments r ON r.id = c.risk_assessment_id
           JOIN sst.hazard_catalog h ON h.id = r.hazard_id
           LEFT JOIN core.areas a ON a.id = r.area_id
           LEFT JOIN core.positions p ON p.id = r.position_id
           LEFT JOIN core.sites s ON s.id = r.site_id
          WHERE c.tenant_id = $1
            AND r.tenant_id = $1
            AND r.deleted_at IS NULL
          ORDER BY c.hierarchy_order, c.created_at`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createRiskControl(
  pool: Pool,
  actor: RiskActor,
  assessmentId: string,
  input: CreateRiskControlInput,
) {
  validateControlEvidence(actor.tenantId, input.evidence_path);
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const assessment = await getAssessment(
        client,
        actor.tenantId,
        assessmentId,
      );
      const year = Number(assessment.evaluation_date.slice(0, 4));
      await assertCycleEditable(
        client,
        actor.tenantId,
        year,
        `La vigencia ${year} está cerrada; la matriz GTC 45 no admite cambios.`,
      );
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.risk_controls (
           tenant_id, risk_assessment_id, control_type, description,
           hierarchy_order, responsible, due_date, status, evidence_path, verified_at
         ) VALUES ($1, $2, $3::sst.control_type, $4, $5, $6, $7::date, COALESCE($8::text, 'pendiente'), $9,
           CASE WHEN $8::text = 'verificado' THEN now() END)
         RETURNING id`,
        [
          actor.tenantId,
          assessmentId,
          input.control_type,
          input.description,
          input.hierarchy_order,
          input.responsible ?? null,
          input.due_date ?? null,
          input.status ?? 'pendiente',
          input.evidence_path ?? null,
        ],
      );
      await syncStandard412(client, actor.tenantId, actor.userId);
      const controlId = result.rows[0]!.id;
      await syncControlToPlan(
        client,
        actor.tenantId,
        {
          id: controlId,
          status: input.status ?? 'pendiente',
          evidence_path: input.evidence_path ?? null,
        },
        actor.userId,
      );
      return { id: controlId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateRiskControl(
  pool: Pool,
  actor: RiskActor,
  controlId: string,
  input: UpdateRiskControlInput,
) {
  validateControlEvidence(actor.tenantId, input.evidence_path);
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{
        id: string;
        risk_assessment_id: string;
        control_type: string;
        description: string;
        hierarchy_order: number;
        responsible: string | null;
        due_date: string | null;
        status: string;
        evidence_path: string | null;
      }>(
        `SELECT id, risk_assessment_id, control_type::text, description,
                hierarchy_order, responsible, due_date::text, status, evidence_path
           FROM sst.risk_controls
          WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
        [controlId, actor.tenantId],
      );
      const row = existing.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Control no encontrado', 404);
      }
      checkControlVersion(row, input);
      const assessment = await getAssessment(
        client,
        actor.tenantId,
        row.risk_assessment_id,
      );
      const year = Number(assessment.evaluation_date.slice(0, 4));
      await assertCycleEditable(
        client,
        actor.tenantId,
        year,
        `La vigencia ${year} está cerrada; la matriz GTC 45 no admite cambios.`,
      );
      const merged = { ...row, ...input };
      await client.query(
        `UPDATE sst.risk_controls SET
           control_type = $2::sst.control_type, description = $3,
           hierarchy_order = $4, responsible = $5, due_date = $6::date,
           status = $7, evidence_path = $8,
           verified_at = CASE
             WHEN $7::text = 'verificado' THEN
               CASE WHEN status = 'verificado' THEN COALESCE(verified_at,now()) ELSE now() END
             WHEN $7::text = 'cerrado' AND status IN ('verificado','cerrado') THEN verified_at
             ELSE NULL END,
           updated_at = now()
         WHERE id = $1 AND tenant_id = $9`,
        [
          controlId,
          merged.control_type,
          merged.description,
          merged.hierarchy_order,
          merged.responsible,
          merged.due_date,
          merged.status,
          merged.evidence_path,
          actor.tenantId,
        ],
      );
      await syncStandard412(client, actor.tenantId, actor.userId);
      await syncControlToPlan(
        client,
        actor.tenantId,
        {
          id: controlId,
          status: merged.status,
          evidence_path: merged.evidence_path ?? null,
        },
        actor.userId,
      );
      return { id: controlId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export function scoreGtc(
  e: NonNullable<UpdateRiskAssessmentInput['evaluation']>,
) {
  const np = e.nd === 'B' ? null : e.nd * e.ne;
  const nr = np === null ? null : np * e.nc;
  const level =
    nr === null
      ? 'IV'
      : nr >= 600
        ? 'I'
        : nr >= 150
          ? 'II'
          : nr >= 40
            ? 'III'
            : 'IV';
  return { np, nr, level };
}
