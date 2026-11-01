import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface OnboardingActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export type OnboardingCheckStatus =
  | 'complete'
  | 'pending'
  | 'warning'
  | 'not_applicable';

export type OnboardingStatus = 'complete' | 'in_progress' | 'pending';

export interface OnboardingCheck {
  key: string;
  label: string;
  description: string;
  required: boolean;
  status: OnboardingCheckStatus;
  detail: string;
  action_path: string;
  action_label: string;
}

export interface OnboardingItem {
  employee: {
    id: string;
    employee_name: string;
    document_number: string;
    hire_date: string | null;
    employment_status: string;
    site_id: string;
    site_name: string;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
  };
  summary: {
    status: OnboardingStatus;
    completed: number;
    required_total: number;
    pending: number;
    warnings: number;
    pct: number;
    missing: string[];
  };
  checks: OnboardingCheck[];
}

interface EmployeeRow {
  id: string;
  employee_name: string;
  document_number: string;
  hire_date: string | null;
  employment_status: string;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  city: string | null;
  department: string | null;
  data: Record<string, unknown>;
  shirt_size: string | null;
  pants_size: string | null;
  boot_size: string | null;
  completed_at: string | null;
  shift_readiness: {
    ready: boolean;
    blockers: Array<{ code: string; label: string }>;
  };
}

interface ContractRow {
  id: string;
  employee_id: string;
  contract_number: string | null;
  contract_type: string;
  start_date: string;
  end_date: string | null;
  status: string;
  document_path: string | null;
  signed_at: string | null;
}

interface ComplianceRow {
  id: string;
  employee_id: string;
  document_type: string;
  title: string;
  file_path: string | null;
  status: string;
  expires_at: string | null;
}

interface AffiliationRow {
  id: string;
  employee_id: string;
  entity_type: string;
  entity_name: string | null;
  affiliation_number: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  document_path: string | null;
}

interface ExamRow {
  id: string;
  employee_id: string;
  exam_type: string;
  status: string;
  concept: string | null;
  performed_date: string | null;
  next_exam_date: string | null;
  provider_name: string | null;
  document_path: string | null;
  is_current: boolean;
}

interface EppDeliveryRow {
  id: string;
  employee_id: string;
  status: string;
  delivered_at: string;
  items: number;
}

interface StabilityRow {
  id: string;
  employee_id: string;
  case_type: string;
  title: string | null;
  status: string;
  start_date: string;
  expected_end_date: string | null;
  protection_end_date: string | null;
  support_document_path: string | null;
}

interface CommitteeRow {
  employee_id: string;
  committee_id: string;
  type: string;
  year: number;
  status: string;
}

interface SociodemographicFieldRow {
  code: string;
  label: string;
  is_required: boolean;
}

interface OnboardingData {
  employees: EmployeeRow[];
  fields: SociodemographicFieldRow[];
  contracts: ContractRow[];
  documents: ComplianceRow[];
  affiliations: AffiliationRow[];
  exams: ExamRow[];
  deliveries: EppDeliveryRow[];
  matrixPositions: Set<string>;
  stability: StabilityRow[];
  committees: CommitteeRow[];
}

const REQUIRED_DOCUMENTS: Array<{ type: string; label: string }> = [
  { type: 'arl', label: 'Afiliación ARL' },
  { type: 'eps', label: 'Afiliación EPS' },
  { type: 'pension', label: 'Afiliación pensión' },
  { type: 'compensation_fund', label: 'Caja de compensación' },
  { type: 'induction', label: 'Inducción de áreas' },
  { type: 'certificate', label: 'Certificado de vinculación' },
];

const REQUIRED_AFFILIATIONS: Array<{ type: string; label: string }> = [
  { type: 'eps', label: 'EPS' },
  { type: 'arl', label: 'ARL' },
  { type: 'pension', label: 'Pensión' },
];

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  indefinido: 'indefinido',
  fijo: 'término fijo',
  obra_labor: 'obra o labor',
  aprendizaje: 'aprendizaje',
  prestacion_servicios: 'prestación de servicios',
  practicante: 'practicante',
};

const EXAM_CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
};

