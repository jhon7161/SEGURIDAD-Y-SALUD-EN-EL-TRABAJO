import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateSociodemographicFieldInput,
  UpdateSociodemographicFieldInput,
  UpdateSociodemographicProfileInput,
} from './sociodemographic-schemas.js';

export interface SociodemographicActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface SociodemographicField {
  id: string;
  code: string;
  label: string;
  field_type: string;
  options: string[];
  help_text: string | null;
  is_required: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface SociodemographicProfile {
  employee_id: string;
  employee_name: string;
  document_number: string;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  home_address: string | null;
  city: string | null;
  department: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  data: Record<string, unknown>;
  shirt_size: string | null;
  pants_size: string | null;
  boot_size: string | null;
  completion_pct: number;
  missing_fields: string[];
  completed_at: string | null;
  updated_at: string | null;
  fields: SociodemographicField[];
}

interface EmployeeProfileRow {
  employee_id: string;
  employee_name: string;
  document_number: string;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  home_address: string | null;
  city: string | null;
  department: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  data: Record<string, unknown> | null;
  shirt_size: string | null;
  pants_size: string | null;
  boot_size: string | null;
  completed_at: string | null;
  updated_at: string | null;
}

interface EmployeeCoreRow {
  id: string;
  first_name: string;
  last_name: string | null;
  document_number: string;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  home_address: string | null;
  city: string | null;
  department: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  site_id: string;
  area_id: string | null;
  position_id: string | null;
}

const EMPLOYEE_PROFILE_SELECT = `e.id AS employee_id,
  trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
  e.document_number,
  e.gender,
  e.birth_date::text AS birth_date,
  e.phone,
  e.home_address,
  e.city,
  e.department,
  e.emergency_contact_name,
  e.emergency_contact_phone,
  e.site_id,
  s.name AS site_name,
  e.area_id,
  a.name AS area_name,
  e.position_id,
  p.name AS position_name,
  coalesce(sp.data, '{}'::jsonb) AS data,
  sp.shirt_size,
  sp.pants_size,
  sp.boot_size,
  sp.completed_at::text AS completed_at,
  sp.updated_at::text AS updated_at`;

const EMPLOYEE_PROFILE_FROM = `FROM hr.employees e
  JOIN core.sites s ON s.id = e.site_id
  LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
  LEFT JOIN core.positions p ON p.id = e.position_id AND p.deleted_at IS NULL
  LEFT JOIN hr.employee_sociodemographic_profiles sp
    ON sp.employee_id = e.id AND sp.tenant_id = e.tenant_id`;

function nonEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const date = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 && age < 120 ? age : null;
}

function computeCompletion(
  profile: Pick<
    SociodemographicProfile,
    | 'birth_date'
    | 'gender'
    | 'phone'
    | 'city'
    | 'department'
    | 'shirt_size'
    | 'pants_size'
    | 'boot_size'
    | 'data'
  >,
  fields: SociodemographicField[],
): { pct: number; missing: string[] } {
  const required: Array<{ code: string; complete: boolean }> = [
    { code: 'birth_date', complete: nonEmpty(profile.birth_date) },
    { code: 'gender', complete: nonEmpty(profile.gender) },
    { code: 'phone', complete: nonEmpty(profile.phone) },
    { code: 'city', complete: nonEmpty(profile.city) },
    { code: 'department', complete: nonEmpty(profile.department) },
    { code: 'shirt_size', complete: nonEmpty(profile.shirt_size) },
    { code: 'pants_size', complete: nonEmpty(profile.pants_size) },
    { code: 'boot_size', complete: nonEmpty(profile.boot_size) },
  ];
  for (const field of fields) {
    if (!field.is_required) continue;
    required.push({
      code: field.code,
      complete: nonEmpty(profile.data[field.code]),
    });
  }
  const completed = required.filter((item) => item.complete).length;
  return {
    pct: required.length === 0 ? 100 : Math.round((completed / required.length) * 100),
    missing: required.filter((item) => !item.complete).map((item) => item.code),
  };
}

async function listFieldsForTenant(
  client: PoolClient,
  tenantId: string,
  includeInactive = false,
): Promise<SociodemographicField[]> {
  const result = await client.query<SociodemographicField>(
    `SELECT id, code, label, field_type, options, help_text,
            is_required, is_active, sort_order
       FROM hr.sociodemographic_fields
      WHERE tenant_id = $1
        AND deleted_at IS NULL
        ${includeInactive ? '' : 'AND is_active'}
      ORDER BY sort_order, label`,
    [tenantId],
  );
  return result.rows.map((row) => ({
    ...row,
    options: Array.isArray(row.options) ? row.options : [],
  }));
}

