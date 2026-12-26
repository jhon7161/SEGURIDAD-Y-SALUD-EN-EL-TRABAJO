import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import {
  useExhaustLegalContractMutation,
  useGetApplicationsQuery,
  useGetEmployeesQuery,
  useGetLegalContractsQuery,
  useGetLegalContractTypesQuery,
  useReopenLegalContractMutation,
  type Application,
  type LegalContract,
  type LegalContractState,
} from '../api/tenantApi';
import { HireCandidateDialog } from './HireCandidateDialog';
import { LegalContractDialog } from './LegalContractDialog';
import { LegalContractTypeDialog } from './LegalContractTypeDialog';

const STATE_LABELS: Record<LegalContractState, string> = {
  vigente: 'Vigente',
  proximo_vencer: 'Próximo a vencer',
  vencido_correccion: 'Vencido en corrección',
  bloqueado: 'Bloquea turnos',
  indefinido: 'Indefinido',
  corregido: 'Corregido',
};

const STATE_CLASSES: Record<LegalContractState, string> = {
  vigente: 'badge badge--self-compliant',
  proximo_vencer: 'badge badge--self-partial',
  vencido_correccion: 'badge badge--self-partial',
  bloqueado: 'badge badge--self-non-compliant',
  indefinido: 'badge badge--self-na',
  corregido: 'badge badge--self-na',
};

