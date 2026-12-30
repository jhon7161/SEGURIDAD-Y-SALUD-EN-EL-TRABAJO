import { currentYear } from '../../lib/year';
import {EmployeeExposure} from './hygiene/EmployeeExposure';
import { WorkerOccupationalHealth } from './sst/WorkerOccupationalHealth';
import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatBytes, formatDate, formatDateOnly } from '../../lib/format';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useFinalizeLegalContractMutation,
  useGetEmployeeProfileQuery,
  useGetEmployeesQuery,
  useGetLegalContractTypesQuery,
  useGetMyEmployeeProfileQuery,
  useGetMySstResponsibilitiesQuery,
  useGetSstStandardWorkspaceQuery,
  useUpdateLegalContractMutation,
  type EmployeeContractRecord,
  type EmployeeProfileRequirement,
  type SstMatrixRow,
  type StabilityCase,
  type StabilityCaseStatus,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';
import { SstCommunicationSection } from './SstCommunicationSection';
import { TrainingProgramCards } from './TrainingProgramCards';
import { RESPONSIBILITY_AUDIENCE_LABELS } from './sst/responsibilityAudiences';
import { STANDARD_DEFINITIONS } from './sst/standardDefinitions.generated';
import { EmployeeProfilePhoto } from './EmployeeProfilePhoto';
import { EmployeeMedicalSection } from './EmployeeMedicalSection';
import { EmployeeEppAcceptanceSection } from './EmployeeEppAcceptanceSection';
import { EmployeeEppHistorySection } from './EmployeeEppHistorySection';
import { LegalContractDialog } from './LegalContractDialog';
import {
  EmployeePayrollSection,
  EmployeeShiftBoardSection,
} from './EmployeeShiftsPayroll';
import { RequirementUpload } from './RequirementUpload';
import { SociodemographicForm } from './SociodemographicForm';
import { StabilityReportDialog } from './StabilityReportDialog';
import { ComplianceMyPendingCard } from '../compliance/ComplianceMyPendingCard';
import { employmentStatusLabels, requirementKindLabels, contractStatusLabels, contractTypeLabels, lifecycleEventLabels } from './labels';

const STABILITY_STATUS_LABELS: Record<StabilityCaseStatus, string> = {
  reported: 'Reportado',
  under_review: 'En revisión',
  protected: 'Protegido',
  closed: 'Cerrado',
  rejected: 'Rechazado',
};

const STABILITY_STATUS_CLASSES: Record<StabilityCaseStatus, string> = {
  reported: 'badge badge--self-pending',
  under_review: 'badge badge--self-partial',
  protected: 'badge badge--self-compliant',
  closed: 'badge badge--self-na',
  rejected: 'badge badge--self-non-compliant',
};

const GENDER_LABELS: Record<string, string> = {
  M: 'Masculino',
  F: 'Femenino',
  OTHER: 'Otro',
  UNSPECIFIED: 'Sin especificar',
};

interface EmployeeProfileViewProps {
  /** Si se indica, un gestor consulta el perfil de ese colaborador. */
  employeeId?: string;
  onBack?: () => void;
}

function RequirementRow({
  requirement,
  canUpload,
  employeeId,
  onUploaded,
  onError,
}: {
  requirement: EmployeeProfileRequirement;
  canUpload: boolean;
  employeeId?: string;
  onUploaded: () => void;
  onError: (message: string) => void;
}) {
  const uploaded = Boolean(requirement.document_id);
  const requirementStatusLabel: Record<
    EmployeeProfileRequirement['expiry_status'],
    string
  > = {
    pending: 'Pendiente',
    date_pending: 'Falta fecha',
    valid: 'Vigente',
    expiring: 'Por vencer',
    expired: 'Vencido',
  };
  const statusClass =
    requirement.expiry_status === 'valid'
      ? 'badge badge--approved'
      : requirement.expiry_status === 'expired'
        ? 'badge badge--rejected'
        : 'badge badge--pending';

  return (
    <li className="requirement-row">
      <div className="requirement-status">
        <span
          className={
            uploaded
              ? 'requirement-dot requirement-dot--done'
              : requirement.is_required
                ? 'requirement-dot requirement-dot--pending'
                : 'requirement-dot requirement-dot--optional'
          }
          aria-hidden="true"
        />
        <div>
          <div className="requirement-title">
            {requirement.name}
            <span className="chip">
              {requirementKindLabels[requirement.kind] ?? requirement.kind}
            </span>
            {!requirement.is_required && (
              <span className="badge badge--none">Opcional</span>
            )}
          </div>
          {requirement.description && (
            <p className="requirement-text">{requirement.description}</p>
          )}
          {uploaded ? (
            <p className="requirement-meta">
              {requirement.file_name} · {formatBytes(requirement.size_bytes)} ·
              cargado el {formatDate(requirement.uploaded_at)}
              {requirement.issued_at
                ? ` · documento del ${formatDate(requirement.issued_at)}`
                : ''}
              {requirement.expires_at
                ? ` · vence el ${formatDate(requirement.expires_at)}`
                : requirement.validity_months !== null
                  ? ` · vigencia ${requirement.validity_months} meses`
                  : ''}
            </p>
          ) : (
            <p className="requirement-meta">
              {requirement.is_required
                ? 'Documento obligatorio pendiente'
                : 'Documento opcional sin cargar'}
              {requirement.validity_months !== null
                ? ` · vigencia ${requirement.validity_months} meses`
                : ''}
            </p>
          )}
        </div>
      </div>

      <div className="requirement-actions">
        <span className={statusClass}>
          {requirementStatusLabel[requirement.expiry_status]}
        </span>
        {uploaded && requirement.storage_path && (
          <OpenFileButton
            bucket="employee-documents"
            path={requirement.storage_path}
            label="Ver archivo"
            onError={onError}
          />
        )}
        {canUpload && (
          <RequirementUpload
            requirement={requirement}
            employeeId={employeeId}
            onUploaded={onUploaded}
            onError={onError}
          />
        )}
      </div>
    </li>
  );
}

