import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CaseArea,
  CaseQuery,
  CommentCaseInput,
  CreateCaseInput,
  TransferCaseInput,
  UpdateCaseInput,
} from './case-schemas.js';

export interface CaseActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId: string | null;
}

interface CaseAccess {
  readAll: boolean;
  manageAll: boolean;
  areas: Set<CaseArea>;
}

interface CaseRow {
  id: string;
  case_number: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  origin_area: CaseArea;
  current_area: CaseArea;
  requester_user_id: string | null;
  requester_employee_id: string | null;
  site_id: string | null;
  area_id: string | null;
  asset_name: string | null;
  asset_tag: string | null;
  photo_path: string | null;
  photo_name: string | null;
  assigned_user_id: string | null;
  resolution: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  requester_name: string | null;
  requester_employee_name: string | null;
  site_name: string | null;
  area_name: string | null;
  activity_count: number;
  last_activity_at: string | null;
}

interface CaseActivityRow {
  id: string;
  kind: string;
  body: string | null;
  from_area: string | null;
  to_area: string | null;
  from_status: string | null;
  to_status: string | null;
  author_user_id: string | null;
  author_name: string | null;
  created_at: string;
}

interface CaseTransferRow {
  id: string;
  from_area: string;
  to_area: string;
  reason: string;
  notes: string | null;
  transferred_by: string | null;
  transferred_by_name: string | null;
  created_at: string;
}

const CASE_SELECT = `
  SELECT c.id, c.case_number, c.title, c.description, c.category, c.priority,
         c.status, c.origin_area, c.current_area, c.requester_user_id,
         c.requester_employee_id, c.site_id, c.area_id, c.asset_name,
         c.asset_tag, c.photo_path, c.photo_name, c.assigned_user_id,
         c.resolution, c.resolved_at::text, c.closed_at::text,
         c.created_at::text, c.updated_at::text,
         coalesce(m.full_name, m.email::text) AS requester_name,
         trim(e.first_name || ' ' || coalesce(e.last_name, ''))
           AS requester_employee_name,
         s.name AS site_name,
         a.name AS area_name,
         (
           SELECT count(*)::int
             FROM sst.case_activities ca
            WHERE ca.case_id = c.id AND ca.tenant_id = c.tenant_id
         ) AS activity_count,
         (
           SELECT max(ca.created_at)::text
             FROM sst.case_activities ca
            WHERE ca.case_id = c.id AND ca.tenant_id = c.tenant_id
         ) AS last_activity_at
    FROM sst.cases c
    LEFT JOIN core.memberships m
      ON m.user_id = c.requester_user_id
     AND m.tenant_id = c.tenant_id
     AND m.deleted_at IS NULL
    LEFT JOIN hr.employees e ON e.id = c.requester_employee_id
    LEFT JOIN core.sites s ON s.id = c.site_id
    LEFT JOIN core.areas a ON a.id = c.area_id
`;

async function loadAccess(client: PoolClient): Promise<CaseAccess> {
  const result = await client.query<{
    read_all: boolean;
    manage_all: boolean;
    area_sst: boolean;
    area_tic: boolean;
    area_mantenimiento: boolean;
    area_activos_fijos: boolean;
    area_compras: boolean;
  }>(
    `SELECT
       app.has_permission('case.read') AS read_all,
       app.has_permission('case.manage') AS manage_all,
       app.has_permission('case.area.sst') AS area_sst,
       app.has_permission('case.area.tic') AS area_tic,
       app.has_permission('case.area.mantenimiento') AS area_mantenimiento,
       app.has_permission('case.area.activos_fijos') AS area_activos_fijos,
       app.has_permission('case.area.compras') AS area_compras`,
  );
  const row = result.rows[0];
  const areas = new Set<CaseArea>();
  if (row?.area_sst) areas.add('sst');
  if (row?.area_tic) areas.add('tic');
  if (row?.area_mantenimiento) areas.add('mantenimiento');
  if (row?.area_activos_fijos) areas.add('activos_fijos');
  if (row?.area_compras) areas.add('compras');
  return {
    readAll: Boolean(row?.read_all) || Boolean(row?.manage_all),
    manageAll: Boolean(row?.manage_all),
    areas,
  };
}

function canManageCase(access: CaseAccess, row: CaseRow): boolean {
  return access.manageAll || access.areas.has(row.current_area);
}

