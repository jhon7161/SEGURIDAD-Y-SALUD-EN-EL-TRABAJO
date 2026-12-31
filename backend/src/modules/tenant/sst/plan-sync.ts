import type { PoolClient } from 'pg';
import { activitySourceOf } from './activity-source.js';
import { syncCycleActivities } from './activity-service.js';

export type SyncActivityStatus = 'planned' | 'executed' | 'cancelled';

export interface SyncActivity {
  id: string;
  status: SyncActivityStatus;
  progress?: number;
  source?: string;
  source_ref?: string;
  evidence_path?: string | null;
  evidence_name?: string | null;
  cancel_reason?: string;
  cancelled_at?: string;
  cancel_source?: 'user' | 'origin';
  execution_review?: unknown;
  reevaluation?: unknown;
}

export interface SyncDesign {
  plan: SyncActivity[];
  training: SyncActivity[];
}

interface CycleRow {
  year: number;
  status: string;
  design: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function nowIso() {
  return new Date().toISOString();
}

function isoOf(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value).slice(0, 40) : date.toISOString();
}

function normalizeDesignShape(raw: unknown): SyncDesign {
  const record = isRecord(raw) ? raw : {};
  const list = (value: unknown): SyncActivity[] =>
    Array.isArray(value)
      ? value.flatMap((item) => {
          if (!isRecord(item) || typeof item.id !== 'string') return [];
          const status: SyncActivityStatus =
            item.status === 'executed'
              ? 'executed'
              : item.status === 'cancelled'
                ? 'cancelled'
                : 'planned';
          return [{ ...item, status } as SyncActivity];
        })
      : [];
  return {
    ...record,
    plan: list(record.plan),
    training: list(record.training),
  } as SyncDesign;
}

export { activitySourceOf } from './activity-source.js';

function withoutCancel<
  T extends {
    cancel_reason?: string;
    cancelled_at?: string;
    cancel_source?: 'user' | 'origin';
  },
>(item: T): T {
  const { cancel_reason: _reason, cancelled_at: _at, cancel_source: _source, ...rest } =
    item;
  return rest as T;
}

function clearExecution<T extends { execution_review?: unknown; reevaluation?: unknown }>(
  item: T,
): T {
  const { execution_review: _execution, reevaluation: _reevaluation, ...rest } =
    item;
  return rest as T;
}

// El cierre congela el diseño también para las actualizaciones indirectas desde otros módulos.
const editableCycleSql = "status IN ('draft', 'active')";

async function loadCycles(
  client: PoolClient,
  tenantId: string,
  year?: number,
): Promise<Array<{ year: number; status: string; design: SyncDesign }>> {
  const params: unknown[] = [tenantId];
  let filter = `tenant_id = $1 AND ${editableCycleSql}`;
  if (year !== undefined) {
    params.push(year);
    filter += ' AND year = $2';
  }
  const { rows } = await client.query<CycleRow>(
    `SELECT year, status, design
       FROM sst.cycles
      WHERE ${filter}
      ORDER BY year
      FOR UPDATE`,
    params,
  );
  return rows.map((row) => ({
    year: row.year,
    status: row.status,
    design: normalizeDesignShape(row.design),
  }));
}

async function writeCycle(
  client: PoolClient,
  tenantId: string,
  year: number,
  design: SyncDesign,
  userId?: string | null,
) {
  const result = await client.query<{ id: string }>(
    `UPDATE sst.cycles
        SET design = $3::jsonb,
            updated_by = COALESCE($4::uuid, updated_by),
            updated_at = now()
      WHERE tenant_id = $1 AND year = $2 AND ${editableCycleSql}
      RETURNING id`,
    [tenantId, year, JSON.stringify(design), userId ?? null],
  );
  const cycleId = result.rows[0]?.id;
  if (cycleId) {
    await syncCycleActivities(
      client,
      tenantId,
      cycleId,
      year,
      design as unknown as { plan?: unknown; training?: unknown },
      userId,
    );
  }
}

function planLink(
  kind: 'plan' | 'training',
  item: SyncActivity,
  year: number,
  userId?: string | null,
) {
  return {
    kind,
    item_id: item.id,
    year,
    status: item.status,
    ...(item.evidence_path
      ? {
          evidence_path: item.evidence_path,
          evidence_name: item.evidence_name ?? null,
        }
      : {}),
    ...(item.status === 'cancelled'
      ? {
          cancel_reason: item.cancel_reason ?? null,
          cancelled_at: item.cancelled_at ?? null,
          cancel_source: item.cancel_source ?? null,
        }
      : {}),
    updated_at: nowIso(),
    ...(userId ? { updated_by: userId } : {}),
  };
}

