import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  EmergencyBrigadeInput,
  EmergencyBrigadeMemberInput,
  EmergencyContactInput,
  EmergencyDrillInput,
  EmergencyEvidenceInput,
  EmergencyPlanInput,
} from './schemas.js';

export interface EmergencyActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

async function ctx(client: PoolClient, actor: EmergencyActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function assertSite(
  client: PoolClient,
  tenantId: string,
  siteId: string,
) {
  const result = await client.query(
    `SELECT 1 FROM core.sites
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [siteId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'La sede no existe', 400);
  }
}

async function assertPlan(
  client: PoolClient,
  tenantId: string,
  planId: string | null | undefined,
) {
  if (!planId) return;
  const result = await client.query(
    `SELECT 1 FROM sst.emergency_plans
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [planId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El plan de emergencias no existe', 400);
  }
}

async function assertBrigade(
  client: PoolClient,
  tenantId: string,
  brigadeId: string,
) {
  const result = await client.query<{ site_id: string }>(
    `SELECT site_id FROM sst.emergency_brigades
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [brigadeId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'La brigada no existe', 400);
  }
  return result.rows[0]!;
}

async function assertEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
) {
  const result = await client.query(
    `SELECT 1 FROM hr.employees
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El colaborador no existe', 400);
  }
}

function approvedFields(status: string) {
  return status === 'approved' || status === 'active';
}

export async function getEmergencyOverview(
  pool: Pool,
  actor: EmergencyActor,
  siteId?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params = [actor.tenantId, siteId ?? null];

      const plans = await client.query(
        `SELECT p.id, p.site_id, s.name AS site_name, p.title, p.version,
                p.status, p.scope, p.objectives, p.responsibilities,
                p.effective_date::text, p.review_date::text,
                p.approved_at, p.document_path, p.document_name, p.notes,
                (SELECT count(*)::int FROM sst.emergency_evidence e
                  WHERE e.plan_id = p.id AND e.deleted_at IS NULL) AS evidence_count
           FROM sst.emergency_plans p
           JOIN core.sites s ON s.id = p.site_id
          WHERE p.tenant_id = $1
            AND p.deleted_at IS NULL
            AND ($2::uuid IS NULL OR p.site_id = $2::uuid)
          ORDER BY p.created_at DESC`,
        params,
      );

      const brigades = await client.query(
        `SELECT b.id, b.site_id, s.name AS site_name, b.plan_id,
                p.title AS plan_title, b.name, b.brigade_type, b.status,
                b.formed_at::text, b.act_document_path, b.act_document_name,
                b.notes,
                (SELECT count(*)::int FROM sst.emergency_brigade_members m
                  WHERE m.brigade_id = b.id AND m.deleted_at IS NULL
                    AND m.status = 'active') AS member_count,
                (SELECT count(*)::int FROM sst.emergency_evidence e
                  WHERE e.brigade_id = b.id AND e.deleted_at IS NULL) AS evidence_count
           FROM sst.emergency_brigades b
           JOIN core.sites s ON s.id = b.site_id
           LEFT JOIN sst.emergency_plans p ON p.id = b.plan_id
          WHERE b.tenant_id = $1
            AND b.deleted_at IS NULL
            AND ($2::uuid IS NULL OR b.site_id = $2::uuid)
          ORDER BY b.created_at DESC`,
        params,
      );

      const members = await client.query(
        `SELECT m.id, m.brigade_id, b.name AS brigade_name, b.site_id,
                m.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_type::text AS document_type, e.document_number,
                a.name AS area_name,
                m.role, m.hierarchy_level, m.start_date::text, m.end_date::text,
                m.status, m.notes,
                (SELECT count(*)::int FROM sst.emergency_evidence ev
                  WHERE ev.member_id = m.id
                    AND ev.evidence_type = 'course_certificate'
                    AND ev.deleted_at IS NULL) AS certificate_count,
                (SELECT min(ev.expires_at)::text FROM sst.emergency_evidence ev
                  WHERE ev.member_id = m.id
                    AND ev.evidence_type = 'course_certificate'
                    AND ev.deleted_at IS NULL
                    AND ev.expires_at >= current_date) AS next_certificate_expiry
           FROM sst.emergency_brigade_members m
           JOIN sst.emergency_brigades b ON b.id = m.brigade_id
           JOIN hr.employees e ON e.id = m.employee_id
           LEFT JOIN core.areas a ON a.id = e.area_id
          WHERE m.tenant_id = $1
            AND m.deleted_at IS NULL
            AND ($2::uuid IS NULL OR b.site_id = $2::uuid)
          ORDER BY m.hierarchy_level, m.created_at`,
        params,
      );

      const drills = await client.query(
        `SELECT d.id, d.site_id, s.name AS site_name, d.plan_id,
                p.title AS plan_title, d.brigade_id, b.name AS brigade_name,
                d.drill_type, d.title, d.scheduled_date::text, d.executed_at,
                d.status, d.scenario, d.participants_count,
                d.objective, d.response_time_seconds, d.evacuation_time_seconds,
                d.expected_participants, d.findings, d.actions, d.notes,
                (SELECT count(*)::int FROM sst.emergency_evidence e
                  WHERE e.drill_id = d.id AND e.deleted_at IS NULL) AS evidence_count
           FROM sst.emergency_drills d
           JOIN core.sites s ON s.id = d.site_id
           LEFT JOIN sst.emergency_plans p ON p.id = d.plan_id
           LEFT JOIN sst.emergency_brigades b ON b.id = d.brigade_id
          WHERE d.tenant_id = $1
            AND d.deleted_at IS NULL
            AND ($2::uuid IS NULL OR d.site_id = $2::uuid)
          ORDER BY d.scheduled_date DESC NULLS LAST, d.created_at DESC`,
        params,
      );

      const evidence = await client.query(
        `SELECT e.id, e.site_id, s.name AS site_name, e.plan_id, e.brigade_id,
                e.member_id, e.drill_id, e.evidence_type, e.title,
                e.course_name, e.file_path, e.file_name,
                e.issued_at::text, e.expires_at::text, e.notes, e.created_at,
                trim(emp.first_name || ' ' || coalesce(emp.last_name, '')) AS employee_name
           FROM sst.emergency_evidence e
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN sst.emergency_brigade_members m ON m.id = e.member_id
           LEFT JOIN hr.employees emp ON emp.id = m.employee_id
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND ($2::uuid IS NULL OR e.site_id = $2::uuid)
          ORDER BY e.expires_at NULLS LAST, e.created_at DESC`,
        params,
      );

      const planRows = plans.rows;
      const brigadeRows = brigades.rows;
      const memberRows = members.rows;
      const drillRows = drills.rows;
      const evidenceRows = evidence.rows;
      const certificates = evidenceRows.filter(
        (row) => row.evidence_type === 'course_certificate',
      );
      const today = new Date().toISOString().slice(0, 10);
      const expiring = certificates.filter((row) => {
        if (!row.expires_at) return false;
        const days = Math.ceil(
          (Date.parse(`${row.expires_at}T00:00:00Z`) -
            Date.parse(`${today}T00:00:00Z`)) /
            86_400_000,
        );
        return days >= 0 && days <= 30;
      });

      return {
        plans: planRows,
        brigades: brigadeRows,
        members: memberRows,
        drills: drillRows,
        evidence: evidenceRows,
        summary: {
          plans: planRows.length,
          active_plans: planRows.filter(
            (row) => row.status === 'active' || row.status === 'approved',
          ).length,
          brigades: brigadeRows.length,
          active_brigades: brigadeRows.filter((row) => row.status === 'active')
            .length,
          members: memberRows.length,
          active_members: memberRows.filter((row) => row.status === 'active')
            .length,
          certificates: certificates.length,
          expiring_certificates: expiring.length,
          drills: drillRows.length,
          executed_drills: drillRows.filter((row) => row.status === 'executed')
            .length,
          planned_drills: drillRows.filter((row) => row.status === 'planned')
            .length,
          evidence: evidenceRows.length,
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmergencyPlan(
  pool: Pool,
  actor: EmergencyActor,
  input: EmergencyPlanInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertSite(client, actor.tenantId, input.site_id);
      if (input.document_path) {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }
      const approved = approvedFields(input.status);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.emergency_plans
           (tenant_id, site_id, title, version, status, scope, objectives,
            responsibilities, effective_date, review_date, approved_at,
            approved_by, document_path, document_name, notes,
            created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id,
          input.title,
          input.version,
          input.status,
          input.scope ?? null,
          input.objectives ?? null,
          input.responsibilities ?? null,
          input.effective_date ?? null,
          input.review_date ?? null,
          approved ? new Date() : null,
          approved ? actor.userId : null,
          input.document_path ?? null,
          input.document_name ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmergencyPlan(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
  input: Partial<EmergencyPlanInput>,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.site_id) {
        await assertSite(client, actor.tenantId, input.site_id);
      }
      if (input.document_path) {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const push = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };
      if (input.site_id !== undefined) push('site_id', input.site_id);
      if (input.title !== undefined) push('title', input.title);
      if (input.version !== undefined) push('version', input.version);
      if (input.status !== undefined) {
        push('status', input.status);
        if (approvedFields(input.status)) {
          fields.push('approved_at = COALESCE(approved_at, now())');
          fields.push('approved_by = COALESCE(approved_by, $' + index++ + ')');
          values.push(actor.userId);
        }
      }
      if (input.scope !== undefined) push('scope', input.scope);
      if (input.objectives !== undefined) push('objectives', input.objectives);
      if (input.responsibilities !== undefined) {
        push('responsibilities', input.responsibilities);
      }
      if (input.effective_date !== undefined) {
        push('effective_date', input.effective_date);
      }
      if (input.review_date !== undefined) push('review_date', input.review_date);
      if (input.document_path !== undefined) {
        push('document_path', input.document_path);
      }
      if (input.document_name !== undefined) {
        push('document_name', input.document_name);
      }
      if (input.notes !== undefined) push('notes', input.notes);
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      fields.push('updated_by = $' + index++);
      values.push(actor.userId);
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE sst.emergency_plans
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index} AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Plan de emergencias no encontrado', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmergencyBrigade(
  pool: Pool,
  actor: EmergencyActor,
  input: EmergencyBrigadeInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertSite(client, actor.tenantId, input.site_id);
      await assertPlan(client, actor.tenantId, input.plan_id);
      if (input.act_document_path) {
        assertTenantStoragePath(actor.tenantId, input.act_document_path);
      }
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.emergency_brigades
           (tenant_id, site_id, plan_id, name, brigade_type, status, formed_at,
            act_document_path, act_document_name, notes, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11)
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id,
          input.plan_id ?? null,
          input.name,
          input.brigade_type,
          input.status,
          input.formed_at ?? null,
          input.act_document_path ?? null,
          input.act_document_name ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmergencyBrigade(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
  input: Partial<EmergencyBrigadeInput>,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.site_id) await assertSite(client, actor.tenantId, input.site_id);
      await assertPlan(client, actor.tenantId, input.plan_id);
      if (input.act_document_path) {
        assertTenantStoragePath(actor.tenantId, input.act_document_path);
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const push = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };
      if (input.site_id !== undefined) push('site_id', input.site_id);
      if (input.plan_id !== undefined) push('plan_id', input.plan_id);
      if (input.name !== undefined) push('name', input.name);
      if (input.brigade_type !== undefined) {
        push('brigade_type', input.brigade_type);
      }
      if (input.status !== undefined) push('status', input.status);
      if (input.formed_at !== undefined) push('formed_at', input.formed_at);
      if (input.act_document_path !== undefined) {
        push('act_document_path', input.act_document_path);
      }
      if (input.act_document_name !== undefined) {
        push('act_document_name', input.act_document_name);
      }
      if (input.notes !== undefined) push('notes', input.notes);
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      fields.push('updated_by = $' + index++);
      values.push(actor.userId);
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE sst.emergency_brigades
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index} AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Brigada no encontrada', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmergencyMember(
  pool: Pool,
  actor: EmergencyActor,
  input: EmergencyBrigadeMemberInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertBrigade(client, actor.tenantId, input.brigade_id);
      await assertEmployee(client, actor.tenantId, input.employee_id);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.emergency_brigade_members
           (tenant_id, brigade_id, employee_id, role, hierarchy_level,
            start_date, end_date, status, notes, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
         RETURNING id`,
        [
          actor.tenantId,
          input.brigade_id,
          input.employee_id,
          input.role,
          input.hierarchy_level,
          input.start_date ?? null,
          input.end_date ?? null,
          input.status,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmergencyMember(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
  input: Partial<EmergencyBrigadeMemberInput>,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.brigade_id) {
        await assertBrigade(client, actor.tenantId, input.brigade_id);
      }
      if (input.employee_id) {
        await assertEmployee(client, actor.tenantId, input.employee_id);
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const push = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };
      if (input.brigade_id !== undefined) push('brigade_id', input.brigade_id);
      if (input.employee_id !== undefined) push('employee_id', input.employee_id);
      if (input.role !== undefined) push('role', input.role);
      if (input.hierarchy_level !== undefined) {
        push('hierarchy_level', input.hierarchy_level);
      }
      if (input.start_date !== undefined) push('start_date', input.start_date);
      if (input.end_date !== undefined) push('end_date', input.end_date);
      if (input.status !== undefined) push('status', input.status);
      if (input.notes !== undefined) push('notes', input.notes);
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      fields.push('updated_by = $' + index++);
      values.push(actor.userId);
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE sst.emergency_brigade_members
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index} AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Miembro de brigada no encontrado', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteEmergencyMember(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `UPDATE sst.emergency_brigade_members
            SET deleted_at = now(), updated_by = $1, updated_at = now()
          WHERE id = $2 AND tenant_id = $3 AND deleted_at IS NULL
          RETURNING id`,
        [actor.userId, id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Miembro de brigada no encontrado', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmergencyDrill(
  pool: Pool,
  actor: EmergencyActor,
  input: EmergencyDrillInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertSite(client, actor.tenantId, input.site_id);
      await assertPlan(client, actor.tenantId, input.plan_id);
      if (input.brigade_id) {
        await assertBrigade(client, actor.tenantId, input.brigade_id);
      }
      const executedAt =
        input.status === 'executed'
          ? (input.executed_at ?? new Date().toISOString())
          : (input.executed_at ?? null);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.emergency_drills
           (tenant_id, site_id, plan_id, brigade_id, drill_type, title,
            scheduled_date, executed_at, status, scenario, participants_count,
            findings, actions, notes, created_by, updated_by,
            objective, response_time_seconds, evacuation_time_seconds,
            expected_participants)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$15,
                 $16,$17,$18,$19)
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id,
          input.plan_id ?? null,
          input.brigade_id ?? null,
          input.drill_type,
          input.title,
          input.scheduled_date ?? null,
          executedAt,
          input.status,
          input.scenario ?? null,
          input.participants_count ?? null,
          input.findings ?? null,
          input.actions ?? null,
          input.notes ?? null,
          actor.userId,
          input.objective ?? null,
          input.response_time_seconds ?? null,
          input.evacuation_time_seconds ?? null,
          input.expected_participants ?? null,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmergencyDrill(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
  input: Partial<EmergencyDrillInput>,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.site_id) await assertSite(client, actor.tenantId, input.site_id);
      await assertPlan(client, actor.tenantId, input.plan_id);
      if (input.brigade_id) {
        await assertBrigade(client, actor.tenantId, input.brigade_id);
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const push = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };
      if (input.site_id !== undefined) push('site_id', input.site_id);
      if (input.plan_id !== undefined) push('plan_id', input.plan_id);
      if (input.brigade_id !== undefined) push('brigade_id', input.brigade_id);
      if (input.drill_type !== undefined) push('drill_type', input.drill_type);
      if (input.title !== undefined) push('title', input.title);
      if (input.scheduled_date !== undefined) {
        push('scheduled_date', input.scheduled_date);
      }
      if (input.status !== undefined) {
        push('status', input.status);
        if (input.status === 'executed') {
          fields.push('executed_at = COALESCE($' + index++ + ', executed_at, now())');
          values.push(input.executed_at ?? null);
        }
      } else if (input.executed_at !== undefined) {
        push('executed_at', input.executed_at);
      }
      if (input.scenario !== undefined) push('scenario', input.scenario);
      if (input.participants_count !== undefined) {
        push('participants_count', input.participants_count);
      }
      if (input.objective !== undefined) push('objective', input.objective);
      if (input.response_time_seconds !== undefined) {
        push('response_time_seconds', input.response_time_seconds);
      }
      if (input.evacuation_time_seconds !== undefined) {
        push('evacuation_time_seconds', input.evacuation_time_seconds);
      }
      if (input.expected_participants !== undefined) {
        push('expected_participants', input.expected_participants);
      }
      if (input.findings !== undefined) push('findings', input.findings);
      if (input.actions !== undefined) push('actions', input.actions);
      if (input.notes !== undefined) push('notes', input.notes);
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      fields.push('updated_by = $' + index++);
      values.push(actor.userId);
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE sst.emergency_drills
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index} AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Simulacro no encontrado', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmergencyEvidence(
  pool: Pool,
  actor: EmergencyActor,
  input: EmergencyEvidenceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.file_path);
      let siteId: string;

      if (input.member_id) {
        const result = await client.query<{ site_id: string }>(
          `SELECT b.site_id
             FROM sst.emergency_brigade_members m
             JOIN sst.emergency_brigades b ON b.id = m.brigade_id
            WHERE m.id = $1 AND m.tenant_id = $2 AND m.deleted_at IS NULL`,
          [input.member_id, actor.tenantId],
        );
        if (result.rowCount === 0) {
          throw new AppError('bad_request', 'El miembro de brigada no existe', 400);
        }
        siteId = result.rows[0]!.site_id;
      } else if (input.drill_id) {
        const result = await client.query<{ site_id: string }>(
          `SELECT site_id FROM sst.emergency_drills
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.drill_id, actor.tenantId],
        );
        if (result.rowCount === 0) {
          throw new AppError('bad_request', 'El simulacro no existe', 400);
        }
        siteId = result.rows[0]!.site_id;
      } else if (input.brigade_id) {
        const brigade = await assertBrigade(
          client,
          actor.tenantId,
          input.brigade_id,
        );
        siteId = brigade.site_id;
      } else if (input.plan_id) {
        const result = await client.query<{ site_id: string }>(
          `SELECT site_id FROM sst.emergency_plans
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.plan_id, actor.tenantId],
        );
        if (result.rowCount === 0) {
          throw new AppError('bad_request', 'El plan no existe', 400);
        }
        siteId = result.rows[0]!.site_id;
      } else {
        throw new AppError(
          'bad_request',
          'La evidencia debe estar asociada a un plan, brigada, miembro o simulacro',
          400,
        );
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.emergency_evidence
           (tenant_id, site_id, plan_id, brigade_id, member_id, drill_id,
            evidence_type, title, course_name, file_path, file_name,
            issued_at, expires_at, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING id`,
        [
          actor.tenantId,
          siteId,
          input.plan_id ?? null,
          input.brigade_id ?? null,
          input.member_id ?? null,
          input.drill_id ?? null,
          input.evidence_type,
          input.title,
          input.course_name ?? null,
          input.file_path,
          input.file_name,
          input.issued_at ?? null,
          input.expires_at ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteEmergencyEvidence(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `UPDATE sst.emergency_evidence
            SET deleted_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          RETURNING id`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Evidencia no encontrada', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteEmergencyPlan(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
) {
  return softDeleteEntity(pool, actor, 'sst.emergency_plans', id);
}

export async function deleteEmergencyBrigade(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
) {
  return softDeleteEntity(pool, actor, 'sst.emergency_brigades', id);
}

export async function deleteEmergencyDrill(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
) {
  return softDeleteEntity(pool, actor, 'sst.emergency_drills', id);
}

export async function listEmergencyContacts(
  pool: Pool,
  actor: EmergencyActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `SELECT c.id, c.site_id, s.name AS site_name, c.name,
                c.contact_type, c.phone, c.available_24h, c.sort_order,
                c.notes, c.created_at, c.updated_at
           FROM sst.emergency_contacts c
           LEFT JOIN core.sites s ON s.id = c.site_id
          WHERE c.tenant_id = $1 AND c.deleted_at IS NULL
          ORDER BY c.sort_order, c.name`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmergencyContact(
  pool: Pool,
  actor: EmergencyActor,
  input: EmergencyContactInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.site_id) {
        await assertSite(client, actor.tenantId, input.site_id);
      }
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.emergency_contacts (
           tenant_id, site_id, name, contact_type, phone, available_24h,
           sort_order, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id ?? null,
          input.name,
          input.contact_type,
          input.phone,
          input.available_24h ?? true,
          input.sort_order ?? 0,
          input.notes ?? null,
        ],
      );
      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmergencyContact(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
  input: Partial<EmergencyContactInput>,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.site_id) {
        await assertSite(client, actor.tenantId, input.site_id);
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      for (const key of [
        'site_id',
        'name',
        'contact_type',
        'phone',
        'available_24h',
        'sort_order',
        'notes',
      ] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${index++}`);
          values.push(input[key]);
        }
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      values.push(id, actor.tenantId);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.emergency_contacts
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index}
            AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Contacto no encontrado', 404);
      }
      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteEmergencyContact(
  pool: Pool,
  actor: EmergencyActor,
  id: string,
) {
  return softDeleteEntity(pool, actor, 'sst.emergency_contacts', id);
}

async function softDeleteEntity(
  pool: Pool,
  actor: EmergencyActor,
  table: string,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `UPDATE ${table}
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          RETURNING id`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Registro no encontrado', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
