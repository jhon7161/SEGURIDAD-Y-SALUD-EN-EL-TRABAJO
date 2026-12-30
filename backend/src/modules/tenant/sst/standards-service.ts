import { checkEvidenceObject } from './evidence-storage.js';
import { assertCycleEditable, resolveSstYear } from './year.js';
import { evidenceYearSql, evidenceBlockSql, bogotaDateSql } from './evidence-policy.js';
import { applyDocumentReview, type reviewInput } from './document-review.js';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import {
  assertNewDesignation,
  clearSstDesignation,
  lockSstResponsible,
  retireSstDesignation,
  saveSstDesignation,
} from './responsible-service.js';
import { resolveResponsibilityIdentity } from './responsibility-identity.js';
import type {
  CreateResponsibilityInput,
  CreateStandardEvidenceInput,
  ReplaceCommitteeResponsibilitiesInput,
  UpdateResponsibilityInput,
} from './standards-schemas.js';

export interface StandardsActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

async function ctx(client: PoolClient, actor: StandardsActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

/**
 * Evidencias que pueden contener información clínica. Solo las consulta
 * quien tiene sst.medical.read; el resto de roles ve el estado del estándar.
 */
const CLINICAL_EVIDENCE_STANDARDS = [
  '3.1.1',
  '3.1.4',
  '3.1.5',
  '3.1.6',
  '3.1.7',
] as const;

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

async function assertClinicalEvidenceAccess(
  client: PoolClient,
  standardCode?: string | null,
): Promise<void> {
  if (!standardCode) return;
  if (
    !CLINICAL_EVIDENCE_STANDARDS.includes(
      standardCode as (typeof CLINICAL_EVIDENCE_STANDARDS)[number],
    )
  ) {
    return;
  }
  if (await hasPermission(client, 'sst.medical.read')) return;
  throw new AppError(
    'forbidden',
    'La evidencia clínica solo la ve el responsable de SST',
    403,
  );
}

async function assertStandard(
  client: PoolClient,
  code: string | null | undefined,
): Promise<void> {
  if (!code) return;
  const result = await client.query(
    `SELECT 1 FROM sst.standards_catalog
      WHERE code = $1 AND deleted_at IS NULL`,
    [code],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El estándar no existe', 400);
  }
}

async function assertEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string | null | undefined,
): Promise<void> {
  if (!employeeId) return;
  const result = await client.query(
    `SELECT 1 FROM hr.employees
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'El colaborador no pertenece a la empresa',
      400,
    );
  }
}

async function assertPosition(
  client: PoolClient,
  tenantId: string,
  positionId: string | null | undefined,
): Promise<void> {
  if (!positionId) return;
  const result = await client.query(
    `SELECT 1 FROM core.positions
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [positionId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'El cargo no pertenece a la empresa',
      400,
    );
  }
}

async function assertMembership(
  client: PoolClient,
  tenantId: string,
  userId: string | null | undefined,
): Promise<void> {
  if (!userId) return;
  const result = await client.query(
    `SELECT 1 FROM core.memberships
      WHERE user_id = $1 AND tenant_id = $2 AND status = 'active' AND deleted_at IS NULL`,
    [userId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'El usuario no pertenece a la empresa',
      400,
    );
  }
}

export async function verifyStoredEvidence(pool: Pool, actor: StandardsActor, id: string) {
  const path = await withTransaction(pool, async client => {
    await ctx(client, actor);
    const { rows } = await client.query<{standard_code: string; file_path: string}>(
      `SELECT standard_code, file_path FROM sst.standard_evidence
       WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL`, [actor.tenantId, id]);
    if (!rows[0]) throw new AppError('not_found', 'Evidencia no encontrada', 404);
    await assertClinicalEvidenceAccess(client, rows[0].standard_code);
    return rows[0].file_path;
  });
  return checkEvidenceObject(actor.tenantId, path);
}

