import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { getSupabaseAdmin } from '../../../lib/supabase.js';
import { logMedicalAccess } from '../emo/access-log.js';
import type { CreateDownloadUrlInput, CreateUploadUrlInput } from './schemas.js';

export interface StorageActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface StoragePlan {
  bucket: 'job-profiles' | 'employee-documents' | 'sst-evidence';
  path: string;
}

interface EmployeeStorageRow {
  id: string;
  site_id: string;
  job_profile_id: string | null;
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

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

async function findOwnEmployee(
  client: PoolClient,
  actor: StorageActor,
): Promise<EmployeeStorageRow | null> {
  const result = await client.query<EmployeeStorageRow>(
    `SELECT e.id, e.site_id, e.job_profile_id
       FROM hr.employees e
      WHERE e.tenant_id = $1
        AND e.user_id = $2
        AND e.deleted_at IS NULL
      ORDER BY e.created_at
      LIMIT 1`,
    [actor.tenantId, actor.userId],
  );
  return result.rows[0] ?? null;
}

async function resolveOwnEmployee(
  client: PoolClient,
  actor: StorageActor,
): Promise<EmployeeStorageRow> {
  const employee = await findOwnEmployee(client, actor);
  if (!employee) {
    throw new AppError(
      'not_found',
      'Tu usuario no está vinculado a un colaborador de la empresa',
      404,
    );
  }
  return employee;
}

async function resolveEmployeeForUpload(
  client: PoolClient,
  actor: StorageActor,
  employeeId: string | undefined,
  extraPermission?: string,
): Promise<EmployeeStorageRow> {
  const own = await findOwnEmployee(client, actor);
  if (!employeeId || (own && employeeId === own.id)) {
    if (!own) {
      throw new AppError(
        'not_found',
        'Tu usuario no está vinculado a un colaborador de la empresa',
        404,
      );
    }
    return own;
  }

  const canRead = await hasPermission(client, 'employee.read');
  const canManageDocuments =
    (await hasPermission(client, 'document.create')) ||
    (extraPermission ? await hasPermission(client, extraPermission) : false);
  if (!canRead || !canManageDocuments) {
    throw new AppError(
      'forbidden',
      'No tienes permiso para cargar documentos de otro colaborador',
      403,
    );
  }

  const result = await client.query<EmployeeStorageRow>(
    `SELECT e.id, e.site_id, e.job_profile_id
       FROM hr.employees e
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL`,
    [employeeId, actor.tenantId],
  );

  const employee = result.rows[0];
  if (!employee) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  return employee;
}

function buildPlan(
  tenantId: string,
  input: CreateUploadUrlInput,
  employee: EmployeeStorageRow | null,
): StoragePlan {
  const extension = EXTENSION_BY_MIME[input.mime_type];
  if (!extension) {
    throw new AppError(
      'bad_request',
      'El tipo de archivo no está permitido',
      400,
    );
  }

  switch (input.purpose) {
    case 'job_profile_pdf':
      return {
        bucket: 'job-profiles',
        path: `${tenantId}/profiles/${randomUUID()}.pdf`,
      };

    case 'requirement': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/requirements/${input.requirement_id}/${randomUUID()}.${extension}`,
      };
    }

    case 'employee_request': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/requests/${randomUUID()}.${extension}`,
      };
    }