async function writePlanLink(
  client: PoolClient,
  tenantId: string,
  recordId: string,
  link: Record<string, unknown>,
  recordType: 'inspection' | 'atel',
) {
  if (recordType === 'inspection') {
    await client.query(
      `UPDATE sst.management_records
          SET metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
                'plan_links',
                coalesce(metadata->'plan_links', '{}'::jsonb) ||
                  jsonb_build_object($3::text, $4::jsonb)
              ),
              updated_at = now()
        WHERE tenant_id = $1 AND id = $2::uuid
          AND record_type = 'mejora' AND deleted_at IS NULL
          AND metadata->>'source' = 'area_inspection'`,
      [tenantId, recordId, String(link.item_id), JSON.stringify(link)],
    );
  } else {
    await client.query(
      `UPDATE sst.management_records
          SET metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
                'plan_links',
                coalesce(metadata->'plan_links', '{}'::jsonb) ||
                  jsonb_build_object($3::text, $4::jsonb)
              ),
              updated_at = now()
        WHERE tenant_id = $1 AND id = $2::uuid
          AND record_type = 'atel' AND deleted_at IS NULL`,
      [tenantId, recordId, String(link.item_id), JSON.stringify(link)],
    );
  }
}

/**
 * Plan/capacitación -> origen.
 * Sincroniza estado, evidencia, cancelación y reactivación con los registros
 * que tienen estado propio (inspección, AT/EL y controles de riesgo). Para los
 * orígenes calculados (amenazas, SVE, boletín, guías, matriz legal) el estado
 * queda en el propio plan y las propuestas lo consultan antes de reofrecerlo.
 */
export async function pushActivityToOrigin(
  client: PoolClient,
  tenantId: string,
  year: number,
  kind: 'plan' | 'training',
  item: SyncActivity,
  before: SyncActivity | null | undefined,
  userId?: string | null,
) {
  const source = activitySourceOf(item);
  if (!source) return;
  const isNew = !before;
  const statusChanged = (before?.status ?? 'planned') !== item.status;
  const evidenceChanged =
    (before?.evidence_path ?? null) !== (item.evidence_path ?? null) ||
    (before?.evidence_name ?? null) !== (item.evidence_name ?? null);
  const cancelChanged =
    before?.cancel_reason !== item.cancel_reason ||
    before?.cancel_source !== item.cancel_source;
  if (!isNew && !statusChanged && !evidenceChanged && !cancelChanged) return;

  const link = planLink(kind, item, year, userId);
  const executed = item.status === 'executed';

  if (source.source === 'inspection' && isUuid(source.source_ref)) {
    await client.query(
      `UPDATE sst.management_records
          SET status = CASE
                WHEN $3::boolean AND status NOT IN ('verified', 'cancelled')
                  THEN 'completed'
                ELSE status
              END,
              progress = CASE
                WHEN $3::boolean AND status <> 'cancelled' THEN GREATEST(progress, 100)
                ELSE progress
              END,
              evidence_path = CASE
                WHEN $4::boolean AND status NOT IN ('verified', 'cancelled')
                  AND (evidence_path IS NULL OR evidence_path = $9::text)
                  THEN $5::text
                ELSE evidence_path
              END,
              evidence_name = CASE
                WHEN $4::boolean AND status NOT IN ('verified', 'cancelled')
                  AND (evidence_path IS NULL OR evidence_path = $9::text)
                  THEN $6::text
                ELSE evidence_name
              END,
              metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
                'plan_links',
                coalesce(metadata->'plan_links', '{}'::jsonb) ||
                  jsonb_build_object($7::text, $8::jsonb)
              ),
              updated_at = now()
        WHERE tenant_id = $1 AND id = $2::uuid
          AND record_type = 'mejora' AND deleted_at IS NULL
          AND metadata->>'source' = 'area_inspection'`,
      [
        tenantId,
        source.source_ref,
        executed,
        evidenceChanged,
        item.evidence_path ?? null,
        item.evidence_name ?? null,
        item.id,
        JSON.stringify(link),
        before?.evidence_path ?? null,
      ],
    );
    return;
  }

  if (source.source === 'atel' && isUuid(source.source_ref)) {
    await writePlanLink(client, tenantId, source.source_ref, link, 'atel');
    return;
  }

  if (source.source === 'control' && isUuid(source.source_ref)) {
    if (!executed && !evidenceChanged) return;
    await client.query(
      `UPDATE sst.risk_controls
          SET status = CASE
                WHEN $3::boolean AND status = 'pendiente' THEN 'en_ejecucion'
                ELSE status
              END,
              evidence_path = CASE
                WHEN $4::boolean AND (evidence_path IS NULL OR evidence_path = $5::text)
                  THEN $6::text
                ELSE evidence_path
              END,
              updated_at = now()
        WHERE tenant_id = $1 AND id = $2::uuid`,
      [
        tenantId,
        source.source_ref,
        executed,
        evidenceChanged,
        before?.evidence_path ?? null,
        item.evidence_path ?? null,
      ],
    );
  }
}