export async function reviewEvidence(pool: Pool, actor: StandardsActor, id: string, input: ReturnType<typeof reviewInput.parse>) {
  if (input.decision === 'approve') await verifyStoredEvidence(pool, actor, id);
  return withTransaction(pool, async client => {
    await ctx(client, actor);
    const { rows } = await client.query(
      `SELECT id, standard_code, ${evidenceYearSql} AS year, expires_at < ${bogotaDateSql} AS expired
       FROM sst.standard_evidence e WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL FOR UPDATE`,
      [actor.tenantId,id]);
    if (!rows[0]) throw new AppError('not_found','Evidencia no encontrada',404);
    await assertClinicalEvidenceAccess(client, rows[0].standard_code);
    await assertCycleEditable(client, actor.tenantId, rows[0].year);
    return applyDocumentReview(client, actor.tenantId, actor.userId, rows[0], input);
  });
}

export async function listStandardEvidence(
  pool: Pool,
  actor: StandardsActor,
  standardCode?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const canReadMedical = await hasPermission(client, 'sst.medical.read');
      await assertClinicalEvidenceAccess(client, standardCode);
      const params: unknown[] = [actor.tenantId];
      let filter = '';
      if (standardCode) {
        params.push(standardCode);
        filter = ` AND e.standard_code = $${params.length}`;
      } else if (!canReadMedical) {
        filter = ` AND e.standard_code NOT IN ('3.1.1','3.1.4','3.1.5','3.1.6','3.1.7')`;
      }
      const result = await client.query(
        `SELECT e.id, e.standard_code, e.title, e.entity_name, e.file_path,
                e.file_name, e.mime_type, e.signed_date::text, e.notes,
                e.uploaded_by, e.created_at,
                CASE WHEN dr.id IS NOT NULL THEN jsonb_build_object(
                  'code',dr.metadata->>'code','version',dr.metadata->'version',
                  'status',dr.status,'owner',coalesce(own.full_name,own.email),
                  'reviewer',coalesce(rev.full_name,rev.email),'note',dr.metadata->>'note',
                  'decided_at',dr.metadata->>'decided_at') END AS document_review,
                e.expires_at::text, ${evidenceYearSql} AS year, e.retention_until::text, ${evidenceBlockSql} AS verification_block,
                e.related_standard_codes, e.source_type, e.source_id,
                CASE
                  WHEN e.expires_at IS NULL THEN 'valid'
                  WHEN e.expires_at < ${bogotaDateSql} THEN 'expired'
                  WHEN e.expires_at <= ${bogotaDateSql} + 30 THEN 'expiring'
                  ELSE 'valid'
                END AS validity,
                coalesce(m.full_name, 'Usuario SST') AS uploaded_by_name
           FROM sst.standard_evidence e
           LEFT JOIN sst.management_records dr ON dr.tenant_id=e.tenant_id AND dr.deleted_at IS NULL
             AND dr.record_type='archivo' AND dr.metadata->>'source'='document_review' AND dr.metadata->>'evidence_id'=e.id::text
           LEFT JOIN core.memberships own ON own.tenant_id=e.tenant_id AND own.user_id=dr.responsible_user_id AND own.deleted_at IS NULL
           LEFT JOIN core.memberships rev ON rev.tenant_id=e.tenant_id AND rev.user_id::text=dr.metadata->>'reviewer' AND rev.deleted_at IS NULL
           LEFT JOIN core.memberships m
             ON m.user_id = e.uploaded_by
            AND m.tenant_id = e.tenant_id
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            ${filter}
          ORDER BY e.created_at DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createStandardEvidence(
  pool: Pool,
  actor: StandardsActor,
  input: CreateStandardEvidenceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertStandard(client, input.standard_code);
      await assertClinicalEvidenceAccess(client, input.standard_code);
      const year = input.year ?? (input.signed_date
        ? Number(input.signed_date.slice(0, 4))
        : await resolveSstYear(client, actor.tenantId));
      await assertCycleEditable(client, actor.tenantId, year);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.standard_evidence
           (tenant_id, standard_code, title, entity_name, file_path, file_name,
            mime_type, signed_date, expires_at, notes, uploaded_by, year,
            retention_until, related_standard_codes, source_type, source_id)
         VALUES (
           $1, $2, $3, $4, $5, $6, 'application/pdf', $7::date, $8::date, $9,
           $10,
           $14::integer,
           (COALESCE($7::date, ${bogotaDateSql}) + interval '20 years')::date,
           $11::text[], $12, $13
         )
         RETURNING id`,
        [
          actor.tenantId,
          input.standard_code,
          input.title,
          input.entity_name ?? null,
          input.file_path,
          input.file_name ?? null,
          input.signed_date ?? null,
          input.expires_at ?? null,
          input.notes ?? null,
          actor.userId,
          input.related_standard_codes ?? [],
          input.source_type ?? null,
          input.source_id ?? null,
          year,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteStandardEvidence(
  pool: Pool,
  actor: StandardsActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{ standard_code: string; year: number }>(
        `SELECT standard_code, ${evidenceYearSql} AS year
           FROM sst.standard_evidence e
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL FOR UPDATE`,
        [id, actor.tenantId],
      );
      if (existing.rowCount === 0) {
        throw new AppError('not_found', 'Evidencia no encontrada', 404);
      }
      await assertClinicalEvidenceAccess(
        client,
        existing.rows[0]!.standard_code,
      );
      await assertCycleEditable(client, actor.tenantId, existing.rows[0]!.year);
      const tracked = await client.query(
        `SELECT 1 FROM sst.management_records WHERE tenant_id=$1 AND deleted_at IS NULL
         AND record_type='archivo' AND metadata->>'source'='document_review' AND metadata->>'evidence_id'=$2 LIMIT 1`,
        [actor.tenantId,id]);
      if (tracked.rows.length) throw new AppError('conflict','La versión está en el historial documental. Registra una nueva versión para reemplazarla.',409);
      const result = await client.query(
        `UPDATE sst.standard_evidence
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Evidencia no encontrada', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listResponsibilities(
  pool: Pool,
  actor: StandardsActor,
  filters: { standardCode?: string; audience?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL'];
      if (filters.standardCode) {
        params.push(filters.standardCode);
        where.push(`r.standard_code = $${params.length}`);
      }
      if (filters.audience) {
        params.push(filters.audience);
        where.push(`r.audience = $${params.length}`);
      }
      const result = await client.query(
        `SELECT r.id, r.standard_code, r.audience, r.user_id, r.employee_id,
                r.position_id, r.responsibility, r.evidence_path,
                r.signed_date::text, r.status, r.created_at, r.updated_at,
                sr.full_name, sr.end_date::text, sr.change_reason, sr.change_notes,
                sr.license_number, sr.license_expires_at::text, sr.license_file_path,
                sr.course_date::text, sr.course_expires_at::text, sr.course_file_path,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                coalesce(sr.document_number, e.document_number) AS document_number,
                coalesce(sr.position_name, p.name) AS position_name,
                s.name AS site_name,
                m.email AS user_email,
                coalesce(m.full_name, m.email) AS user_name
           FROM sst.responsibility_assignments r
           LEFT JOIN sst.sst_responsibles sr ON sr.id = r.id AND sr.tenant_id = r.tenant_id
           LEFT JOIN hr.employees e ON e.id = r.employee_id
           LEFT JOIN core.positions p ON p.id = r.position_id
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.memberships m
             ON m.user_id = r.user_id AND m.tenant_id = r.tenant_id
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE r.audience
              WHEN 'sst_responsible' THEN 1
              WHEN 'manager' THEN 2
              WHEN 'all_workers' THEN 3
              WHEN 'standard' THEN 4
              ELSE 5
            END,
            r.created_at DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listMyResponsibilities(
  pool: Pool,
  actor: StandardsActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `SELECT r.id, r.standard_code, r.audience, r.user_id, r.employee_id,
                r.position_id, r.responsibility, r.evidence_path,
                r.signed_date::text, r.status, r.created_at, r.updated_at,
                sr.full_name, sr.end_date::text, sr.change_reason, sr.change_notes,
                sr.license_number, sr.license_expires_at::text, sr.license_file_path,
                sr.course_date::text, sr.course_expires_at::text, sr.course_file_path,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                coalesce(sr.document_number, e.document_number) AS document_number,
                coalesce(sr.position_name, p.name) AS position_name,
                s.name AS site_name,
                m.email AS user_email,
                coalesce(m.full_name, m.email) AS user_name
           FROM sst.responsibility_assignments r
           LEFT JOIN sst.sst_responsibles sr ON sr.id = r.id AND sr.tenant_id = r.tenant_id
           LEFT JOIN hr.employees e ON e.id = r.employee_id
           LEFT JOIN core.positions p ON p.id = r.position_id
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.memberships m
             ON m.user_id = r.user_id AND m.tenant_id = r.tenant_id
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.status = 'active'
            AND (
              r.employee_id = app.current_employee_id()
              OR r.user_id = app.current_user_id()
              OR r.audience = 'all_workers'
            )
          ORDER BY
            CASE r.audience
              WHEN 'sst_responsible' THEN 1
              WHEN 'copasst' THEN 2
              WHEN 'convivencia' THEN 3
              WHEN 'manager' THEN 4
              WHEN 'all_workers' THEN 5
              ELSE 6
            END,
            r.created_at DESC`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createResponsibility(
  pool: Pool,
  actor: StandardsActor,
  input: CreateResponsibilityInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertStandard(client, input.standard_code);
      await assertEmployee(client, actor.tenantId, input.employee_id);
      await assertPosition(client, actor.tenantId, input.position_id);
      await assertMembership(client, actor.tenantId, input.user_id);
      const identity = await resolveResponsibilityIdentity(
        client,
        actor.tenantId,
        input.employee_id,
        input.user_id,
      );

      if (
        input.designation &&
        (input.audience !== 'sst_responsible' || input.status === 'inactive')
      ) {
        throw new AppError(
          'bad_request',
          'La designación requiere un responsable SST activo.',
          400,
        );
      }
      if (input.audience === 'sst_responsible')
        await lockSstResponsible(client, actor);
      if (input.audience === 'sst_responsible' && input.status !== 'inactive')
        await assertNewDesignation(client, actor);

      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.responsibility_assignments
           (tenant_id, standard_code, audience, user_id, employee_id,
            position_id, responsibility, evidence_path, signed_date, status,
            created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::date,COALESCE($10,'active'),$11)
         RETURNING id`,
        [
          actor.tenantId,
          input.standard_code ?? null,
          input.audience,
          identity.userId,
          identity.employeeId,
          input.position_id ?? null,
          input.responsibility,
          input.evidence_path ?? null,
          input.signed_date ?? null,
          input.status ?? 'active',
          actor.userId,
        ],
      );
      const id = result.rows[0]!.id;
      if (input.designation) {
        await saveSstDesignation(
          client,
          actor,
          {
            id,
            employee_id: identity.employeeId,
            user_id: identity.userId,
            signed_date: input.signed_date ?? null,
            evidence_path: input.evidence_path ?? null,
          },
          input.designation,
        );
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateResponsibility(
  pool: Pool,
  actor: StandardsActor,
  id: string,
  input: UpdateResponsibilityInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await lockSstResponsible(client, actor);
      const existing = await client.query<{
        id: string;
        standard_code: string | null;
        audience: string;
        user_id: string | null;
        employee_id: string | null;
        position_id: string | null;
        responsibility: string;
        evidence_path: string | null;
        signed_date: string | null;
        status: string;
      }>(
        `SELECT id, standard_code, audience, user_id, employee_id, position_id,
                responsibility, evidence_path, signed_date::text, status
           FROM sst.responsibility_assignments
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const row = existing.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Responsabilidad no encontrada', 404);
      }
      const merged = { ...row, ...input };
      if (
        row.audience === 'sst_responsible' &&
        (merged.employee_id !== row.employee_id ||
          merged.user_id !== row.user_id ||
          merged.audience !== row.audience)
      ) {
        throw new AppError(
          'bad_request',
          'Para cambiar de persona, retira la designación y crea una nueva.',
          400,
        );
      }
      if (
        row.audience === 'sst_responsible' &&
        row.status === 'active' &&
        merged.status !== 'active' &&
        !input.retirement
      ) {
        throw new AppError(
          'bad_request',
          'Usa la acción de retiro para cerrar la designación.',
          400,
        );
      }
      if (input.designation || input.retirement) {
        if (
          row.audience !== 'sst_responsible' ||
          row.status !== 'active' ||
          (input.designation && input.retirement)
        ) {
          throw new AppError(
            'conflict',
            'Solo se puede modificar la designación SST vigente.',
            409,
          );
        }
        if (input.designation) {
          const identity = await client.query<{
            full_name: string | null;
            document_number: string | null;
          }>(
            `SELECT full_name, document_number FROM sst.sst_responsibles
              WHERE id = $1 AND tenant_id = $2`,
            [id, actor.tenantId],
          );
          const person = identity.rows[0];
          if (
            person &&
            (input.designation.full_name !== person.full_name ||
              input.designation.document_number !==
                (person.document_number ?? ''))
          ) {
            throw new AppError(
              'bad_request',
              'Para cambiar de persona, retira la designación y crea una nueva.',
              400,
            );
          }
        }
        if (input.designation && merged.status !== 'active') {
          throw new AppError(
            'bad_request',
            'Usa la acción de retiro para cerrar la designación.',
            400,
          );
        }
        if (input.retirement) {
          if (Object.keys(input).some((key) => key !== 'retirement')) {
            throw new AppError(
              'bad_request',
              'El retiro solo admite fecha, motivo y observaciones.',
              400,
            );
          }
          await retireSstDesignation(client, actor, id, input.retirement);
          merged.status = 'inactive';
        }
      }
      await assertStandard(client, merged.standard_code);
      await assertEmployee(client, actor.tenantId, merged.employee_id);
      await assertPosition(client, actor.tenantId, merged.position_id);
      await assertMembership(client, actor.tenantId, merged.user_id);
      const identity = await resolveResponsibilityIdentity(
        client,
        actor.tenantId,
        merged.employee_id,
        merged.user_id,
      );
      merged.employee_id = identity.employeeId;
      merged.user_id = identity.userId;
      if (
        row.audience === 'sst_responsible' &&
        row.status === 'inactive' &&
        merged.status === 'active'
      ) {
        throw new AppError(
          'conflict',
          'Una designación retirada no se reactiva. Crea una nueva designación.',
          409,
        );
      }
      if (row.audience === 'sst_responsible' && row.status === 'inactive') {
        throw new AppError(
          'conflict',
          'Una designación retirada está en solo lectura.',
          409,
        );
      }
      if (
        row.audience !== 'sst_responsible' &&
        merged.audience === 'sst_responsible' &&
        merged.status === 'active'
      ) {
        await assertNewDesignation(client, actor);
      }
      await client.query(
        `UPDATE sst.responsibility_assignments
            SET standard_code = $2,
                audience = $3,
                user_id = $4,
                employee_id = $5,
                position_id = $6,
                responsibility = $7,
                evidence_path = $8,
                signed_date = $9::date,
                status = $10,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $11`,
        [
          id,
          merged.standard_code,
          merged.audience,
          merged.user_id,
          merged.employee_id,
          merged.position_id,
          merged.responsibility,
          merged.evidence_path,
          merged.signed_date,
          merged.status,
          actor.tenantId,
        ],
      );
      if (input.designation)
        await saveSstDesignation(client, actor, merged, input.designation);
      if (input.retirement)
        await clearSstDesignation(client, actor, input.retirement.year);
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteResponsibility(
  pool: Pool,
  actor: StandardsActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await lockSstResponsible(client, actor);
      const designation = await client.query(
        `SELECT id FROM sst.responsibility_assignments
          WHERE id = $1 AND tenant_id = $2 AND audience = 'sst_responsible' AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (designation.rowCount)
        throw new AppError(
          'conflict',
          'Retira al responsable desde el estándar 1.1.1 para conservar su período e historial.',
          409,
        );
      const result = await client.query(
        `UPDATE sst.responsibility_assignments
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Responsabilidad no encontrada', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * Reemplaza en una sola transacción las responsabilidades genéricas de comités
 * por las responsabilidades específicas de presidente, secretario, principales
 * y suplentes. Evita decenas de solicitudes individuales desde la interfaz.
 */
export async function replaceCommitteeResponsibilities(
  pool: Pool,
  actor: StandardsActor,
  input: ReplaceCommitteeResponsibilitiesInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const resolvedResponsibilities = [];
      for (const item of input.responsibilities) {
        await assertStandard(client, item.standard_code);
        await assertEmployee(client, actor.tenantId, item.employee_id);
        await assertPosition(client, actor.tenantId, item.position_id);
        await assertMembership(client, actor.tenantId, item.user_id);
        const identity = await resolveResponsibilityIdentity(
          client,
          actor.tenantId,
          item.employee_id,
          item.user_id,
        );
        resolvedResponsibilities.push({ item, identity });
      }

      let deleted = 0;
      if (input.delete_ids.length > 0) {
        const result = await client.query(
          `UPDATE sst.responsibility_assignments
              SET deleted_at = now(), updated_at = now()
            WHERE tenant_id = $1
              AND id = ANY($2::uuid[])
              AND deleted_at IS NULL
              AND audience IN ('copasst', 'convivencia', 'manager')`,
          [actor.tenantId, input.delete_ids],
        );
        deleted = result.rowCount ?? 0;
      }

      for (const { item, identity } of resolvedResponsibilities) {
        await client.query(
          `INSERT INTO sst.responsibility_assignments
             (tenant_id, standard_code, audience, user_id, employee_id,
              position_id, responsibility, signed_date, status, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,'active',$9)`,
          [
            actor.tenantId,
            item.standard_code ?? null,
            item.audience,
            identity.userId,
            identity.employeeId,
            item.position_id ?? null,
            item.responsibility,
            item.signed_date ?? null,
            actor.userId,
          ],
        );
      }

      return { deleted, inserted: input.responsibilities.length };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * Sugiere trabajadores de alto riesgo combinando la matriz GTC 45 con el
 * cargo y el área del colaborador. El frontend los incorpora al estándar 1.1.5.
 */
export async function listHighRiskCandidates(
  pool: Pool,
  actor: StandardsActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `WITH high_risks AS (
           SELECT r.position_id, r.area_id, r.risk_level::text AS risk_level,
                  r.risk_score, h.name AS hazard_name, h.factor::text AS factor,
                  CASE
                    WHEN h.factor = 'biologico' THEN 'BIOLOGICAL'
                    WHEN h.factor = 'psicosocial' THEN 'PSYCHOSOCIAL'
                    WHEN h.factor = 'biomecanico' THEN 'ERGONOMIC'
                    WHEN h.factor = 'quimico' THEN 'HAZARDOUS_CHEMICALS'
                    WHEN h.name ILIKE '%ruido%' THEN 'NOISE'
                    WHEN h.name ILIKE '%vibraci%' THEN 'VIBRATION'
                    WHEN h.name ILIKE '%radiaciones ionizantes%' THEN 'IONIZING_RADIATION'
                    WHEN h.name ILIKE '%altura%' THEN 'HEIGHTS'
                    WHEN h.name ILIKE '%confinado%' THEN 'CONFINED_SPACES'
                    WHEN h.name ILIKE '%el%ctric%' THEN 'ELECTRICAL'
                    WHEN h.name ILIKE '%temperatura%' OR h.name ILIKE '%calor%' THEN 'HEAT'
                    WHEN h.name ILIKE '%tr%nsito%' OR h.name ILIKE '%conducci%' THEN 'DRIVING'
                    ELSE NULL
                  END AS critical_activity_code
             FROM sst.risk_assessments r
             JOIN sst.hazard_catalog h ON h.id = r.hazard_id
            WHERE r.tenant_id = $1
              AND r.deleted_at IS NULL
              AND r.risk_level IN ('importante','intolerable')
         ),
         mapped AS (
           SELECT * FROM high_risks WHERE critical_activity_code IS NOT NULL
         )
         SELECT DISTINCT ON (e.id, m.critical_activity_code)
                e.id AS employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                e.position_id, p.name AS position_name,
                e.area_id, a.name AS area_name,
                m.critical_activity_code,
                c.name AS critical_activity_name,
                m.risk_level, m.hazard_name
           FROM hr.employees e
           JOIN mapped m ON (
             (m.position_id IS NOT NULL AND m.position_id = e.position_id)
             OR (m.area_id IS NOT NULL AND m.area_id = e.area_id)
           )
           JOIN sst.critical_activity_catalog c
             ON c.code = m.critical_activity_code AND c.is_active
           LEFT JOIN core.positions p ON p.id = e.position_id
           LEFT JOIN core.areas a ON a.id = e.area_id
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated','inactive')
          ORDER BY e.id, m.critical_activity_code, m.risk_score DESC`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
