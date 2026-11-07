import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { loadAutoEvidence, type AutoResult } from './auto-evidence.js';
import { loadStandardAudits } from './audit-service.js';
import {
  STANDARD_BY_CODE,
  type StandardFieldDefinition,
} from './standard-definitions.generated.js';
import type {
  OverrideStandardInput,
  SaveStandardRecordInput,
} from './workspace-schemas.js';

export interface WorkspaceActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

type WorkspaceStatus =
  | 'pending'
  | 'compliant'
  | 'partial'
  | 'non_compliant'
  | 'not_applicable';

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
  notes: string | null;
  created_at: string;
}

interface HistoryRow {
  id: string;
  status: string;
  summary: string | null;
  payload: Record<string, unknown>;
  changed_by: string | null;
  created_at: string;
}

function currentYear(): number {
  return new Date().getFullYear();
}

function mapRecordStatus(
  status: string,
): WorkspaceStatus {
  if (status === 'complete' || status === 'verified') return 'compliant';
  if (status === 'in_progress') return 'partial';
  return 'pending';
}

function autoStatus(auto: AutoResult | undefined | null): WorkspaceStatus {
  return (auto?.status as WorkspaceStatus | undefined) ?? 'pending';
}

function effectiveStatus(
  record: RecordRow | null,
  auto: AutoResult | undefined,
): WorkspaceStatus {
  if (record?.manual_override && record.override_status) {
    return record.override_status;
  }
  if (record) {
    if (record.status === 'complete' || record.status === 'verified') {
      return 'compliant';
    }
    if (record.status === 'in_progress') return 'partial';
  }
  if (auto) return autoStatus(auto);
  return 'pending';
}

function payloadHasRequired(
  payload: Record<string, unknown>,
  fields: string[],
): boolean {
  return fields.every((field) => {
    const value = payload[field];
    if (value === null || value === undefined) return false;
    if (typeof value === 'string') return value.trim().length > 0;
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
    if (typeof value === 'string') return value.trim().length > 0;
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
      'not_found',
      'El estándar no tiene un componente dedicado configurado',
      404,
    );
  }
  return row;
}

