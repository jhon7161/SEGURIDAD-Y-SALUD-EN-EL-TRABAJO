import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import { colombiaYear } from '../../../lib/dates.js';
import type {
  ComplianceCloseInput,
  ComplianceEvidenceInput,
  ComplianceListQuery,
  ConvivenciaCaseCreateInput,
  ConvivenciaCaseUpdateInput,
  CreateComplianceInstanceInput,
  SexualHarassmentReportInput,
  SexualHarassmentReportUpdateInput,
  UpdateComplianceInstanceInput,
} from './schemas.js';

export interface ComplianceActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId?: string | null;
}

const INSTANCE_COLUMNS = `
  i.id,
  i.template_code,
  i.period_key,
  i.year,
  i.site_id,
  i.area,
  i.category,
  i.title,
  i.description,
  i.legal_norm,
  i.legal_article,
  i.legal_url,
  i.source_type,
  i.source_key,
  i.action_path,
  i.steps,
  i.evidence_hint,
  i.due_date::text AS due_date,
  i.original_due_date::text AS original_due_date,
  i.responsible_user_id,
  i.responsible_employee_id,
  i.responsible_name,
  i.status,
  i.justification,
  i.notes,
  i.completed_at,
  i.completed_by,
  i.created_at,
  i.updated_at,
  CASE
    WHEN i.status IN ('done','not_applicable') THEN i.status
    WHEN i.due_date < CURRENT_DATE THEN 'overdue'
    WHEN i.due_date <= CURRENT_DATE + 15 THEN 'due_soon'
    ELSE i.status
  END AS effective_status,
  (i.due_date - CURRENT_DATE)::int AS days_remaining,
  (SELECT count(*)::int FROM compliance.evidence e
    WHERE e.instance_id = i.id AND e.tenant_id = i.tenant_id) AS evidence_count
`;

const EFFECTIVE_STATUS_SQL = `CASE
  WHEN i.status IN ('done','not_applicable') THEN i.status
  WHEN i.due_date < CURRENT_DATE THEN 'overdue'
  WHEN i.due_date <= CURRENT_DATE + 15 THEN 'due_soon'
  ELSE i.status
END`;

async function ctx(client: PoolClient, actor: ComplianceActor): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function hasPermission(
  client: PoolClient,
  permission: string,
): Promise<boolean> {
  const result = await client.query<{ allowed: boolean }>(
    'SELECT app.has_permission($1) AS allowed',
    [permission],
  );
  return Boolean(result.rows[0]?.allowed);
}