async function notifyActivityRemoved(
  client: PoolClient,
  tenantId: string,
  year: number,
  kind: 'plan' | 'training',
  item: SyncActivity,
  userId?: string | null,
) {
  const source = activitySourceOf(item);
  if (!source || !isUuid(source.source_ref)) return;
  if (source.source !== 'inspection' && source.source !== 'atel') return;
  const link = {
    kind,
    item_id: item.id,
    year,
    status: 'removed',
    removed_at: nowIso(),
    ...(userId ? { updated_by: userId } : {}),
  };
  await writePlanLink(client, tenantId, source.source_ref, link, source.source);
}

export async function syncPlanToOrigins(
  client: PoolClient,
  tenantId: string,
  year: number,
  beforeDesign: SyncDesign,
  afterDesign: SyncDesign,
  userId?: string | null,
) {
  for (const kind of ['plan', 'training'] as const) {
    const previous = new Map(
      beforeDesign[kind].map((item) => [item.id, item] as const),
    );
    const nextIds = new Set(afterDesign[kind].map((item) => item.id));
    for (const item of afterDesign[kind]) {
      await pushActivityToOrigin(
        client,
        tenantId,
        year,
        kind,
        item,
        previous.get(item.id) ?? null,
        userId,
      );
    }
    for (const item of beforeDesign[kind]) {
      if (!nextIds.has(item.id)) {
        await notifyActivityRemoved(client, tenantId, year, kind, item, userId);
      }
    }
  }
}

interface ManagementRecordRow {
  id: string;
  record_type: string;
  status: string;
  deleted_at: unknown;
  evidence_path: string | null;
  evidence_name: string | null;
  due_date: string | null;
  metadata: Record<string, unknown> | null;
  updated_at: unknown;
}

function applyOriginState(
  item: SyncActivity,
  desired: 'cancel' | 'execute' | 'restore',
  cancelReason: string,
  evidence?: { path: string; name: string | null } | null,
): SyncActivity {
  if (desired === 'cancel') {
    if (item.status === 'cancelled' && item.cancel_source === 'origin') {
      return item;
    }
    return {
      ...clearExecution(item),
      status: 'cancelled',
      cancel_reason: cancelReason,
      cancelled_at: nowIso(),
      cancel_source: 'origin',
    };
  }
  if (desired === 'execute') {
    if (item.status === 'cancelled' && item.cancel_source !== 'origin') {
      return item;
    }
    let next = item;
    if (next.status !== 'executed') {
      next = {
        ...withoutCancel(next),
        status: 'executed',
        progress: 100,
      };
    }
    if (evidence?.path && !next.evidence_path) {
      next = {
        ...next,
        evidence_path: evidence.path,
        evidence_name: evidence.name ?? null,
      };
    }
    return next;
  }
  if (item.status === 'cancelled' && item.cancel_source === 'origin') {
    return {
      ...withoutCancel(item),
      status: 'planned',
      progress: 0,
    };
  }
  return item;
}