function canReadCase(
  access: CaseAccess,
  actor: CaseActor,
  row: CaseRow,
): boolean {
  return (
    row.requester_user_id === actor.userId ||
    access.readAll ||
    access.areas.has(row.current_area) ||
    access.areas.has(row.origin_area)
  );
}

async function loadCaseRow(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<CaseRow | null> {
  const result = await client.query<CaseRow>(
    `${CASE_SELECT}
      WHERE c.tenant_id = $1 AND c.id = $2 AND c.deleted_at IS NULL`,
    [tenantId, id],
  );
  return result.rows[0] ?? null;
}

async function loadActivities(
  client: PoolClient,
  tenantId: string,
  caseId: string,
): Promise<CaseActivityRow[]> {
  const result = await client.query<CaseActivityRow>(
    `SELECT a.id, a.kind, a.body, a.from_area, a.to_area, a.from_status,
            a.to_status, a.author_user_id, a.created_at::text,
            coalesce(m.full_name, m.email::text) AS author_name
       FROM sst.case_activities a
       LEFT JOIN core.memberships m
         ON m.user_id = a.author_user_id
        AND m.tenant_id = a.tenant_id
        AND m.deleted_at IS NULL
      WHERE a.tenant_id = $1 AND a.case_id = $2
      ORDER BY a.created_at, a.id`,
    [tenantId, caseId],
  );
  return result.rows;
}

async function loadTransfers(
  client: PoolClient,
  tenantId: string,
  caseId: string,
): Promise<CaseTransferRow[]> {
  const result = await client.query<CaseTransferRow>(
    `SELECT t.id, t.from_area, t.to_area, t.reason, t.notes,
            t.transferred_by, t.created_at::text,
            coalesce(m.full_name, m.email::text) AS transferred_by_name
       FROM sst.case_transfers t
       LEFT JOIN core.memberships m
         ON m.user_id = t.transferred_by
        AND m.tenant_id = t.tenant_id
        AND m.deleted_at IS NULL
      WHERE t.tenant_id = $1 AND t.case_id = $2
      ORDER BY t.created_at, t.id`,
    [tenantId, caseId],
  );
  return result.rows;
}

async function buildCaseDetail(
  client: PoolClient,
  actor: CaseActor,
  id: string,
  options?: { allowUnreadable?: boolean },
) {
  const access = await loadAccess(client);
  const row = await loadCaseRow(client, actor.tenantId, id);
  if (!row) {
    throw new AppError('not_found', 'Caso no encontrado', 404);
  }
  if (!options?.allowUnreadable && !canReadCase(access, actor, row)) {
    throw new AppError('forbidden', 'No tienes acceso a este caso', 403);
  }
  const [activities, transfers] = await Promise.all([
    loadActivities(client, actor.tenantId, id),
    loadTransfers(client, actor.tenantId, id),
  ]);
  const canManage = canManageCase(access, row);
  const canTransfer =
    canManage && row.status !== 'closed' && row.status !== 'cancelled';
  return {
    case: row,
    activities,
    transfers,
    permissions: {
      can_manage: canManage,
      can_transfer: canTransfer,
      can_comment: true,
    },
    access: {
      can_manage_all: access.manageAll,
      areas: [...access.areas],
    },
  };
}

async function nextCaseNumber(client: PoolClient): Promise<string> {
  const result = await client.query<{ case_number: string }>(
    `SELECT 'CAS-' || to_char(now(), 'YYYY') || '-' ||
            lpad(nextval('sst.case_number_seq')::text, 4, '0')
              AS case_number`,
  );
  return result.rows[0]!.case_number;
}

async function assertSite(
  client: PoolClient,
  tenantId: string,
  siteId: string | null | undefined,
): Promise<string | null> {
  if (!siteId) return null;
  const result = await client.query<{ id: string }>(
    `SELECT id FROM core.sites
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [siteId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'La sede no existe', 400);
  }
  return siteId;
}

async function assertArea(
  client: PoolClient,
  tenantId: string,
  areaId: string | null | undefined,
): Promise<string | null> {
  if (!areaId) return null;
  const result = await client.query<{ id: string }>(
    `SELECT id FROM core.areas
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [areaId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El área organizacional no existe', 400);
  }
  return areaId;
}

async function employeeSiteId(
  client: PoolClient,
  tenantId: string,
  employeeId: string | null,
): Promise<string | null> {
  if (!employeeId) return null;
  const result = await client.query<{ site_id: string }>(
    `SELECT site_id FROM hr.employees
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  return result.rows[0]?.site_id ?? null;
}

async function insertActivity(
  client: PoolClient,
  actor: CaseActor,
  input: {
    caseId: string;
    kind: 'creation' | 'comment' | 'transfer' | 'status' | 'resolution' | 'assignment';
    body?: string | null;
    fromArea?: string | null;
    toArea?: string | null;
    fromStatus?: string | null;
    toStatus?: string | null;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO sst.case_activities
       (tenant_id, case_id, kind, body, from_area, to_area, from_status,
        to_status, author_user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      actor.tenantId,
      input.caseId,
      input.kind,
      input.body ?? null,
      input.fromArea ?? null,
      input.toArea ?? null,
      input.fromStatus ?? null,
      input.toStatus ?? null,
      actor.userId,
    ],
  );
}

async function notifyAreaUsers(
  client: PoolClient,
  actor: CaseActor,
  input: {
    caseId: string;
    area: CaseArea;
    kind: string;
    title: string;
    message: string;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type,
        entity_id)
     SELECT DISTINCT $1::uuid, m.user_id, $2::text, $3::text, $4::text,
                     'sst_case', $5::uuid
       FROM core.memberships m
       JOIN core.membership_roles mr
         ON mr.membership_id = m.id AND mr.tenant_id = m.tenant_id
       JOIN core.role_permissions rp ON rp.role_id = mr.role_id
      WHERE m.tenant_id = $1::uuid
        AND m.status = 'active'
        AND m.deleted_at IS NULL
        AND rp.permission_code IN ('case.manage', $6::text)
        AND m.user_id <> $7::uuid`,
    [
      actor.tenantId,
      input.kind,
      input.title,
      input.message,
      input.caseId,
      `case.area.${input.area}`,
      actor.userId,
    ],
  );
}

async function notifyRequester(
  client: PoolClient,
  actor: CaseActor,
  row: CaseRow,
  input: { kind: string; title: string; message: string },
): Promise<void> {
  if (!row.requester_user_id || row.requester_user_id === actor.userId) return;
  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type,
        entity_id)
     VALUES ($1::uuid,$2::uuid,$3::text,$4::text,$5::text,'sst_case',$6::uuid)`,
    [
      actor.tenantId,
      row.requester_user_id,
      input.kind,
      input.title,
      input.message,
      row.id,
    ],
  );
}

export async function listCases(
  pool: Pool,
  actor: CaseActor,
  query: CaseQuery,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const access = await loadAccess(client);
      const params: unknown[] = [actor.tenantId];
      const where = ['c.tenant_id = $1', 'c.deleted_at IS NULL'];

      if (query.mine || !access.readAll) {
        params.push(actor.userId);
        where.push(`c.requester_user_id = $${params.length}`);
      }
      if (query.area) {
        params.push(query.area);
        where.push(`c.current_area = $${params.length}`);
      }
      if (query.origin_area) {
        params.push(query.origin_area);
        where.push(`c.origin_area = $${params.length}`);
      }
      if (query.status) {
        params.push(query.status);
        where.push(`c.status = $${params.length}`);
      }
      if (query.priority) {
        params.push(query.priority);
        where.push(`c.priority = $${params.length}`);
      }
      if (query.site_id) {
        params.push(query.site_id);
        where.push(`c.site_id = $${params.length}`);
      }
      if (query.year) {
        params.push(query.year);
        where.push(`extract(year from c.created_at) = $${params.length}`);
      }
      if (query.month) {
        params.push(query.month);
        where.push(`to_char(c.created_at, 'YYYY-MM') = $${params.length}`);
      }
      if (query.search) {
        params.push(`%${query.search}%`);
        where.push(
          `(c.case_number ILIKE $${params.length}
            OR c.title ILIKE $${params.length}
            OR c.description ILIKE $${params.length}
            OR coalesce(c.asset_name, '') ILIKE $${params.length})`,
        );
      }

      const result = await client.query<CaseRow>(
        `${CASE_SELECT}
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE c.status
              WHEN 'open' THEN 0
              WHEN 'in_progress' THEN 1
              WHEN 'waiting' THEN 2
              WHEN 'resolved' THEN 3
              WHEN 'closed' THEN 4
              ELSE 5
            END,
            CASE c.priority
              WHEN 'critical' THEN 0
              WHEN 'high' THEN 1
              WHEN 'medium' THEN 2
              ELSE 3
            END,
            c.updated_at DESC
          LIMIT 300`,
        params,
      );
      return {
        items: result.rows,
        total: result.rows.length,
        permissions: {
          can_manage_all: access.manageAll,
          can_read_all: access.readAll,
          areas: [...access.areas],
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getCase(
  pool: Pool,
  actor: CaseActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      return buildCaseDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCase(
  pool: Pool,
  actor: CaseActor,
  input: CreateCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const access = await loadAccess(client);
      const employeeSite = await employeeSiteId(
        client,
        actor.tenantId,
        actor.employeeId,
      );
      const siteId =
        (await assertSite(client, actor.tenantId, input.site_id)) ??
        employeeSite;
      const areaId = await assertArea(
        client,
        actor.tenantId,
        input.area_id,
      );
      const caseNumber = await nextCaseNumber(client);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.cases
           (tenant_id, case_number, title, description, category, priority,
            status, origin_area, current_area, requester_user_id,
            requester_employee_id, site_id, area_id, asset_name, asset_tag,
            photo_path, photo_name)
         VALUES ($1,$2,$3,$4,$5,$6,'open',$7,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING id`,
        [
          actor.tenantId,
          caseNumber,
          input.title,
          input.description,
          input.category,
          input.priority,
          input.current_area,
          actor.userId,
          actor.employeeId,
          siteId,
          areaId,
          input.asset_name ?? null,
          input.asset_tag ?? null,
          input.photo_path ?? null,
          input.photo_name ?? null,
        ],
      );
      const caseId = result.rows[0]!.id;
      await insertActivity(client, actor, {
        caseId,
        kind: 'creation',
        body: `Caso creado y asignado al área ${input.current_area}.`,
        toArea: input.current_area,
      });
      await notifyAreaUsers(client, actor, {
        caseId,
        area: input.current_area,
        kind: 'sst_case.created',
        title: `Nuevo caso ${caseNumber}`,
        message: input.title,
      });
      const detail = await buildCaseDetail(client, actor, caseId);
      return {
        ...detail,
        access: {
          can_manage_all: access.manageAll,
          areas: [...access.areas],
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCase(
  pool: Pool,
  actor: CaseActor,
  id: string,
  input: UpdateCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const access = await loadAccess(client);
      const row = await loadCaseRow(client, actor.tenantId, id);
      if (!row) {
        throw new AppError('not_found', 'Caso no encontrado', 404);
      }
      if (!canManageCase(access, row)) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para gestionar este caso',
          403,
        );
      }
      if (
        input.current_area !== undefined &&
        input.current_area !== row.current_area
      ) {
        throw new AppError(
          'bad_request',
          'Para cambiar de área usa la remisión del caso y registra el motivo.',
          400,
        );
      }
      const nextStatus = input.status ?? row.status;
      const nextResolution =
        input.resolution !== undefined ? input.resolution : row.resolution;
      if (
        (nextStatus === 'resolved' || nextStatus === 'closed') &&
        (!nextResolution || !nextResolution.trim())
      ) {
        throw new AppError(
          'bad_request',
          'Registra la solución antes de marcar el caso como resuelto o cerrado.',
          400,
        );
      }

      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const add = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };

      if (input.title !== undefined) add('title', input.title);
      if (input.description !== undefined) add('description', input.description);
      if (input.category !== undefined) add('category', input.category);
      if (input.priority !== undefined) add('priority', input.priority);
      if (input.status !== undefined) add('status', input.status);
      if (input.site_id !== undefined) {
        add('site_id', await assertSite(client, actor.tenantId, input.site_id));
      }
      if (input.area_id !== undefined) {
        add('area_id', await assertArea(client, actor.tenantId, input.area_id));
      }
      if (input.asset_name !== undefined) add('asset_name', input.asset_name);
      if (input.asset_tag !== undefined) add('asset_tag', input.asset_tag);
      if (input.photo_path !== undefined) add('photo_path', input.photo_path);
      if (input.photo_name !== undefined) add('photo_name', input.photo_name);
      if (input.assigned_user_id !== undefined) {
        add('assigned_user_id', input.assigned_user_id);
      }
      if (input.resolution !== undefined) add('resolution', input.resolution);

      if (input.status !== undefined) {
        if (input.status === 'resolved') {
          fields.push('resolved_at = now()');
          fields.push('closed_at = NULL');
        } else if (input.status === 'closed') {
          fields.push('resolved_at = coalesce(resolved_at, now())');
          fields.push('closed_at = now()');
        } else {
          fields.push('resolved_at = NULL');
          fields.push('closed_at = NULL');
        }
      }

      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }

      values.push(id, actor.tenantId);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.cases
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index}
            AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Caso no encontrado', 404);
      }

      if (input.status !== undefined && input.status !== row.status) {
        await insertActivity(client, actor, {
          caseId: id,
          kind: 'status',
          body: `Estado actualizado de ${row.status} a ${input.status}.`,
          fromStatus: row.status,
          toStatus: input.status,
        });
        await notifyRequester(client, actor, row, {
          kind: 'sst_case.status',
          title: `Actualización del caso ${row.case_number}`,
          message: `El caso cambió de ${row.status} a ${input.status}.`,
        });
      }
      if (
        input.resolution !== undefined &&
        input.resolution !== row.resolution
      ) {
        await insertActivity(client, actor, {
          caseId: id,
          kind: 'resolution',
          body: input.resolution ?? null,
        });
      }
      if (
        input.priority !== undefined &&
        input.priority !== row.priority
      ) {
        await insertActivity(client, actor, {
          caseId: id,
          kind: 'status',
          body: `Prioridad actualizada de ${row.priority} a ${input.priority}.`,
        });
      }

      return buildCaseDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function transferCase(
  pool: Pool,
  actor: CaseActor,
  id: string,
  input: TransferCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const access = await loadAccess(client);
      const row = await loadCaseRow(client, actor.tenantId, id);
      if (!row) {
        throw new AppError('not_found', 'Caso no encontrado', 404);
      }
      if (!canManageCase(access, row)) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para remitir este caso',
          403,
        );
      }
      if (row.status === 'closed' || row.status === 'cancelled') {
        throw new AppError(
          'bad_request',
          'No se puede remitir un caso cerrado o cancelado.',
          400,
        );
      }
      if (row.current_area === input.to_area) {
        throw new AppError(
          'bad_request',
          'El caso ya está en el área de destino.',
          400,
        );
      }

      await client.query(
        `INSERT INTO sst.case_transfers
           (tenant_id, case_id, from_area, to_area, reason, notes,
            transferred_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          actor.tenantId,
          id,
          row.current_area,
          input.to_area,
          input.reason,
          input.notes ?? null,
          actor.userId,
        ],
      );

      await notifyAreaUsers(client, actor, {
        caseId: id,
        area: input.to_area,
        kind: 'sst_case.transferred',
        title: `Caso remitido: ${row.case_number}`,
        message: `${row.title} · ${input.reason}`,
      });

      await insertActivity(client, actor, {
        caseId: id,
        kind: 'transfer',
        body: input.notes
          ? `${input.reason} ${input.notes}`
          : input.reason,
        fromArea: row.current_area,
        toArea: input.to_area,
      });

      await notifyRequester(client, actor, row, {
        kind: 'sst_case.transferred',
        title: `Tu caso ${row.case_number} fue remitido`,
        message: `El caso pasó del área ${row.current_area} a ${input.to_area}.`,
      });

      await client.query(
        `UPDATE sst.cases
            SET current_area = $3,
                status = 'open',
                resolution = NULL,
                resolved_at = NULL,
                closed_at = NULL,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId, input.to_area],
      );

      return buildCaseDetail(client, actor, id, { allowUnreadable: true });
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function commentCase(
  pool: Pool,
  actor: CaseActor,
  id: string,
  input: CommentCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const access = await loadAccess(client);
      const row = await loadCaseRow(client, actor.tenantId, id);
      if (!row) {
        throw new AppError('not_found', 'Caso no encontrado', 404);
      }
      if (!canReadCase(access, actor, row)) {
        throw new AppError('forbidden', 'No tienes acceso a este caso', 403);
      }
      await insertActivity(client, actor, {
        caseId: id,
        kind: 'comment',
        body: input.body,
      });
      if (row.requester_user_id === actor.userId) {
        await notifyAreaUsers(client, actor, {
          caseId: id,
          area: row.current_area,
          kind: 'sst_case.comment',
          title: `Nuevo comentario en ${row.case_number}`,
          message: input.body,
        });
      } else {
        await notifyRequester(client, actor, row, {
          kind: 'sst_case.comment',
          title: `Nuevo comentario en tu caso ${row.case_number}`,
          message: input.body,
        });
      }
      return buildCaseDetail(client, actor, id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