async function fetchEmployeeCore(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeeCoreRow> {
  const result = await client.query<EmployeeCoreRow>(
    `SELECT e.id, e.first_name, e.last_name, e.document_number, e.gender,
            e.birth_date::text AS birth_date, e.phone, e.home_address,
            e.city, e.department, e.emergency_contact_name,
            e.emergency_contact_phone, e.site_id, e.area_id, e.position_id
       FROM hr.employees e
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  return row;
}

async function resolveOwnEmployeeId(
  client: PoolClient,
  actor: SociodemographicActor,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `SELECT e.id
       FROM hr.employees e
      WHERE e.tenant_id = $1
        AND e.user_id = $2
        AND e.deleted_at IS NULL
      ORDER BY e.created_at
      LIMIT 1`,
    [actor.tenantId, actor.userId],
  );
  const employeeId = result.rows[0]?.id;
  if (!employeeId) {
    throw new AppError(
      'not_found',
      'Tu usuario no está vinculado a un colaborador de la empresa',
      404,
    );
  }
  return employeeId;
}

function toProfile(
  row: EmployeeProfileRow,
  fields: SociodemographicField[],
): SociodemographicProfile {
  const profile: SociodemographicProfile = {
    ...row,
    data: row.data ?? {},
    fields,
    completion_pct: 0,
    missing_fields: [],
  };
  const completion = computeCompletion(profile, fields);
  profile.completion_pct = completion.pct;
  profile.missing_fields = completion.missing;
  return profile;
}

export async function getEmployeeSociodemographic(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<SociodemographicProfile> {
  const result = await client.query<EmployeeProfileRow>(
    `SELECT ${EMPLOYEE_PROFILE_SELECT}
       ${EMPLOYEE_PROFILE_FROM}
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  const fields = await listFieldsForTenant(client, tenantId);
  return toProfile(row, fields);
}

export async function getMySociodemographic(
  pool: Pool,
  actor: SociodemographicActor,
): Promise<SociodemographicProfile> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employeeId = await resolveOwnEmployeeId(client, actor);
      return getEmployeeSociodemographic(client, actor.tenantId, employeeId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

function validateFieldValue(
  field: SociodemographicField,
  value: unknown,
): unknown {
  if (value === null || value === undefined || value === '') return null;
  switch (field.field_type) {
    case 'text':
    case 'textarea': {
      if (typeof value !== 'string') {
        throw new AppError(
          'bad_request',
          `El campo ${field.label} debe ser texto`,
          400,
        );
      }
      const trimmed = value.trim();
      if (trimmed.length > (field.field_type === 'textarea' ? 4000 : 300)) {
        throw new AppError(
          'bad_request',
          `El campo ${field.label} es demasiado largo`,
          400,
        );
      }
      return trimmed || null;
    }
    case 'number': {
      const numberValue =
        typeof value === 'number' ? value : Number(String(value).trim());
      if (!Number.isFinite(numberValue)) {
        throw new AppError(
          'bad_request',
          `El campo ${field.label} debe ser numérico`,
          400,
        );
      }
      return numberValue;
    }
    case 'date': {
      if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())
      ) {
        throw new AppError(
          'bad_request',
          `El campo ${field.label} debe ser una fecha válida`,
          400,
        );
      }
      return value;
    }
    case 'select': {
      const stringValue = String(value);
      if (!field.options.includes(stringValue)) {
        throw new AppError(
          'bad_request',
          `El valor de ${field.label} no es una opción válida`,
          400,
        );
      }
      return stringValue;
    }
    case 'boolean': {
      if (typeof value === 'boolean') return value;
      if (value === 'true') return true;
      if (value === 'false') return false;
      throw new AppError(
        'bad_request',
        `El campo ${field.label} debe ser sí o no`,
        400,
      );
    }
    default:
      return value;
  }
}

const AUTO_STABILITY_SOURCE = 'sociodemographic_profile';

const VULNERABILITY_CASE_TYPES: Record<string, string> = {
  discapacidad: 'discapacidad',
  'enfermedad laboral': 'enfermedad_laboral',
  'enfermedad catastrofica o ruinosa': 'enfermedad_catastrofica',
  cancer: 'cancer',
  'vih / sida': 'vih',
  'enfermedad renal cronica': 'renal',
  'fuero sindical': 'fuero_sindical',
  'victima del conflicto armado': 'victima_conflicto',
  'violencia de genero': 'violencia_genero',
  otro: 'otro',
};

const PROTECTION_CASE_LABELS: Record<string, string> = {
  embarazo: 'Embarazo',
  lactancia: 'Lactancia materna',
  prepensionado: 'Pre-pensión / fuero de pensión',
  discapacidad: 'Discapacidad',
  enfermedad_laboral: 'Enfermedad laboral',
  enfermedad_catastrofica: 'Enfermedad catastrófica o ruinosa',
  cancer: 'Cáncer',
  vih: 'VIH / SIDA',
  renal: 'Enfermedad renal crónica',
  fuero_sindical: 'Fuero sindical',
  victima_conflicto: 'Víctima del conflicto armado',
  violencia_genero: 'Violencia de género',
  otro: 'Otra situación de estabilidad laboral reforzada',
};

function normalizedProtectionKey(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function questionnaireYes(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'string') {
    const text = normalizedProtectionKey(value);
    return text === 'true' || text === '1' || text === 'si' || text === 'yes';
  }
  return false;
}

function textOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function dateOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : text;
}

