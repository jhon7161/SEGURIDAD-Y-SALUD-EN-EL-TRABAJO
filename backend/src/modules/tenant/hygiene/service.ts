import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import {
  DEFAULT_ENABLED_FACTORS,
  DOSIMETRY_LIMITS,
  FACTOR_LABELS,
  FACTOR_LIMITS,
  HYGIENE_CATALOG,
  HYGIENE_FACTOR_CODES,
  evaluateDosimetry,
  evaluateHygieneValue,
  evaluateManualLimit,
  type HygieneFactor,
} from './limits.js';
import type {
  AreaEvidenceInput,
  CharacterizationInput,
  DosimetryInput,
  MeasurementInput,
} from './schemas.js';

export interface HygieneActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface AreaRow {
  id: string;
  name: string;
  site_id: string | null;
  site_name: string | null;
}

async function ctx(
  client: PoolClient,
  actor: HygieneActor,
): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function getEnabledFactors(
  client: PoolClient,
  tenantId: string,
): Promise<Set<string>> {
  const result = await client.query<{
    factor_code: string;
    is_enabled: boolean;
  }>(
    `SELECT factor_code, is_enabled
       FROM sst.hygiene_factor_settings
      WHERE tenant_id = $1`,
    [tenantId],
  );
  const enabled = new Set(DEFAULT_ENABLED_FACTORS);
  for (const row of result.rows) {
    if (row.is_enabled) enabled.add(row.factor_code);
    else enabled.delete(row.factor_code);
  }
  return enabled;
}

async function assertFactorEnabled(
  client: PoolClient,
  tenantId: string,
  code: string,
): Promise<void> {
  const enabled = await getEnabledFactors(client, tenantId);
  if (!enabled.has(code)) {
    const item = HYGIENE_CATALOG.find((entry) => entry.code === code);
    throw new AppError(
      'bad_request',
      `El factor ${item?.label ?? code} no está habilitado para esta empresa. Actívalo en Configuración de higiene.`,
      400,
    );
  }
}

async function assertArea(
  client: PoolClient,
  tenantId: string,
  areaId: string,
): Promise<AreaRow> {
  const result = await client.query<AreaRow>(
    `SELECT a.id, a.name, a.site_id, s.name AS site_name
       FROM core.areas a
       LEFT JOIN core.sites s ON s.id = a.site_id
      WHERE a.id = $1
        AND a.tenant_id = $2
        AND a.deleted_at IS NULL`,
    [areaId, tenantId],
  );
  const area = result.rows[0];
  if (!area) {
    throw new AppError('not_found', 'El área no existe', 404);
  }
  return area;
}