const STABILITY_STATUS_LABELS: Record<string, string> = {
  reported: 'reportado',
  under_review: 'en revisión',
  protected: 'protegido',
  closed: 'cerrado',
  rejected: 'rechazado',
};

function nonEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

function sociodemographicCompletion(
  employee: EmployeeRow,
  fields: SociodemographicFieldRow[],
): { completed: number; total: number; pct: number; missing: string[] } {
  const required: Array<{ code: string; label: string; complete: boolean }> = [
    {
      code: 'birth_date',
      label: 'fecha de nacimiento',
      complete: nonEmpty(employee.birth_date),
    },
    { code: 'gender', label: 'sexo', complete: nonEmpty(employee.gender) },
    { code: 'phone', label: 'teléfono', complete: nonEmpty(employee.phone) },
    { code: 'city', label: 'ciudad', complete: nonEmpty(employee.city) },
    {
      code: 'department',
      label: 'departamento',
      complete: nonEmpty(employee.department),
    },
    {
      code: 'shirt_size',
      label: 'talla de camisa',
      complete: nonEmpty(employee.shirt_size),
    },
    {
      code: 'pants_size',
      label: 'talla de pantalón',
      complete: nonEmpty(employee.pants_size),
    },
    {
      code: 'boot_size',
      label: 'talla de botas',
      complete: nonEmpty(employee.boot_size),
    },
  ];

  for (const field of fields) {
    if (!field.is_required) continue;
    required.push({
      code: field.code,
      label: field.label,
      complete: nonEmpty(employee.data?.[field.code]),
    });
  }

  const completed = required.filter((item) => item.complete).length;
  return {
    completed,
    total: required.length,
    pct:
      required.length === 0
        ? 100
        : Math.round((completed / required.length) * 100),
    missing: required.filter((item) => !item.complete).map((item) => item.label),
  };
}

function check(
  input: Omit<OnboardingCheck, 'required'> & { required?: boolean },
): OnboardingCheck {
  return { ...input, required: input.required ?? true };
}

