import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  CreateComplianceInput,
  ShiftAssignmentInput,
  UnlockComplianceInput,
  UpdateComplianceInput,
} from './schemas.js';

export interface ComplianceActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId?: string | null;
}

async function ctx(client: PoolClient, actor: ComplianceActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function refresh(client: PoolClient, tenantId: string) {
  await client.query('SELECT app.refresh_compliance_statuses($1)', [tenantId]);
}

export async function listCompliance(
  pool: Pool,
  actor: ComplianceActor,
  filters: { employeeId?: string; status?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await refresh(client, actor.tenantId);

      const wide = await client.query<{ wide: boolean }>(
        'SELECT app.has_tenant_wide_access() AS wide',
      );
      const roleRows = await client.query<{ code: string }>(
        `SELECT DISTINCT r.code
           FROM core.memberships m
           JOIN core.membership_roles mr ON mr.membership_id = m.id
           JOIN core.roles r ON r.id = mr.role_id
          WHERE m.tenant_id = $1
            AND m.user_id = $2
            AND m.status = 'active'
            AND m.deleted_at IS NULL
            AND r.deleted_at IS NULL`,
        [actor.tenantId, actor.userId],
      );
      const roles = new Set(roleRows.rows.map((row) => row.code));
      const isCompanyAdmin =
        Boolean(wide.rows[0]?.wide) || roles.has('company_admin');
      const areaByRole: Record<string, string> = {
        th_manager: 'th',
        th_analyst: 'th',
        hr_manager: 'th',
        sst_manager: 'sst',
        national_sst_coordinator: 'sst',
        nm_manager: 'nm',
        jr_manager: 'jr',
      };
      const allowedAreas = [
        ...new Set(
          [...roles]
            .map((role) => areaByRole[role])
            .filter((area): area is string => Boolean(area)),
        ),
      ];

      const params: unknown[] = [actor.tenantId];
      const where = ['c.tenant_id = $1', 'c.deleted_at IS NULL'];
      if (!isCompanyAdmin) {
        if (allowedAreas.length > 0) {
          params.push(allowedAreas);
          where.push(`c.responsible_area::text = ANY($${params.length}::text[])`);
        } else if (actor.employeeId) {
          params.push(actor.employeeId);
          where.push(`c.employee_id = $${params.length}`);
        } else {
          where.push('1 = 0');
        }
      }
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`c.employee_id = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`c.status = $${params.length}::app.compliance_status`);
      }
      const r = await client.query(
        `SELECT c.id, c.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                c.contract_id, c.document_type::text AS document_type,
                c.responsible_area::text AS responsible_area,
                c.is_required, c.unlock_count, c.commitment_file_path,
                c.title, c.file_path, c.issued_at, c.expires_at,
                c.grace_ends_at, c.status::text AS status,
                c.last_uploaded_at, c.unlocked_until, c.notes,
                CASE WHEN c.expires_at IS NULL THEN NULL
                     ELSE (c.expires_at - current_date) END AS days_remaining
           FROM hr.document_compliance c
           JOIN hr.employees e ON e.id = c.employee_id
          WHERE ${where.join(' AND ')}
          ORDER BY c.expires_at NULLS LAST, c.title`,
        params,
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createCompliance(
  pool: Pool,
  actor: ComplianceActor,
  input: CreateComplianceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.file_path);
      const emp = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (emp.rowCount === 0) throw new AppError('bad_request', 'El colaborador no existe', 400);
      const r = await client.query<{ id: string }>(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, contract_id, document_type, responsible_area,
            is_required, title, file_path, issued_at, expires_at, notes,
            last_uploaded_at, created_by)
         VALUES ($1,$2,$3,$4::app.compliance_document_type,$5::app.compliance_area,
                 $6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING id`,
        [actor.tenantId, input.employee_id, input.contract_id ?? null,
         input.document_type, input.responsible_area, input.is_required,
         input.title, input.file_path ?? null, input.issued_at ?? null,
         input.expires_at ?? null, input.notes ?? null,
         input.file_path ? new Date() : null, actor.userId],
      );
      await refresh(client, actor.tenantId);
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateCompliance(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: UpdateComplianceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.file_path);
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      if (input.title !== undefined) { fields.push(`title = $${i++}`); vals.push(input.title); }
      if (input.file_path !== undefined) {
        fields.push(`file_path = $${i++}`);
        vals.push(input.file_path);
        fields.push(`last_uploaded_at = now()`);
      }
      if (input.issued_at !== undefined) { fields.push(`issued_at = $${i++}`); vals.push(input.issued_at); }
      if (input.expires_at !== undefined) {
        fields.push(`expires_at = $${i++}`);
        vals.push(input.expires_at);
        fields.push(`grace_ends_at = NULL`);
        fields.push(`status = 'valid'::app.compliance_status`);
      }
      if (input.notes !== undefined) { fields.push(`notes = $${i++}`); vals.push(input.notes); }
      if (input.responsible_area !== undefined) {
        fields.push(`responsible_area = $${i++}::app.compliance_area`);
        vals.push(input.responsible_area);
      }
      if (input.document_type !== undefined) { fields.push(`document_type = $${i++}::app.compliance_document_type`); vals.push(input.document_type); }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query(
        `UPDATE hr.document_compliance SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL RETURNING id`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Documento no encontrado', 404);
      await refresh(client, actor.tenantId);
      return { id: r.rows[0].id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function uploadOwnCompliance(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: { file_path: string; issued_at?: string | null },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.file_path);
      const own = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees
          WHERE tenant_id = $1 AND user_id = $2 AND deleted_at IS NULL
          ORDER BY created_at
          LIMIT 1`,
        [actor.tenantId, actor.userId],
      );
      const employee = own.rows[0];
      if (!employee) {
        throw new AppError(
          'not_found',
          'Tu usuario no está vinculado a un colaborador de la empresa',
          404,
        );
      }
      const document = await client.query<{ document_type: string }>(
        `SELECT document_type::text
           FROM hr.document_compliance
          WHERE id = $1
            AND tenant_id = $2
            AND employee_id = $3
            AND deleted_at IS NULL`,
        [id, actor.tenantId, employee.id],
      );
      const documentType = document.rows[0]?.document_type;
      if (!documentType) {
        throw new AppError('not_found', 'Documento no encontrado', 404);
      }
      const selfUploadTypes = [
        'diploma',
        'course',
        'certificate',
        'vaccine',
        'other',
        'induction',
      ];
      if (!selfUploadTypes.includes(documentType)) {
        throw new AppError(
          'forbidden',
          'Las afiliaciones y documentos contractuales los gestiona la empresa. Solo puedes subir tus documentos personales y el certificado de inducción.',
          403,
        );
      }
      const updated = await client.query<{ id: string }>(
        `UPDATE hr.document_compliance
            SET file_path = $1,
                issued_at = COALESCE($2::date, issued_at),
                last_uploaded_at = now(),
                updated_at = now()
          WHERE id = $3
            AND tenant_id = $4
            AND employee_id = $5
            AND deleted_at IS NULL
          RETURNING id`,
        [input.file_path, input.issued_at ?? null, id, actor.tenantId, employee.id],
      );
      if (updated.rowCount === 0) {
        throw new AppError('not_found', 'Documento no encontrado', 404);
      }
      await refresh(client, actor.tenantId);
      return { id: updated.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function unlockCompliance(
  pool: Pool,
  actor: ComplianceActor,
  id: string,
  input: UnlockComplianceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.commitment_file_path);
      const current = await client.query<{ unlock_count: number }>(
        `SELECT unlock_count FROM hr.document_compliance
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (current.rowCount === 0) throw new AppError('not_found', 'Documento no encontrado', 404);
      const unlockCount = current.rows[0]!.unlock_count;
      if (unlockCount >= 1 && !input.commitment_file_path) {
        throw new AppError(
          'conflict',
          'El segundo desbloqueo requiere el PDF del acta de compromiso firmada por el área responsable.',
          409,
        );
      }
      const r = await client.query(
        `UPDATE hr.document_compliance
            SET expires_at = $1::date,
                grace_ends_at = $1::date + 30,
                unlocked_until = $1::date,
                unlocked_by = $2,
                unlock_count = unlock_count + 1,
                commitment_file_path = COALESCE($3, commitment_file_path),
                status = 'valid'::app.compliance_status,
                notes = COALESCE($4, notes),
                updated_at = now()
          WHERE id = $5 AND tenant_id = $6 AND deleted_at IS NULL
          RETURNING id`,
        [input.expires_at, actor.userId, input.commitment_file_path ?? null,
         input.notes ?? null, id, actor.tenantId],
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Documento no encontrado', 404);
      await refresh(client, actor.tenantId);
      return { id: r.rows[0].id, expires_at: input.expires_at, unlock_count: unlockCount + 1 };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listShiftAssignments(
  pool: Pool,
  actor: ComplianceActor,
  date?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['s.tenant_id = $1', 's.deleted_at IS NULL'];
      if (date) {
        params.push(date);
        where.push(`s.shift_date = $${params.length}`);
      }
      const r = await client.query(
        `SELECT s.id, s.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                s.site_id, s.shift_date, s.start_time, s.end_time, s.status, s.notes
           FROM nm.shift_assignments s
           JOIN hr.employees e ON e.id = s.employee_id
          WHERE ${where.join(' AND ')}
          ORDER BY s.shift_date, s.start_time`,
        params,
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function assignShift(
  pool: Pool,
  actor: ComplianceActor,
  input: ShiftAssignmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const emp = await client.query<{ id: string; site_id: string }>(
        `SELECT id, site_id FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (emp.rowCount === 0) throw new AppError('bad_request', 'El colaborador no existe', 400);
      await refresh(client, actor.tenantId);
      const blocked = await client.query<{ blocked: boolean }>(
        'SELECT app.employee_has_blocked_documents($1,$2) AS blocked',
        [actor.tenantId, input.employee_id],
      );
      if (blocked.rows[0]?.blocked) {
        throw new AppError(
          'conflict',
          'El colaborador tiene documentos vencidos. El responsable del área debe desbloquear el cronómetro antes de asignar turnos.',
          409,
        );
      }
      const readiness = await client.query<{
        readiness: {
          ready: boolean;
          blockers: Array<{ code: string; label: string }>;
        };
      }>(
        'SELECT app.employee_shift_readiness($1, $2) AS readiness',
        [actor.tenantId, input.employee_id],
      );
      const status = readiness.rows[0]?.readiness;
      if (!status?.ready) {
        const labels = (status?.blockers ?? [])
          .map((blocker) => blocker.label)
          .slice(0, 4)
          .join('; ');
        throw new AppError(
          'conflict',
          labels
            ? `El colaborador aún no está habilitado para el cuadro de turnos: ${labels}.`
            : 'El colaborador aún no está habilitado para el cuadro de turnos.',
          409,
        );
      }
      const r = await client.query<{ id: string }>(
        `INSERT INTO nm.shift_assignments
           (tenant_id, employee_id, site_id, shift_date, start_time, end_time, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [actor.tenantId, input.employee_id, input.site_id ?? emp.rows[0]!.site_id,
         input.shift_date, input.start_time, input.end_time, input.notes ?? null, actor.userId],
      );
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}