    case 'affiliation_certificate': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/affiliations/${randomUUID()}.pdf`,
      };
    }

    case 'employee_photo': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/photo/${randomUUID()}.${extension}`,
      };
    }

    case 'induction_material':
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/induction/${input.course_id}/${randomUUID()}.pdf`,
      };

    case 'contract': {
      if (!employee) {
        return {
          bucket: 'employee-documents',
          path: `${tenantId}/contracts/${randomUUID()}.${extension}`,
        };
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/contracts/${randomUUID()}.${extension}`,
      };
    }

    case 'compliance': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/compliance/${randomUUID()}.${extension}`,
      };
    }

    case 'emo_candidate':
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/candidates/${input.candidate_id}/emo/${randomUUID()}.pdf`,
      };

    case 'relocation': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/relocations/${randomUUID()}.${extension}`,
      };
    }

    case 'area_evidence':
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/areas/${input.area_id}/evidence/${randomUUID()}.${extension}`,
      };

    case 'committee_candidate_photo': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/committees/${input.committee_id}/candidates/${employee.id}/${randomUUID()}.${extension}`,
      };
    }

    case 'committee_act':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/committees/${input.committee_id}/acts/${randomUUID()}.pdf`,
      };

    case 'committee_training_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/committees/${input.committee_id}/trainings/${randomUUID()}.pdf`,
      };

    case 'committee_inspection_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/committees/${input.committee_id}/inspections/${randomUUID()}.pdf`,
      };

    case 'standard_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/standards/${randomUUID()}.pdf`,
      };

    case 'course_evidence': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador del curso',
          500,
        );
      }
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/courses/${employee.id}/${randomUUID()}.pdf`,
      };
    }

    case 'stability_support': {
      if (!employee) {
        throw new AppError(
          'internal_error',
          'No se pudo resolver el colaborador',
          500,
        );
      }
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/${employee.site_id}/${employee.id}/stability/${randomUUID()}.${extension}`,
      };
    }

    case 'recruitment_evidence':
      return {
        bucket: 'employee-documents',
        path: `${tenantId}/recruitment/${input.application_id}/${randomUUID()}.${extension}`,
      };

    case 'emergency_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/emergency/${input.target_type}/${input.target_id}/${randomUUID()}.${extension}`,
      };

    case 'epp_photo':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/epp/photos/${randomUUID()}.${extension}`,
      };

    case 'case_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/cases/${randomUUID()}.${extension}`,
      };

    case 'compliance_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/compliance/${input.instance_id}/${randomUUID()}.${extension}`,
      };

    case 'pesv_evidence':
      return {
        bucket: 'sst-evidence',
        path: `${tenantId}/pesv/${randomUUID()}.${extension}`,
      };
  }
}