function buildChecks(employee: EmployeeRow, data: OnboardingData): OnboardingCheck[] {
  const checks: OnboardingCheck[] = [];
  const employeePath = `/app/colaboradores/${employee.id}`;
  const contracts = data.contracts.filter(
    (contract) => contract.employee_id === employee.id,
  );
  const signedContract = contracts.find((contract) => contract.document_path);
  checks.push(
    check({
      key: 'contract',
      label: 'Contrato firmado',
      description: 'Contrato de trabajo con soporte firmado y cargado.',
      status: signedContract ? 'complete' : 'pending',
      detail: signedContract
        ? `${signedContract.contract_number ?? 'Contrato'} · ${
            CONTRACT_TYPE_LABELS[signedContract.contract_type] ??
            signedContract.contract_type
          } desde ${signedContract.start_date}`
        : 'No hay contrato con soporte firmado cargado.',
      action_path: employeePath,
      action_label: signedContract ? 'Abrir perfil' : 'Completar contrato',
    }),
  );

  const documents = data.documents.filter(
    (document) => document.employee_id === employee.id,
  );
  const missingDocuments = REQUIRED_DOCUMENTS.filter((required) => {
    const document = documents.find(
      (item) => item.document_type === required.type && item.file_path,
    );
    return !document;
  });
  const loadedDocuments = REQUIRED_DOCUMENTS.length - missingDocuments.length;
  checks.push(
    check({
      key: 'documents',
      label: 'Documentos de vinculación',
      description:
        'Afiliaciones, inducción y certificado de vinculación con soporte PDF.',
      status:
        missingDocuments.length === 0
          ? 'complete'
          : loadedDocuments > 0
            ? 'warning'
            : 'pending',
      detail:
        missingDocuments.length === 0
          ? `${REQUIRED_DOCUMENTS.length}/${REQUIRED_DOCUMENTS.length} documentos cargados.`
          : `Faltan ${missingDocuments.length} de ${REQUIRED_DOCUMENTS.length}: ${missingDocuments
              .map((item) => item.label)
              .join(', ')}.`,
      action_path: '/app/vencimientos',
      action_label:
        missingDocuments.length === 0
          ? 'Ver documentos'
          : 'Gestionar documentos',
    }),
  );

  const affiliations = data.affiliations.filter(
    (affiliation) => affiliation.employee_id === employee.id,
  );
  const activeAffiliations = affiliations.filter(
    (affiliation) => affiliation.status === 'active',
  );
  const missingAffiliations = REQUIRED_AFFILIATIONS.filter(
    (required) =>
      !activeAffiliations.some(
        (affiliation) => affiliation.entity_type === required.type,
      ),
  );
  checks.push(
    check({
      key: 'affiliations',
      label: 'Afiliaciones de seguridad social',
      description: 'EPS, ARL y pensión activas para el colaborador.',
      status:
        missingAffiliations.length === 0
          ? 'complete'
          : missingAffiliations.length < REQUIRED_AFFILIATIONS.length
            ? 'warning'
            : 'pending',
      detail:
        missingAffiliations.length === 0
          ? REQUIRED_AFFILIATIONS.map((required) => {
              const affiliation = activeAffiliations.find(
                (item) => item.entity_type === required.type,
              );
              return `${required.label}: ${affiliation?.entity_name ?? 'activa'}`;
            }).join(' · ')
          : `Pendientes: ${missingAffiliations
              .map((item) => item.label)
              .join(', ')}.`,
      action_path: '/app/afiliaciones',
      action_label:
        missingAffiliations.length === 0
          ? 'Ver afiliaciones'
          : 'Gestionar afiliaciones',
    }),
  );

  const readiness = employee.shift_readiness ?? {
    ready: false,
    blockers: [],
  };
  checks.push(
    check({
      key: 'shift_readiness',
      label: 'Habilitación para el cuadro de turnos',
      description:
        'Puesto de trabajo, perfil de cargo, afiliaciones ARL/EPS/pensión y cursos o diplomas vigentes.',
      status: readiness.ready ? 'complete' : 'pending',
      detail: readiness.ready
        ? 'El colaborador cumple los requisitos para programar turnos.'
        : readiness.blockers.length > 0
          ? `Pendiente: ${readiness.blockers
              .map((blocker) => blocker.label)
              .slice(0, 5)
              .join(', ')}.`
          : 'Aún no se puede determinar la habilitación para turnos.',
      action_path: employeePath,
      action_label: readiness.ready ? 'Ver perfil' : 'Revisar requisitos',
    }),
  );

  const sociodemographic = sociodemographicCompletion(employee, data.fields);
  checks.push(
    check({
      key: 'sociodemographic',
      label: 'Perfil sociodemográfico',
      description:
        'Datos personales, contacto, caracterización y campos obligatorios de la empresa.',
      status:
        sociodemographic.pct === 100
          ? 'complete'
          : sociodemographic.pct > 0
            ? 'warning'
            : 'pending',
      detail:
        sociodemographic.pct === 100
          ? `${sociodemographic.completed}/${sociodemographic.total} campos obligatorios completos.`
          : `${sociodemographic.completed}/${sociodemographic.total} campos (${sociodemographic.pct}%). Faltan: ${sociodemographic.missing
              .slice(0, 4)
              .join(', ')}${
              sociodemographic.missing.length > 4
                ? ` y ${sociodemographic.missing.length - 4} más`
                : ''
            }.`,
      action_path: employeePath,
      action_label:
        sociodemographic.pct === 100 ? 'Ver perfil' : 'Completar perfil',
    }),
  );

  const sizes = [
    { label: 'camisa', value: employee.shirt_size },
    { label: 'pantalón', value: employee.pants_size },
    { label: 'botas', value: employee.boot_size },
  ];
  const missingSizes = sizes.filter((size) => !nonEmpty(size.value));
  const loadedSizes = sizes.length - missingSizes.length;
  checks.push(
    check({
      key: 'sizes',
      label: 'Tallas de dotación',
      description: 'Tallas de camisa, pantalón y botas para dotación y EPP.',
      status:
        missingSizes.length === 0
          ? 'complete'
          : loadedSizes > 0
            ? 'warning'
            : 'pending',
      detail:
        missingSizes.length === 0
          ? `Camisa ${employee.shirt_size} · Pantalón ${employee.pants_size} · Botas ${employee.boot_size}.`
          : `Faltan tallas de ${missingSizes
              .map((size) => size.label)
              .join(', ')}.`,
      action_path: '/app/tallas',
      action_label:
        missingSizes.length === 0 ? 'Ver tallas' : 'Gestionar tallas',
    }),
  );

  const exam = data.exams.find((item) => item.employee_id === employee.id);
  const conceptLabel = exam?.concept
    ? (EXAM_CONCEPT_LABELS[exam.concept] ?? exam.concept)
    : null;
  let examStatus: OnboardingCheckStatus = 'pending';
  let examDetail = 'Sin EMO de ingreso o periódico finalizado.';
  if (exam) {
    if (!exam.concept) {
      examStatus = 'warning';
      examDetail = `EMO finalizado el ${exam.performed_date ?? 'sin fecha'} sin concepto registrado.`;
    } else if (!['apto', 'apto_con_restricciones'].includes(exam.concept)) {
      examStatus = 'warning';
      examDetail = `Concepto ${conceptLabel}${exam.next_exam_date ? ` · próximo examen ${exam.next_exam_date}` : ''}.`;
    } else if (!exam.is_current) {
      examStatus = 'warning';
      examDetail = `EMO vencido${exam.next_exam_date ? ` el ${exam.next_exam_date}` : ''}. Requiere renovación.`;
    } else {
      examStatus = 'complete';
      examDetail = `${conceptLabel}${exam.performed_date ? ` · realizado ${exam.performed_date}` : ''}${
        exam.next_exam_date ? ` · vence ${exam.next_exam_date}` : ''
      }.`;
    }
  }
  checks.push(
    check({
      key: 'emo',
      label: 'Examen médico ocupacional',
      description: 'EMO vigente y con concepto que permita el desempeño del cargo.',
      status: examStatus,
      detail: examDetail,
      action_path: '/app/emo',
      action_label: examStatus === 'complete' ? 'Ver EMO' : 'Abrir EMO',
    }),
  );

  const deliveries = data.deliveries.filter(
    (delivery) => delivery.employee_id === employee.id,
  );
  const completedDelivery = deliveries.find(
    (delivery) => delivery.status === 'completada',
  );
  const draftDelivery = deliveries.find(
    (delivery) => delivery.status === 'borrador',
  );
  if (!employee.position_id || !data.matrixPositions.has(employee.position_id)) {
    checks.push(
      check({
        key: 'epp',
        label: 'Entrega de EPP',
        description: 'Elementos de protección personal definidos para el cargo.',
        status: 'not_applicable',
        detail: 'El cargo no tiene EPP obligatorio en la matriz.',
        action_path: '/app/sst/epp',
        action_label: 'Revisar matriz EPP',
      }),
    );
  } else {
    checks.push(
      check({
        key: 'epp',
        label: 'Entrega de EPP',
        description: 'Elementos de protección personal definidos para el cargo.',
        status: completedDelivery
          ? 'complete'
          : draftDelivery
            ? 'warning'
            : 'pending',
        detail: completedDelivery
          ? `Entrega completada el ${completedDelivery.delivered_at.slice(0, 10)} · ${completedDelivery.items} elemento(s).`
          : draftDelivery
            ? 'Existe una entrega en borrador sin completar.'
            : 'No hay entrega de EPP completada.',
        action_path: '/app/sst/entrega-epp',
        action_label: completedDelivery ? 'Ver entregas' : 'Entregar EPP',
      }),
    );
  }

  const stabilityCases = data.stability.filter(
    (item) => item.employee_id === employee.id,
  );
  const openStability = stabilityCases.filter((item) =>
    ['reported', 'under_review'].includes(item.status),
  );
  const protectedCases = stabilityCases.filter(
    (item) => item.status === 'protected',
  );
  checks.push(
    check({
      key: 'stability',
      label: 'Estabilidad laboral reforzada',
      description:
        'Reporte y revisión de embarazo, discapacidad, pre-pensión y demás situaciones protegidas.',
      status: openStability.length > 0 ? 'warning' : 'complete',
      detail:
        openStability.length > 0
          ? `${openStability.length} caso(s) por revisar: ${openStability
              .map(
                (item) =>
                  `${item.title ?? item.case_type} (${STABILITY_STATUS_LABELS[item.status] ?? item.status})`,
              )
              .join(', ')}.`
          : protectedCases.length > 0
            ? `${protectedCases.length} caso(s) en protección activa.`
            : 'Sin casos reportados ni revisiones pendientes.',
      action_path: `/app/estabilidad-laboral?employee_id=${employee.id}`,
      action_label:
        openStability.length > 0 ? 'Revisar casos' : 'Ver casos',
    }),
  );

  const committees = data.committees.filter(
    (committee) => committee.employee_id === employee.id,
  );
  checks.push(
    check({
      key: 'committees',
      label: 'Comités y participación',
      description:
        'Participación en comités conformados (COPASST, convivencia, brigada u otros).',
      required: false,
      status: committees.length > 0 ? 'complete' : 'not_applicable',
      detail:
        committees.length > 0
          ? committees
              .map((committee) => `${committee.type} ${committee.year}`)
              .join(' · ')
          : 'No participa en comités conformados (informativo).',
      action_path: '/app/comites',
      action_label: 'Abrir comités',
    }),
  );

  return checks;
}