async function syncExecutionReviewRecord(
  client: PoolClient,
  tenantId: string,
  record: ManagementRecordRow,
  userId?: string | null,
) {
  const meta = isRecord(record.metadata) ? record.metadata : {};
  const year = Number(meta.cycle_year);
  const kind =
    meta.plan_kind === 'training'
      ? 'training'
      : meta.plan_kind === 'plan'
        ? 'plan'
        : null;
  const itemId = typeof meta.item_id === 'string' ? meta.item_id : '';
  if (!Number.isInteger(year) || !kind || !itemId) return;
  const result = await client.query<CycleRow>(
    `SELECT year, status, design FROM sst.cycles
      WHERE tenant_id = $1 AND year = $2 AND ${editableCycleSql} FOR UPDATE`,
    [tenantId, year],
  );
  const row = result.rows[0];
  if (!row) return;
  const design = normalizeDesignShape(row.design);
  const list = design[kind];
  const index = list.findIndex((item) => item.id === itemId);
  if (index < 0) return;
  const before = list[index]!;
  let updated: SyncActivity;
  if (record.deleted_at) {
    if (!('reevaluation' in before)) return;
    const { reevaluation: _removed, ...rest } = before;
    updated = rest as SyncActivity;
  } else {
    const snapshot: Record<string, unknown> = {
      action_id: record.id,
      status: record.status,
      ...(typeof meta.effectiveness === 'string' && meta.effectiveness.trim()
        ? { effectiveness: meta.effectiveness.trim().slice(0, 120) }
        : {}),
      ...(typeof meta.follow_up === 'string' && meta.follow_up.trim()
        ? { follow_up: meta.follow_up.trim().slice(0, 600) }
        : {}),
      ...(record.evidence_path
        ? {
            evidence_path: record.evidence_path,
            ...(record.evidence_name
              ? { evidence_name: record.evidence_name }
              : {}),
          }
        : {}),
      ...(record.due_date ? { due_date: record.due_date } : {}),
      ...(typeof meta.responsible === 'string' && meta.responsible.trim()
        ? { responsible: meta.responsible.trim().slice(0, 200) }
        : {}),
      ...(isoOf(record.updated_at) ? { updated_at: isoOf(record.updated_at) } : {}),
    };
    const item: SyncActivity = { ...before, reevaluation: snapshot };
    const closed = ['completed', 'verified'].includes(record.status);
    if (closed && record.evidence_path && !item.evidence_path) {
      item.evidence_path = record.evidence_path;
      item.evidence_name = record.evidence_name ?? null;
    }
    updated = item;
  }
  list[index] = updated;
  await writeCycle(client, tenantId, year, design, userId);
  await pushActivityToOrigin(
    client,
    tenantId,
    year,
    kind,
    updated,
    before,
    userId,
  );
}

/**
 * Origen -> plan/capacitación.
 * Se invoca al crear, actualizar o eliminar registros de gestión: mantiene el
 * estado, la evidencia y el cierre de reevaluaciones reflejados en el ciclo.
 */
export async function syncManagementRecordToPlan(
  client: PoolClient,
  tenantId: string,
  recordId: string,
  userId?: string | null,
) {
  const result = await client.query<ManagementRecordRow>(
    `SELECT id, record_type, status, deleted_at, evidence_path, evidence_name,
            due_date::text AS due_date, metadata, updated_at
       FROM sst.management_records
      WHERE tenant_id = $1 AND id = $2::uuid`,
    [tenantId, recordId],
  );
  const record = result.rows[0];
  if (!record) return;
  const meta = isRecord(record.metadata) ? record.metadata : {};
  if (meta.source === 'execution_review') {
    await syncExecutionReviewRecord(client, tenantId, record, userId);
    return;
  }
  const isInspection =
    record.record_type === 'mejora' && meta.source === 'area_inspection';
  const isAtel = record.record_type === 'atel';
  if (!isInspection && !isAtel) return;
  const deleted = Boolean(record.deleted_at);
  const cycles = await loadCycles(client, tenantId);
  if (!cycles.length) return;

  for (const cycle of cycles) {
    let changed = false;
    for (const kind of ['plan', 'training'] as const) {
      const list = cycle.design[kind];
      for (let index = 0; index < list.length; index += 1) {
        const item = list[index]!;
        const source = activitySourceOf(item);
        if (!source || source.source_ref !== record.id) continue;
        if (source.source !== (isInspection ? 'inspection' : 'atel')) continue;
        let desired: 'cancel' | 'execute' | 'restore';
        let reason: string;
        if (isInspection) {
          if (deleted) {
            desired = 'cancel';
            reason = 'Acción de inspección eliminada en el origen.';
          } else if (record.status === 'cancelled') {
            desired = 'cancel';
            reason = 'Acción de inspección cancelada en el origen.';
          } else if (
            record.status === 'completed' ||
            record.status === 'verified'
          ) {
            desired = 'execute';
            reason = '';
          } else {
            desired = 'restore';
            reason = '';
          }
        } else if (deleted) {
          desired = 'cancel';
          reason = 'Evento AT/EL eliminado en el origen.';
        } else if (record.status === 'cancelled') {
          desired = 'cancel';
          reason = 'Evento AT/EL cancelado en el origen.';
        } else {
          desired = 'restore';
          reason = '';
        }
        const evidence =
          isInspection && record.evidence_path
            ? { path: record.evidence_path, name: record.evidence_name }
            : null;
        const updated = applyOriginState(item, desired, reason, evidence);
        if (updated === item) continue;
        list[index] = updated;
        changed = true;
        await pushActivityToOrigin(
          client,
          tenantId,
          cycle.year,
          kind,
          updated,
          item,
          userId,
        );
      }
    }
    if (changed) {
      await writeCycle(client, tenantId, cycle.year, cycle.design, userId);
    }
  }
}

