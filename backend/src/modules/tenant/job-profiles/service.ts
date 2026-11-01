import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateJobProfileInput,
  JobRequirementKind,
  UpdateJobProfileInput,
} from './schemas.js';

export interface JobProfileActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface JobProfileRequirement {
  id: string;
  job_profile_id: string;
  name: string;
  kind: JobRequirementKind;
  description: string | null;
  is_required: boolean;
  validity_months: number | null;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

export interface JobProfile {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  pdf_path: string | null;
  pdf_file_name: string | null;
  pdf_size_bytes: number | null;
  pdf_uploaded_at: Date | null;
  requirement_count: number;
  employee_count: number;
  requirements: JobProfileRequirement[];
  created_at: Date;
  updated_at: Date;
}

interface JobProfileRow {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  pdf_path: string | null;
  pdf_file_name: string | null;
  pdf_size_bytes: number | null;
  pdf_uploaded_at: Date | null;
  requirement_count: number;
  employee_count: number;
  created_at: Date;
  updated_at: Date;
}

const PROFILE_COLUMNS = `p.id, p.tenant_id, p.name, p.description, p.is_active,
                         p.pdf_path, p.pdf_file_name,
                         p.pdf_size_bytes::int AS pdf_size_bytes,
                         p.pdf_uploaded_at, p.created_at, p.updated_at,
                         (
                           SELECT count(*)::int
                             FROM hr.job_profile_requirements r
                            WHERE r.job_profile_id = p.id
                              AND r.deleted_at IS NULL
                         ) AS requirement_count,
                         (
                           SELECT count(*)::int
                             FROM hr.employees e
                            WHERE e.job_profile_id = p.id
                              AND e.deleted_at IS NULL
                         ) AS employee_count`;

function assertPdfPath(path: string, tenantId: string): void {
  if (!path.startsWith(`${tenantId}/`) || !path.toLowerCase().endsWith('.pdf')) {
    throw new AppError(
      'bad_request',
      'La ruta del PDF del perfil no es válida',
      400,
    );
  }
}

async function fetchRequirements(
  client: PoolClient,
  tenantId: string,
  profileIds: string[],
): Promise<Map<string, JobProfileRequirement[]>> {
  const map = new Map<string, JobProfileRequirement[]>();
  if (profileIds.length === 0) return map;

  const result = await client.query<JobProfileRequirement>(
    `SELECT id, job_profile_id, name, kind, description, is_required,
            validity_months, sort_order, created_at, updated_at
       FROM hr.job_profile_requirements
      WHERE tenant_id = $1
        AND job_profile_id = ANY($2::uuid[])
        AND deleted_at IS NULL
      ORDER BY sort_order, name`,
    [tenantId, profileIds],
  );

  for (const row of result.rows) {
    const list = map.get(row.job_profile_id) ?? [];
    list.push(row);
    map.set(row.job_profile_id, list);
  }
  return map;
}

async function fetchJobProfile(
  client: PoolClient,
  tenantId: string,
  profileId: string,
): Promise<JobProfile> {
  const result = await client.query<JobProfileRow>(
    `SELECT ${PROFILE_COLUMNS}
       FROM hr.job_profiles p
      WHERE p.id = $1
        AND p.tenant_id = $2
        AND p.deleted_at IS NULL`,
    [profileId, tenantId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Perfil de cargo no encontrado', 404);
  }

  const requirements = await fetchRequirements(client, tenantId, [profileId]);
  return { ...row, requirements: requirements.get(profileId) ?? [] };
}

async function notifyProfileEmployees(
  client: PoolClient,
  tenantId: string,
  profileId: string,
  title: string,
  message: string,
): Promise<void> {
  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
     SELECT $1, u.user_id, 'job_profile.requirement_added', $2, $3,
            'job_profile', $4
       FROM app.job_profile_employee_user_ids($4) AS u(user_id)`,
    [tenantId, title, message, profileId],
  );
}

export async function listJobProfiles(
  pool: Pool,
  actor: JobProfileActor,
): Promise<JobProfile[]> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const profilesResult = await client.query<JobProfileRow>(
        `SELECT ${PROFILE_COLUMNS}
           FROM hr.job_profiles p
          WHERE p.tenant_id = $1
            AND p.deleted_at IS NULL
          ORDER BY p.name`,
        [actor.tenantId],
      );

      const requirements = await fetchRequirements(
        client,
        actor.tenantId,
        profilesResult.rows.map((row) => row.id),
      );

      return profilesResult.rows.map((row) => ({
        ...row,
        requirements: requirements.get(row.id) ?? [],
      }));
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getJobProfile(
  pool: Pool,
  profileId: string,
  actor: JobProfileActor,
): Promise<JobProfile> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      return fetchJobProfile(client, actor.tenantId, profileId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createJobProfile(
  pool: Pool,
  input: CreateJobProfileInput,
  actor: JobProfileActor,
): Promise<JobProfile> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const conflict = await client.query<{ id: string }>(
        `SELECT id
           FROM hr.job_profiles
          WHERE tenant_id = $1
            AND lower(name) = lower($2)
            AND deleted_at IS NULL`,
        [actor.tenantId, input.name],
      );
      if (conflict.rowCount && conflict.rowCount > 0) {
        throw new AppError(
          'conflict',
          `Ya existe un perfil de cargo con el nombre "${input.name}"`,
          409,
        );
      }

      if (input.pdf_path) {
        assertPdfPath(input.pdf_path, actor.tenantId);
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.job_profiles
           (tenant_id, name, description, is_active, pdf_path, pdf_file_name,
            pdf_size_bytes, pdf_uploaded_at, created_by, updated_by)
         VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           CASE WHEN $5::text IS NULL THEN NULL ELSE now() END,
           $8, $8
         )
         RETURNING id`,
        [
          actor.tenantId,
          input.name,
          input.description ?? null,
          input.is_active,
          input.pdf_path ?? null,
          input.pdf_file_name ?? null,
          input.pdf_size_bytes ?? null,
          actor.userId,
        ],
      );

      const profileId = result.rows[0]!.id;

      for (const [index, requirement] of input.requirements.entries()) {
        await client.query(
          `INSERT INTO hr.job_profile_requirements
             (tenant_id, job_profile_id, name, kind, description, is_required,
              validity_months, sort_order, created_by, updated_by)
           VALUES ($1, $2, $3, $4::app.job_requirement_kind, $5, $6, $7, $8, $9, $9)`,
          [
            actor.tenantId,
            profileId,
            requirement.name,
            requirement.kind,
            requirement.description ?? null,
            requirement.is_required,
            requirement.validity_months ?? null,
            requirement.sort_order ?? index,
            actor.userId,
          ],
        );
      }

      return fetchJobProfile(client, actor.tenantId, profileId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateJobProfile(
  pool: Pool,
  profileId: string,
  input: UpdateJobProfileInput,
  actor: JobProfileActor,
): Promise<JobProfile> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const existing = await fetchJobProfile(
        client,
        actor.tenantId,
        profileId,
      );

      if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase()) {
        const conflict = await client.query<{ id: string }>(
          `SELECT id
             FROM hr.job_profiles
            WHERE tenant_id = $1
              AND lower(name) = lower($2)
              AND id <> $3
              AND deleted_at IS NULL`,
          [actor.tenantId, input.name, profileId],
        );
        if (conflict.rowCount && conflict.rowCount > 0) {
          throw new AppError(
            'conflict',
            `Ya existe un perfil de cargo con el nombre "${input.name}"`,
            409,
          );
        }
      }

      if (typeof input.pdf_path === 'string') {
        assertPdfPath(input.pdf_path, actor.tenantId);
      }

      const sets: string[] = [];
      const values: unknown[] = [];

      const add = (column: string, value: unknown): void => {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      };

      if (input.name !== undefined) add('name', input.name);
      if (input.description !== undefined) {
        add('description', input.description);
      }
      if (input.is_active !== undefined) add('is_active', input.is_active);

      if (input.pdf_path !== undefined) {
        add('pdf_path', input.pdf_path);
        if (input.pdf_path === null) {
          add('pdf_file_name', null);
          add('pdf_size_bytes', null);
          add('pdf_uploaded_at', null);
        } else {
          add('pdf_file_name', input.pdf_file_name ?? null);
          add('pdf_size_bytes', input.pdf_size_bytes ?? null);
          add('pdf_uploaded_at', new Date());
        }
      }

      if (sets.length > 0) {
        values.push(actor.userId);
        sets.push(`updated_by = $${values.length}`);
        values.push(profileId);
        const idParam = values.length;
        values.push(actor.tenantId);
        const tenantParam = values.length;
        await client.query(
          `UPDATE hr.job_profiles
              SET ${sets.join(', ')}, updated_at = now()
            WHERE id = $${idParam}
              AND tenant_id = $${tenantParam}`,
          values,
        );
      }

      const newlyAdded: string[] = [];

      if (input.requirements) {
        const existingRequirements = await client.query<{ id: string }>(
          `SELECT id
             FROM hr.job_profile_requirements
            WHERE tenant_id = $1
              AND job_profile_id = $2
              AND deleted_at IS NULL`,
          [actor.tenantId, profileId],
        );
        const existingIds = new Set(
          existingRequirements.rows.map((row) => row.id),
        );
        const keptIds: string[] = [];

        for (const [index, requirement] of input.requirements.entries()) {
          if (requirement.id) {
            if (!existingIds.has(requirement.id)) {
              throw new AppError(
                'bad_request',
                'Uno de los requisitos no pertenece a este perfil de cargo',
                400,
              );
            }
            keptIds.push(requirement.id);
            await client.query(
              `UPDATE hr.job_profile_requirements
                  SET name = $1,
                      kind = $2::app.job_requirement_kind,
                      description = $3,
                      is_required = $4,
                      validity_months = $5,
                      sort_order = $6,
                      updated_by = $7,
                      updated_at = now()
                WHERE id = $8
                  AND tenant_id = $9
                  AND job_profile_id = $10`,
              [
                requirement.name,
                requirement.kind,
                requirement.description ?? null,
                requirement.is_required,
                requirement.validity_months ?? null,
                requirement.sort_order ?? index,
                actor.userId,
                requirement.id,
                actor.tenantId,
                profileId,
              ],
            );
          } else {
            const inserted = await client.query<{ id: string }>(
              `INSERT INTO hr.job_profile_requirements
                 (tenant_id, job_profile_id, name, kind, description,
                  is_required, validity_months, sort_order, created_by, updated_by)
               VALUES ($1, $2, $3, $4::app.job_requirement_kind, $5, $6, $7, $8, $9, $9)
               RETURNING id`,
              [
                actor.tenantId,
                profileId,
                requirement.name,
                requirement.kind,
                requirement.description ?? null,
                requirement.is_required,
                requirement.validity_months ?? null,
                requirement.sort_order ?? index,
                actor.userId,
              ],
            );
            const newId = inserted.rows[0]!.id;
            keptIds.push(newId);
            newlyAdded.push(newId);
          }
        }

        await client.query(
          `UPDATE hr.job_profile_requirements
              SET deleted_at = now(), updated_at = now(), updated_by = $1
            WHERE tenant_id = $2
              AND job_profile_id = $3
              AND deleted_at IS NULL
              AND NOT (id = ANY($4::uuid[]))`,
          [actor.userId, actor.tenantId, profileId, keptIds],
        );
      }

      if (newlyAdded.length > 0) {
        const updated = await fetchJobProfile(client, actor.tenantId, profileId);
        await notifyProfileEmployees(
          client,
          actor.tenantId,
          profileId,
          'Nuevos documentos requeridos',
          `El perfil "${updated.name}" agregó nuevos requisitos documentales. Ingresa a Mi perfil para revisarlos y cargarlos.`,
        );
      }

      return fetchJobProfile(client, actor.tenantId, profileId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteJobProfile(
  pool: Pool,
  profileId: string,
  actor: JobProfileActor,
): Promise<void> {
  try {
    await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      await fetchJobProfile(client, actor.tenantId, profileId);

      const assigned = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM hr.employees
          WHERE tenant_id = $1
            AND job_profile_id = $2
            AND deleted_at IS NULL`,
        [actor.tenantId, profileId],
      );

      if ((assigned.rows[0]?.count ?? 0) > 0) {
        throw new AppError(
          'conflict',
          'No se puede eliminar el perfil porque tiene colaboradores asignados. Reasígnalos primero.',
          409,
        );
      }

      await client.query(
        `UPDATE hr.job_profile_requirements
            SET deleted_at = now(), updated_at = now(), updated_by = $1
          WHERE tenant_id = $2
            AND job_profile_id = $3
            AND deleted_at IS NULL`,
        [actor.userId, actor.tenantId, profileId],
      );

      await client.query(
        `UPDATE hr.job_profiles
            SET deleted_at = now(), updated_at = now(), updated_by = $1
          WHERE id = $2
            AND tenant_id = $3`,
        [actor.userId, profileId, actor.tenantId],
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