async function ensureYear(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<number> {
  const result = await client.query<{ inserted: number }>(
    'SELECT app.compliance_materialize_year($1, $2)::int AS inserted',
    [tenantId, year],
  );
  const sync = await client.query<{ synced: number }>(
    'SELECT app.compliance_sync_sgsst_sources($1, $2)::int AS synced',
    [tenantId, year],
  );
  const pesvSync = await client.query<{ synced: number }>(
    'SELECT app.compliance_sync_pesv_sources($1, $2)::int AS synced',
    [tenantId, year],
  );
  return (
    (result.rows[0]?.inserted ?? 0) +
    (sync.rows[0]?.synced ?? 0) +
    (pesvSync.rows[0]?.synced ?? 0)
  );
}

async function currentEmployeeId(
  client: PoolClient,
  fallback?: string | null,
): Promise<string | null> {
  const result = await client.query<{ id: string | null }>(
    'SELECT app.current_employee_id() AS id',
  );
  return result.rows[0]?.id ?? fallback ?? null;
}

async function loadInstanceRow(
  client: PoolClient,
  actor: ComplianceActor,
  id: string,
) {
  const result = await client.query(
    `SELECT ${INSTANCE_COLUMNS}
       FROM compliance.instances i
      WHERE i.id = $1 AND i.tenant_id = $2`,
    [id, actor.tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Obligación no encontrada', 404);
  }
  return row;
}

async function loadInstanceDetail(
  client: PoolClient,
  actor: ComplianceActor,
  id: string,
) {
  const instance = await loadInstanceRow(client, actor, id);
  const evidence = await client.query(
    `SELECT id, file_path, file_name, mime_type, size_bytes, notes,
            uploaded_by, created_at
       FROM compliance.evidence
      WHERE instance_id = $1 AND tenant_id = $2
      ORDER BY created_at DESC`,
    [id, actor.tenantId],
  );
  const activities = await client.query(
    `SELECT a.id, a.kind, a.body, a.metadata, a.author_user_id,
            a.created_at, m.full_name AS author_name
       FROM compliance.activities a
       LEFT JOIN core.memberships m
         ON m.tenant_id = a.tenant_id
        AND m.user_id = a.author_user_id
        AND m.deleted_at IS NULL
      WHERE a.instance_id = $1 AND a.tenant_id = $2
      ORDER BY a.created_at DESC
      LIMIT 100`,
    [id, actor.tenantId],
  );
  return { instance, evidence: evidence.rows, activities: activities.rows };
}

function countAggregateSql(where: string): string {
  return `
    SELECT
      count(*)::int AS total,
      count(*) FILTER (
        WHERE status IN ('pending','in_progress') AND due_date < CURRENT_DATE
      )::int AS overdue,
      count(*) FILTER (
        WHERE status IN ('pending','in_progress')
          AND due_date >= CURRENT_DATE AND due_date <= CURRENT_DATE + 15
      )::int AS due_soon,
      count(*) FILTER (WHERE status = 'done')::int AS done,
      count(*) FILTER (WHERE status = 'not_applicable')::int AS not_applicable,
      count(*) FILTER (WHERE status IN ('pending','in_progress'))::int AS open,
      COALESCE(
        round(
          (count(*) FILTER (WHERE status = 'done') * 100.0) /
          NULLIF(count(*) FILTER (WHERE status <> 'not_applicable'), 0),
          2
        ),
        0
      )::float8 AS completion_pct
    FROM compliance.instances
    WHERE ${where}
  `;
}

async function yearCounts(
  client: PoolClient,
  tenantId: string,
  year: number,
) {
  const result = await client.query(
    countAggregateSql('tenant_id = $1 AND year = $2'),
    [tenantId, year],
  );
  return result.rows[0] ?? {
    total: 0,
    overdue: 0,
    due_soon: 0,
    done: 0,
    not_applicable: 0,
    open: 0,
    completion_pct: 0,
  };
}

async function closureRow(
  client: PoolClient,
  tenantId: string,
  year: number,
) {
  const result = await client.query(
    `SELECT id, year, status, checklist, summary, notes, closed_at, closed_by,
            radicated_at::text AS radicated_at, radication_number,
            created_at, updated_at
       FROM compliance.year_closures
      WHERE tenant_id = $1 AND year = $2`,
    [tenantId, year],
  );
  return result.rows[0] ?? null;
}

export async function listComplianceInstances(
  pool: Pool,
  actor: ComplianceActor,
  query: ComplianceListQuery,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const year = query.year;
      await ensureYear(client, actor.tenantId, year);

      const params: unknown[] = [actor.tenantId, year];
      const where = ['i.tenant_id = $1', 'i.year = $2'];
      if (query.area) {
        params.push(query.area);
        where.push(`i.area = $${params.length}`);
      }
      if (query.status) {
        if (['pending', 'in_progress', 'done', 'not_applicable'].includes(query.status)) {
          params.push(query.status);
          where.push(`i.status = $${params.length}`);
        } else {
          params.push(query.status);
          where.push(`${EFFECTIVE_STATUS_SQL} = $${params.length}`);
        }
      }
      if (query.responsible_user_id) {
        params.push(query.responsible_user_id);
        where.push(`i.responsible_user_id = $${params.length}`);
      }
      if (query.site_id) {
        params.push(query.site_id);
        where.push(`i.site_id = $${params.length}`);
      }
      if (query.search) {
        params.push(`%${query.search}%`);
        where.push(
          `(i.title ILIKE $${params.length} OR COALESCE(i.description, '') ILIKE $${params.length} OR COALESCE(i.legal_norm, '') ILIKE $${params.length})`,
        );
      }
      if (query.from) {
        params.push(query.from);
        where.push(`i.due_date >= $${params.length}::date`);
      }
      if (query.to) {
        params.push(query.to);
        where.push(`i.due_date <= $${params.length}::date`);
      }

      const wide = await client.query<{ wide: boolean }>(
        'SELECT app.has_tenant_wide_access() AS wide',
      );
      if (!wide.rows[0]?.wide) {
        where.push('(i.site_id IS NULL OR app.is_site_accessible(i.site_id))');
      }

      const filterParams = [...params];
      params.push(query.limit ?? 600);
      const limitParam = `$${params.length}`;

      const result = await client.query(
        `SELECT ${INSTANCE_COLUMNS}
           FROM compliance.instances i
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE
              WHEN i.status IN ('done','not_applicable') THEN 2
              WHEN i.due_date < CURRENT_DATE THEN 0
              ELSE 1
            END,
            i.due_date ASC,
            i.title ASC
          LIMIT ${limitParam}`,
        params,
      );

      const totalRow = await client.query<{ total: number }>(
        `SELECT count(*)::int AS total
           FROM compliance.instances i
          WHERE ${where.join(' AND ')}`,
        filterParams,
      );

      return {
        year,
        items: result.rows,
        total: totalRow.rows[0]?.total ?? result.rows.length,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getComplianceSummary(
  pool: Pool,
  actor: ComplianceActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await ensureYear(client, actor.tenantId, year);
      if (year - 1 >= 2026) await ensureYear(client, actor.tenantId, year - 1);

      const counts = await yearCounts(client, actor.tenantId, year);
      const previousYear = year - 1 >= 2026
        ? { year: year - 1, counts: await yearCounts(client, actor.tenantId, year - 1) }
        : null;

      const byAreaResult = await client.query(
        `SELECT area,
                count(*)::int AS total,
                count(*) FILTER (
                  WHERE status IN ('pending','in_progress') AND due_date < CURRENT_DATE
                )::int AS overdue,
                count(*) FILTER (
                  WHERE status IN ('pending','in_progress')
                    AND due_date >= CURRENT_DATE AND due_date <= CURRENT_DATE + 15
                )::int AS due_soon,
                count(*) FILTER (WHERE status = 'done')::int AS done,
                count(*) FILTER (WHERE status = 'not_applicable')::int AS not_applicable,
                count(*) FILTER (WHERE status IN ('pending','in_progress'))::int AS open,
                COALESCE(
                  round(
                    (count(*) FILTER (WHERE status = 'done') * 100.0) /
                    NULLIF(count(*) FILTER (WHERE status <> 'not_applicable'), 0),
                    2
                  ),
                  0
                )::float8 AS completion_pct
           FROM compliance.instances
          WHERE tenant_id = $1 AND year = $2
          GROUP BY area
          ORDER BY area`,
        [actor.tenantId, year],
      );

      const upcoming = await client.query(
        `SELECT ${INSTANCE_COLUMNS}
           FROM compliance.instances i
          WHERE i.tenant_id = $1 AND i.year = $2
            AND i.status IN ('pending','in_progress')
            AND i.due_date <= CURRENT_DATE + 30
          ORDER BY
            CASE WHEN i.due_date < CURRENT_DATE THEN 0 ELSE 1 END,
            i.due_date ASC,
            i.title ASC
          LIMIT 8`,
        [actor.tenantId, year],
      );

      const assessmentResult = await client.query(
        `SELECT compliance_pct::float8 AS compliance_pct, rating::text AS rating,
                status::text AS status, finalized_at, updated_at
           FROM sst.self_assessments
          WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, year],
      );

      return {
        year,
        counts,
        byArea: byAreaResult.rows,
        upcoming: upcoming.rows,
        previousYear,
        selfAssessment: assessmentResult.rows[0] ?? null,
        closure: await closureRow(client, actor.tenantId, year),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getComplianceInstance(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      return await loadInstanceDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createComplianceInstance(
  pool: Pool,
  actor: ComplianceActor,
  input: CreateComplianceInstanceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const year = Number(input.due_date.slice(0, 4));
      await ensureYear(client, actor.tenantId, year);

      if (input.site_id) {
        const site = await client.query(
          `SELECT 1 FROM core.sites
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.site_id, actor.tenantId],
        );
        if (site.rowCount === 0) {
          throw new AppError('bad_request', 'La sede no pertenece a la empresa.', 400);
        }
      }
      if (input.responsible_user_id) {
        const member = await client.query(
          `SELECT 1 FROM core.memberships
            WHERE tenant_id = $1 AND user_id = $2
              AND status = 'active' AND deleted_at IS NULL
            LIMIT 1`,
          [actor.tenantId, input.responsible_user_id],
        );
        if (member.rowCount === 0) {
          throw new AppError(
            'bad_request',
            'El usuario responsable no pertenece a la empresa.',
            400,
          );
        }
      }
      if (input.responsible_employee_id) {
        const employee = await client.query(
          `SELECT 1 FROM hr.employees
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.responsible_employee_id, actor.tenantId],
        );
        if (employee.rowCount === 0) {
          throw new AppError(
            'bad_request',
            'El colaborador responsable no existe en la empresa.',
            400,
          );
        }
      }

      const sourceKey = `manual-${randomUUID()}`;
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO compliance.instances (
           tenant_id, template_code, period_key, year, site_id, area, category,
           title, description, legal_norm, legal_article, legal_url, source_type,
           source_key, action_path, steps, evidence_hint, due_date,
           original_due_date, responsible_user_id, responsible_employee_id,
           responsible_name, status, notes
         ) VALUES (
           $1, 'manual', '', $2, $3, $4, $5,
           $6, $7, $8, $9, $10, 'manual',
           $11, $12, $13::jsonb, $14, $15::date,
           $15::date, $16, $17,
           $18, 'pending', $19
         )
         RETURNING id`,
        [
          actor.tenantId,
          year,
          input.site_id ?? null,
          input.area,
          input.category?.trim() || 'Tarea manual',
          input.title,
          input.description?.trim() || null,
          input.legal_norm?.trim() || null,
          input.legal_article?.trim() || null,
          input.legal_url?.trim() || null,
          sourceKey,
          input.action_path?.trim() || null,
          JSON.stringify(input.steps ?? []),
          input.evidence_hint?.trim() || null,
          input.due_date,
          input.responsible_user_id ?? null,
          input.responsible_employee_id ?? null,
          input.responsible_name?.trim() || null,
          input.notes?.trim() || null,
        ],
      );
      const id = inserted.rows[0]!.id;
      await client.query(
        `INSERT INTO compliance.activities
           (tenant_id, instance_id, kind, body, metadata, author_user_id)
         VALUES ($1, $2, 'created', 'Tarea creada manualmente desde el calendario.', $3::jsonb, $4)`,
        [actor.tenantId, id, JSON.stringify({ source: 'manual' }), actor.userId],
      );
      return await loadInstanceDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteManualComplianceInstance(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{ source_type: string }>(
        `SELECT source_type FROM compliance.instances
          WHERE id = $1 AND tenant_id = $2
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      const row = current.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Obligación no encontrada', 404);
      }
      if (row.source_type !== 'manual') {
        throw new AppError(
          'bad_request',
          'Solo se pueden eliminar tareas creadas manualmente desde el calendario.',
          400,
        );
      }
      await client.query(
        `DELETE FROM compliance.instances WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateComplianceInstance(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: UpdateComplianceInstanceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query(
        `SELECT id, status, justification, notes, responsible_user_id,
                responsible_employee_id, responsible_name, due_date::text AS due_date,
                completed_at
           FROM compliance.instances
          WHERE id = $1 AND tenant_id = $2
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      const existing = current.rows[0];
      if (!existing) {
        throw new AppError('not_found', 'Obligación no encontrada', 404);
      }

      const canManage =
        (await hasPermission(client, 'compliance.manage')) ||
        (await hasPermission(client, 'compliance.close'));
      if (!(await canEditInstance(client, actor, existing))) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para actualizar esta obligación.',
          403,
        );
      }
      if (
        !canManage &&
        (input.due_date !== undefined ||
          input.responsible_user_id !== undefined ||
          input.responsible_employee_id !== undefined ||
          input.responsible_name !== undefined)
      ) {
        throw new AppError(
          'forbidden',
          'Solo quien gestiona el cumplimiento anual puede cambiar fechas o responsables.',
          403,
        );
      }

      const fields: string[] = [];
      const values: unknown[] = [];
      const push = (sql: string, value: unknown) => {
        values.push(value);
        fields.push(`${sql} = $${values.length}`);
      };

      if (input.status !== undefined) {
        const nextStatus = input.status;
        const justification =
          input.justification !== undefined
            ? input.justification?.trim() || null
            : existing.justification;
        if (nextStatus === 'not_applicable' && !justification) {
          throw new AppError(
            'bad_request',
            'Para marcar «No aplica» debes registrar una justificación.',
            400,
          );
        }
        push('status', nextStatus);
        if (nextStatus === 'done') {
          push('completed_at', new Date().toISOString());
          push('completed_by', actor.userId);
        } else if (existing.status === 'done') {
          push('completed_at', null);
          push('completed_by', null);
        }
      }
      if (input.justification !== undefined) {
        push('justification', input.justification?.trim() || null);
      }
      if (input.notes !== undefined) {
        push('notes', input.notes?.trim() || null);
      }
      if (input.due_date !== undefined) {
        push('due_date', input.due_date);
      }
      if (input.responsible_name !== undefined) {
        push('responsible_name', input.responsible_name?.trim() || null);
      }
      if (input.responsible_user_id !== undefined) {
        if (input.responsible_user_id) {
          const member = await client.query(
            `SELECT 1 FROM core.memberships
              WHERE tenant_id = $1 AND user_id = $2
                AND status = 'active' AND deleted_at IS NULL
              LIMIT 1`,
            [actor.tenantId, input.responsible_user_id],
          );
          if (member.rowCount === 0) {
            throw new AppError(
              'bad_request',
              'El usuario responsable no pertenece a la empresa.',
              400,
            );
          }
        }
        push('responsible_user_id', input.responsible_user_id);
      }
      if (input.responsible_employee_id !== undefined) {
        if (input.responsible_employee_id) {
          const employee = await client.query(
            `SELECT 1 FROM hr.employees
              WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
            [input.responsible_employee_id, actor.tenantId],
          );
          if (employee.rowCount === 0) {
            throw new AppError(
              'bad_request',
              'El colaborador responsable no existe en la empresa.',
              400,
            );
          }
        }
        push('responsible_employee_id', input.responsible_employee_id);
      }

      if (fields.length === 0) {
        throw new AppError('bad_request', 'No hay cambios para guardar', 400);
      }
      values.push(id, actor.tenantId);
      const updated = await client.query(
        `UPDATE compliance.instances
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${values.length - 1} AND tenant_id = $${values.length}
          RETURNING id, status, due_date::text AS due_date, responsible_name`,
        values,
      );

      const after = updated.rows[0];
      await client.query(
        `INSERT INTO compliance.activities
           (tenant_id, instance_id, kind, body, metadata, author_user_id)
         VALUES ($1, $2, 'status', $3, $4::jsonb, $5)`,
        [
          actor.tenantId,
          id,
          `Estado: ${after.status}. Responsable: ${after.responsible_name ?? 'sin asignar'}.`,
          JSON.stringify({
            from_status: existing.status,
            to_status: after.status,
            due_date: after.due_date,
            input,
          }),
          actor.userId,
        ],
      );

      return await loadInstanceDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function canEditInstance(
  client: PoolClient,
  actor: ComplianceActor,
  instance: { responsible_user_id: string | null; responsible_employee_id: string | null },
): Promise<boolean> {
  if (await hasPermission(client, 'compliance.manage')) return true;
  if (instance.responsible_user_id && instance.responsible_user_id === actor.userId) {
    return true;
  }
  const employeeId = await currentEmployeeId(client, actor.employeeId);
  return Boolean(
    employeeId && instance.responsible_employee_id === employeeId,
  );
}

export async function addComplianceEvidence(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: ComplianceEvidenceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const instance = await loadInstanceRow(client, actor, id);
      if (!(await canEditInstance(client, actor, instance))) {
        throw new AppError('forbidden', 'No puedes cargar evidencia de esta obligación', 403);
      }
      assertTenantStoragePath(
        actor.tenantId,
        input.file_path,
        `${actor.tenantId}/compliance/${id}/`,
      );
      const saved = await client.query(
        `INSERT INTO compliance.evidence
           (tenant_id, instance_id, file_path, file_name, mime_type, size_bytes, notes, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, file_path, file_name, mime_type, size_bytes, notes, uploaded_by, created_at`,
        [
          actor.tenantId,
          id,
          input.file_path,
          input.file_name,
          input.mime_type ?? null,
          input.size_bytes ?? null,
          input.notes?.trim() || null,
          actor.userId,
        ],
      );
      await client.query(
        `INSERT INTO compliance.activities
           (tenant_id, instance_id, kind, body, metadata, author_user_id)
         VALUES ($1, $2, 'evidence', $3, $4::jsonb, $5)`,
        [
          actor.tenantId,
          id,
          `Evidencia cargada: ${input.file_name}`,
          JSON.stringify({ evidence_id: saved.rows[0].id, file_name: input.file_name }),
          actor.userId,
        ],
      );
      if (instance.status === 'pending') {
        await client.query(
          `UPDATE compliance.instances
              SET status = 'in_progress', updated_at = now()
            WHERE id = $1 AND tenant_id = $2`,
          [id, actor.tenantId],
        );
      }
      return await loadInstanceDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function addComplianceComment(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  body: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const instance = await loadInstanceRow(client, actor, id);
      if (
        !(await hasPermission(client, 'compliance.read')) &&
        !(await canEditInstance(client, actor, instance))
      ) {
        throw new AppError('forbidden', 'No puedes comentar esta obligación', 403);
      }
      await client.query(
        `INSERT INTO compliance.activities
           (tenant_id, instance_id, kind, body, author_user_id)
         VALUES ($1, $2, 'comment', $3, $4)`,
        [actor.tenantId, id, body, actor.userId],
      );
      return await loadInstanceDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getMyPendingObligations(
  pool: Pool,
  actor: ComplianceActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await ensureYear(client, actor.tenantId, year);
      const employeeId = await currentEmployeeId(client, actor.employeeId);
      const params: unknown[] = [actor.tenantId, year, actor.userId];
      let assignee = `i.responsible_user_id = $3`;
      if (employeeId) {
        params.push(employeeId);
        assignee += ` OR i.responsible_employee_id = $4`;
      }
      const result = await client.query(
        `SELECT ${INSTANCE_COLUMNS}
           FROM compliance.instances i
          WHERE i.tenant_id = $1 AND i.year = $2
            AND i.status IN ('pending','in_progress','done','not_applicable')
            AND (${assignee})
            AND i.status IN ('pending','in_progress')
          ORDER BY
            CASE WHEN i.due_date < CURRENT_DATE THEN 0 WHEN i.due_date <= CURRENT_DATE + 15 THEN 1 ELSE 2 END,
            i.due_date ASC,
            i.title ASC
          LIMIT 50`,
        params,
      );
      return { year, items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getYearCloseStatus(
  pool: Pool,
  actor: ComplianceActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await ensureYear(client, actor.tenantId, year);
      const counts = await yearCounts(client, actor.tenantId, year);
      const missing = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM compliance.instances
          WHERE tenant_id = $1 AND year = $2
            AND status = 'not_applicable'
            AND (justification IS NULL OR btrim(justification) = '')`,
        [actor.tenantId, year],
      );
      const assessment = await client.query(
        `SELECT compliance_pct::float8 AS compliance_pct, rating::text AS rating,
                status::text AS status, finalized_at, updated_at
           FROM sst.self_assessments
          WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, year],
      );
      return {
        year,
        counts,
        missingJustification: missing.rows[0]?.count ?? 0,
        canClose:
          counts.open === 0 && (missing.rows[0]?.count ?? 0) === 0,
        selfAssessment: assessment.rows[0] ?? null,
        closure: await closureRow(client, actor.tenantId, year),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function closeComplianceYear(
  pool: Pool,
  actor: ComplianceActor,
  year: number,
  input: ComplianceCloseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await ensureYear(client, actor.tenantId, year);
      const existing = await closureRow(client, actor.tenantId, year);
      const counts = await yearCounts(client, actor.tenantId, year);

      if (existing?.status === 'closed') {
        const updated = await client.query(
          `UPDATE compliance.year_closures
              SET radicated_at = COALESCE($3::date, radicated_at),
                  radication_number = COALESCE(NULLIF($4, ''), radication_number),
                  notes = COALESCE($5, notes),
                  updated_at = now()
            WHERE tenant_id = $1 AND year = $2
            RETURNING *`,
          [
            actor.tenantId,
            year,
            input.radicated_at ?? null,
            input.radication_number ?? null,
            input.notes ?? null,
          ],
        );
        return {
          year,
          counts,
          closure: await closureRow(client, actor.tenantId, year),
          updatedRadication: true,
          ...(updated.rowCount ? {} : {}),
        };
      }

      if (counts.open > 0) {
        throw new AppError(
          'conflict',
          `Aún hay ${counts.open} obligación(es) pendientes por cerrar o justificar.`,
          409,
        );
      }
      const missingJustification = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM compliance.instances
          WHERE tenant_id = $1 AND year = $2
            AND status = 'not_applicable'
            AND (justification IS NULL OR btrim(justification) = '')`,
        [actor.tenantId, year],
      );
      if ((missingJustification.rows[0]?.count ?? 0) > 0) {
        throw new AppError(
          'conflict',
          `Hay ${missingJustification.rows[0]?.count ?? 0} obligación(es) marcadas como «No aplica» sin justificación.`,
          409,
        );
      }
      if (!input.confirm_self_assessment || !input.confirm_next_plan) {
        throw new AppError(
          'bad_request',
          'Debes confirmar la autoevaluación/indicadores y el Plan Anual siguiente antes de cerrar.',
          400,
        );
      }
      const assessment = await client.query(
        `SELECT compliance_pct::float8 AS compliance_pct, rating::text AS rating,
                status::text AS status
           FROM sst.self_assessments
          WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, year],
      );
      const summary = {
        counts,
        self_assessment: assessment.rows[0] ?? null,
        generated_at: new Date().toISOString(),
      };
      await client.query(
        `INSERT INTO compliance.year_closures
           (tenant_id, year, status, checklist, summary, notes, closed_at, closed_by,
            radicated_at, radication_number)
         VALUES ($1,$2,'closed',$3::jsonb,$4::jsonb,$5,now(),$6,$7::date,$8)
         ON CONFLICT (tenant_id, year) DO UPDATE SET
           status = 'closed',
           checklist = EXCLUDED.checklist,
           summary = EXCLUDED.summary,
           notes = EXCLUDED.notes,
           closed_at = now(),
           closed_by = EXCLUDED.closed_by,
           radicated_at = EXCLUDED.radicated_at,
           radication_number = EXCLUDED.radication_number,
           updated_at = now()`,
        [
          actor.tenantId,
          year,
          JSON.stringify({
            confirm_self_assessment: true,
            confirm_next_plan: true,
          }),
          JSON.stringify(summary),
          input.notes?.trim() || null,
          actor.userId,
          input.radicated_at ?? null,
          input.radication_number?.trim() || null,
        ],
      );
      return {
        year,
        counts,
        closure: await closureRow(client, actor.tenantId, year),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function syncComplianceAlerts(
  pool: Pool,
  actor?: ComplianceActor,
): Promise<{ inserted: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      if (actor) await ctx(client, actor);
      const result = await client.query<{ inserted: number }>(
        'SELECT app.compliance_sync_alerts($1)::int AS inserted',
        [actor?.tenantId ?? null],
      );
      return { inserted: result.rows[0]?.inserted ?? 0 };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/* -------------------------------------------------------------------------- */
/* Convivencia laboral y canal de acoso sexual                                */
/* -------------------------------------------------------------------------- */

async function canAccessConvivencia(
  client: PoolClient,
): Promise<boolean> {
  const result = await client.query<{ allowed: boolean }>(
    'SELECT app.can_access_convivencia_cases() AS allowed',
  );
  return Boolean(result.rows[0]?.allowed);
}

export async function getConvivenciaOverview(
  pool: Pool,
  actor: ComplianceActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const access = await canAccessConvivencia(client);
      const canManageMeetings = await hasPermission(client, 'sst.manage');
      const canViewHarassment = await hasPermission(client, 'compliance.close');
      const harassment = canViewHarassment
        ? await client.query(
            `SELECT id, report_code, description, contact_preference, status,
                    created_at, updated_at
               FROM compliance.sexual_harassment_reports
              WHERE tenant_id = $1
              ORDER BY created_at DESC
              LIMIT 100`,
            [actor.tenantId],
          )
        : { rows: [] };
      if (!access) {
        return {
          access: false,
          year,
          can_report_harassment: true,
          permissions: {
            can_manage: false,
            can_view_harassment_reports: canViewHarassment,
          },
          committee: null,
          members: [],
          meetings: [],
          acts: [],
          cases: [],
          harassment_reports: harassment.rows,
          stats: null,
        };
      }

      const committeeResult = await client.query(
        `SELECT c.id, c.type::text, c.year, c.period_start::text, c.period_end::text,
                c.status::text, c.worker_count, c.legal_mode, c.notes
           FROM sst.committees c
          WHERE c.tenant_id = $1
            AND c.type = 'convivencia'::sst.committee_type
            AND c.deleted_at IS NULL
            AND (
              c.year = $2 OR
              (c.period_start <= make_date($2, 12, 31)
               AND c.period_end >= make_date($2, 1, 1))
            )
          ORDER BY (c.year = $2) DESC, c.period_start DESC
          LIMIT 1`,
        [actor.tenantId, year],
      );
      const committee = committeeResult.rows[0] ?? null;
      if (!committee) {
        return {
          access: true,
          year,
          can_report_harassment: true,
          permissions: {
            can_manage: canManageMeetings,
            can_view_harassment_reports: canViewHarassment,
          },
          committee: null,
          members: [],
          meetings: [],
          acts: [],
          cases: [],
          harassment_reports: harassment.rows,
          stats: {
            expected_meetings: 12,
            held_meetings: 0,
            held_ordinary_meetings: 0,
            ordinary_compliance_pct: 0,
            meetings_with_act: 0,
            open_cases: 0,
          },
        };
      }

      const members = await client.query(
        `SELECT m.employee_id, m.party::text, m.seat::text, m.role::text,
                trim(e.first_name || ' ' || COALESCE(e.last_name, '')) AS employee_name,
                e.document_number, COALESCE(pos.name, jp.name) AS position_name
           FROM sst.committee_members m
           JOIN hr.employees e ON e.id = m.employee_id
           LEFT JOIN core.positions pos ON pos.id = e.position_id
           LEFT JOIN hr.job_profiles jp ON jp.id = e.job_profile_id
          WHERE m.committee_id = $1 AND m.is_active = true
          ORDER BY m.party, m.seat, m.role`,
        [committee.id],
      );
      const meetings = await client.query(
        `SELECT m.id, m.act_id, a.act_number, m.meeting_date::text AS meeting_date,
                m.start_time::text AS start_time, m.end_time::text AS end_time,
                m.place, COALESCE(m.meeting_type, 'ordinary') AS meeting_type,
                m.agenda, m.topics, m.conclusions, m.status,
                m.created_at,
                (SELECT count(*)::int FROM sst.committee_meeting_attendees ma
                  WHERE ma.meeting_id = m.id AND ma.attended = true) AS attendees_count,
                (SELECT count(*)::int FROM sst.committee_meeting_attendees ma
                  WHERE ma.meeting_id = m.id) AS invitees_count,
                (SELECT COALESCE(array_agg(ma.employee_id), '{}'::uuid[])
                   FROM sst.committee_meeting_attendees ma
                  WHERE ma.meeting_id = m.id) AS attendee_employee_ids
           FROM sst.committee_meetings m
           LEFT JOIN sst.committee_acts a ON a.id = m.act_id
          WHERE m.committee_id = $1
            AND m.deleted_at IS NULL
            AND EXTRACT(YEAR FROM m.meeting_date) = $2
          ORDER BY m.meeting_date DESC, m.start_time DESC NULLS LAST`,
        [committee.id, year],
      );
      const acts = await client.query(
        `SELECT id, act_number, act_type::text, act_date::text, title, content,
                file_path, file_name, integrity_hash, created_at
           FROM sst.committee_acts
          WHERE committee_id = $1
          ORDER BY act_date DESC, created_at DESC`,
        [committee.id],
      );
      const cases = await client.query(
        `SELECT id, case_code, case_type, description, status,
                opened_at::text AS opened_at, closed_at::text AS closed_at,
                assigned_to, created_at, updated_at
           FROM compliance.convivencia_cases
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY opened_at DESC, created_at DESC`,
        [actor.tenantId],
      );
      const heldMeetings = meetings.rows.filter(
        (meeting) => meeting.status === 'held',
      );
      const heldOrdinaryMeetings = heldMeetings.filter(
        (meeting) => meeting.meeting_type !== 'extraordinary',
      );
      const expectedMeetings = 12;
      const ordinaryCompliancePct = Math.round(
        Math.min(100, (heldOrdinaryMeetings.length / expectedMeetings) * 100),
      );

      return {
        access: true,
        year,
        can_report_harassment: true,
        permissions: {
          can_manage: canManageMeetings,
          can_view_harassment_reports: canViewHarassment,
        },
        committee,
        members: members.rows,
        meetings: meetings.rows,
        acts: acts.rows,
        cases: cases.rows,
        harassment_reports: harassment.rows,
        stats: {
          expected_meetings: expectedMeetings,
          held_meetings: heldMeetings.length,
          held_ordinary_meetings: heldOrdinaryMeetings.length,
          ordinary_compliance_pct: ordinaryCompliancePct,
          meetings_with_act: heldMeetings.filter((meeting) => meeting.act_id)
            .length,
          open_cases: cases.rows.filter((item) => item.status !== 'closed')
            .length,
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createConvivenciaCase(
  pool: Pool,
  actor: ComplianceActor,
  input: ConvivenciaCaseCreateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (!(await canAccessConvivencia(client))) {
        throw new AppError(
          'forbidden',
          'Los casos de convivencia requieren el permiso convivencia.case.read y pertenecer al Comité de Convivencia Laboral o ser líder SST/TH autorizado.',
          403,
        );
      }
      const year = colombiaYear();
      const countResult = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM compliance.convivencia_cases
          WHERE tenant_id = $1 AND case_code LIKE $2`,
        [actor.tenantId, `CCL-${year}-%`],
      );
      let sequence = (countResult.rows[0]?.count ?? 0) + 1;
      let caseCode = `CCL-${year}-${String(sequence).padStart(3, '0')}`;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const exists = await client.query(
          `SELECT 1 FROM compliance.convivencia_cases WHERE tenant_id = $1 AND case_code = $2`,
          [actor.tenantId, caseCode],
        );
        if (exists.rowCount === 0) break;
        sequence += 1;
        caseCode = `CCL-${year}-${String(sequence).padStart(3, '0')}`;
      }
      const committee = await client.query<{ id: string }>(
        `SELECT id FROM sst.committees
          WHERE tenant_id = $1 AND type = 'convivencia'::sst.committee_type
            AND deleted_at IS NULL
            AND (year = $2 OR (period_start <= make_date($2,12,31) AND period_end >= make_date($2,1,1)))
          ORDER BY (year = $2) DESC, period_start DESC LIMIT 1`,
        [actor.tenantId, year],
      );
      const result = await client.query(
        `INSERT INTO compliance.convivencia_cases
           (tenant_id, committee_id, case_code, case_type, description, opened_at, created_by)
         VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7)
         RETURNING id, case_code, case_type, description, status,
                   opened_at::text AS opened_at, closed_at::text AS closed_at,
                   assigned_to, created_at, updated_at`,
        [
          actor.tenantId,
          committee.rows[0]?.id ?? null,
          caseCode,
          input.case_type,
          input.description,
          input.opened_at ?? null,
          actor.userId,
        ],
      );
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateConvivenciaCase(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: ConvivenciaCaseUpdateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (!(await canAccessConvivencia(client))) {
        throw new AppError(
          'forbidden',
          'Los casos de convivencia requieren el permiso convivencia.case.read y pertenecer al Comité de Convivencia Laboral o ser líder SST/TH autorizado.',
          403,
        );
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      const push = (sql: string, value: unknown) => {
        values.push(value);
        fields.push(`${sql} = $${values.length}`);
      };
      if (input.status !== undefined) {
        push('status', input.status);
        push('closed_at', input.status === 'closed' ? new Date().toISOString().slice(0, 10) : null);
      }
      if (input.description !== undefined) push('description', input.description);
      if (input.assigned_to !== undefined) push('assigned_to', input.assigned_to);
      if (fields.length === 0) throw new AppError('bad_request', 'Sin cambios', 400);
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE compliance.convivencia_cases
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${values.length - 1} AND tenant_id = $${values.length}
            AND deleted_at IS NULL
          RETURNING id, case_code, case_type, description, status,
                    opened_at::text AS opened_at, closed_at::text AS closed_at,
                    assigned_to, created_at, updated_at`,
        values,
      );
      if (!result.rows[0]) {
        throw new AppError('not_found', 'Caso de convivencia no encontrado', 404);
      }
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createSexualHarassmentReport(
  pool: Pool,
  actor: ComplianceActor,
  input: SexualHarassmentReportInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const year = colombiaYear();
      const countResult = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM compliance.sexual_harassment_reports
          WHERE tenant_id = $1 AND report_code LIKE $2`,
        [actor.tenantId, `CAS-${year}-%`],
      );
      let sequence = (countResult.rows[0]?.count ?? 0) + 1;
      let reportCode = `CAS-${year}-${String(sequence).padStart(3, '0')}`;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const exists = await client.query(
          `SELECT 1 FROM compliance.sexual_harassment_reports WHERE tenant_id = $1 AND report_code = $2`,
          [actor.tenantId, reportCode],
        );
        if (exists.rowCount === 0) break;
        sequence += 1;
        reportCode = `CAS-${year}-${String(sequence).padStart(3, '0')}`;
      }
      const result = await client.query(
        `INSERT INTO compliance.sexual_harassment_reports
           (tenant_id, report_code, description, contact_preference, created_by)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING id, report_code, status, created_at`,
        [
          actor.tenantId,
          reportCode,
          input.description,
          input.contact_preference?.trim() || null,
          actor.userId,
        ],
      );
      await client.query(
        'SELECT app.compliance_notify_confidential_report($1, $2)',
        [actor.tenantId, result.rows[0].id],
      );
      return {
        report_code: result.rows[0].report_code,
        status: result.rows[0].status,
        created_at: result.rows[0].created_at,
        message:
          'Reporte recibido de forma confidencial. La alta dirección o Talento Humano lo revisará por el canal reservado; no se notificó al Comité de Convivencia Laboral.',
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSexualHarassmentReport(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: SexualHarassmentReportUpdateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (!(await hasPermission(client, 'compliance.close'))) {
        throw new AppError(
          'forbidden',
          'Solo la alta dirección o Talento Humano puede gestionar este canal reservado.',
          403,
        );
      }
      const result = await client.query(
        `UPDATE compliance.sexual_harassment_reports
            SET status = $3, updated_at = now()
          WHERE id = $1 AND tenant_id = $2
          RETURNING id, report_code, status, created_at, updated_at`,
        [id, actor.tenantId, input.status],
      );
      if (!result.rows[0]) {
        throw new AppError('not_found', 'Reporte confidencial no encontrado', 404);
      }
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