function addMonthsToIsoDate(date: string, months: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + months);
  return value.toISOString().slice(0, 10);
}

interface DesiredProtectionCase {
  caseType: string;
  reason: string;
  pregnancyDueDate: string | null;
  pensionExpectedDate: string | null;
  disabilityType: string | null;
}

function desiredProtectionCases(
  data: Record<string, unknown>,
): Map<string, DesiredProtectionCase> {
  const result = new Map<string, DesiredProtectionCase>();
  const pregnancyDueDate = dateOrNull(data.pregnancy_due_date);
  const pensionExpectedDate = dateOrNull(data.pension_expected_date);
  const disabilityType = textOrNull(data.disability_type);
  const add = (
    caseType: string,
    reason: string,
    extra?: Partial<
      Pick<
        DesiredProtectionCase,
        'pregnancyDueDate' | 'pensionExpectedDate' | 'disabilityType'
      >
    >,
  ) => {
    if (result.has(caseType)) return;
    result.set(caseType, {
      caseType,
      reason,
      pregnancyDueDate: extra?.pregnancyDueDate ?? null,
      pensionExpectedDate: extra?.pensionExpectedDate ?? null,
      disabilityType: extra?.disabilityType ?? null,
    });
  };

  if (questionnaireYes(data.pregnancy)) {
    add('embarazo', 'Embarazo reportado en el perfil sociodemográfico', {
      pregnancyDueDate,
    });
  }
  if (questionnaireYes(data.breastfeeding)) {
    add(
      'lactancia',
      'Lactancia materna reportada en el perfil sociodemográfico',
      { pregnancyDueDate },
    );
  }
  if (questionnaireYes(data.prepensionado)) {
    add(
      'prepensionado',
      'Pre-pensión reportada en el perfil sociodemográfico',
      { pensionExpectedDate },
    );
  }
  const vulnerabilityGroup = textOrNull(data.vulnerability_group);
  const vulnerabilityCase = vulnerabilityGroup
    ? VULNERABILITY_CASE_TYPES[normalizedProtectionKey(vulnerabilityGroup)]
    : undefined;
  if (
    questionnaireYes(data.disability) ||
    vulnerabilityCase === 'discapacidad'
  ) {
    add('discapacidad', 'Discapacidad reportada en el perfil sociodemográfico', {
      disabilityType,
    });
  }
  if (vulnerabilityCase && vulnerabilityCase !== 'discapacidad') {
    add(
      vulnerabilityCase,
      `${PROTECTION_CASE_LABELS[vulnerabilityCase] ?? vulnerabilityGroup ?? 'Grupo de vulnerabilidad'} reportado en el perfil sociodemográfico`,
      { disabilityType },
    );
  }
  if (questionnaireYes(data.stability_protection)) {
    add(
      'otro',
      'Estabilidad laboral reforzada reportada en el perfil sociodemográfico',
    );
  }
  return result;
}