function summarize(checks: OnboardingCheck[]) {
  const applicable = checks.filter(
    (item) => item.required && item.status !== 'not_applicable',
  );
  const completed = applicable.filter((item) => item.status === 'complete').length;
  const pending = applicable.filter((item) => item.status === 'pending').length;
  const warnings = applicable.filter((item) => item.status === 'warning').length;
  const pct =
    applicable.length === 0
      ? 100
      : Math.round((completed / applicable.length) * 100);
  const status: OnboardingStatus =
    pct === 100 ? 'complete' : completed > 0 || warnings > 0 ? 'in_progress' : 'pending';
  return {
    status,
    completed,
    required_total: applicable.length,
    pending,
    warnings,
    pct,
    missing: applicable
      .filter((item) => item.status !== 'complete')
      .map((item) => item.label),
  };
}

function buildItem(employee: EmployeeRow, data: OnboardingData): OnboardingItem {
  const checks = buildChecks(employee, data);
  const summary = summarize(checks);
  return {
    employee: {
      id: employee.id,
      employee_name: employee.employee_name,
      document_number: employee.document_number,
      hire_date: employee.hire_date,
      employment_status: employee.employment_status,
      site_id: employee.site_id,
      site_name: employee.site_name,
      area_id: employee.area_id,
      area_name: employee.area_name,
      position_id: employee.position_id,
      position_name: employee.position_name,
    },
    summary,
    checks,
  };
}

