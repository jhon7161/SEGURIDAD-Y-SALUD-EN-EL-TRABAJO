import { assertEvaluationReady } from './planning-proof.js';
import { colombiaToday } from '../../../lib/dates.js';
import { evidenceBlockSql, evidenceYearSql } from './evidence-policy.js';
import { SHARED_STANDARD_CODES } from "./standard-scope.js";
import { isDeepStrictEqual } from "node:util";
import type { Pool, PoolClient } from "pg";
import { setTenantContext, withTransaction } from "../../../lib/db.js";
import { AppError } from "../../../lib/errors.js";
import { mapPostgresError } from "../../../lib/pg-errors.js";
import { loadAutoEvidence, type AutoResult } from "./auto-evidence.js";
import { loadStandardAudits } from "./audit-service.js";
import { loadHighRiskWorkers } from "./high-risk-service.js";
import {
  loadResourceBudgetSources,
  prepareResourceBudget,
  resourceBudgetPayload,
  resourceBudgetView,
} from "./resource-budget.js";
import {
  STANDARD_BY_CODE,
  type StandardFieldDefinition,
} from "./standard-definitions.generated.js";
import {
  assertStandardEditable,
  isCycleLocked,
  resolveSstYear,
} from "./year.js";
import { assertRecordContent, hasRecordData } from "./workspace-completion.js";
import { resolveResponsibilityIdentity } from "./responsibility-identity.js";
import type {
  OverrideStandardInput,
  SaveStandardRecordInput,
} from "./workspace-schemas.js";

export interface WorkspaceActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

type WorkspaceStatus =
  "pending" | "compliant" | "partial" | "non_compliant" | "not_applicable";

interface StandardRow {
  id: string;
  code: string;
  title: string;
  description: string;
  group_name: string | null;
  cycle: string;
  weight: number;
  verification_criteria: string | null;
  evidence_kind: string | null;
  auto_rule: string | null;
  module_hint: string | null;
  action_path: string | null;
  action_label: string | null;
  sort_order: number;
  component_key: string;
  workspace_type: string;
  module_path: string;
  required_fields: string[];
  field_schema: StandardFieldDefinition[];
  phase: number;
}