async function syncQuestionnaireProtectionCases(
  client: PoolClient,
  actor: SociodemographicActor,
  employeeId: string,
  data: Record<string, unknown>,
): Promise<void> {
  const desired = desiredProtectionCases(data);
  const autoResult = await client.query<{
    id: string;
    case_type: string;
    status: string;
    metadata: Record<string, unknown> | null;
  }>(
    `SELECT id, case_type, status, metadata
       FROM hr.labor_stability_cases
      WHERE tenant_id = $1
        AND employee_id = $2
        AND deleted_at IS NULL
        AND metadata->>'source' = $3
      ORDER BY created_at DESC`,
    [actor.tenantId, employeeId, AUTO_STABILITY_SOURCE],
  );
  const autoCases = autoResult.rows;
  const manualResult = await client.query<{ case_type: string }>(
    `SELECT DISTINCT case_type
       FROM hr.labor_stability_cases
      WHERE tenant_id = $1
        AND employee_id = $2
        AND deleted_at IS NULL
        AND status IN ('reported', 'under_review', 'protected')
        AND coalesce(metadata->>'source', '') <> $3`,
    [actor.tenantId, employeeId, AUTO_STABILITY_SOURCE],
  );
  const manualActive = new Set(manualResult.rows.map((row) => row.case_type));
  const activeStatuses = new Set(['reported', 'under_review', 'protected']);
  const startDate = new Date().toISOString().slice(0, 10);

  for (const autoCase of autoCases) {
    if (!activeStatuses.has(autoCase.status)) continue;
    if (
      desired.has(autoCase.case_type) &&
      !manualActive.has(autoCase.case_type)
    ) {
      continue;
    }
    await client.query(
      `UPDATE hr.labor_stability_cases
          SET status = 'closed',
              metadata = coalesce(metadata, '{}'::jsonb)
                || '{"auto_closed": true}'::jsonb,
              reviewed_by = coalesce(reviewed_by, $3),
              reviewed_at = coalesce(reviewed_at, now()),
              updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [autoCase.id, actor.tenantId, actor.userId],
    );
  }

  const typesResult = await client.query<{ code: string }>(
    `SELECT code FROM hr.labor_stability_types WHERE is_active`,
  );
  const validTypes = new Set(typesResult.rows.map((row) => row.code));

  for (const spec of desired.values()) {
    if (manualActive.has(spec.caseType)) continue;
    if (!validTypes.has(spec.caseType)) continue;
    const related = autoCases.filter(
      (item) => item.case_type === spec.caseType,
    );
    const active = related.find((item) => activeStatuses.has(item.status));
    const reopen = related.find(
      (item) =>
        item.status === 'closed' && item.metadata?.auto_closed === true,
    );
    const protectionEnd =
      spec.caseType === 'embarazo' && spec.pregnancyDueDate
        ? addMonthsToIsoDate(spec.pregnancyDueDate, 3)
        : spec.caseType === 'prepensionado'
          ? spec.pensionExpectedDate
          : null;

    if (active) {
      await client.query(
        `UPDATE hr.labor_stability_cases
            SET description = $3,
                pregnancy_due_date = $4::date,
                pension_expected_date = $5::date,
                disability_type = $6,
                protection_end_date = coalesce($7::date, protection_end_date),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          active.id,
          actor.tenantId,
          spec.reason,
          spec.pregnancyDueDate,
          spec.pensionExpectedDate,
          spec.disabilityType,
          protectionEnd,
        ],
      );
      continue;
    }

    if (reopen) {
      await client.query(
        `UPDATE hr.labor_stability_cases
            SET status = 'reported',
                title = 'Reportado en el perfil sociodemográfico',
                description = $3,
                start_date = coalesce(start_date, $4::date),
                protection_start_date = coalesce(
                  protection_start_date,
                  $4::date
                ),
                protection_end_date = coalesce(
                  $5::date,
                  protection_end_date
                ),
                pregnancy_due_date = $6::date,
                pension_expected_date = $7::date,
                disability_type = $8,
                reviewed_by = NULL,
                reviewed_at = NULL,
                metadata = (coalesce(metadata, '{}'::jsonb) - 'auto_closed')
                  || jsonb_build_object('source', $9),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          reopen.id,
          actor.tenantId,
          spec.reason,
          startDate,
          protectionEnd,
          spec.pregnancyDueDate,
          spec.pensionExpectedDate,
          spec.disabilityType,
          AUTO_STABILITY_SOURCE,
        ],
      );
      continue;
    }

    if (related.length > 0) continue;

    await client.query(
      `INSERT INTO hr.labor_stability_cases
         (tenant_id, employee_id, case_type, title, description, start_date,
          protection_start_date, protection_end_date, pregnancy_due_date,
          pension_expected_date, disability_type, status, reported_by, metadata)
       VALUES ($1,$2,$3,'Reportado en el perfil sociodemográfico',$4,
               $5::date,$5::date,$6::date,$7::date,$8::date,$9,
               'reported',$10,$11::jsonb)`,
      [
        actor.tenantId,
        employeeId,
        spec.caseType,
        spec.reason,
        startDate,
        protectionEnd,
        spec.pregnancyDueDate,
        spec.pensionExpectedDate,
        spec.disabilityType,
        actor.userId,
        JSON.stringify({ source: AUTO_STABILITY_SOURCE }),
      ],
    );
  }
}

async function upsertProfile(
  client: PoolClient,
  actor: SociodemographicActor,
  employeeId: string,
  input: UpdateSociodemographicProfileInput,
): Promise<SociodemographicProfile> {
  const employee = await fetchEmployeeCore(client, actor.tenantId, employeeId);
  const fields = await listFieldsForTenant(client, actor.tenantId);
  const existing = await client.query<{
    data: Record<string, unknown> | null;
    shirt_size: string | null;
    pants_size: string | null;
    boot_size: string | null;
  }>(
    `SELECT data, shirt_size, pants_size, boot_size
       FROM hr.employee_sociodemographic_profiles
      WHERE tenant_id = $1 AND employee_id = $2`,
    [actor.tenantId, employeeId],
  );
  const current = existing.rows[0];

  const fieldByCode = new Map(fields.map((field) => [field.code, field]));
  const mergedData: Record<string, unknown> = {
    ...(current?.data ?? {}),
  };
  if (input.data) {
    for (const [code, value] of Object.entries(input.data)) {
      const field = fieldByCode.get(code);
      if (!field) {
        throw new AppError(
          'bad_request',
          `El campo sociodemográfico ${code} no existe o está inactivo`,
          400,
        );
      }
      mergedData[code] = validateFieldValue(field, value);
    }
  }

  const core = input.core ?? {};
  if (core.birth_date !== undefined) employee.birth_date = core.birth_date;
  if (core.gender !== undefined) employee.gender = core.gender;
  if (core.phone !== undefined) employee.phone = core.phone;
  if (core.home_address !== undefined) employee.home_address = core.home_address;
  if (core.city !== undefined) employee.city = core.city;
  if (core.department !== undefined) employee.department = core.department;
  if (core.emergency_contact_name !== undefined) {
    employee.emergency_contact_name = core.emergency_contact_name;
  }
  if (core.emergency_contact_phone !== undefined) {
    employee.emergency_contact_phone = core.emergency_contact_phone;
  }

  await client.query(
    `UPDATE hr.employees
        SET birth_date = $3::date,
            gender = $4,
            phone = $5,
            home_address = $6,
            city = $7,
            department = $8,
            emergency_contact_name = $9,
            emergency_contact_phone = $10,
            updated_at = now()
      WHERE id = $1 AND tenant_id = $2`,
    [
      employeeId,
      actor.tenantId,
      employee.birth_date,
      employee.gender,
      employee.phone,
      employee.home_address,
      employee.city,
      employee.department,
      employee.emergency_contact_name,
      employee.emergency_contact_phone,
    ],
  );

  const shirtSize =
    input.shirt_size !== undefined ? input.shirt_size : current?.shirt_size ?? null;
  const pantsSize =
    input.pants_size !== undefined ? input.pants_size : current?.pants_size ?? null;
  const bootSize =
    input.boot_size !== undefined ? input.boot_size : current?.boot_size ?? null;

  const provisional: SociodemographicProfile = {
    employee_id: employeeId,
    employee_name: `${employee.first_name} ${employee.last_name ?? ''}`.trim(),
    document_number: employee.document_number,
    gender: employee.gender,
    birth_date: employee.birth_date,
    phone: employee.phone,
    home_address: employee.home_address,
    city: employee.city,
    department: employee.department,
    emergency_contact_name: employee.emergency_contact_name,
    emergency_contact_phone: employee.emergency_contact_phone,
    site_id: employee.site_id,
    site_name: '',
    area_id: employee.area_id,
    area_name: null,
    position_id: employee.position_id,
    position_name: null,
    data: mergedData,
    shirt_size: shirtSize,
    pants_size: pantsSize,
    boot_size: bootSize,
    completion_pct: 0,
    missing_fields: [],
    completed_at: null,
    updated_at: null,
    fields,
  };
  const completion = computeCompletion(provisional, fields);
  const completedAt =
    completion.pct === 100 ? new Date().toISOString() : null;

  await client.query(
    `INSERT INTO hr.employee_sociodemographic_profiles
       (tenant_id, employee_id, data, shirt_size, pants_size, boot_size,
        completed_at, updated_by)
     VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7::timestamptz,$8)
     ON CONFLICT (tenant_id, employee_id) DO UPDATE SET
       data = EXCLUDED.data,
       shirt_size = EXCLUDED.shirt_size,
       pants_size = EXCLUDED.pants_size,
       boot_size = EXCLUDED.boot_size,
       completed_at = EXCLUDED.completed_at,
       updated_by = EXCLUDED.updated_by,
       updated_at = now()`,
    [
      actor.tenantId,
      employeeId,
      JSON.stringify(mergedData),
      shirtSize,
      pantsSize,
      bootSize,
      completedAt,
      actor.userId,
    ],
  );

  await syncQuestionnaireProtectionCases(
    client,
    actor,
    employeeId,
    mergedData,
  );

  return getEmployeeSociodemographic(client, actor.tenantId, employeeId);
}

export async function updateMySociodemographic(
  pool: Pool,
  actor: SociodemographicActor,
  input: UpdateSociodemographicProfileInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employeeId = await resolveOwnEmployeeId(client, actor);
      return upsertProfile(client, actor, employeeId, input);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmployeeSociodemographic(
  pool: Pool,
  actor: SociodemographicActor,
  employeeId: string,
  input: UpdateSociodemographicProfileInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await fetchEmployeeCore(client, actor.tenantId, employeeId);
      return upsertProfile(client, actor, employeeId, input);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listSociodemographicProfiles(
  pool: Pool,
  actor: SociodemographicActor,
  filters: {
    search?: string;
    siteId?: string;
    areaId?: string;
    positionId?: string;
    gender?: string;
    completion?: string;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const params: unknown[] = [actor.tenantId];
      const where = [
        'e.tenant_id = $1',
        'e.deleted_at IS NULL',
        "e.employment_status NOT IN ('terminated', 'inactive')",
      ];
      if (filters.siteId) {
        params.push(filters.siteId);
        where.push(`e.site_id = $${params.length}`);
      }
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`e.area_id = $${params.length}`);
      }
      if (filters.positionId) {
        params.push(filters.positionId);
        where.push(`e.position_id = $${params.length}`);
      }
      if (filters.gender) {
        params.push(filters.gender);
        where.push(`e.gender = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(e.first_name || ' ' || coalesce(e.last_name, '') || ' ' ||
            e.document_number) ILIKE $${params.length}`,
        );
      }

      const result = await client.query<EmployeeProfileRow>(
        `SELECT ${EMPLOYEE_PROFILE_SELECT}
           ${EMPLOYEE_PROFILE_FROM}
          WHERE ${where.join(' AND ')}
          ORDER BY e.first_name, e.last_name`,
        params,
      );
      const fields = await listFieldsForTenant(client, actor.tenantId);
      let items = result.rows.map((row) => toProfile(row, fields));
      if (filters.completion === 'complete') {
        items = items.filter((item) => item.completion_pct === 100);
      } else if (filters.completion === 'pending') {
        items = items.filter((item) => item.completion_pct < 100);
      }

      const byGender: Record<string, number> = {
        M: 0,
        F: 0,
        OTHER: 0,
        UNSPECIFIED: 0,
      };
      const byAge: Record<string, number> = {
        '18-24': 0,
        '25-34': 0,
        '35-44': 0,
        '45-54': 0,
        '55+': 0,
        sin_fecha: 0,
      };
      const bySite: Record<string, number> = {};
      let totalCompletion = 0;
      let withSizes = 0;
      let disability = 0;
      for (const item of items) {
        byGender[item.gender ?? 'UNSPECIFIED'] =
          (byGender[item.gender ?? 'UNSPECIFIED'] ?? 0) + 1;
        const age = ageFromBirthDate(item.birth_date);
        if (age === null) byAge.sin_fecha = (byAge.sin_fecha ?? 0) + 1;
        else if (age < 25) byAge['18-24'] = (byAge['18-24'] ?? 0) + 1;
        else if (age < 35) byAge['25-34'] = (byAge['25-34'] ?? 0) + 1;
        else if (age < 45) byAge['35-44'] = (byAge['35-44'] ?? 0) + 1;
        else if (age < 55) byAge['45-54'] = (byAge['45-54'] ?? 0) + 1;
        else byAge['55+'] = (byAge['55+'] ?? 0) + 1;
        bySite[item.site_name] = (bySite[item.site_name] ?? 0) + 1;
        totalCompletion += item.completion_pct;
        if (item.shirt_size && item.pants_size && item.boot_size) withSizes += 1;
        if (item.data.disability === true) disability += 1;
      }

      return {
        items,
        fields,
        summary: {
          total: items.length,
          complete: items.filter((item) => item.completion_pct === 100).length,
          pending: items.filter((item) => item.completion_pct < 100).length,
          with_sizes: withSizes,
          with_disability: disability,
          average_completion:
            items.length === 0
              ? 0
              : Math.round(totalCompletion / items.length),
          by_gender: byGender,
          by_age: byAge,
          by_site: bySite,
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listSociodemographicFields(
  pool: Pool,
  actor: SociodemographicActor,
  includeInactive = true,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      return { items: await listFieldsForTenant(client, actor.tenantId, includeInactive) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createSociodemographicField(
  pool: Pool,
  actor: SociodemographicActor,
  input: CreateSociodemographicFieldInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      if (input.field_type === 'select' && input.options.length === 0) {
        throw new AppError(
          'bad_request',
          'Los campos de selección necesitan al menos una opción',
          400,
        );
      }
      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.sociodemographic_fields
           (tenant_id, code, label, field_type, options, help_text,
            is_required, is_active, sort_order, created_by)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10)
         RETURNING id`,
        [
          actor.tenantId,
          input.code,
          input.label,
          input.field_type,
          JSON.stringify(input.options),
          input.help_text ?? null,
          input.is_required,
          input.is_active,
          input.sort_order,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSociodemographicField(
  pool: Pool,
  actor: SociodemographicActor,
  id: string,
  input: UpdateSociodemographicFieldInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const existing = await client.query<{
        code: string;
        label: string;
        field_type: string;
        options: string[];
        help_text: string | null;
        is_required: boolean;
        is_active: boolean;
        sort_order: number;
      }>(
        `SELECT code, label, field_type, options, help_text, is_required,
                is_active, sort_order
           FROM hr.sociodemographic_fields
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const current = existing.rows[0];
      if (!current) {
        throw new AppError('not_found', 'Campo no encontrado', 404);
      }
      const merged = { ...current, ...input };
      if (merged.field_type === 'select' && merged.options.length === 0) {
        throw new AppError(
          'bad_request',
          'Los campos de selección necesitan al menos una opción',
          400,
        );
      }
      await client.query(
        `UPDATE hr.sociodemographic_fields
            SET code = $3,
                label = $4,
                field_type = $5,
                options = $6::jsonb,
                help_text = $7,
                is_required = $8,
                is_active = $9,
                sort_order = $10,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          id,
          actor.tenantId,
          merged.code,
          merged.label,
          merged.field_type,
          JSON.stringify(merged.options),
          merged.help_text,
          merged.is_required,
          merged.is_active,
          merged.sort_order,
        ],
      );
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteSociodemographicField(
  pool: Pool,
  actor: SociodemographicActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const result = await client.query(
        `UPDATE hr.sociodemographic_fields
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Campo no encontrado', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listEmployeeSizes(
  pool: Pool,
  actor: SociodemographicActor,
  filters: {
    search?: string;
    siteId?: string;
    areaId?: string;
    positionId?: string;
    gender?: string;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const result = await client.query(
        `SELECT employee_id, employee_name, document_number, gender,
                position_name, area_name, site_name,
                shirt_size, pants_size, boot_size, sizes_complete
           FROM app.list_employee_sizes($1,$2,$3,$4,$5)`,
        [
          filters.search?.trim() || null,
          filters.siteId ?? null,
          filters.areaId ?? null,
          filters.positionId ?? null,
          filters.gender ?? null,
        ],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