const CURRENT_YEAR = currentYear;
const CURRENT_UTC_YEAR = new Date().getUTCFullYear();

export function EmployeeProfileView({
  employeeId,
  onBack,
}: EmployeeProfileViewProps) {
  const context = useAppSelector((state) => state.auth.context);
  const myQuery = useGetMyEmployeeProfileQuery(undefined, {
    skip: Boolean(employeeId),
  });
  const myResponsibilitiesQuery = useGetMySstResponsibilitiesQuery(undefined, {
    skip: Boolean(employeeId),
  });
  const trainingQuery = useGetSstStandardWorkspaceQuery(
    { code: '1.2.1', year: CURRENT_YEAR },
    { skip: Boolean(employeeId) },
  );
  const trainingRows = Array.isArray(
    trainingQuery.data?.record?.payload.matrix_rows,
  )
    ? (trainingQuery.data.record.payload.matrix_rows as SstMatrixRow[])
    : [];
  const managerQuery = useGetEmployeeProfileQuery(employeeId ?? '', {
    skip: !employeeId,
  });
  const data = employeeId ? managerQuery.data : myQuery.data;
  const isLoading = employeeId ? managerQuery.isLoading : myQuery.isLoading;
  const isError = employeeId ? managerQuery.isError : myQuery.isError;
  const error = employeeId ? managerQuery.error : myQuery.error;
  const refetch = employeeId ? managerQuery.refetch : myQuery.refetch;

  const [actionError, setActionError] = useState<string | null>(null);
  const [exposureOpen, setExposureOpen] = useState(false);
  const [socioOpen, setSocioOpen] = useState(false);
  const [stabilityOpen, setStabilityOpen] = useState(false);
  const [stabilityEditing, setStabilityEditing] = useState<StabilityCase | null>(
    null,
  );
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [salaryContract, setSalaryContract] =
    useState<EmployeeContractRecord | null>(null);
  const [salaryDraft, setSalaryDraft] = useState('');
  const [finalizingContractId, setFinalizingContractId] = useState<
    string | null
  >(null);
  const { data: contractTypesData } = useGetLegalContractTypesQuery(undefined, {
    skip: !employeeId,
  });
  const { data: contractEmployeesData } = useGetEmployeesQuery(
    {},
    { skip: !employeeId },
  );
  const [updateLegalContract, { isLoading: savingSalary }] =
    useUpdateLegalContractMutation();
  const [finalizeLegalContract] = useFinalizeLegalContractMutation();

  const permissions = context?.permissions ?? [];
  const readOnly = Boolean(context?.read_only);
  const canUpload = employeeId
    ? permissions.includes('document.create') && !readOnly
    : !readOnly;
  const canManageContract = Boolean(
    employeeId && permissions.includes('contract.update') && !readOnly,
  );
  const canCreateContract = Boolean(
    employeeId && permissions.includes('contract.create') && !readOnly,
  );

  if (isLoading) {
    return (
      <div className="table-loading">
        <span className="spinner" aria-hidden="true" />
        Cargando perfil…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="empty-state">
        <span className="empty-icon" aria-hidden="true">
          ⚠
        </span>
        <h3>No se pudo cargar el perfil</h3>
        <p>
          {queryErrorMessage(
            error,
            'Verifica que tu usuario esté vinculado a un colaborador de la empresa e inténtalo de nuevo.',
          )}
        </p>
        {onBack && (
          <button
            type="button"
            className="button button--ghost"
            onClick={onBack}
          >
            Volver a colaboradores
          </button>
        )}
      </div>
    );
  }

  const {
    employee,
    profile,
    requirements,
    contracts,
    lifecycle,
    sociodemographic,
    stability_cases,
    disc_assessments = [],
    induction_certificates = [],
    shift_readiness = { ready: false, blockers: [] },
  } = data;
  const standardTitleByCode = new Map(
    STANDARD_DEFINITIONS.map((standard) => [standard.code, standard.title]),
  );
  const myResponsibilities = myResponsibilitiesQuery.data?.items ?? [];
  const socioFieldByCode = new Map(
    sociodemographic.fields.map((field) => [field.code, field]),
  );
  const socioValue = (code: string) => {
    const value = sociodemographic.data[code];
    if (typeof value === 'boolean') return value ? 'Sí' : 'No';
    if (value === null || value === undefined || value === '') return '—';
    return String(value);
  };
  const socioLabel = (code: string) =>
    socioFieldByCode.get(code)?.label ?? code;
  const socioDisplay = (code: string) =>
    socioValue(code).replace(/_/g, ' ');
  const age = sociodemographic.birth_date
    ? Math.max(
        0,
        CURRENT_UTC_YEAR -
          new Date(`${sociodemographic.birth_date}T00:00:00Z`).getUTCFullYear(),
      )
    : null;
  const canEditSociodemographic = employeeId
    ? permissions.includes('employee.update') && !readOnly
    : !readOnly;
  const canManageStability =
    permissions.includes('employee.update') || permissions.includes('sst.manage');
  const required = requirements.filter((requirement) => requirement.is_required);
  const completedRequired = required.filter(
    (requirement) => requirement.document_id,
  );
  const completedOptional = requirements.filter(
    (requirement) => !requirement.is_required && requirement.document_id,
  ).length;
  const percent =
    required.length === 0
      ? 100
      : Math.round((completedRequired.length / required.length) * 100);
  const pending = required.length - completedRequired.length;
  const employeeName =
    `${employee.first_name} ${employee.last_name ?? ''}`.trim();
  const formatSalary = (value: number | null) =>
    value === null
      ? '—'
      : new Intl.NumberFormat('es-CO', {
          style: 'currency',
          currency: 'COP',
          maximumFractionDigits: 0,
        }).format(value);
  const activeContract =
    contracts.find((contract) => contract.status === 'active') ??
    contracts[0] ??
    null;

  function openSalaryDialog(contract: EmployeeContractRecord) {
    setSalaryContract(contract);
    setSalaryDraft(
      contract.base_salary_cop === null
        ? ''
        : String(contract.base_salary_cop),
    );
    setActionError(null);
  }

  async function handleSaveSalary(event: React.FormEvent) {
    event.preventDefault();
    if (!salaryContract) return;
    setActionError(null);
    try {
      await updateLegalContract({
        id: salaryContract.id,
        body: {
          base_salary_cop: salaryDraft ? Number(salaryDraft) : null,
        },
      }).unwrap();
      setSalaryContract(null);
      void refetch();
    } catch (error) {
      setActionError(
        queryErrorMessage(error, 'No se pudo actualizar el salario.'),
      );
    }
  }

  async function handleFinalizeContract(contract: EmployeeContractRecord) {
    if (
      !await confirmAction(
        `¿Finalizar el contrato ${contract.contract_number ?? ''} de ${employeeName}? Podrás iniciar uno nuevo después.`,
      )
    ) {
      return;
    }
    setActionError(null);
    setFinalizingContractId(contract.id);
    try {
      await finalizeLegalContract({ id: contract.id }).unwrap();
      void refetch();
    } catch (error) {
      setActionError(
        queryErrorMessage(error, 'No se pudo finalizar el contrato.'),
      );
    } finally {
      setFinalizingContractId(null);
    }
  }

  return (
    <>
      {onBack && (
        <div className="page-back">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onBack}
          >
            ← Volver a colaboradores
          </button>
        </div>
      )}

      <div className="page-heading page-heading--row">
        <div className="profile-identity">
          <EmployeeProfilePhoto
            photoPath={employee.photo_path ?? null}
            employeeName={employeeName}
            canEdit={!employeeId && canUpload}
            onError={setActionError}
          />
          <div>
            <span className="eyebrow">
              {employeeId ? 'Perfil del colaborador' : 'Mi perfil'}
            </span>
            <h1>{employeeName}</h1>
            <p>
              {employee.site_name} ·{' '}
              {employmentStatusLabels[employee.employment_status] ??
                employee.employment_status}
              {employee.email ? ` · ${employee.email}` : ''}
            </p>
          </div>
        </div>
        <div className="row-actions">
          <span
            className={
              pending > 0 ? 'badge badge--pending' : 'badge badge--approved'
            }
          >
          {pending > 0
            ? `${pending} requisito${pending === 1 ? '' : 's'} pendiente${pending === 1 ? '' : 's'}`
            : 'Documentación completa'}
          </span>
        </div>
      </div>

      {actionError && (
        <p className="alert alert--error" role="alert">
          {actionError}
        </p>
      )}

      {readOnly && (
        <p className="alert alert--warning" role="status">
          La empresa está en modo de solo lectura. No se pueden cargar
          documentos en este momento.
        </p>
      )}

      {employeeId && employee.id === employeeId &&
        permissions.includes('sst.read') && permissions.includes('employee.read') && (
          <details className="card" onToggle={(event) => setExposureOpen(event.currentTarget.open)}>
            <summary style={{ cursor: 'pointer', padding: 16, fontWeight: 700 }}>
              SST · Perfil de exposición
            </summary>
            {exposureOpen && <EmployeeExposure employeeId={employee.id} />}
          </details>
        )}
      {employeeId && employee.id === employeeId &&
        permissions.includes('sst.read') &&
        permissions.includes('employee.read') &&
        permissions.includes('sst.medical.read') && (
          <WorkerOccupationalHealth employeeId={employee.id} />
        )}
      {!employeeId && <ComplianceMyPendingCard />}

      {!employeeId && (
        <section
          className="form-section training-program-section"
          aria-labelledby="my-training-program-title"
        >
          <div className="form-section-heading">
            <div>
              <span className="eyebrow">SG-SST · Estándar 1.2.1</span>
              <h2 id="my-training-program-title">
                Programa de capacitación de promoción y prevención
              </h2>
              <p>
                Actividades programadas por la empresa con su fecha designada,
                público y responsable. Consulta el programa vigente y sus
                soportes.
              </p>
            </div>
          </div>
          {trainingQuery.isLoading && (
            <p className="table-secondary">Cargando programa de capacitación…</p>
          )}
          {trainingQuery.isError && (
            <p className="alert alert--error" role="alert">
              No se pudo cargar el programa de capacitación.
            </p>
          )}
          {!trainingQuery.isLoading && !trainingQuery.isError && (
            <TrainingProgramCards rows={trainingRows} />
          )}
        </section>
      )}

      {!employeeId && <EmployeeEppAcceptanceSection />}

      {!employeeId && <SstCommunicationSection />}

      {!employeeId && <EmployeeMedicalSection />}

      {!employeeId && (
        <section
          className="form-section my-sst-responsibilities"
          aria-labelledby="my-sst-responsibilities-title"
        >
          <div className="form-section-heading">
            <div>
              <span className="eyebrow">SG-SST</span>
              <h2 id="my-sst-responsibilities-title">
                Mis responsabilidades en SST
              </h2>
              <p>
                Estas son las responsabilidades que la empresa te asignó y las
                que aplican a todos los trabajadores. Si tienes dudas, consulta
                con el responsable del SG-SST.
              </p>
            </div>
          </div>

          {myResponsibilitiesQuery.isLoading && (
            <p className="table-secondary">Cargando responsabilidades…</p>
          )}
          {myResponsibilitiesQuery.isError && (
            <p className="alert alert--error" role="alert">
              No se pudieron cargar tus responsabilidades en SST.
            </p>
          )}
          {!myResponsibilitiesQuery.isLoading &&
            !myResponsibilitiesQuery.isError &&
            myResponsibilities.length === 0 && (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">
                  ✓
                </span>
                <h3>Sin responsabilidades asignadas</h3>
                <p>
                  El responsable del SG-SST aún no te ha asignado una
                  responsabilidad específica. Las responsabilidades generales de
                  todos los trabajadores aparecerán aquí cuando se registren en
                  1.1.2.
                </p>
              </div>
            )}

          {myResponsibilities.length > 0 && (
            <div className="my-sst-responsibilities__grid">
              {myResponsibilities.map((item) => (
                <article
                  key={item.id}
                  className="my-sst-responsibility-card"
                >
                  <div className="my-sst-responsibility-card__head">
                    <span className="badge badge--sst">
                      {RESPONSIBILITY_AUDIENCE_LABELS[item.audience]}
                    </span>
                    {item.audience === 'all_workers' && (
                      <span className="badge badge--none">
                        Aplica a todos
                      </span>
                    )}
                  </div>
                  <p>{item.responsibility}</p>
                  <div className="my-sst-responsibility-card__meta">
                    {item.standard_code && (
                      <span>
                        <strong>{item.standard_code}</strong> ·{' '}
                        {standardTitleByCode.get(item.standard_code) ??
                          'Estándar SST'}
                      </span>
                    )}
                    {item.signed_date && (
                      <span>Asignada: {formatDateOnly(item.signed_date)}</span>
                    )}
                    {item.evidence_path && (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.evidence_path}
                        label="Ver acta"
                        onError={setActionError}
                      />
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {!profile ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            ▤
          </span>
          <h3>Sin perfil de cargo asignado</h3>
          <p>
            Un administrador debe asignar un perfil de cargo para que aquí
            aparezcan los diplomas y cursos requeridos.
          </p>
        </div>
      ) : (
        <>
          <section className="profile-hero" aria-labelledby="profile-title">
            <div className="profile-hero-main">
              <span className="eyebrow">Perfil de cargo</span>
              <h2 id="profile-title">{profile.name}</h2>
              <p>{profile.description ?? 'Sin descripción adicional.'}</p>
              {profile.pdf_path && (
                <OpenFileButton
                  bucket="job-profiles"
                  path={profile.pdf_path}
                  label={`Abrir PDF del perfil${
                    profile.pdf_file_name ? ` (${profile.pdf_file_name})` : ''
                  }`}
                  onError={setActionError}
                />
              )}
            </div>

            <div className="profile-progress">
              <div className="profile-progress-top">
                <span>Avance documental</span>
                <strong>{percent}%</strong>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-label="Avance de requisitos obligatorios"
              >
                <span
                  className="progress-fill"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p>
                {completedRequired.length} de {required.length} requisitos
                obligatorios cargados
                {completedOptional > 0
                  ? ` · ${completedOptional} opcional${
                      completedOptional === 1 ? '' : 'es'
                    } cargado${completedOptional === 1 ? '' : 's'}`
                  : ''}
                .
              </p>
            </div>
          </section>

          <section className="panel" aria-labelledby="requirements-title">
            <div className="panel-header">
              <div>
                <h2 id="requirements-title">Documentos requeridos</h2>
                <p>
                  {employeeId
                    ? 'Puedes cargar o reemplazar los documentos en nombre del colaborador.'
                    : 'Carga cada diploma, curso o certificado. Si el perfil agrega un requisito nuevo, aparecerá aquí como pendiente.'}
                </p>
              </div>
              <span className="count-pill">
                {requirements.length}{' '}
                {requirements.length === 1 ? 'requisito' : 'requisitos'}
              </span>
            </div>

            {requirements.length === 0 ? (
              <div className="empty-state empty-state--compact">
                <p>Este perfil de cargo no tiene requisitos documentales.</p>
              </div>
            ) : (
              <ul className="requirement-list">
                {requirements.map((requirement) => (
                  <RequirementRow
                    key={requirement.id}
                    requirement={requirement}
                    canUpload={canUpload}
                    employeeId={employeeId}
                    onUploaded={() => {
                      setActionError(null);
                      void refetch();
                    }}
                    onError={setActionError}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <section className="panel" aria-labelledby="shift-readiness-title">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Habilitación</span>
            <h2 id="shift-readiness-title">Habilitación para el cuadro de turnos</h2>
            <p>
              El contrato firmado no habilita turnos por sí solo. Se validan el
              cargo, el perfil, las afiliaciones ARL/EPS/pensión y los cursos o
              diplomas vigentes del perfil.
            </p>
          </div>
          <span
            className={
              shift_readiness.ready
                ? 'badge badge--approved'
                : 'badge badge--pending'
            }
          >
            {shift_readiness.ready ? 'Habilitado' : 'No habilitado'}
          </span>
        </div>
        {shift_readiness.ready ? (
          <p className="form-note">
            El colaborador cumple los requisitos para ser programado en turnos.
          </p>
        ) : shift_readiness.blockers.length > 0 ? (
          <ul className="requirement-list">
            {shift_readiness.blockers.map((blocker) => (
              <li className="requirement-row" key={blocker.code}>
                <div className="requirement-status">
                  <span
                    className="requirement-dot requirement-dot--pending"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="requirement-title">{blocker.label}</div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="form-note">
            Aún no se puede determinar la habilitación del colaborador.
          </p>
        )}
      </section>

      {employeeId && <EmployeeEppHistorySection employeeId={employeeId} />}

      <EmployeeShiftBoardSection enabled={!employeeId} />
      <EmployeePayrollSection enabled={!employeeId} />

      <section className="panel" aria-labelledby="sociodemographic-title">
        <div className="panel-header">
          <div>
            <h2 id="sociodemographic-title">Perfil sociodemográfico</h2>
            <p>
              Datos personales, caracterización y tallas para dotación y EPP.
            </p>
          </div>
          <div className="row-actions">
            <span
              className={
                sociodemographic.completion_pct === 100
                  ? 'badge badge--approved'
                  : 'badge badge--pending'
              }
            >
              {sociodemographic.completion_pct}% completo
            </span>
            {canEditSociodemographic && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => setSocioOpen(true)}
              >
                {sociodemographic.completion_pct === 100
                  ? 'Actualizar perfil'
                  : 'Completar perfil'}
              </button>
            )}
          </div>
        </div>
        <div className="socio-summary-grid">
          <div className="socio-summary-item">
            <span>Sexo</span>
            <strong>
              {GENDER_LABELS[sociodemographic.gender ?? 'UNSPECIFIED'] ??
                'Sin especificar'}
            </strong>
          </div>
          <div className="socio-summary-item">
            <span>Nacimiento / edad</span>
            <strong>
              {sociodemographic.birth_date ?? 'Sin fecha'}
              {age !== null ? ` · ${age} años` : ''}
            </strong>
          </div>
          <div className="socio-summary-item">
            <span>Teléfono</span>
            <strong>{sociodemographic.phone ?? 'Sin registrar'}</strong>
          </div>
          <div className="socio-summary-item">
            <span>Ciudad / departamento</span>
            <strong>
              {[sociodemographic.city, sociodemographic.department]
                .filter(Boolean)
                .join(' / ') || 'Sin registrar'}
            </strong>
          </div>
          <div className="socio-summary-item">
            <span>{socioLabel('marital_status')}</span>
            <strong>{socioDisplay('marital_status')}</strong>
          </div>
          <div className="socio-summary-item">
            <span>{socioLabel('education_level')}</span>
            <strong>{socioDisplay('education_level')}</strong>
          </div>
          <div className="socio-summary-item">
            <span>{socioLabel('stratum')}</span>
            <strong>{socioDisplay('stratum')}</strong>
          </div>
          <div className="socio-summary-item">
            <span>{socioLabel('disability')}</span>
            <strong>{socioDisplay('disability')}</strong>
          </div>
          <div className="socio-summary-item">
            <span>Camisa / pantalón / botas</span>
            <strong>
              {sociodemographic.shirt_size ?? '—'} /{' '}
              {sociodemographic.pants_size ?? '—'} /{' '}
              {sociodemographic.boot_size ?? '—'}
            </strong>
          </div>
        </div>
        {sociodemographic.missing_fields.length > 0 && (
          <p className="form-note">
            Datos pendientes:{' '}
            {sociodemographic.missing_fields
              .map((code) => socioLabel(code))
              .join(', ')}
            .
          </p>
        )}
      </section>

      <section className="panel" aria-labelledby="stability-title">
        <div className="panel-header">
          <div>
            <h2 id="stability-title">Estabilidad laboral reforzada</h2>
            <p>
              Embarazo, lactancia, discapacidad, pre-pensión y otras situaciones
              protegidas.
            </p>
          </div>
          <div className="row-actions">
            {!employeeId && !readOnly && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => {
                  setStabilityEditing(null);
                  setStabilityOpen(true);
                }}
              >
                Reportar situación
              </button>
            )}
            {employeeId && canManageStability && (
              <Link
                to={`/app/colaboradores?seccion=estabilidad&employee_id=${employeeId}`}
                className="button button--ghost button--small"
              >
                Gestionar casos
              </Link>
            )}
          </div>
        </div>
        {stability_cases.length === 0 ? (
          <p className="form-note">
            No hay situaciones de estabilidad laboral reportadas.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Situación</th>
                  <th>Estado</th>
                  <th>Fechas / protección</th>
                  <th>Soporte</th>
                  <th>Alertas</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {stability_cases.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-primary">{item.case_label}</div>
                      {item.description && (
                        <div className="table-secondary">{item.description}</div>
                      )}
                    </td>
                    <td>
                      <span className={STABILITY_STATUS_CLASSES[item.status]}>
                        {STABILITY_STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td>
                      <div>Inicio: {item.start_date}</div>
                      <div className="table-secondary">
                        Protección: {item.protection_start_date ?? '—'} →{' '}
                        {item.protection_end_date ?? 'abierta'}
                      </div>
                      {item.pregnancy_due_date && (
                        <div className="table-secondary">
                          Parto: {item.pregnancy_due_date}
                        </div>
                      )}
                      {item.months_to_pension !== null && (
                        <div className="table-secondary">
                          Pensión: {item.months_to_pension} meses
                        </div>
                      )}
                    </td>
                    <td>
                      {item.support_document_path ? (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={item.support_document_path}
                          label="Abrir soporte"
                          onError={setActionError}
                        />
                      ) : (
                        <span className="table-secondary">
                          {item.requires_support ? 'Pendiente' : 'Opcional'}
                        </span>
                      )}
                    </td>
                    <td>
                      {item.alerts.length === 0 && '—'}
                      {item.alerts.map((alert) => (
                        <span
                          key={alert}
                          className="badge badge--self-partial"
                          style={{ marginRight: 4, marginBottom: 2 }}
                        >
                          {alert}
                        </span>
                      ))}
                    </td>
                    <td className="table-actions">
                      {!employeeId &&
                      !readOnly &&
                      (item.status === 'reported' ||
                        item.status === 'under_review') ? (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => {
                            setStabilityEditing(item);
                            setStabilityOpen(true);
                          }}
                        >
                          Actualizar
                        </button>
                      ) : (
                        <span className="table-secondary">Solo lectura</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="contracts-title">
        <div className="panel-header">
          <div>
            <h2 id="contracts-title">Contratos y salario</h2>
            <p>
              Consulta el contrato vigente, su documento y salario. Puedes
              finalizarlo e iniciar uno nuevo.
            </p>
          </div>
          <div className="row-actions">
            <span className="count-pill">
              {contracts.length}{' '}
              {contracts.length === 1 ? 'contrato' : 'contratos'}
            </span>
            {canCreateContract && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => setNewContractOpen(true)}
              >
                Iniciar nuevo contrato
              </button>
            )}
          </div>
        </div>
        {activeContract ? (
          <div className="form-section" style={{ paddingBottom: 0 }}>
            <div className="form-section-heading">
              <h3>
                Contrato {activeContract.status === 'active' ? 'vigente' : 'más reciente'}
              </h3>
              <p>
                {activeContract.contract_type_name ??
                  contractTypeLabels[activeContract.contract_type] ??
                  activeContract.contract_type}{' '}
                · {activeContract.start_date} →{' '}
                {activeContract.end_date ?? 'Indefinido'}
              </p>
            </div>
            <div className="form-grid form-grid--three">
              <div className="socio-summary-item">
                <span>Número de contrato</span>
                <strong>{activeContract.contract_number ?? 'Sin número'}</strong>
              </div>
              <div className="socio-summary-item">
                <span>Salario base</span>
                <strong>{formatSalary(activeContract.base_salary_cop)}</strong>
              </div>
              <div className="socio-summary-item">
                <span>Estado</span>
                <strong>
                  {contractStatusLabels[activeContract.status] ??
                    activeContract.status}
                </strong>
              </div>
            </div>
            <div className="row-actions" style={{ marginTop: 12 }}>
              {activeContract.document_path && (
                <OpenFileButton
                  bucket="employee-documents"
                  path={activeContract.document_path}
                  label="Ver contrato"
                  onError={setActionError}
                />
              )}
              {canManageContract && (
                <>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openSalaryDialog(activeContract)}
                  >
                    Editar salario
                  </button>
                  {activeContract.status === 'active' && (
                    <button
                      type="button"
                      className="button button--ghost button--small button--danger"
                      onClick={() => void handleFinalizeContract(activeContract)}
                      disabled={finalizingContractId === activeContract.id}
                    >
                      {finalizingContractId === activeContract.id
                        ? 'Finalizando…'
                        : 'Finalizar contrato'}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <p className="form-note" style={{ padding: '0 16px 16px' }}>
            No hay contrato registrado. Usa “Iniciar nuevo contrato” para
            crearlo.
          </p>
        )}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Contrato</th>
                <th>Tipo</th>
                <th>Vigencia</th>
                <th>Salario</th>
                <th>Estado</th>
                <th>Documento</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((contract) => (
                <tr key={contract.id}>
                  <td>{contract.contract_number ?? '—'}</td>
                  <td>
                    {contract.contract_type_name ??
                      contractTypeLabels[contract.contract_type] ??
                      contract.contract_type}
                    {contract.provider_name && (
                      <div className="table-secondary">
                        {contract.provider_name}
                      </div>
                    )}
                  </td>
                  <td>
                    {contract.start_date} → {contract.end_date ?? 'Indefinido'}
                  </td>
                  <td>{formatSalary(contract.base_salary_cop)}</td>
                  <td>
                    <span
                      className={`badge ${contract.status === 'active' ? 'badge--active' : 'badge--inactive'}`}
                    >
                      {contractStatusLabels[contract.status] ?? contract.status}
                    </span>
                  </td>
                  <td>
                    {contract.document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={contract.document_path}
                        label="Ver contrato"
                        onError={setActionError}
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {canManageContract ? (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openSalaryDialog(contract)}
                        >
                          Editar salario
                        </button>
                        {contract.status === 'active' && (
                          <button
                            type="button"
                            className="button button--ghost button--small button--danger"
                            onClick={() => void handleFinalizeContract(contract)}
                            disabled={finalizingContractId === contract.id}
                          >
                            {finalizingContractId === contract.id
                              ? 'Finalizando…'
                              : 'Finalizar'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="table-secondary">Solo lectura</span>
                    )}
                  </td>
                </tr>
              ))}
              {contracts.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay contratos registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {disc_assessments.length > 0 && (
        <section className="panel" aria-labelledby="disc-title">
          <div className="panel-header">
            <div>
              <span className="module-chip">Selección</span>
              <h2 id="disc-title">Evaluación DISC</h2>
              <p>
                Resultados y lectura psicológica conservados desde el proceso
                de selección.
              </p>
            </div>
            <span className="count-pill">
              {disc_assessments.length}{' '}
              {disc_assessments.length === 1 ? 'evaluación' : 'evaluaciones'}
            </span>
          </div>
          {disc_assessments.map((assessment) => (
            <div className="disc-reading" key={assessment.id}>
              <div className="row-actions">
                <strong>
                  Perfil {assessment.profile_code} · {assessment.profile_name}
                </strong>
                <span className="badge badge--self-compliant">
                  {assessment.score === null
                    ? 'Sin puntaje'
                    : `Ajuste ${assessment.score}`}
                </span>
              </div>
              <p className="table-secondary">
                Realizada el {formatDate(assessment.completed_at)}
                {assessment.interpreted_by_name
                  ? ` · Psicólogo: ${assessment.interpreted_by_name}`
                  : ''}
              </p>
              <p className="disc-reading-text">
                {assessment.interpretation ??
                  'Pendiente de lectura psicológica.'}
              </p>
              {assessment.strengths && (
                <>
                  <h4>Fortalezas</h4>
                  <p className="disc-reading-text">{assessment.strengths}</p>
                </>
              )}
              {assessment.risks && (
                <>
                  <h4>Aspectos a observar</h4>
                  <p className="disc-reading-text">{assessment.risks}</p>
                </>
              )}
            </div>
          ))}
        </section>
      )}

      {induction_certificates.length > 0 && (
        <section className="panel" aria-labelledby="induction-title">
          <div className="panel-header">
            <div>
              <span className="module-chip">SST · Inducción</span>
              <h2 id="induction-title">Inducción y reinducción</h2>
              <p>
                Certificados obtenidos y guardados como evidencia del
                colaborador.
              </p>
            </div>
            <span className="count-pill">
              {induction_certificates.length}{' '}
              {induction_certificates.length === 1
                ? 'certificado'
                : 'certificados'}
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Certificado</th>
                  <th>Curso</th>
                  <th>Nota</th>
                  <th>Emisión</th>
                  <th>Vigencia</th>
                  <th>Archivo</th>
                </tr>
              </thead>
              <tbody>
                {induction_certificates.map((certificate) => (
                  <tr key={certificate.id}>
                    <td>{certificate.certificate_number}</td>
                    <td>
                      {certificate.course_title}
                      <div className="table-secondary">
                        {certificate.kind === 'reinduccion'
                          ? 'Reinducción'
                          : 'Inducción'}
                      </div>
                    </td>
                    <td>{certificate.score}%</td>
                    <td>{formatDate(certificate.issued_at)}</td>
                    <td>{certificate.expires_at ?? 'Sin vencimiento'}</td>
                    <td>
                      {certificate.file_path ? (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={certificate.file_path}
                          label="Ver certificado"
                          onError={setActionError}
                        />
                      ) : (
                        <span className="table-secondary">Registrado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="panel" aria-labelledby="lifecycle-title">
        <div className="panel-header">
          <div>
            <h2 id="lifecycle-title">Ciclo del colaborador</h2>
            <p>Ingresos, egresos, reingresos y cambios de cargo.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Fecha</th>
                <th>Sede / área / cargo</th>
                <th>Motivo / notas</th>
              </tr>
            </thead>
            <tbody>
              {lifecycle.map((event) => (
                <tr key={event.id}>
                  <td>
                    <span
                      className={`badge ${event.event_type === 'termination' ? 'emo--no-apto' : event.event_type === 'rehire' ? 'badge--active' : 'badge--pending'}`}
                    >
                      {lifecycleEventLabels[event.event_type] ?? event.event_type}
                    </span>
                  </td>
                  <td>{event.event_date}</td>
                  <td>
                    <div className="table-primary">
                      {event.position_name ?? 'Sin cargo'}
                    </div>
                    <div className="table-secondary">
                      {event.site_name ?? '—'} · {event.area_name ?? 'Sin área'}
                    </div>
                  </td>
                  <td>
                    <div>{event.reason ?? '—'}</div>
                    {event.notes && (
                      <div className="table-secondary">{event.notes}</div>
                    )}
                  </td>
                </tr>
              ))}
              {lifecycle.length === 0 && (
                <tr>
                  <td colSpan={4} className="table-empty">
                    No hay eventos de ciclo de vida.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <FullScreenView
        open={socioOpen}
        title="Perfil sociodemográfico"
        eyebrow={employeeName}
        onClose={() => setSocioOpen(false)}
        wide
      >
        <SociodemographicForm
          employeeId={employeeId}
          profile={sociodemographic}
          fields={sociodemographic.fields}
          canEdit={canEditSociodemographic}
          onSaved={() => {
            setSocioOpen(false);
            void refetch();
          }}
          onError={setActionError}
        />
      </FullScreenView>

      <FullScreenView
        open={Boolean(salaryContract)}
        title="Editar salario base"
        eyebrow={`${employeeName} · Contrato`}
        onClose={() => setSalaryContract(null)}
      >
        <form className="form-section" onSubmit={handleSaveSalary}>
          <label className="field">
            <span>Salario base (COP)</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={salaryDraft}
              onChange={(event) => setSalaryDraft(event.target.value)}
              autoFocus
            />
            <span className="field-hint">
              El cambio aplica a la liquidación de los turnos del contrato.
            </span>
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setSalaryContract(null)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingSalary}
            >
              {savingSalary ? 'Guardando…' : 'Guardar salario'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <LegalContractDialog
        open={newContractOpen}
        contract={null}
        defaultEmployeeId={employeeId}
        employees={contractEmployeesData?.items ?? []}
        contractTypes={contractTypesData?.items ?? []}
        onClose={() => setNewContractOpen(false)}
        onSaved={() => {
          setNewContractOpen(false);
          setActionError(null);
          void refetch();
        }}
      />

      <StabilityReportDialog
        open={stabilityOpen}
        mode="self"
        editing={stabilityEditing}
        onClose={() => setStabilityOpen(false)}
        onSaved={() => {
          setStabilityOpen(false);
          setStabilityEditing(null);
          void refetch();
        }}
      />
    </>
  );
}