function formatMoney(value: number | null) {
  if (value === null) return '—';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`));
}

function countdown(contract: LegalContract) {
  if (contract.end_date === null || contract.days_remaining === null) {
    return 'Sin vencimiento';
  }
  const days = contract.days_remaining;
  if (days > 1) return `Vence en ${days} días`;
  if (days === 1) return 'Vence mañana';
  if (days === 0) return 'Vence hoy';
  if (days === -1) return 'Vencido hace 1 día';
  return `Vencido hace ${Math.abs(days)} días`;
}

export function TenantLegalPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<LegalContractState | 'all'>(
    'all',
  );
  const [typeFilter, setTypeFilter] = useState('');
  const {
    data,
    isError,
    refetch: refetchContracts,
  } = useGetLegalContractsQuery({
    search: search || undefined,
    expiry_state: stateFilter,
    contract_type_code: typeFilter || undefined,
  });
  const { data: applicationsData, refetch: refetchApplications } =
    useGetApplicationsQuery();
  const [hireOpen, setHireOpen] = useState(false);
  const [hireApplication, setHireApplication] = useState<Application | null>(
    null,
  );
  const { data: typesData } = useGetLegalContractTypesQuery();
  const { data: employeesData } = useGetEmployeesQuery({});
  const [exhaustContract, { isLoading: exhausting }] =
    useExhaustLegalContractMutation();
  const [reopenContract, { isLoading: reopening }] =
    useReopenLegalContractMutation();
  const [contractDialog, setContractDialog] = useState<{
    open: boolean;
    contract: LegalContract | null;
  }>({ open: false, contract: null });
  const [typesOpen, setTypesOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const contracts = data?.items ?? [];
  const summary = data?.summary;
  const types = typesData?.items ?? [];
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );
  const selectedApplications = (applicationsData?.items ?? []).filter(
    (application) => application.status === 'selected',
  );
  const canHireLegal =
    ((context?.permissions.includes('hiring.legal') ?? false) ||
      (context?.roles.includes('company_admin') ?? false)) &&
    !context?.read_only;

  function openHire(application: Application) {
    setHireApplication(application);
    setHireOpen(true);
  }

  function handleHired() {
    const name = hireApplication?.full_name ?? 'El candidato';
    setSuccess(
      `${name} quedó contratado. Continúa con afiliaciones, inducción y los documentos obligatorios antes de programar turnos.`,
    );
    setHireApplication(null);
    void refetchApplications();
    void refetchContracts();
  }

  async function handleExhaust(contract: LegalContract) {
    setError(null);
    setSuccess(null);
    try {
      await exhaustContract(contract.id).unwrap();
      setSuccess(
        `Contrato de ${contract.employee_name} marcado como vencido sin corrección. El cuadro de turnos queda bloqueado.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo cerrar el proceso de corrección.'),
      );
    }
  }

  async function handleReopen(contract: LegalContract) {
    setError(null);
    setSuccess(null);
    try {
      await reopenContract(contract.id).unwrap();
      setSuccess(
        `Se reabrió la corrección del contrato de ${contract.employee_name}.`,
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo reabrir la corrección.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Jurídica · Contratos</span>
          <h2>Control contractual y vencimientos</h2>
          <p>
            Contratos laborales, OPS y empresas tercerizadas con cronómetro de
            vencimiento, corrección y bloqueo automático del cuadro de turnos.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setTypesOpen(true)}
          >
            Tipos de contrato
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => setContractDialog({ open: true, contract: null })}
          >
            Nuevo contrato
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {success && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="error">No se pudieron cargar los contratos.</Alert>
        </div>
      )}

      {canHireLegal && (
        <div className="form-section">
          <div className="form-section-heading form-section-heading--row">
            <div>
              <h3 id="pendientes">Seleccionados pendientes de contrato</h3>
              <p>
                Solo Jurídica puede vincular al candidato seleccionado. Carga el
                contrato firmado para iniciar afiliaciones, inducción y
                documentos obligatorios.
              </p>
            </div>
            <span className="count-pill">
              {selectedApplications.length}{' '}
              {selectedApplications.length === 1 ? 'candidato' : 'candidatos'}
            </span>
          </div>
          {selectedApplications.length === 0 ? (
            <p className="form-note">
              No hay candidatos seleccionados pendientes de contratación.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Candidato</th>
                    <th>Documento</th>
                    <th>Vacante / contexto</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedApplications.map((application) => (
                    <tr key={application.id}>
                      <td>
                        <div className="table-primary">
                          {application.full_name}
                        </div>
                        <div className="table-secondary">
                          {application.email}
                        </div>
                      </td>
                      <td>
                        {application.document_type ?? 'DOC'}{' '}
                        {application.document_number ?? 'sin documento'}
                      </td>
                      <td>
                        <div>{application.vacancy_title ?? 'Vacante'}</div>
                        <div className="table-secondary">
                          {[
                            application.site_name,
                            application.area_name,
                            application.position_name,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Sin contexto'}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="button button--primary button--small"
                          onClick={() => openHire(application)}
                        >
                          Cargar contrato y contratar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Contratos activos</span>
          <strong className="stat-value">
            {(summary?.vigentes ?? 0) +
              (summary?.proximos ?? 0) +
              (summary?.indefinidos ?? 0)}
          </strong>
          <span className="stat-hint">Vigentes e indefinidos</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Próximos a vencer</span>
          <strong className="stat-value">{summary?.proximos ?? 0}</strong>
          <span className="stat-hint">Dentro del plazo de alerta</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Vencidos en corrección</span>
          <strong className="stat-value">
            {summary?.vencidos_correccion ?? 0}
          </strong>
          <span className="stat-hint">Aún no bloquean turnos</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Bloquean turnos</span>
          <strong className="stat-value">{summary?.bloqueados ?? 0}</strong>
          <span className="stat-hint">Corrección agotada o vencida</span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span id="contratos">Buscar</span>
            <input
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Colaborador, documento, contrato o tercero"
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={stateFilter}
              onChange={(event) =>
                setStateFilter(event.target.value as LegalContractState | 'all')
              }
            >
              <option value="all">Todos</option>
              <option value="proximo_vencer">Próximos a vencer</option>
              <option value="vencido_correccion">Vencidos en corrección</option>
              <option value="bloqueado">Bloquean turnos</option>
              <option value="vigente">Vigentes</option>
              <option value="indefinido">Indefinidos</option>
              <option value="corregido">Corregidos</option>
            </select>
          </label>
          <label className="field">
            <span>Tipo de contrato</span>
            <select
              className="input"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {types.map((type) => (
                <option key={type.id} value={type.code}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Contrato</th>
                <th>Tercero / OPS</th>
                <th>Vigencia</th>
                <th>Cronómetro</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((contract) => (
                <tr key={contract.id}>
                  <td>
                    <div className="table-primary">
                      {contract.employee_name}
                    </div>
                    <div className="table-secondary">
                      {contract.document_type} {contract.document_number}
                      {contract.area_name ? ` · ${contract.area_name}` : ''}
                    </div>
                  </td>
                  <td>
                    <div className="table-primary">
                      {contract.contract_type_name ??
                        contract.contract_type_code}
                    </div>
                    <div className="table-secondary">
                      {contract.contract_number ?? 'Sin número'}
                      {contract.base_salary_cop !== null
                        ? ` · ${formatMoney(contract.base_salary_cop)}`
                        : ''}
                    </div>
                  </td>
                  <td>
                    {contract.provider_name ? (
                      <>
                        <div className="table-primary">
                          {contract.provider_name}
                        </div>
                        <div className="table-secondary">
                          {contract.provider_nit ?? 'Sin NIT'}
                        </div>
                      </>
                    ) : (
                      <span className="table-secondary">—</span>
                    )}
                  </td>
                  <td>
                    <div>
                      {formatDate(contract.start_date)} →{' '}
                      {formatDate(contract.end_date)}
                    </div>
                    <div className="table-secondary">
                      {contract.alert_days} días de alerta ·{' '}
                      {contract.correction_days} días de corrección
                    </div>
                  </td>
                  <td>
                    <span className={STATE_CLASSES[contract.expiry_state]}>
                      {countdown(contract)}
                    </span>
                  </td>
                  <td>
                    <span className={STATE_CLASSES[contract.expiry_state]}>
                      {STATE_LABELS[contract.expiry_state]}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() =>
                          setContractDialog({ open: true, contract })
                        }
                      >
                        Renovar / corregir
                      </button>
                      {contract.expiry_state === 'vencido_correccion' && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => handleExhaust(contract)}
                          disabled={exhausting}
                        >
                          Agotar corrección
                        </button>
                      )}
                      {contract.expiry_state === 'bloqueado' && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => handleReopen(contract)}
                          disabled={reopening}
                        >
                          Reabrir corrección
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {contracts.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay contratos con los filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="field-hint" style={{ marginTop: 10 }}>
          Los contratos vencidos entran en corrección durante los días
          configurados. Si la corrección se agota o el plazo termina, el
          colaborador queda bloqueado para programar nuevos turnos.
        </p>
      </div>

      <LegalContractDialog
        open={contractDialog.open}
        contract={contractDialog.contract}
        employees={employees}
        contractTypes={types}
        onClose={() => setContractDialog({ open: false, contract: null })}
        onSaved={(message) => {
          setSuccess(message);
          setContractDialog({ open: false, contract: null });
        }}
      />

      <LegalContractTypeDialog
        open={typesOpen}
        types={types}
        onClose={() => setTypesOpen(false)}
      />

      <HireCandidateDialog
        open={hireOpen}
        application={hireApplication}
        onClose={() => {
          setHireOpen(false);
          setHireApplication(null);
        }}
        onHired={handleHired}
      />
    </section>
  );
}