/**
 * Matriz legal -> plan: cuando un requisito se excluye o deroga, la actividad
 * vinculada se cancela con motivo de origen; si vuelve a aplicar, se reactiva.
 */
export async function syncAnnualReviewToPlan(
  client: PoolClient,
  tenantId: string,
  year: number,
  entryId: string,
  kind: string,
  payload: Record<string, unknown>,
  userId?: string | null,
) {
  if (kind !== 'legal') return;
  const cycles = await loadCycles(client, tenantId, year);
  if (!cycles.length) return;
  const excluded =
    payload.scope === 'excluded' || payload.change === 'repealed';
  const cancelReason =
    payload.scope === 'excluded'
      ? 'Requisito legal excluido en la matriz legal.'
      : 'Requisito legal derogado en la matriz legal.';
  for (const cycle of cycles) {
    let changed = false;
    const list = cycle.design.plan;
    for (let index = 0; index < list.length; index += 1) {
      const item = list[index]!;
      const source = activitySourceOf(item);
      const matches =
        item.id === `legal-${entryId}` ||
        (source?.source === 'legal' && source.source_ref === entryId);
      if (!matches) continue;
      let updated = item;
      if (excluded) {
        if (item.status !== 'cancelled' || item.cancel_source !== 'origin') {
          updated = {
            ...clearExecution(item),
            status: 'cancelled',
            cancel_reason: cancelReason,
            cancelled_at: nowIso(),
            cancel_source: 'origin',
          };
        }
      } else if (item.status === 'cancelled' && item.cancel_source === 'origin') {
        updated = {
          ...withoutCancel(item),
          status: 'planned',
          progress: 0,
        };
      }
      if (updated === item) continue;
      list[index] = updated;
      changed = true;
    }
    if (changed) {
      await writeCycle(client, tenantId, year, cycle.design, userId);
    }
  }
}

/**
 * Control de riesgo -> plan: estado verificado/cerrado y evidencia del control
 * se reflejan en las actividades vinculadas de la vigencia abierta.
 */
export async function syncControlToPlan(
  client: PoolClient,
  tenantId: string,
  control: {
    id: string;
    status: string;
    evidence_path?: string | null;
  },
  userId?: string | null,
) {
  const verified = ['verificado', 'cerrado'].includes(control.status);
  if (!verified && !control.evidence_path) return;
  if (!isUuid(control.id)) return;
  const cycles = await loadCycles(client, tenantId);
  for (const cycle of cycles) {
    let changed = false;
    for (const kind of ['plan', 'training'] as const) {
      const list = cycle.design[kind];
      for (let index = 0; index < list.length; index += 1) {
        const item = list[index]!;
        const source = activitySourceOf(item);
        if (source?.source !== 'control' || source.source_ref !== control.id) {
          continue;
        }
        if (item.status === 'cancelled') continue;
        let updated = item;
        if (verified && updated.status === 'planned') {
          updated = { ...updated, status: 'executed', progress: 100 };
        }
        if (control.evidence_path && !updated.evidence_path) {
          updated = {
            ...updated,
            evidence_path: control.evidence_path,
            evidence_name: null,
          };
        }
        if (updated === item) continue;
        list[index] = updated;
        changed = true;
      }
    }
    if (changed) {
      await writeCycle(client, tenantId, cycle.year, cycle.design, userId);
    }
  }
}