async function loadOnboardingData(
  client: PoolClient,
  actor: OnboardingActor,
  filters: { search?: string; siteId?: string; areaId?: string; employeeId?: string },
): Promise<OnboardingData> {
  const params: unknown[] = [actor.tenantId];
  const where = [
    'e.tenant_id = $1',
    'e.deleted_at IS NULL',
    "e.employment_status NOT IN ('terminated', 'inactive')",
  ];
  if (filters.employeeId) {
    params.push(filters.employeeId);
    where.push(`e.id = $${params.length}`);
  }
  if (filters.siteId) {
    params.push(filters.siteId);
    where.push(`e.site_id = $${params.length}`);
  }
  if (filters.areaId) {
    params.push(filters.areaId);
    where.push(`e.area_id = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    where.push(
      `(e.first_name || ' ' || coalesce(e.last_name, '') || ' ' || e.document_number) ILIKE $${params.length}`,
    );
  }

  const employees = await client.query<EmployeeRow>(
    `SELECT e.id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number,
            e.hire_date::text AS hire_date,
            e.employment_status::text AS employment_status,
            e.site_id, s.name AS site_name,
            e.area_id, a.name AS area_name,
            e.position_id, p.name AS position_name,
            e.gender, e.birth_date::text AS birth_date, e.phone,
            e.city, e.department,
            coalesce(sp.data, '{}'::jsonb) AS data,
            sp.shirt_size, sp.pants_size, sp.boot_size,
            sp.completed_at::text AS completed_at,
            app.employee_shift_readiness(e.tenant_id, e.id) AS shift_readiness
       FROM hr.employees e
       JOIN core.sites s ON s.id = e.site_id
       LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
       LEFT JOIN core.positions p ON p.id = e.position_id AND p.deleted_at IS NULL
       LEFT JOIN hr.employee_sociodemographic_profiles sp
         ON sp.employee_id = e.id AND sp.tenant_id = e.tenant_id
      WHERE ${where.join(' AND ')}
      ORDER BY e.first_name, e.last_name`,
    params,
  );

  const employeeIds = employees.rows.map((row) => row.id);
  const emptyData: OnboardingData = {
    employees: employees.rows,
    fields: [],
    contracts: [],
    documents: [],
    affiliations: [],
    exams: [],
    deliveries: [],
    matrixPositions: new Set(),
    stability: [],
    committees: [],
  };
  if (employeeIds.length === 0) return emptyData;

  const fields = await client.query<SociodemographicFieldRow>(
    `SELECT code, label, is_required
       FROM hr.sociodemographic_fields
      WHERE tenant_id = $1 AND deleted_at IS NULL AND is_active
      ORDER BY sort_order, label`,
    [actor.tenantId],
  );

  const contracts = await client.query<ContractRow>(
    `SELECT id, employee_id, contract_number, contract_type::text,
            start_date::text, end_date::text, status::text,
            document_path, signed_at::text
       FROM hr.contracts
      WHERE tenant_id = $1 AND deleted_at IS NULL
        AND employee_id = ANY($2::uuid[])
      ORDER BY start_date DESC, created_at DESC`,
    [actor.tenantId, employeeIds],
  );

  const documents = await client.query<ComplianceRow>(
    `SELECT id, employee_id, document_type::text, title, file_path,
            status::text, expires_at::text
       FROM hr.document_compliance
      WHERE tenant_id = $1 AND deleted_at IS NULL
        AND employee_id = ANY($2::uuid[])
      ORDER BY title`,
    [actor.tenantId, employeeIds],
  );

  const affiliations = await client.query<AffiliationRow>(
    `SELECT id, employee_id, entity_type::text, entity_name,
            affiliation_number, status::text, start_date::text,
            end_date::text, document_path
       FROM hr.social_security_affiliations
      WHERE tenant_id = $1 AND deleted_at IS NULL
        AND employee_id = ANY($2::uuid[])
      ORDER BY entity_type, start_date DESC`,
    [actor.tenantId, employeeIds],
  );

  const exams = await client.query<ExamRow>(
    `SELECT DISTINCT ON (employee_id)
            id, employee_id, exam_type::text, status::text, concept::text,
            performed_date::text, next_exam_date::text, provider_name,
            document_path,
            (next_exam_date IS NULL OR next_exam_date >= current_date) AS is_current
       FROM sst.occupational_exams
      WHERE tenant_id = $1 AND deleted_at IS NULL
        AND employee_id = ANY($2::uuid[])
        AND status = 'finished'
      ORDER BY employee_id,
               coalesce(performed_date, scheduled_date, created_at::date) DESC,
               created_at DESC`,
    [actor.tenantId, employeeIds],
  );

  const deliveries = await client.query<EppDeliveryRow>(
    `SELECT d.id, d.employee_id, d.status::text, d.delivered_at::text,
            count(i.id)::int AS items
       FROM sst.epp_deliveries d
       LEFT JOIN sst.epp_delivery_items i ON i.delivery_id = d.id
      WHERE d.tenant_id = $1 AND d.employee_id = ANY($2::uuid[])
      GROUP BY d.id, d.employee_id, d.status, d.delivered_at
      ORDER BY d.delivered_at DESC`,
    [actor.tenantId, employeeIds],
  );

  const positionIds = employees.rows
    .map((row) => row.position_id)
    .filter((value): value is string => Boolean(value));
  const matrixPositions = positionIds.length
    ? await client.query<{ position_id: string }>(
        `SELECT DISTINCT m.position_id
           FROM sst.epp_position_matrix m
           JOIN sst.epp_catalog e
             ON e.id = m.epp_id AND e.deleted_at IS NULL
          WHERE m.tenant_id = $1
            AND m.is_required
            AND m.position_id = ANY($2::uuid[])`,
        [actor.tenantId, positionIds],
      )
    : { rows: [] };

  const stability = await client.query<StabilityRow>(
    `SELECT id, employee_id, case_type, title, status, start_date::text,
            expected_end_date::text, protection_end_date::text,
            support_document_path
       FROM hr.labor_stability_cases
      WHERE tenant_id = $1 AND deleted_at IS NULL
        AND employee_id = ANY($2::uuid[])
      ORDER BY start_date DESC`,
    [actor.tenantId, employeeIds],
  );

  const committees = await client.query<CommitteeRow>(
    `SELECT cm.employee_id, c.id AS committee_id, c.type::text,
            c.year, c.status::text
       FROM sst.committee_members cm
       JOIN sst.committees c ON c.id = cm.committee_id
      WHERE cm.tenant_id = $1
        AND c.deleted_at IS NULL
        AND c.status = 'conformed'
        AND cm.employee_id = ANY($2::uuid[])
      ORDER BY c.year DESC, c.type`,
    [actor.tenantId, employeeIds],
  );

  return {
    employees: employees.rows,
    fields: fields.rows,
    contracts: contracts.rows,
    documents: documents.rows,
    affiliations: affiliations.rows,
    exams: exams.rows,
    deliveries: deliveries.rows,
    matrixPositions: new Set(
      matrixPositions.rows.map((row) => row.position_id),
    ),
    stability: stability.rows,
    committees: committees.rows,
  };
}

export async function listOnboarding(
  pool: Pool,
  actor: OnboardingActor,
  filters: {
    search?: string;
    siteId?: string;
    areaId?: string;
    status?: OnboardingStatus;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const data = await loadOnboardingData(client, actor, filters);
      let items = data.employees.map((employee) => buildItem(employee, data));
      if (filters.status) {
        items = items.filter((item) => item.summary.status === filters.status);
      }
      items.sort(
        (a, b) =>
          a.summary.pct - b.summary.pct ||
          a.employee.employee_name.localeCompare(b.employee.employee_name),
      );

      const checkKeys = new Map<
        string,
        {
          key: string;
          label: string;
          required: boolean;
          complete: number;
          pending: number;
          warning: number;
          not_applicable: number;
        }
      >();
      for (const item of items) {
        for (const itemCheck of item.checks) {
          const entry = checkKeys.get(itemCheck.key) ?? {
            key: itemCheck.key,
            label: itemCheck.label,
            required: itemCheck.required,
            complete: 0,
            pending: 0,
            warning: 0,
            not_applicable: 0,
          };
          if (itemCheck.status === 'complete') entry.complete += 1;
          if (itemCheck.status === 'pending') entry.pending += 1;
          if (itemCheck.status === 'warning') entry.warning += 1;
          if (itemCheck.status === 'not_applicable') entry.not_applicable += 1;
          checkKeys.set(itemCheck.key, entry);
        }
      }

      const averagePct =
        items.length === 0
          ? 0
          : Math.round(
              items.reduce((total, item) => total + item.summary.pct, 0) /
                items.length,
            );

      return {
        items,
        summary: {
          employees: items.length,
          complete: items.filter((item) => item.summary.status === 'complete')
            .length,
          in_progress: items.filter(
            (item) => item.summary.status === 'in_progress',
          ).length,
          pending: items.filter((item) => item.summary.status === 'pending')
            .length,
          average_pct: averagePct,
          by_check: [...checkKeys.values()],
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEmployeeOnboarding(
  pool: Pool,
  actor: OnboardingActor,
  employeeId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const data = await loadOnboardingData(client, actor, { employeeId });
      const employee = data.employees[0];
      if (!employee) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }
      const item = buildItem(employee, data);
      return {
        ...item,
        related: {
          contracts: data.contracts.filter(
            (row) => row.employee_id === employee.id,
          ),
          compliance_documents: data.documents.filter(
            (row) => row.employee_id === employee.id,
          ),
          affiliations: data.affiliations.filter(
            (row) => row.employee_id === employee.id,
          ),
          occupational_exam:
            data.exams.find((row) => row.employee_id === employee.id) ?? null,
          epp_deliveries: data.deliveries.filter(
            (row) => row.employee_id === employee.id,
          ),
          stability_cases: data.stability.filter(
            (row) => row.employee_id === employee.id,
          ),
          committees: data.committees.filter(
            (row) => row.employee_id === employee.id,
          ),
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