interface RecordRow {
  id: string;
  status: string;
  payload: Record<string, unknown>;
  summary: string | null;
  responsible_user_id: string | null;
  responsible_employee_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  manual_override: boolean;
  override_status: WorkspaceStatus | null;
  override_reason: string | null;
  override_by: string | null;
  override_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AssessmentItemRow {
  id: string;
  status: WorkspaceStatus;
  score: number;
  evidence: string | null;
  evidence_url: string | null;
  responsible: string | null;
  notes: string | null;
  source: string;
  manual_override: boolean;
  override_reason: string | null;
  due_date: string | null;
  evaluated_at: string | null;
  assessment_status: string;
}

interface EvidenceRow {
  id: string;
  title: string;
  entity_name: string | null;
  file_path: string;
  file_name: string | null;
  signed_date: string | null;
  expires_at: string | null;
  year: number | null;
  retention_until: string | null;
  related_standard_codes: string[];
  source_type: string | null;
  source_id: string | null;
  validity: 'valid' | 'expiring' | 'expired';
  verification_block?: string | null;
  notes: string | null;
  created_at: string;
}

interface HistoryRow {
  record_id: string;
  id: string;
  status: string;
  summary: string | null;
  payload: Record<string, unknown>;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
}

function mapRecordStatus(status: string): WorkspaceStatus {
  if (status === "complete" || status === "verified") return "compliant";
  if (status === "in_progress") return "partial";
  return "pending";
}

function autoStatus(auto: AutoResult | undefined | null): WorkspaceStatus {
  return (auto?.status as WorkspaceStatus | undefined) ?? "pending";
}

function effectiveStatus(
  record: RecordRow | null,
  auto: AutoResult | undefined,
): WorkspaceStatus {
  if (record?.manual_override && record.override_status) {
    return record.override_status;
  }
  if (record) {
    if (record.status === "complete" || record.status === "verified") {
      return "compliant";
    }
    if (record.status === "in_progress") return "partial";
  }
  if (auto) return autoStatus(auto);
  return "pending";
}

function payloadHasRequired(
  payload: Record<string, unknown>,
  fields: string[],
): boolean {
  return fields.every((field) => {
    const value = payload[field];
    if (value === null || value === undefined) return false;
    if (typeof value === "string") return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  });
}

function payloadHasAny(
  payload: Record<string, unknown>,
  fields: string[],
): boolean {
  return fields.some((field) => {
    const value = payload[field];
    if (value === null || value === undefined) return false;
    if (typeof value === "string") return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  });
}

async function loadStandard(
  client: PoolClient,
  code: string,
): Promise<StandardRow> {
  const result = await client.query<StandardRow>(
    `SELECT sc.id, sc.code, sc.title, sc.description, sc.group_name,
            sc.cycle::text, sc.weight::float8, sc.verification_criteria,
            sc.evidence_kind, sc.auto_rule, sc.module_hint,
            sc.action_path, sc.action_label, sc.sort_order,
            d.component_key, d.workspace_type, d.module_path,
            d.required_fields, d.field_schema, d.phase
       FROM sst.standard_workspace_definitions d
       JOIN sst.standards_catalog sc
         ON sc.code = d.standard_code AND sc.deleted_at IS NULL
      WHERE d.standard_code = $1 AND d.is_active`,
    [code],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(
      "not_found",
      "El estándar no tiene un componente dedicado configurado",
      404,
    );
  }
  return row;
}


function storeFor(code: string, year: number | null) {
  const annual = year !== null && !SHARED_STANDARD_CODES.includes(code);
  return {
    annual,
    records: annual ? 'sst.standard_records_annual' : 'sst.standard_records',
    revisions: annual ? 'sst.standard_record_history_annual' : 'sst.standard_record_history',
  };
}

async function loadRecord(
  client: PoolClient,
  tenantId: string,
  code: string,
  year: number | null,
  cutoff: string | null = null,
): Promise<RecordRow | null> {
  const store = storeFor(code, year);
  const result = await client.query<RecordRow>(
    `SELECT id, status, payload, summary, responsible_user_id,
            responsible_employee_id, due_date::text, completed_at::text,
            manual_override, override_status, override_reason,
            override_by, override_at::text, created_at::text, updated_at::text
       FROM ${store.records}
      WHERE tenant_id = $1 AND standard_code = $2 AND deleted_at IS NULL
        AND ($3::timestamptz IS NULL OR updated_at <= $3)
        ${store.annual ? 'AND year = $4' : ''}`,
    store.annual ? [tenantId, code, cutoff, year] : [tenantId, code, cutoff],
  );
  return result.rows[0] ?? null;
}

async function loadAssessmentItem(
  client: PoolClient,
  tenantId: string,
  year: number,
  code: string,
): Promise<AssessmentItemRow | null> {
  const result = await client.query<AssessmentItemRow>(
    `SELECT i.id, i.status::text, i.score::float8, i.evidence, i.evidence_url,
            i.responsible, i.notes,
            i.source, i.manual_override, i.override_reason,
            i.due_date::text, i.evaluated_at::text,
            a.status::text AS assessment_status
       FROM sst.self_assessments a
       JOIN sst.self_assessment_items i ON i.assessment_id = a.id
       JOIN sst.standards_catalog sc ON sc.id = i.standard_id
      WHERE a.tenant_id = $1 AND a.year = $2 AND sc.code = $3`,
    [tenantId, year, code],
  );
  return result.rows[0] ?? null;
}

async function loadEvidence(
  client: PoolClient,
  tenantId: string,
  code: string,
  year: number,
  cutoff: string | null,
): Promise<EvidenceRow[]> {
  const result = await client.query<EvidenceRow>(
    `SELECT ${cutoff ? "NULL::text" : evidenceBlockSql} AS verification_block,
            id, title, entity_name, file_path, file_name,
            signed_date::text, expires_at::text, ${evidenceYearSql} AS year,
            retention_until::text, related_standard_codes, source_type,
            source_id, notes, created_at::text,
            CASE
              WHEN expires_at IS NULL THEN 'valid'
              WHEN expires_at < reference_day THEN 'expired'
              WHEN expires_at <= reference_day + 30 THEN 'expiring'
              ELSE 'valid'
            END AS validity
       FROM sst.standard_evidence e
      CROSS JOIN (SELECT (coalesce($3::timestamptz, now()) AT TIME ZONE 'America/Bogota')::date AS reference_day) AS dates
      WHERE tenant_id = $1 AND standard_code = $2 AND deleted_at IS NULL
        AND ($3::timestamptz IS NULL OR (created_at <= $3 AND updated_at <= $3))
        AND ($4::integer IS NULL OR
             coalesce(year, extract(year FROM coalesce(signed_date, (created_at AT TIME ZONE 'America/Bogota')::date))::int) = $4)
      ORDER BY created_at DESC`,
    [tenantId, code, cutoff, cutoff || storeFor(code, year).annual ? year : null],
  );
  return result.rows;
}

async function loadHistory(
  client: PoolClient,
  tenantId: string,
  code: string,
  cutoff: string | null,
  year: number | null,
): Promise<HistoryRow[]> {
  const store = storeFor(code, year);
  const result = await client.query<HistoryRow>(
    `SELECT h.id, h.record_id, h.status, h.summary, h.payload, h.changed_by,
            (
              SELECT COALESCE(m.full_name, m.email)
                FROM core.memberships m
               WHERE m.user_id = h.changed_by
                 AND m.tenant_id = h.tenant_id
                 AND m.deleted_at IS NULL
               ORDER BY m.created_at
               LIMIT 1
            ) AS changed_by_name,
            h.created_at::text
       FROM ${store.revisions} h
      WHERE h.tenant_id = $1 AND h.standard_code = $2
        AND ($3::timestamptz IS NULL OR h.created_at <= $3)
        ${store.annual ? 'AND h.year = $4' : ''}
      ORDER BY h.created_at DESC, h.id DESC
      LIMIT 20`,
    store.annual ? [tenantId, code, cutoff, year] : [tenantId, code, cutoff],
  );
  return result.rows;
}

async function syncAssessmentItem(
  client: PoolClient,
  actor: WorkspaceActor,
  standard: StandardRow,
  year: number,
  status: WorkspaceStatus,
  evidence: string | null,
  manualOverride: boolean,
  overrideReason: string | null,
): Promise<boolean> {
  const item = await loadAssessmentItem(
    client,
    actor.tenantId,
    year,
    standard.code,
  );
  if (!item || item.assessment_status === "finalized") {
    return false;
  }
  await client.query(
    `UPDATE sst.self_assessment_items i
        SET status = $4::sst.self_assessment_item_status,
            score = CASE
              WHEN $4 IN ('compliant', 'not_applicable') THEN sc.weight
              ELSE 0
            END,
            evidence = $5,
            source = 'manual',
            manual_override = $6,
            override_reason = $7,
            override_by = $8,
            override_at = now(),
            evaluated_at = now(),
            evaluated_by = $2,
            updated_at = now()
       FROM sst.standards_catalog sc
      WHERE i.id = $1 AND sc.code = $3`,
    [
      item.id,
      actor.userId,
      standard.code,
      status,
      evidence,
      manualOverride,
      overrideReason,
      manualOverride ? actor.userId : null,
    ],
  );
  await client.query(
    `UPDATE sst.self_assessments
        SET auto_refreshed_at = NULL, updated_at = now()
      WHERE tenant_id = $1 AND year = $2`,
    [actor.tenantId, year],
  );
  return true;
}

async function buildWorkspace(
  client: PoolClient,
  actor: WorkspaceActor,
  code: string,
  year: number,
) {
  const cycleLocked = await isCycleLocked(client, actor.tenantId, year);
  const standard = await loadStandard(client, code);
  // La ficha base puede cambiar en otra vigencia. Solo usar datos anteriores al cierre.
  const cutoff = cycleLocked
    ? (await client.query<{ cutoff: string }>(
        `SELECT CASE WHEN status='closing' THEN transaction_timestamp()::text
                     ELSE closed_at::text END AS cutoff
           FROM sst.cycles WHERE tenant_id=$1 AND year=$2`,
        [actor.tenantId, year],
      )).rows[0]?.cutoff ?? "-infinity"
    : null;
  const annual = storeFor(code, year).annual;
  const scoped = await loadRecord(client, actor.tenantId, code, year, cutoff);
  // No asignar el registro anterior por fecha de edición ni usarlo para calificar un año abierto.
  const legacy = annual && (!cycleLocked || !scoped)
    ? await loadRecord(client, actor.tenantId, code, null, cutoff)
    : null;
  const base = scoped ?? (cycleLocked ? legacy : null);
  const item = await loadAssessmentItem(client, actor.tenantId, year, code);
  const evidence = await loadEvidence(client, actor.tenantId, code, year, cutoff);
  const history = await loadHistory(client, actor.tenantId, code, cutoff,
    cycleLocked && !scoped ? null : year);
  const version = cycleLocked && !base ? history[0] : undefined;
  // El historial anterior no guarda responsables ni ajustes manuales estructurados.
  const record: RecordRow | null = version ? {
    id: version.record_id, status: version.status, payload: version.payload,
    summary: version.summary, created_at: version.created_at, updated_at: version.created_at,
    responsible_user_id: null, responsible_employee_id: null, due_date: null,
    completed_at: null, manual_override: false, override_status: null,
    override_reason: null, override_by: null, override_at: null,
  } : base;
  const audits = await loadStandardAudits(client, actor.tenantId, code, year);
  const auto = !cycleLocked && standard.auto_rule
    ? (await loadAutoEvidence(client, actor.tenantId, year)).get(standard.auto_rule)
    : undefined;
  const resourcePayload = resourceBudgetPayload(record?.payload ?? {}, year);
  const resourceBudget =
    !cycleLocked && code === "1.1.3"
      ? resourceBudgetView(
          resourcePayload,
          await loadResourceBudgetSources(client, actor.tenantId, year),
          year,
        )
      : null;
  if (resourceBudget?.approval) {
    const approval = resourceBudget.approval;
    resourceBudget.approval_current &&= evidence.some(
      (entry) =>
        !entry.verification_block && entry.validity !== "expired" &&
        entry.year === year && entry.id === approval.evidence_id &&
        entry.signed_date === approval.approved_date &&
        entry.file_path,
    );
  }
  const resourceApproved =
    resourceBudget?.mode === "simple"
      ? resourceBudget.approved_total > 0
      : Boolean(resourceBudget?.approval_current);
  const status = cycleLocked
    ? item?.status ?? effectiveStatus(record, undefined)
    : code === "1.1.3" && !record?.manual_override
      ? resourceApproved
        ? "compliant"
        : record
          ? "partial"
          : "pending"
      : effectiveStatus(record, auto);
  const definition = STANDARD_BY_CODE.get(code);
  const highRiskPayload = record?.payload as
    | { workers?: unknown; workers_initialized?: boolean }
    | undefined;
  const payloadWorkers = Array.isArray(highRiskPayload?.workers)
    ? highRiskPayload.workers
    : [];
  const highRiskWorkers =
    !cycleLocked && code === "1.1.5" &&
    highRiskPayload?.workers_initialized !== true &&
    payloadWorkers.length === 0
      ? await loadHighRiskWorkers(client, actor.tenantId)
      : null;

  return {
    year,
    definition: definition ?? null,
    standard: {
      id: standard.id,
      code: standard.code,
      title: standard.title,
      description: standard.description,
      group_name: standard.group_name,
      cycle: standard.cycle,
      weight: standard.weight,
      verification_criteria: standard.verification_criteria,
      evidence_kind: standard.evidence_kind,
      auto_rule: standard.auto_rule,
      module_hint: standard.module_hint,
      action_path: standard.action_path,
      action_label: standard.action_label,
      sort_order: standard.sort_order,
      component_key: standard.component_key,
      workspace_type: standard.workspace_type,
      module_path: standard.module_path,
      required_fields: standard.required_fields,
      field_schema: standard.field_schema,
      phase: standard.phase,
    },
    record:
      record && resourceBudget
        ? {
            ...record,
            payload: resourcePayload,
            status: resourceApproved ? "complete" : "in_progress",
            summary:
              resourceBudget.mode === "simple"
                ? `Presupuesto SST ${year}: aprobado ${resourceBudget.approved_total} COP; ejecutado ${resourceBudget.executed_total} COP; saldo ${resourceBudget.remaining_total} COP.`
                : `Presupuesto SST ${year}: solicitado ${Math.round(resourceBudget.rows.reduce((sum, row) => sum + row.approved, 0) * 100) / 100} COP; aprobado ${resourceBudget.approval?.plan.year === year ? resourceBudget.approval.approved_total : 0} COP.`,
            completed_at: resourceApproved
              ? resourceBudget.mode === "simple"
                ? record.completed_at
                : (resourceBudget.approval?.registered_at ?? null)
              : null,
          }
        : record,
    unassigned_record: cycleLocked ? null : legacy,
    assessment_item: item,
    evidence,
    history,
    audits,
    auto_evidence: auto ?? null,
    resource_budget: resourceBudget,
    high_risk_workers: highRiskWorkers,
    effective_status: status,
    cycle_closed: cycleLocked,
    historical_source: !cycleLocked ? null : version ? "history" : base ? "record" : "unavailable",
    historical_cutoff: cutoff === "-infinity" ? null : cutoff,
    assessment_finalized: item?.assessment_status === "finalized",
    can_edit:
      item?.assessment_status !== "finalized" && !cycleLocked,
  };
}

export async function getStandardWorkspace(
  pool: Pool,
  actor: WorkspaceActor,
  code: string,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const resolvedYear = await resolveSstYear(client, actor.tenantId, year);
      return buildWorkspace(client, actor, code, resolvedYear);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function saveStandardRecordWithClient(
  client: PoolClient,
  actor: WorkspaceActor,
  code: string,
  input: SaveStandardRecordInput,
  year?: number,
) {
  const resolvedYear =
    year ?? (await resolveSstYear(client, actor.tenantId));
  await assertStandardEditable(client, actor.tenantId, resolvedYear);
  const responsibility = await resolveResponsibilityIdentity(
    client,
    actor.tenantId,
    input.responsible_employee_id,
    input.responsible_user_id,
  );
  input = {
    ...input,
    responsible_employee_id: responsibility.employeeId,
    responsible_user_id: responsibility.userId,
  };
  const standard = await loadStandard(client, code);
  if (code === "1.1.1" || code === "1.1.3") {
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [
        `${code === "1.1.1" ? "sst-responsible" : "sst-resources"}:${actor.tenantId}`,
      ],
    );
  }
  const store = storeFor(code, resolvedYear);
  const previous = await loadRecord(client, actor.tenantId, code, resolvedYear);
  if (code === "1.1.3") {
    input = await prepareResourceBudget(
      client,
      actor,
      input,
      previous?.payload ?? null,
      resolvedYear,
    );
  } else if (input.resource_approval) {
    throw new AppError(
      "bad_request",
      "La aprobación presupuestal corresponde al estándar 1.1.3.",
      400,
    );
  }
  const payload = input.payload ?? {};
  const required = standard.required_fields ?? [];
  const hasAll = required.length > 0 && payloadHasRequired(payload, required);
  const hasAny = required.length > 0 ? payloadHasAny(payload, required) : hasRecordData(payload);
  const status =
    input.status ?? (hasAll ? "complete" : hasAny ? "in_progress" : "draft");
  const completing = status === "complete" || status === "verified";
  if (completing && code === '2.3.1') {
    await assertEvaluationReady(client, actor.tenantId, resolvedYear, payload.initial_evaluation, colombiaToday());
  }
  if (completing && !required.length) assertRecordContent(code, payload);
  if (completing && required.length && !hasAll) {
    const labels = (standard.field_schema ?? [])
      .filter((field) => required.includes(field.key))
      .map((field) => field.label);
    throw new AppError(
      "bad_request",
      labels.length > 0
        ? `Faltan campos obligatorios: ${labels.join(", ")}`
        : "El estándar tiene campos obligatorios sin diligenciar",
      400,
    );
  }
  if (
    (code === "1.1.1" || code === "1.1.3") &&
    previous &&
    !previous.manual_override &&
    previous.status === status &&
    isDeepStrictEqual(previous.payload, payload) &&
    previous.summary === (input.summary ?? null) &&
    previous.responsible_user_id === (input.responsible_user_id ?? null) &&
    previous.responsible_employee_id ===
      (input.responsible_employee_id ?? null) &&
    previous.due_date === (input.due_date ?? null)
  ) {
    return buildWorkspace(client, actor, code, resolvedYear);
  }

  const upsert = await client.query<{ id: string }>(
    `INSERT INTO ${store.records} (
           tenant_id, standard_code, status, payload, summary,
           responsible_user_id, responsible_employee_id, due_date,
           completed_at, created_by, updated_by, updated_at${store.annual ? ", year" : ""}
         ) VALUES (
           $1, $2, $3, $4::jsonb, $5, $6, $7, $8::date,
           CASE WHEN $3 IN ('complete','verified') THEN now() ELSE NULL END,
           $9, $9, now()${store.annual ? ", $10" : ""}
         )
         ON CONFLICT (tenant_id, standard_code${store.annual ? ", year" : ""}) DO UPDATE SET
           status = EXCLUDED.status,
           payload = EXCLUDED.payload,
           summary = EXCLUDED.summary,
           responsible_user_id = EXCLUDED.responsible_user_id,
           responsible_employee_id = EXCLUDED.responsible_employee_id,
           due_date = EXCLUDED.due_date,
           completed_at = CASE
             WHEN EXCLUDED.status IN ('complete','verified') THEN now()
             ELSE NULL
           END,
           manual_override = false,
           override_status = NULL,
           override_reason = NULL,
           override_by = NULL,
           override_at = NULL,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()
         RETURNING id`,
    [
      actor.tenantId,
      code,
      status,
      JSON.stringify(payload),
      input.summary ?? null,
      input.responsible_user_id ?? null,
      input.responsible_employee_id ?? null,
      input.due_date ?? null,
      actor.userId,
      ...(store.annual ? [resolvedYear] : []),
    ],
  );
  const recordId = upsert.rows[0]!.id;
  await client.query(
    `INSERT INTO ${store.revisions}
           (record_id, tenant_id, standard_code, status, payload, summary, changed_by${store.annual ? ", year" : ""})
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7${store.annual ? ",$8" : ""})`,
    [
      recordId,
      actor.tenantId,
      code,
      status,
      JSON.stringify(payload),
      input.summary ?? null,
      actor.userId,
      ...(store.annual ? [resolvedYear] : []),
    ],
  );

  // La regla 2.1.1 verifica la publicación y el soporte firmado. Guardar la
  // ficha no equivale a una decisión manual sobre la autoevaluación.
  if (code === "2.1.1") {
    return buildWorkspace(client, actor, code, resolvedYear);
  }

  const itemStatus = mapRecordStatus(status);
  const summary =
    input.summary ??
    (previous
      ? "Registro actualizado desde el componente dedicado"
      : "Registro creado desde el componente dedicado");
  await syncAssessmentItem(
    client,
    actor,
    standard,
    resolvedYear,
    itemStatus,
    summary,
    true,
    `Evidencia registrada en el componente ${code}`,
  );

  return buildWorkspace(client, actor, code, resolvedYear);
}

export async function saveStandardRecord(
  pool: Pool,
  actor: WorkspaceActor,
  code: string,
  input: SaveStandardRecordInput,
  year?: number,
) {
  try {
    if (code === "1.1.1") {
      throw new AppError(
        "bad_request",
        "Usa las acciones de designación, documentación o retiro del responsable SG-SST.",
        400,
      );
    }
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      return saveStandardRecordWithClient(client, actor, code, input, year);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function overrideStandardStatus(
  pool: Pool,
  actor: WorkspaceActor,
  code: string,
  input: OverrideStandardInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const standard = await loadStandard(client, code);
      if (
        input.status === 'not_applicable' &&
        input.reason.trim().length < 30
      ) {
        throw new AppError(
          'unprocessable_entity',
          'Para marcar un estándar como No aplica escribe una justificación de al menos 30 caracteres que explique por qué no le corresponde.',
          422,
        );
      }
      const year =
        input.year ??
        (await resolveSstYear(client, actor.tenantId));
      await assertStandardEditable(client, actor.tenantId, year);
      const store = storeFor(code, year);
      const existing = await loadRecord(client, actor.tenantId, code, year);
      let recordId = existing?.id;
      if (!recordId) {
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO ${store.records}
             (tenant_id, standard_code, status, payload, created_by, updated_by${store.annual ? ", year" : ""})
           VALUES ($1,$2,'draft','{}'::jsonb,$3,$3${store.annual ? ",$4" : ""})
           RETURNING id`,
          [actor.tenantId, code, actor.userId, ...(store.annual ? [year] : [])],
        );
        recordId = inserted.rows[0]!.id;
      }
      await client.query(
        `UPDATE ${store.records}
            SET manual_override = $3,
                override_status = $4,
                override_reason = $5,
                override_by = $6,
                override_at = $7,
                updated_by = $6,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          recordId,
          actor.tenantId,
          input.status !== null,
          input.status,
          input.reason,
          actor.userId,
          input.status !== null ? new Date().toISOString() : null,
        ],
      );

      if (input.status === null) {
        const autoMap = await loadAutoEvidence(client, actor.tenantId, year);
        const auto = standard.auto_rule
          ? autoMap.get(standard.auto_rule)
          : undefined;
        const record = await loadRecord(client, actor.tenantId, code, year);
        const status =
          autoStatus(auto) !== "pending"
            ? autoStatus(auto)
            : record
              ? mapRecordStatus(record.status)
              : "pending";
        await syncAssessmentItem(
          client,
          actor,
          standard,
          year,
          status,
          auto?.summary ?? null,
          false,
          null,
        );
      } else {
        await syncAssessmentItem(
          client,
          actor,
          standard,
          year,
          input.status,
          `Ajuste manual: ${input.reason}`,
          true,
          input.reason,
        );
      }

      await client.query(
        `INSERT INTO ${store.revisions}
           (record_id, tenant_id, standard_code, status, payload, summary, changed_by${store.annual ? ", year" : ""})
         SELECT id, tenant_id, standard_code, status, payload,
                $2, $3${store.annual ? ", year" : ""}
           FROM ${store.records}
          WHERE id = $1 AND tenant_id = $4`,
        [
          recordId,
          input.status === null
            ? "Ajuste manual revocado"
            : `Ajuste manual a ${input.status}: ${input.reason}`,
          actor.userId,
          actor.tenantId,
        ],
      );

      return buildWorkspace(client, actor, code, year);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getMinistryPackage(
  pool: Pool,
  actor: WorkspaceActor,
  code: string,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const resolvedYear = await resolveSstYear(client, actor.tenantId, year);
      const workspace = await buildWorkspace(
        client,
        actor,
        code,
        resolvedYear,
      );
      return {
        generated_at: new Date().toISOString(),
        tenant_id: actor.tenantId,
        ...workspace,
        unassigned_record: null,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