async function planUpload(
  pool: Pool,
  input: CreateUploadUrlInput,
  actor: StorageActor,
): Promise<StoragePlan> {
  return withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );

    if (input.purpose === 'job_profile_pdf') {
      const canManage = await hasPermission(client, 'job_profile.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para administrar perfiles de cargo',
          403,
        );
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'area_evidence') {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencia de áreas',
          403,
        );
      }
      const area = await client.query<{ id: string }>(
        `SELECT id FROM core.areas
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.area_id, actor.tenantId],
      );
      if (area.rowCount === 0) {
        throw new AppError('not_found', 'El área no existe', 404);
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'emergency_evidence') {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencias de emergencias',
          403,
        );
      }
      const tables: Record<string, string> = {
        plan: 'sst.emergency_plans',
        brigade: 'sst.emergency_brigades',
        member: 'sst.emergency_brigade_members',
        drill: 'sst.emergency_drills',
      };
      const table = tables[input.target_type];
      const target = await client.query(
        `SELECT 1 FROM ${table}
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.target_id, actor.tenantId],
      );
      if (target.rowCount === 0) {
        throw new AppError(
          'not_found',
          'El registro de emergencias no existe',
          404,
        );
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'epp_photo') {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar fotos de EPP',
          403,
        );
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'case_evidence') {
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'compliance_evidence') {
      const allowed = await client.query<{ allowed: boolean }>(
        `SELECT EXISTS (
           SELECT 1
             FROM compliance.instances i
            WHERE i.id = $1
              AND i.tenant_id = $2
              AND (
                app.has_permission('compliance.manage')
                OR i.responsible_user_id = app.current_user_id()
                OR i.responsible_employee_id = app.current_employee_id()
              )
         ) AS allowed`,
        [input.instance_id, actor.tenantId],
      );
      if (!allowed.rows[0]?.allowed) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencia de esta obligación',
          403,
        );
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'pesv_evidence') {
      const canManage =
        (await hasPermission(client, 'pesv.manage')) ||
        (await hasPermission(client, 'sst.manage'));
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencias del PESV',
          403,
        );
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'employee_photo') {
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
        'employee.update',
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'committee_candidate_photo') {
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      const isManager = await hasPermission(client, 'sst.manage');
      const committee = await client.query<{ status: string }>(
        `SELECT status::text
           FROM sst.committees
          WHERE id = $1
            AND tenant_id = $2
            AND deleted_at IS NULL`,
        [input.committee_id, actor.tenantId],
      );
      const status = committee.rows[0]?.status;
      if (!status) {
        throw new AppError('not_found', 'El comité no existe', 404);
      }
      if (!isManager && status !== 'nominations') {
        throw new AppError(
          'forbidden',
          'La postulación de candidatos no está abierta',
          403,
        );
      }
      if (isManager && !['draft', 'nominations'].includes(status)) {
        throw new AppError(
          'conflict',
          'Solo se pueden cargar fotos durante el borrador o la postulación',
          409,
        );
      }
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'committee_act') {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar actas de comités',
          403,
        );
      }
      const committee = await client.query<{ id: string }>(
        `SELECT id FROM sst.committees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.committee_id, actor.tenantId],
      );
      if (committee.rowCount === 0) {
        throw new AppError('not_found', 'El comité no existe', 404);
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (
      input.purpose === 'committee_training_evidence' ||
      input.purpose === 'committee_inspection_evidence'
    ) {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencias del comité',
          403,
        );
      }
      const committee = await client.query<{ id: string }>(
        `SELECT id FROM sst.committees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.committee_id, actor.tenantId],
      );
      if (committee.rowCount === 0) {
        throw new AppError('not_found', 'El comité no existe', 404);
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'standard_evidence') {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencias de estándares',
          403,
        );
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'course_evidence') {
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'stability_support') {
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
        'sst.manage',
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'recruitment_evidence') {
      const canUpload =
        (await hasPermission(client, 'recruitment.update')) ||
        (await hasPermission(client, 'recruitment.create'));
      if (!canUpload) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar evidencias de selección',
          403,
        );
      }
      const application = await client.query(
        `SELECT 1 FROM hr.applications
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.application_id, actor.tenantId],
      );
      if (application.rowCount === 0) {
        throw new AppError('not_found', 'Postulación no encontrada', 404);
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'contract') {
      const canUpload =
        (await hasPermission(client, 'contract.create')) ||
        (await hasPermission(client, 'hiring.manage'));
      if (!canUpload) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar contratos',
          403,
        );
      }
      if (!input.employee_id) {
        return buildPlan(actor.tenantId, input, null);
      }
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'compliance') {
      const canUpload = await hasPermission(client, 'document.create');
      const own = await findOwnEmployee(client, actor);
      const isOwn = Boolean(own && input.employee_id === own.id);
      if (!canUpload && !isOwn) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar documentos de cumplimiento',
          403,
        );
      }
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'emo_candidate') {
      const canUpload = await hasPermission(client, 'sst.manage');
      if (!canUpload) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar documentos de EMO de candidatos',
          403,
        );
      }
      const candidate = await client.query<{
        candidate_id: string;
        site_id: string | null;
      }>(
        `SELECT candidate_id, site_id
           FROM app.emo_candidate_info($1, $2)`,
        [input.candidate_id, actor.tenantId],
      );
      const candidateRow = candidate.rows[0];
      if (!candidateRow) {
        throw new AppError('not_found', 'Candidato no encontrado', 404);
      }
      if (candidateRow.site_id) {
        const access = await client.query<{ allowed: boolean }>(
          `SELECT app.has_tenant_wide_access()
                  OR app.is_site_accessible($1) AS allowed`,
          [candidateRow.site_id],
        );
        if (!access.rows[0]?.allowed) {
          throw new AppError(
            'forbidden',
            'No tienes acceso a la sede del proceso de selección',
            403,
          );
        }
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'affiliation_certificate') {
      const canUpload =
        (await hasPermission(client, 'employee.update')) ||
        (await hasPermission(client, 'document.create'));
      if (!canUpload) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar certificados de afiliación',
          403,
        );
      }
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'relocation') {
      const canUpload = await hasPermission(client, 'sst.manage');
      if (!canUpload) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar actas de reubicación',
          403,
        );
      }
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'requirement') {
      const employee = await resolveEmployeeForUpload(
        client,
        actor,
        input.employee_id,
      );
      if (!employee.job_profile_id) {
        throw new AppError(
          'bad_request',
          'El colaborador no tiene un perfil de cargo asignado',
          400,
        );
      }

      const requirement = await client.query<{ id: string }>(
        `SELECT id
           FROM hr.job_profile_requirements
          WHERE id = $1
            AND tenant_id = $2
            AND job_profile_id = $3
            AND deleted_at IS NULL`,
        [input.requirement_id, actor.tenantId, employee.job_profile_id],
      );
      if (requirement.rowCount === 0) {
        throw new AppError(
          'bad_request',
          'El requisito no pertenece al perfil de cargo del colaborador',
          400,
        );
      }

      return buildPlan(actor.tenantId, input, employee);
    }

    if (input.purpose === 'induction_material') {
      const canManage = await hasPermission(client, 'sst.manage');
      if (!canManage) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar material de inducción',
          403,
        );
      }
      const course = await client.query<{ id: string }>(
        `SELECT id FROM sst.induction_courses
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.course_id, actor.tenantId],
      );
      if (course.rowCount === 0) {
        throw new AppError('not_found', 'Curso de inducción no encontrado', 404);
      }
      return buildPlan(actor.tenantId, input, null);
    }

    if (input.purpose === 'employee_request') {
      const canCreate = await hasPermission(client, 'employee_request.create');
      if (!canCreate) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para reportar novedades',
          403,
        );
      }
      let employee: EmployeeStorageRow;
      if (input.employee_id) {
        const own = await findOwnEmployee(client, actor);
        if (own && own.id === input.employee_id) {
          employee = own;
        } else {
          const canOnBehalf =
            (await hasPermission(client, 'sst.manage')) ||
            (await hasPermission(client, 'employee_request.review'));
          if (!canOnBehalf) {
            throw new AppError(
              'forbidden',
              'No tienes permiso para cargar documentos de otro colaborador',
              403,
            );
          }
          employee = await resolveEmployeeForUpload(
            client,
            actor,
            input.employee_id,
            'sst.manage',
          );
          const access = await client.query<{ allowed: boolean }>(
            `SELECT (app.has_tenant_wide_access()
                     OR app.is_site_accessible($1)) AS allowed`,
            [employee.site_id],
          );
          if (!access.rows[0]?.allowed) {
            throw new AppError(
              'forbidden',
              'No tienes acceso a la sede del colaborador',
              403,
            );
          }
        }
      } else {
        employee = await resolveOwnEmployee(client, actor);
      }
      return buildPlan(actor.tenantId, input, employee);
    }

    const canCreate = await hasPermission(client, 'employee_request.create');
    if (!canCreate) {
      throw new AppError(
        'forbidden',
        'No tienes permiso para reportar novedades',
        403,
      );
    }
    const employee = await resolveOwnEmployee(client, actor);
    return buildPlan(actor.tenantId, input, employee);
  });
}