async function loadRecord(
  client: PoolClient,
  tenantId: string,
  code: string,
): Promise<RecordRow | null> {
  const result = await client.query<RecordRow>(
    `SELECT id, status, payload, summary, responsible_user_id,
            responsible_employee_id, due_date::text, completed_at::text,
            manual_override, override_status, override_reason,
            override_by, override_at::text, created_at::text, updated_at::text
       FROM sst.standard_records
      WHERE tenant_id = $1 AND standard_code = $2 AND deleted_at IS NULL`,
    [tenantId, code],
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
): Promise<EvidenceRow[]> {
  const result = await client.query<EvidenceRow>(
    `SELECT id, title, entity_name, file_path, file_name,
            signed_date::text, notes, created_at::text
       FROM sst.standard_evidence
      WHERE tenant_id = $1 AND standard_code = $2 AND deleted_at IS NULL
      ORDER BY created_at DESC`,
    [tenantId, code],
  );
  return result.rows;
}

async function loadHistory(
  client: PoolClient,
  tenantId: string,
  code: string,
): Promise<HistoryRow[]> {
  const result = await client.query<HistoryRow>(
    `SELECT id, status, summary, payload, changed_by, created_at::text
       FROM sst.standard_record_history
      WHERE tenant_id = $1 AND standard_code = $2
      ORDER BY created_at DESC
      LIMIT 20`,
    [tenantId, code],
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
  if (!item || item.assessment_status === 'finalized') {
    return false;
  }
  await client.query(
    `UPDATE sst.self_assessment_items i
        SET status = $4::sst.self_assessment_item_status,
            score = CASE
              WHEN $4 = 'compliant' THEN sc.weight
              WHEN $4 = 'partial' THEN round(sc.weight * 0.5, 2)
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
  const standard = await loadStandard(client, code);
  const record = await loadRecord(client, actor.tenantId, code);
  const item = await loadAssessmentItem(client, actor.tenantId, year, code);
  const evidence = await loadEvidence(client, actor.tenantId, code);
  const history = await loadHistory(client, actor.tenantId, code);
  const audits = await loadStandardAudits(client, actor.tenantId, code, year);
  const autoMap = await loadAutoEvidence(client, actor.tenantId, year);
  const auto = standard.auto_rule
    ? autoMap.get(standard.auto_rule)
    : undefined;
  const status = effectiveStatus(record, auto);
  const definition = STANDARD_BY_CODE.get(code);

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
    record,
    assessment_item: item,
    evidence,
    history,
    audits,
    auto_evidence: auto ?? null,
    effective_status: status,
    assessment_finalized: item?.assessment_status === 'finalized',
    can_edit: item?.assessment_status !== 'finalized',
  };
}

export async function getStandardWorkspace(
  pool: Pool,
  actor: WorkspaceActor,
  code: string,
  year = currentYear(),
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      return buildWorkspace(client, actor, code, year);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function saveStandardRecord(
  pool: Pool,
  actor: WorkspaceActor,
  code: string,
  input: SaveStandardRecordInput,
  year = currentYear(),
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const standard = await loadStandard(client, code);
      const payload = input.payload ?? {};
      const required = standard.required_fields ?? [];
      const hasAll = payloadHasRequired(payload, required);
      const hasAny = payloadHasAny(payload, required);
      const status =
        input.status ??
        (hasAll ? 'complete' : hasAny ? 'in_progress' : 'draft');
      if (
        (status === 'complete' || status === 'verified') &&
        !hasAll
      ) {
        const labels = (standard.field_schema ?? [])
          .filter((field) => required.includes(field.key))
          .map((field) => field.label);
        throw new AppError(
          'bad_request',
          labels.length > 0
            ? `Faltan campos obligatorios: ${labels.join(', ')}`
            : 'El estándar tiene campos obligatorios sin diligenciar',
          400,
        );
      }
      const previous = await loadRecord(client, actor.tenantId, code);

      const upsert = await client.query<{ id: string }>(
        `INSERT INTO sst.standard_records (
           tenant_id, standard_code, status, payload, summary,
           responsible_user_id, responsible_employee_id, due_date,
           completed_at, created_by, updated_by, updated_at
         ) VALUES (
           $1, $2, $3, $4::jsonb, $5, $6, $7, $8::date,
           CASE WHEN $3 IN ('complete','verified') THEN now() ELSE NULL END,
           $9, $9, now()
         )
         ON CONFLICT (tenant_id, standard_code) DO UPDATE SET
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
        ],
      );
      const recordId = upsert.rows[0]!.id;
      await client.query(
        `INSERT INTO sst.standard_record_history
           (record_id, tenant_id, standard_code, status, payload, summary, changed_by)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
        [
          recordId,
          actor.tenantId,
          code,
          status,
          JSON.stringify(payload),
          input.summary ?? null,
          actor.userId,
        ],
      );

      const itemStatus = mapRecordStatus(status);
      const summary =
        input.summary ??
        (previous
          ? 'Registro actualizado desde el componente dedicado'
          : 'Registro creado desde el componente dedicado');
      await syncAssessmentItem(
        client,
        actor,
        standard,
        year,
        itemStatus,
        summary,
        true,
        `Evidencia registrada en el componente ${code}`,
      );

      return buildWorkspace(client, actor, code, year);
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
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const standard = await loadStandard(client, code);
      const year = input.year ?? currentYear();
      const existing = await loadRecord(client, actor.tenantId, code);
      let recordId = existing?.id;
      if (!recordId) {
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO sst.standard_records
             (tenant_id, standard_code, status, payload, created_by, updated_by)
           VALUES ($1,$2,'draft','{}'::jsonb,$3,$3)
           RETURNING id`,
          [actor.tenantId, code, actor.userId],
        );
        recordId = inserted.rows[0]!.id;
      }
      await client.query(
        `UPDATE sst.standard_records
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
        const record = await loadRecord(client, actor.tenantId, code);
        const status = autoStatus(auto) !== 'pending'
          ? autoStatus(auto)
          : record
            ? mapRecordStatus(record.status)
            : 'pending';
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
        `INSERT INTO sst.standard_record_history
           (record_id, tenant_id, standard_code, status, payload, summary, changed_by)
         SELECT id, tenant_id, standard_code, status, payload,
                $2, $3
           FROM sst.standard_records
          WHERE id = $1`,
        [
          recordId,
          input.status === null
            ? 'Ajuste manual revocado'
            : `Ajuste manual a ${input.status}: ${input.reason}`,
          actor.userId,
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
  year = currentYear(),
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const workspace = await buildWorkspace(client, actor, code, year);
      return {
        generated_at: new Date().toISOString(),
        tenant_id: actor.tenantId,
        ...workspace,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