async function notifySstManagers(
  client: PoolClient,
  tenantId: string,
  alert: {
    id: string;
    severity: 'warning' | 'critical';
    title: string;
    message: string;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
     SELECT DISTINCT $1::uuid, m.user_id, $2::text, $3::text, $4::text,
                     'hygiene_alert', $5::uuid
       FROM core.memberships m
       JOIN core.membership_roles mr ON mr.membership_id = m.id
       JOIN core.role_permissions rp ON rp.role_id = mr.role_id
      WHERE m.tenant_id = $1::uuid
        AND m.status = 'active'
        AND rp.permission_code = 'sst.manage'`,
    [
      tenantId,
      `hygiene.${alert.severity}`,
      alert.title,
      alert.message,
      alert.id,
    ],
  );
}

async function createAlert(
  client: PoolClient,
  tenantId: string,
  input: {
    sourceType: 'environmental_measurement' | 'dosimetry';
    sourceId: string;
    areaId: string;
    employeeId?: string | null;
    factor: string;
    severity: 'warning' | 'critical';
    title: string;
    message: string;
    protocol: string;
    measuredValue: number;
    limitValue: number;
  },
): Promise<void> {
  const result = await client.query<{ id: string }>(
    `INSERT INTO sst.hygiene_alerts
       (tenant_id, source_type, source_id, area_id, employee_id, factor,
        severity, title, message, protocol, measured_value, limit_value)
     VALUES ($1,$2,$3,$4,$5,$6,$7::app.hygiene_alert_severity,$8,$9,$10,$11,$12)
     RETURNING id`,
    [
      tenantId,
      input.sourceType,
      input.sourceId,
      input.areaId,
      input.employeeId ?? null,
      input.factor,
      input.severity,
      input.title,
      input.message,
      input.protocol,
      input.measuredValue,
      input.limitValue,
    ],
  );
  await notifySstManagers(client, tenantId, {
    id: result.rows[0]!.id,
    severity: input.severity,
    title: input.title,
    message: input.message,
  });
}

export async function listAreas(
  pool: Pool,
  actor: HygieneActor,
  filters: { siteId?: string; search?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['a.tenant_id = $1', 'a.deleted_at IS NULL'];
      if (filters.siteId) {
        params.push(filters.siteId);
        where.push(`a.site_id = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search.trim()}%`);
        where.push(`a.name ILIKE $${params.length}`);
      }

      const result = await client.query(
        `SELECT a.id, a.name, a.code, a.site_id, s.name AS site_name,
                c.id AS characterization_id,
                COALESCE(c.is_radiation_area, false) AS is_radiation_area,
                c.process_description, c.worker_count, c.work_schedule,
                c.hazards, c.last_inspection_at::text AS last_inspection_at,
                COALESCE(c.status::text, 'pending') AS characterization_status,
                (
                  SELECT count(*)::int FROM sst.area_evidence e
                   WHERE e.tenant_id = a.tenant_id
                     AND e.area_id = a.id
                     AND e.deleted_at IS NULL
                ) AS evidence_count,
                (
                  SELECT count(*)::int FROM sst.environmental_measurements m
                   WHERE m.tenant_id = a.tenant_id
                     AND m.area_id = a.id
                     AND m.deleted_at IS NULL
                ) AS measurement_count,
                (
                  SELECT max(m.measured_at)::text
                    FROM sst.environmental_measurements m
                   WHERE m.tenant_id = a.tenant_id
                     AND m.area_id = a.id
                     AND m.deleted_at IS NULL
                ) AS last_measurement_at,
                (
                  SELECT count(*)::int FROM sst.hygiene_alerts al
                   WHERE al.tenant_id = a.tenant_id
                     AND al.area_id = a.id
                     AND al.status <> 'closed'
                     AND al.deleted_at IS NULL
                ) AS open_alerts
           FROM core.areas a
           LEFT JOIN core.sites s ON s.id = a.site_id
           LEFT JOIN sst.area_characterizations c
             ON c.tenant_id = a.tenant_id
            AND c.area_id = a.id
            AND c.deleted_at IS NULL
          WHERE ${where.join(' AND ')}
          ORDER BY s.name NULLS LAST, a.name`,
        params,
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function upsertCharacterization(
  pool: Pool,
  actor: HygieneActor,
  areaId: string,
  input: CharacterizationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const area = await assertArea(client, actor.tenantId, areaId);
      const status =
        input.status ??
        (input.process_description || input.worker_count
          ? 'characterized'
          : 'pending');

      const updated = await client.query<{ id: string }>(
        `UPDATE sst.area_characterizations
            SET is_radiation_area = $3,
                process_description = $4,
                worker_count = $5,
                work_schedule = $6,
                hazards = $7,
                last_inspection_at = COALESCE($8::date, last_inspection_at),
                status = $9::app.characterization_status,
                updated_by = $10,
                updated_at = now()
          WHERE tenant_id = $1
            AND area_id = $2
            AND deleted_at IS NULL
          RETURNING id`,
        [
          actor.tenantId,
          areaId,
          input.is_radiation_area,
          input.process_description ?? null,
          input.worker_count ?? null,
          input.work_schedule ?? null,
          input.hazards ?? null,
          input.last_inspection_at ?? null,
          status,
          actor.userId,
        ],
      );

      if (updated.rows[0]) {
        return { id: updated.rows[0].id, area };
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.area_characterizations
           (tenant_id, area_id, is_radiation_area, process_description,
            worker_count, work_schedule, hazards, last_inspection_at, status,
            created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::app.characterization_status,$10,$10)
         RETURNING id`,
        [
          actor.tenantId,
          areaId,
          input.is_radiation_area,
          input.process_description ?? null,
          input.worker_count ?? null,
          input.work_schedule ?? null,
          input.hazards ?? null,
          input.last_inspection_at ?? null,
          status,
          actor.userId,
        ],
      );
      return { id: inserted.rows[0]!.id, area };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function listAreaEvidence(
  pool: Pool,
  actor: HygieneActor,
  areaId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertArea(client, actor.tenantId, areaId);
      const result = await client.query(
        `SELECT e.id, e.area_id, e.kind::text AS kind, e.title, e.description,
                e.file_path, e.file_name, e.mime_type, e.size_bytes,
                e.captured_at::text AS captured_at, e.created_at,
                COALESCE(m.full_name, 'Usuario') AS uploaded_by
           FROM sst.area_evidence e
           LEFT JOIN core.memberships m
             ON m.user_id = e.uploaded_by
            AND m.tenant_id = e.tenant_id
          WHERE e.tenant_id = $1
            AND e.area_id = $2
            AND e.deleted_at IS NULL
          ORDER BY e.captured_at DESC, e.created_at DESC`,
        [actor.tenantId, areaId],
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function createAreaEvidence(
  pool: Pool,
  actor: HygieneActor,
  areaId: string,
  input: AreaEvidenceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertArea(client, actor.tenantId, areaId);
      assertTenantStoragePath(
        actor.tenantId,
        input.file_path,
        `${actor.tenantId}/areas/${areaId}/evidence/`,
      );
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.area_evidence
           (tenant_id, area_id, kind, title, description, file_path, file_name,
            mime_type, size_bytes, captured_at, uploaded_by)
         VALUES ($1,$2,$3::app.hygiene_evidence_kind,$4,$5,$6,$7,$8,$9,
                 COALESCE($10::date, CURRENT_DATE),$11)
         RETURNING id`,
        [
          actor.tenantId,
          areaId,
          input.kind,
          input.title,
          input.description ?? null,
          input.file_path,
          input.file_name,
          input.mime_type,
          input.size_bytes,
          input.captured_at ?? null,
          actor.userId,
        ],
      );

      if (input.kind === 'inspection') {
        const updated = await client.query(
          `UPDATE sst.area_characterizations
              SET last_inspection_at = CASE
                    WHEN last_inspection_at IS NULL
                      OR last_inspection_at < COALESCE($3::date, CURRENT_DATE)
                    THEN COALESCE($3::date, CURRENT_DATE)
                    ELSE last_inspection_at
                  END,
                  updated_by = $4,
                  updated_at = now()
            WHERE tenant_id = $1 AND area_id = $2 AND deleted_at IS NULL`,
          [actor.tenantId, areaId, input.captured_at ?? null, actor.userId],
        );
        if (updated.rowCount === 0) {
          await client.query(
            `INSERT INTO sst.area_characterizations
               (tenant_id, area_id, last_inspection_at, status, created_by, updated_by)
             VALUES ($1,$2,COALESCE($3::date, CURRENT_DATE),
                     'characterized'::app.characterization_status,$4,$4)`,
            [actor.tenantId, areaId, input.captured_at ?? null, actor.userId],
          );
        }
      }

      return { id: result.rows[0]!.id };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function listMeasurements(
  pool: Pool,
  actor: HygieneActor,
  filters: { areaId?: string; factor?: string; year?: number } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['m.tenant_id = $1', 'm.deleted_at IS NULL'];
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`m.area_id = $${params.length}`);
      }
      if (filters.factor) {
        params.push(filters.factor);
        where.push(`m.factor = $${params.length}::app.hygiene_factor`);
      }
      if (filters.year) {
        params.push(filters.year);
        where.push(`extract(year from m.measured_at) = $${params.length}`);
      }
      const result = await client.query(
        `SELECT m.id, m.area_id, a.name AS area_name, s.name AS site_name,
                m.factor::text AS factor, m.value::float8 AS value, m.unit,
                m.measured_at::text AS measured_at,
                m.measurement_point, m.instrument, m.method,
                m.duration_minutes, m.conditions,
                m.agent, m.limit_value::float8 AS limit_value,
                m.limit_reference,
                m.limits, m.result::text AS result,
                m.evidence_path, m.notes, m.created_at
           FROM sst.environmental_measurements m
           JOIN core.areas a ON a.id = m.area_id
           LEFT JOIN core.sites s ON s.id = a.site_id
          WHERE ${where.join(' AND ')}
          ORDER BY m.measured_at DESC, m.created_at DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function createMeasurement(
  pool: Pool,
  actor: HygieneActor,
  input: MeasurementInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const area = await assertArea(client, actor.tenantId, input.area_id);
      await assertFactorEnabled(client, actor.tenantId, input.factor);
      assertTenantStoragePath(
        actor.tenantId,
        input.evidence_path,
        `${actor.tenantId}/areas/${input.area_id}/evidence/`,
      );
      const limits = FACTOR_LIMITS[input.factor];
      const label = FACTOR_LABELS[input.factor] ?? input.factor;
      const measuredAt = input.measured_at ?? null;
      let evaluation: {
        result: 'compliant' | 'warning' | 'exceeded';
        severity: 'warning' | 'critical' | null;
        reasons: string[];
      };
      let storedLimits: Record<string, unknown> = { ...limits };
      let unit = limits.unit;
      let manualLimit: number | null = null;

      if (limits.manual) {
        if (!input.agent || input.agent.trim().length < 2) {
          throw new AppError(
            'bad_request',
            `Indica el agente, sustancia o tarea evaluada para ${label}`,
            400,
          );
        }
        if (!input.limit_value || input.limit_value <= 0) {
          throw new AppError(
            'bad_request',
            `Ingresa el límite específico aplicable para ${label}`,
            400,
          );
        }
        manualLimit = input.limit_value;
        unit = input.unit?.trim() || limits.unit;
        storedLimits = {
          ...limits,
          unit,
          limit_min: null,
          limit_max: manualLimit,
          warning_min: null,
          warning_max: Number((manualLimit * 0.8).toFixed(4)),
          reference:
            input.limit_reference?.trim() || limits.reference,
          manual: true,
        };
        evaluation = evaluateManualLimit(
          input.value,
          manualLimit,
          label,
          unit,
        );
      } else {
        evaluation = evaluateHygieneValue(input.factor, input.value);
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.environmental_measurements
           (tenant_id, area_id, factor, value, unit, measured_at,
            measurement_point, instrument, method, duration_minutes,
            conditions, agent, limit_value, limit_reference,
            limits, result, evidence_path, notes, created_by)
         VALUES ($1,$2,$3::app.hygiene_factor,$4,$5,
                 COALESCE($6::date, CURRENT_DATE),$7,$8,$9,$10,$11,
                 $12,$13,$14,$15::jsonb,$16::app.hygiene_result,$17,$18,$19)
         RETURNING id`,
        [
          actor.tenantId,
          input.area_id,
          input.factor,
          input.value,
          unit,
          measuredAt,
          input.measurement_point ?? null,
          input.instrument ?? null,
          input.method ?? null,
          input.duration_minutes ?? null,
          input.conditions ?? null,
          input.agent ?? null,
          manualLimit,
          input.limit_reference ?? null,
          JSON.stringify(storedLimits),
          evaluation.result,
          input.evidence_path ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      const measurementId = result.rows[0]!.id;

      if (evaluation.result !== 'compliant' && evaluation.severity) {
        const referenceLimit = limits.manual
          ? manualLimit
          : input.factor === 'illumination'
            ? evaluation.result === 'exceeded'
              ? limits.limit_min
              : limits.warning_min
            : input.factor === 'noise'
              ? evaluation.result === 'exceeded'
                ? limits.limit_max
                : limits.warning_max
              : evaluation.result === 'exceeded'
                ? input.value < (limits.limit_min ?? -Infinity)
                  ? limits.limit_min
                  : limits.limit_max
                : input.value < (limits.warning_min ?? -Infinity)
                  ? limits.warning_min
                  : limits.warning_max;
        const title =
          evaluation.severity === 'critical'
            ? `${label} fuera del límite · ${area.name}`
            : `${label} en alerta preventiva · ${area.name}`;
        const agentText =
          limits.manual && input.agent ? ` Agente/tarea: ${input.agent}.` : '';
        const message =
          `${evaluation.reasons.join(' ')}${agentText} ` +
          `Área: ${area.name}${area.site_name ? ` (${area.site_name})` : ''}.`;

        await createAlert(client, actor.tenantId, {
          sourceType: 'environmental_measurement',
          sourceId: measurementId,
          areaId: input.area_id,
          factor: input.factor,
          severity: evaluation.severity,
          title,
          message,
          protocol:
            evaluation.severity === 'critical'
              ? limits.protocol_critical
              : limits.protocol_warning,
          measuredValue: input.value,
          limitValue: referenceLimit ?? 0,
        });
      }

      return {
        id: measurementId,
        result: evaluation.result,
        severity: evaluation.severity,
        reasons: evaluation.reasons,
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function listDosimetry(
  pool: Pool,
  actor: HygieneActor,
  filters: {
    areaId?: string;
    year?: number;
    employeeId?: string;
    search?: string;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['d.tenant_id = $1', 'd.deleted_at IS NULL'];
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`d.area_id = $${params.length}`);
      }
      if (filters.year) {
        params.push(filters.year);
        where.push(`d.year = $${params.length}`);
      }
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`d.employee_id = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search.trim()}%`);
        where.push(
          `(e.first_name ILIKE $${params.length}
            OR e.last_name ILIKE $${params.length}
            OR e.document_number ILIKE $${params.length})`,
        );
      }
      const result = await client.query(
        `SELECT d.id, d.area_id, a.name AS area_name, s.name AS site_name,
                d.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                e.document_number,
                d.year, d.month, d.dose_msv::float8 AS dose_msv,
                d.annual_accumulated_msv::float8 AS annual_accumulated_msv,
                d.limits, d.result::text AS result,
                d.measured_at::text AS measured_at, d.provider,
                d.document_path, d.notes, d.created_at
           FROM sst.dosimetry_records d
           JOIN hr.employees e ON e.id = d.employee_id
           JOIN core.areas a ON a.id = d.area_id
           LEFT JOIN core.sites s ON s.id = a.site_id
          WHERE ${where.join(' AND ')}
          ORDER BY d.year DESC, d.month DESC, e.first_name`,
        params,
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function createDosimetry(
  pool: Pool,
  actor: HygieneActor,
  input: DosimetryInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const area = await assertArea(client, actor.tenantId, input.area_id);
      await assertFactorEnabled(client, actor.tenantId, 'radiation');
      assertTenantStoragePath(
        actor.tenantId,
        input.document_path,
        `${actor.tenantId}/areas/${input.area_id}/evidence/`,
      );

      const characterization = await client.query<{
        is_radiation_area: boolean;
      }>(
        `SELECT is_radiation_area
           FROM sst.area_characterizations
          WHERE tenant_id = $1
            AND area_id = $2
            AND deleted_at IS NULL`,
        [actor.tenantId, input.area_id],
      );
      if (!characterization.rows[0]?.is_radiation_area) {
        throw new AppError(
          'bad_request',
          'El área debe estar marcada como área de radiaciones ionizantes para registrar dosimetría',
          400,
        );
      }

      const employee = await client.query<{
        id: string;
        full_name: string;
        employment_status: string;
      }>(
        `SELECT id,
                first_name || ' ' || COALESCE(last_name, '') AS full_name,
                employment_status::text AS employment_status
           FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      const employeeRow = employee.rows[0];
      if (!employeeRow) {
        throw new AppError('not_found', 'El colaborador no existe', 404);
      }
      if (employeeRow.employment_status !== 'active') {
        throw new AppError(
          'bad_request',
          'Solo se puede registrar dosimetría de colaboradores activos',
          400,
        );
      }

      const previous = await client.query<{ total: string }>(
        `SELECT COALESCE(sum(dose_msv), 0)::text AS total
           FROM sst.dosimetry_records
          WHERE tenant_id = $1
            AND employee_id = $2
            AND year = $3
            AND month <= $4
            AND deleted_at IS NULL`,
        [actor.tenantId, input.employee_id, input.year, input.month],
      );
      const previousTotal = Number(previous.rows[0]?.total ?? 0);
      const annualAccumulated = Number(
        (previousTotal + input.dose_msv).toFixed(3),
      );
      const evaluation = evaluateDosimetry(
        input.dose_msv,
        annualAccumulated,
      );

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.dosimetry_records
           (tenant_id, area_id, employee_id, year, month, dose_msv,
            annual_accumulated_msv, limits, result, measured_at, provider,
            document_path, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::app.hygiene_result,
                 COALESCE($10::date, CURRENT_DATE),$11,$12,$13,$14)
         RETURNING id`,
        [
          actor.tenantId,
          input.area_id,
          input.employee_id,
          input.year,
          input.month,
          input.dose_msv,
          annualAccumulated,
          JSON.stringify(DOSIMETRY_LIMITS),
          evaluation.result,
          input.measured_at ?? null,
          input.provider ?? null,
          input.document_path ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      const dosimetryId = inserted.rows[0]!.id;

      if (input.month < 12) {
        await client.query(
          `UPDATE sst.dosimetry_records
              SET annual_accumulated_msv = annual_accumulated_msv + $4,
                  result = CASE
                    WHEN dose_msv >= $5
                      OR annual_accumulated_msv + $4 >= $6
                    THEN 'exceeded'::app.hygiene_result
                    WHEN dose_msv >= $7
                      OR annual_accumulated_msv + $4 >= $8
                    THEN 'warning'::app.hygiene_result
                    ELSE 'compliant'::app.hygiene_result
                  END,
                  updated_at = now()
            WHERE tenant_id = $1
              AND employee_id = $2
              AND year = $3
              AND month > $9
              AND deleted_at IS NULL`,
          [
            actor.tenantId,
            input.employee_id,
            input.year,
            input.dose_msv,
            DOSIMETRY_LIMITS.monthly_limit_msv,
            DOSIMETRY_LIMITS.annual_limit_msv,
            DOSIMETRY_LIMITS.monthly_warning_msv,
            DOSIMETRY_LIMITS.annual_warning_msv,
            input.month,
          ],
        );
      }

      if (evaluation.result !== 'compliant' && evaluation.severity) {
        let measuredValue = input.dose_msv;
        let limitValue = DOSIMETRY_LIMITS.monthly_warning_msv;
        if (input.dose_msv >= DOSIMETRY_LIMITS.monthly_limit_msv) {
          limitValue = DOSIMETRY_LIMITS.monthly_limit_msv;
        } else if (annualAccumulated >= DOSIMETRY_LIMITS.annual_limit_msv) {
          measuredValue = annualAccumulated;
          limitValue = DOSIMETRY_LIMITS.annual_limit_msv;
        } else if (input.dose_msv >= DOSIMETRY_LIMITS.monthly_warning_msv) {
          limitValue = DOSIMETRY_LIMITS.monthly_warning_msv;
        } else {
          measuredValue = annualAccumulated;
          limitValue = DOSIMETRY_LIMITS.annual_warning_msv;
        }
        const title =
          evaluation.severity === 'critical'
            ? `Dosis crítica · ${employeeRow.full_name}`
            : `Dosis en alerta preventiva · ${employeeRow.full_name}`;
        const message =
          `${evaluation.reasons.join(' ')} ` +
          `Área: ${area.name}. Periodo: ${input.month}/${input.year}. ` +
          `Acumulado anual: ${annualAccumulated} mSv.`;

        await createAlert(client, actor.tenantId, {
          sourceType: 'dosimetry',
          sourceId: dosimetryId,
          areaId: input.area_id,
          employeeId: input.employee_id,
          factor: 'radiation',
          severity: evaluation.severity,
          title,
          message,
          protocol:
            evaluation.severity === 'critical'
              ? 'Notificar de inmediato al oficial de protección radiológica, aplicar principio ALARA, revisar la dosis acumulada y evaluar restricción de tareas.'
              : 'Revisar la dosis acumulada, verificar el uso del dosímetro y reforzar las medidas de protección radiológica.',
          measuredValue,
          limitValue,
        });
      }

      return {
        id: dosimetryId,
        result: evaluation.result,
        severity: evaluation.severity,
        reasons: evaluation.reasons,
        annual_accumulated_msv: annualAccumulated,
      };
    });
  } catch (e) {
    const pg = e as { code?: string; constraint?: string };
    if (pg.code === '23505' && pg.constraint === 'uq_dosimetry_employee_month') {
      throw new AppError(
        'conflict',
        'Ya existe un registro de dosimetría para ese colaborador en ese mes',
        409,
      );
    }
    throw mapPostgresError(e);
  }
}

export async function listAlerts(
  pool: Pool,
  actor: HygieneActor,
  filters: { status?: string; severity?: string; areaId?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['al.tenant_id = $1', 'al.deleted_at IS NULL'];
      if (filters.status) {
        params.push(filters.status);
        where.push(`al.status = $${params.length}::app.hygiene_alert_status`);
      }
      if (filters.severity) {
        params.push(filters.severity);
        where.push(`al.severity = $${params.length}::app.hygiene_alert_severity`);
      }
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`al.area_id = $${params.length}`);
      }
      const result = await client.query(
        `SELECT al.id, al.source_type, al.source_id, al.area_id,
                a.name AS area_name, s.name AS site_name,
                al.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                al.factor, al.severity::text AS severity,
                al.title, al.message, al.protocol,
                al.measured_value, al.limit_value,
                al.status::text AS status, al.corrective_action,
                al.acknowledged_at, al.closed_at, al.created_at
           FROM sst.hygiene_alerts al
           LEFT JOIN core.areas a ON a.id = al.area_id
           LEFT JOIN core.sites s ON s.id = a.site_id
           LEFT JOIN hr.employees e ON e.id = al.employee_id
          WHERE ${where.join(' AND ')}
          ORDER BY al.created_at DESC
          LIMIT 200`,
        params,
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function acknowledgeAlert(
  pool: Pool,
  actor: HygieneActor,
  id: string,
  correctiveAction: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.hygiene_alerts
            SET status = 'acknowledged',
                corrective_action = $3,
                acknowledged_at = now(),
                acknowledged_by = $4,
                updated_at = now()
          WHERE id = $1
            AND tenant_id = $2
            AND status = 'open'
            AND deleted_at IS NULL
          RETURNING id`,
        [id, actor.tenantId, correctiveAction, actor.userId],
      );
      if (!result.rows[0]) {
        throw new AppError(
          'conflict',
          'La alerta no existe o ya fue atendida',
          409,
        );
      }
      return { id, status: 'acknowledged' };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function closeAlert(
  pool: Pool,
  actor: HygieneActor,
  id: string,
  resolutionNotes: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.hygiene_alerts
            SET status = 'closed',
                corrective_action = CASE
                  WHEN corrective_action IS NULL OR corrective_action = ''
                  THEN 'Cierre: ' || $3
                  ELSE corrective_action || E'\nCierre: ' || $3
                END,
                closed_at = now(),
                closed_by = $4,
                updated_at = now()
          WHERE id = $1
            AND tenant_id = $2
            AND status IN ('open','acknowledged')
            AND deleted_at IS NULL
          RETURNING id`,
        [id, actor.tenantId, resolutionNotes, actor.userId],
      );
      if (!result.rows[0]) {
        throw new AppError(
          'conflict',
          'La alerta no existe o ya fue cerrada',
          409,
        );
      }
      return { id, status: 'closed' };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function getDashboard(
  pool: Pool,
  actor: HygieneActor,
  filters: { year?: number; areaId?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const year = filters.year ?? new Date().getFullYear();
      const areaParam = filters.areaId ?? null;

      const monthly = await client.query(
        `SELECT factor::text AS factor,
                extract(month from measured_at)::int AS month,
                count(*)::int AS count,
                round(avg(value)::numeric, 2)::float8 AS avg_value,
                max(value)::float8 AS max_value,
                min(value)::float8 AS min_value,
                count(*) FILTER (WHERE result = 'warning')::int AS warnings,
                count(*) FILTER (WHERE result = 'exceeded')::int AS exceeded
           FROM sst.environmental_measurements
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND extract(year from measured_at) = $2
            AND ($3::uuid IS NULL OR area_id = $3)
          GROUP BY factor, month
          ORDER BY factor, month`,
        [actor.tenantId, year, areaParam],
      );

      const annual = await client.query(
        `SELECT factor::text AS factor,
                extract(year from measured_at)::int AS year,
                count(*)::int AS count,
                round(avg(value)::numeric, 2)::float8 AS avg_value,
                max(value)::float8 AS max_value
           FROM sst.environmental_measurements
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND ($2::uuid IS NULL OR area_id = $2)
          GROUP BY factor, year
          ORDER BY year, factor`,
        [actor.tenantId, areaParam],
      );

      const dosimetryMonthly = await client.query(
        `SELECT month,
                count(*)::int AS count,
                round(sum(dose_msv)::numeric, 3)::float8 AS total_msv,
                max(dose_msv)::float8 AS max_msv
           FROM sst.dosimetry_records
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND year = $2
            AND ($3::uuid IS NULL OR area_id = $3)
          GROUP BY month
          ORDER BY month`,
        [actor.tenantId, year, areaParam],
      );

      const dosimetryAnnual = await client.query(
        `SELECT year,
                count(*)::int AS count,
                round(sum(dose_msv)::numeric, 3)::float8 AS total_msv,
                max(annual_accumulated_msv)::float8 AS max_annual_msv
           FROM sst.dosimetry_records
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND ($2::uuid IS NULL OR area_id = $2)
          GROUP BY year
          ORDER BY year`,
        [actor.tenantId, areaParam],
      );

      const alerts = await client.query<{
        status: string;
        severity: string;
        count: number;
      }>(
        `SELECT status::text AS status, severity::text AS severity,
                count(*)::int AS count
           FROM sst.hygiene_alerts
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND ($2::uuid IS NULL OR area_id = $2)
          GROUP BY status, severity`,
        [actor.tenantId, areaParam],
      );

      const recentAlerts = await client.query(
        `SELECT al.id, al.factor, al.severity::text AS severity,
                al.title, al.message, al.status::text AS status,
                al.created_at, a.name AS area_name
           FROM sst.hygiene_alerts al
           LEFT JOIN core.areas a ON a.id = al.area_id
          WHERE al.tenant_id = $1
            AND al.deleted_at IS NULL
            AND ($2::uuid IS NULL OR al.area_id = $2)
          ORDER BY al.created_at DESC
          LIMIT 10`,
        [actor.tenantId, areaParam],
      );

      const areas = await client.query<{
        total: number;
        characterized: number;
        radiation: number;
      }>(
        `SELECT count(*)::int AS total,
                count(*) FILTER (
                  WHERE c.status = 'characterized'
                )::int AS characterized,
                count(*) FILTER (
                  WHERE c.is_radiation_area
                )::int AS radiation
           FROM core.areas a
           LEFT JOIN sst.area_characterizations c
             ON c.tenant_id = a.tenant_id
            AND c.area_id = a.id
            AND c.deleted_at IS NULL
          WHERE a.tenant_id = $1
            AND a.deleted_at IS NULL`,
        [actor.tenantId],
      );

      const alertSummary = alerts.rows.reduce(
        (acc, row) => {
          if (row.status === 'open') acc.open += row.count;
          if (row.status === 'acknowledged') acc.acknowledged += row.count;
          if (row.status === 'closed') acc.closed += row.count;
          if (row.status === 'open' && row.severity === 'critical') {
            acc.critical_open += row.count;
          }
          if (row.status === 'open' && row.severity === 'warning') {
            acc.warning_open += row.count;
          }
          return acc;
        },
        {
          open: 0,
          acknowledged: 0,
          closed: 0,
          critical_open: 0,
          warning_open: 0,
        },
      );

      return {
        year,
        monthly: monthly.rows,
        annual: annual.rows,
        dosimetry_monthly: dosimetryMonthly.rows,
        dosimetry_annual: dosimetryAnnual.rows,
        alerts: alertSummary,
        recent_alerts: recentAlerts.rows,
        areas: areas.rows[0] ?? {
          total: 0,
          characterized: 0,
          radiation: 0,
        },
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function getHygieneConfig(
  pool: Pool,
  actor: HygieneActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const enabled = await getEnabledFactors(client, actor.tenantId);
      return {
        items: HYGIENE_CATALOG.map((item) => ({
          ...item,
          enabled: enabled.has(item.code),
        })),
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function updateHygieneConfig(
  pool: Pool,
  actor: HygieneActor,
  enabledCodes: string[],
) {
  const unknown = enabledCodes.filter((code) => !HYGIENE_FACTOR_CODES.has(code));
  if (unknown.length > 0) {
    throw new AppError(
      'bad_request',
      `Factores no reconocidos: ${unknown.join(', ')}`,
      400,
    );
  }
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const enabled = new Set(enabledCodes);
      for (const item of HYGIENE_CATALOG) {
        await client.query(
          `INSERT INTO sst.hygiene_factor_settings
             (tenant_id, factor_code, is_enabled, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,now())
           ON CONFLICT (tenant_id, factor_code)
           DO UPDATE SET is_enabled = EXCLUDED.is_enabled,
                         updated_by = EXCLUDED.updated_by,
                         updated_at = now()`,
          [actor.tenantId, item.code, enabled.has(item.code), actor.userId],
        );
      }
      return {
        items: HYGIENE_CATALOG.map((item) => ({
          ...item,
          enabled: enabled.has(item.code),
        })),
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export function getHygieneLimits() {
  return {
    factors: FACTOR_LIMITS,
    labels: FACTOR_LABELS,
    dosimetry: DOSIMETRY_LIMITS,
  };
}