export interface SignedUploadUrl {
  bucket: string;
  path: string;
  token: string;
  signed_url: string;
  expires_in: number;
}

export async function createUploadUrl(
  pool: Pool,
  input: CreateUploadUrlInput,
  actor: StorageActor,
): Promise<SignedUploadUrl> {
  try {
    const plan = await planUpload(pool, input, actor);

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(
        'internal_error',
        'El almacenamiento de archivos no está configurado',
        500,
      );
    }

    const { data, error } = await supabase.storage
      .from(plan.bucket)
      .createSignedUploadUrl(plan.path, { upsert: false });

    if (error || !data) {
      throw new AppError(
        'internal_error',
        'No se pudo preparar la carga del archivo',
        502,
      );
    }

    return {
      bucket: plan.bucket,
      path: plan.path,
      token: data.token,
      signed_url: data.signedUrl,
      expires_in: 7200,
    };
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertDownloadAllowed(
  pool: Pool,
  input: CreateDownloadUrlInput,
  actor: StorageActor,
): Promise<void> {
  await withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );

    if (input.bucket === 'sst-evidence') {
      // Las evidencias de estándares, matrices, AT/EL, SVE, alto riesgo y
      // controles se cargan con el propósito standard_evidence y comparten
      // el prefijo del tenant. Las evidencias clínicas exigen
      // sst.medical.read; las demás se autorizan para quienes pueden leer o
      // administrar SST.
      const standardEvidence = await client.query<{ standard_code: string }>(
        `SELECT standard_code
           FROM sst.standard_evidence
          WHERE tenant_id = $1
            AND file_path = $2
            AND deleted_at IS NULL
          ORDER BY created_at DESC
          LIMIT 1`,
        [actor.tenantId, input.path],
      );
      if ((standardEvidence.rowCount ?? 0) > 0) {
        const code = standardEvidence.rows[0]!.standard_code;
        const clinical = [
          '3.1.1',
          '3.1.4',
          '3.1.5',
          '3.1.6',
          '3.1.7',
        ].includes(code);
        if (clinical) {
          if (await hasPermission(client, 'sst.medical.read')) return;
          throw new AppError(
            'forbidden',
            'La evidencia clínica solo la ve el responsable de SST',
            403,
          );
        }
        if (
          (await hasPermission(client, 'sst.read')) ||
          (await hasPermission(client, 'sst.manage'))
        ) {
          return;
        }
        throw new AppError('not_found', 'Archivo no encontrado', 404);
      }

      if (
        input.path.startsWith(`${actor.tenantId}/standards/`) &&
        !input.path.includes('..')
      ) {
        const canRead = await hasPermission(client, 'sst.read');
        const canManage = canRead
          ? false
          : await hasPermission(client, 'sst.manage');
        if (canRead || canManage) return;
      }

      const courseEvidence = await client.query<{ id: string }>(
        `SELECT ce.id
           FROM sst.course_evidences ce
          WHERE ce.tenant_id = $1
            AND ce.file_path = $2
            AND (
              app.has_permission('sst.read')
              OR app.has_permission('sst.manage')
              OR ce.employee_id = app.current_employee_id()
            )`,
        [actor.tenantId, input.path],
      );
      if ((courseEvidence.rowCount ?? 0) > 0) return;

      const caseFile = await client.query<{ id: string }>(
        `SELECT c.id
           FROM sst.cases c
          WHERE c.tenant_id = $1
            AND c.photo_path = $2
            AND c.deleted_at IS NULL
            AND (
              c.requester_user_id = app.current_user_id()
              OR app.has_permission('case.read')
              OR app.has_permission('case.manage')
              OR (c.current_area = 'sst' AND app.has_permission('case.area.sst'))
              OR (c.current_area = 'tic' AND app.has_permission('case.area.tic'))
              OR (c.current_area = 'mantenimiento' AND app.has_permission('case.area.mantenimiento'))
              OR (c.current_area = 'activos_fijos' AND app.has_permission('case.area.activos_fijos'))
              OR (c.current_area = 'compras' AND app.has_permission('case.area.compras'))
            )`,
        [actor.tenantId, input.path],
      );
      if ((caseFile.rowCount ?? 0) > 0) return;

      const candidate = await client.query<{ id: string }>(
        `SELECT c.id
           FROM sst.committee_candidates c
          WHERE c.tenant_id = $1
            AND c.photo_path = $2
            AND c.deleted_at IS NULL
            AND (
              app.has_permission('sst.read')
              OR app.has_permission('sst.manage')
              OR c.employee_id = app.current_employee_id()
            )`,
        [actor.tenantId, input.path],
      );
      if ((candidate.rowCount ?? 0) > 0) return;

      const act = await client.query<{ id: string }>(
        `SELECT a.id
           FROM sst.committee_acts a
          WHERE a.tenant_id = $1
            AND a.file_path = $2
            AND (
              app.has_permission('sst.read')
              OR app.has_permission('sst.manage')
              OR app.current_employee_id() IS NOT NULL
            )`,
        [actor.tenantId, input.path],
      );
      if ((act.rowCount ?? 0) > 0) return;

      const emergency = await client.query<{ id: string }>(
        `SELECT e.id
           FROM sst.emergency_evidence e
          WHERE e.tenant_id = $1
            AND e.file_path = $2
            AND e.deleted_at IS NULL
            AND (
              app.has_permission('sst.read')
              OR app.has_permission('sst.manage')
            )`,
        [actor.tenantId, input.path],
      );
      if ((emergency.rowCount ?? 0) > 0) return;

      const eppItem = await client.query<{ id: string }>(
        `SELECT si.id
           FROM sst.epp_special_items si
          WHERE si.tenant_id = $1
            AND (si.photo_path = $2 OR si.certificate_path = $2)
            AND (
              app.has_permission('sst.read')
              OR app.has_permission('sst.manage')
              OR si.assigned_employee_id = app.current_employee_id()
            )`,
        [actor.tenantId, input.path],
      );
      if ((eppItem.rowCount ?? 0) > 0) return;

      const eppInspection = await client.query<{ id: string }>(
        `SELECT i.id
           FROM sst.epp_inspections i
          WHERE i.tenant_id = $1
            AND i.evidence_path = $2
            AND (
              app.has_permission('sst.read')
              OR app.has_permission('sst.manage')
            )`,
        [actor.tenantId, input.path],
      );
      if ((eppInspection.rowCount ?? 0) > 0) return;

      throw new AppError('not_found', 'Archivo no encontrado', 404);
    }

    if (input.bucket === 'job-profiles') {
      const profile = await client.query<{ id: string }>(
        `SELECT id
           FROM hr.job_profiles
          WHERE tenant_id = $1
            AND pdf_path = $2
            AND deleted_at IS NULL
            AND app.has_permission('job_profile.read')`,
        [actor.tenantId, input.path],
      );
      if (profile.rowCount === 0) {
        throw new AppError('not_found', 'Archivo no encontrado', 404);
      }
      return;
    }

    const photo = await client.query<{ id: string }>(
      `SELECT e.id
         FROM hr.employees e
        WHERE e.tenant_id = $1
          AND e.photo_path = $2
          AND e.deleted_at IS NULL
          AND (
            app.has_permission('employee.read')
            OR e.user_id = $3
          )`,
      [actor.tenantId, input.path, actor.userId],
    );
    if ((photo.rowCount ?? 0) > 0) return;

    const evidence = await client.query<{ id: string }>(
      `SELECT ae.id
         FROM sst.area_evidence ae
        WHERE ae.tenant_id = $1
          AND ae.file_path = $2
          AND ae.deleted_at IS NULL
          AND app.has_permission('sst.read')`,
      [actor.tenantId, input.path],
    );
    if (evidence.rowCount && evidence.rowCount > 0) return;

    const contract = await client.query<{ id: string }>(
      `SELECT c.id
         FROM hr.contracts c
        WHERE c.tenant_id = $1
          AND c.document_path = $2
          AND c.deleted_at IS NULL
          AND (
            app.has_permission('contract.read')
            OR app.has_permission('employee.read')
            OR c.employee_id IN (
              SELECT e.id FROM hr.employees e
               WHERE e.user_id = $3 AND e.deleted_at IS NULL
            )
          )`,
      [actor.tenantId, input.path, actor.userId],
    );
    if (contract.rowCount && contract.rowCount > 0) return;

    const stability = await client.query<{ id: string }>(
      `SELECT c.id
         FROM hr.labor_stability_cases c
        WHERE c.tenant_id = $1
          AND c.support_document_path = $2
          AND c.deleted_at IS NULL
          AND (
            app.has_permission('sst.medical.read')
            OR c.employee_id = app.current_employee_id()
          )`,
      [actor.tenantId, input.path],
    );
    if (stability.rowCount && stability.rowCount > 0) return;

    const stageEvidence = await client.query<{ id: string }>(
      `SELECT s.id
         FROM hr.selection_stages s
        WHERE s.tenant_id = $1
          AND s.evidence_path = $2
          AND app.has_permission('recruitment.read')`,
      [actor.tenantId, input.path],
    );
    if (stageEvidence.rowCount && stageEvidence.rowCount > 0) return;

    const emoDocument = await client.query<{
      id: string;
      employee_id: string;
      document_kind: 'ips' | 'recommendations';
      allowed: boolean;
    }>(
      `SELECT x.id, x.employee_id,
              CASE
                WHEN x.document_path = $2 THEN 'ips'
                ELSE 'recommendations'
              END AS document_kind,
              (
                app.has_permission('sst.medical.read')
                OR (
                  app.has_permission('sst.medical.self')
                  AND x.employee_id = app.current_employee_id()
                )
              ) AS allowed
         FROM sst.occupational_exams x
        WHERE x.tenant_id = $1
          AND (x.document_path = $2 OR x.recommendations_document_path = $2)
          AND x.deleted_at IS NULL
        ORDER BY allowed DESC, x.created_at DESC`,
      [actor.tenantId, input.path],
    );
    if ((emoDocument.rowCount ?? 0) > 0) {
      const document = emoDocument.rows[0]!;
      if (!document.allowed) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para ver el detalle clínico de este examen',
          403,
        );
      }
      await logMedicalAccess(client, actor, {
        accessKind: 'document',
        employeeId: document.employee_id,
        examId: document.id,
        documentKind: document.document_kind,
      });
      return;
    }

    const compliance = await client.query<{ id: string }>(
      `SELECT c.id
         FROM hr.document_compliance c
        WHERE c.tenant_id = $1
          AND (c.file_path = $2 OR c.commitment_file_path = $2)
          AND c.deleted_at IS NULL
          AND (
            (
              c.document_type::text IN (
                'occupational_exam','recommendation','restriction','vaccine'
              )
              AND (
                app.has_permission('sst.medical.read')
                OR c.employee_id = app.current_employee_id()
              )
            )
            OR (
              c.document_type::text NOT IN (
                'occupational_exam','recommendation','restriction','vaccine'
              )
              AND (
                app.has_permission('employee.read')
                OR c.employee_id = app.current_employee_id()
              )
            )
          )`,
      [actor.tenantId, input.path],
    );
    if (compliance.rowCount && compliance.rowCount > 0) return;

    const document = await client.query<{ id: string }>(
      `SELECT ed.id
         FROM hr.employee_documents ed
        WHERE ed.tenant_id = $1
          AND ed.storage_path = $2
          AND ed.deleted_at IS NULL
          AND (
            app.has_permission('document.read')
            OR ed.employee_id IN (
              SELECT e.id FROM hr.employees e
               WHERE e.user_id = $3 AND e.deleted_at IS NULL
            )
          )`,
      [actor.tenantId, input.path, actor.userId],
    );
    if (document.rowCount && document.rowCount > 0) return;

    const affiliation = await client.query<{ id: string }>(
      `SELECT a.id
         FROM hr.social_security_affiliations a
        WHERE a.tenant_id = $1
          AND a.document_path = $2
          AND a.deleted_at IS NULL
          AND app.has_permission('employee.read')`,
      [actor.tenantId, input.path],
    );
    if (affiliation.rowCount && affiliation.rowCount > 0) return;

    const inductionMaterial = await client.query<{ id: string }>(
      `SELECT c.id
         FROM sst.induction_courses c
        WHERE c.tenant_id = $1
          AND c.material_path = $2
          AND c.deleted_at IS NULL
          AND (c.is_active OR app.has_permission('sst.manage'))`,
      [actor.tenantId, input.path],
    );
    if (inductionMaterial.rowCount && inductionMaterial.rowCount > 0) return;

    const inductionCertificate = await client.query<{ id: string }>(
      `SELECT cert.id
         FROM hr.induction_certificates cert
        WHERE cert.tenant_id = $1
          AND cert.file_path = $2
          AND (
            app.has_permission('sst.read')
            OR app.has_permission('sst.manage')
            OR cert.employee_id = app.current_employee_id()
          )`,
      [actor.tenantId, input.path],
    );
    if ((inductionCertificate.rowCount ?? 0) > 0) return;

    const hygieneMeasurement = await client.query<{ id: string }>(
      `SELECT m.id
         FROM sst.environmental_measurements m
        WHERE m.tenant_id = $1
          AND m.evidence_path = $2
          AND (
            app.has_permission('sst.read')
            OR app.has_permission('sst.manage')
          )`,
      [actor.tenantId, input.path],
    );
    if ((hygieneMeasurement.rowCount ?? 0) > 0) return;

    const dosimetry = await client.query<{ id: string }>(
      `SELECT d.id
         FROM sst.dosimetry_records d
        WHERE d.tenant_id = $1
          AND d.document_path = $2
          AND (
            app.has_permission('sst.medical.read')
            OR (
              app.has_permission('sst.medical.self')
              AND d.employee_id = app.current_employee_id()
            )
          )`,
      [actor.tenantId, input.path],
    );
    if ((dosimetry.rowCount ?? 0) > 0) return;

    const request = await client.query<{ id: string }>(
      `SELECT er.id
         FROM hr.employee_requests er
        WHERE er.tenant_id = $1
          AND er.document_path = $2
          AND er.deleted_at IS NULL
          AND (
            app.has_permission('document.read')
            OR app.has_permission('employee_request.read')
            OR er.employee_id IN (
              SELECT e.id FROM hr.employees e
               WHERE e.user_id = $3 AND e.deleted_at IS NULL
            )
          )`,
      [actor.tenantId, input.path, actor.userId],
    );
    if (request.rowCount === 0) {
      throw new AppError('not_found', 'Archivo no encontrado', 404);
    }
  });
}

export async function createDownloadUrl(
  pool: Pool,
  input: CreateDownloadUrlInput,
  actor: StorageActor,
): Promise<{ signed_url: string; expires_in: number }> {
  try {
    await assertDownloadAllowed(pool, input, actor);

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(
        'internal_error',
        'El almacenamiento de archivos no está configurado',
        500,
      );
    }

    const { data, error } = await supabase.storage
      .from(input.bucket)
      .createSignedUrl(input.path, input.expires_in);

    if (error || !data?.signedUrl) {
      throw new AppError(
        'internal_error',
        'No se pudo generar el enlace de descarga',
        502,
      );
    }

    return { signed_url: data.signedUrl, expires_in: input.expires_in };
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * Firma una ruta ya autorizada por el servicio que la solicita. No valida
 * permisos; úsalo solo después de comprobar que el registro pertenece al
 * tenant y que el actor puede verlo.
 */
export async function createSignedUrlForPath(
  bucket: string,
  path: string,
  expiresIn = 900,
): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
