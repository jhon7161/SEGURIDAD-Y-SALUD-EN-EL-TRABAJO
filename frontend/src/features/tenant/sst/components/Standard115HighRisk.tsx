import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { Modal } from '../../../../components/Modal';
import { queryErrorMessage } from '../../../../lib/api';
import { OpenFileButton } from '../../OpenFileButton';
import {
  useCreateSstStandardEvidenceMutation,
  useGetEmployeesQuery,
  useGetSstCriticalActivitiesQuery,
} from '../../../api/tenantApi';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  arrayValue,
  formatDate,
  isDateExpired,
  isDateSoon,
  textValue,
  todayIso,
} from '../standardUi';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';

interface Measurement {
  id: string;
  type: string;
  date: string;
  next_date: string;
  provider: string;
  result: string;
  concept: string;
  notes: string;
  evidence_path: string;
}

interface RiskWorker {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  position_name: string;
  area_name: string;
  critical_activity_code: string;
  critical_activity_name: string;
  risk_level: string;
  start_date: string;
  end_date: string;
  pension_scheme: string;
  pension_entity: string;
  pension_evidence_path: string;
  notes: string;
  measurements: Measurement[];
}

const MEASUREMENT_TYPES = [
  'Dosimetría',
  'Audiometría',
  'Espirometría',
  'Visión',
  'Psicosocial',
  'Ruido',
  'Químicos',
  'Otra medición',
];

const PENSION_SCHEMES = [
  'Pensión especial',
  'Régimen general',
  'Pendiente de trámite',
  'No aplica',
];

function uid(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readWorkers(payload: Record<string, unknown>): RiskWorker[] {
  return arrayValue<Record<string, unknown>>(payload.workers).map(
    (worker, index) => ({
      id: textValue(worker.id) || `legacy-${index}`,
      employee_id: textValue(worker.employee_id),
      employee_name: textValue(worker.employee_name),
      document_number: textValue(worker.document_number),
      position_name: textValue(worker.position_name),
      area_name: textValue(worker.area_name),
      critical_activity_code: textValue(worker.critical_activity_code),
      critical_activity_name: textValue(worker.critical_activity_name),
      risk_level: textValue(worker.risk_level) || 'IV',
      start_date: textValue(worker.start_date),
      end_date: textValue(worker.end_date),
      pension_scheme: textValue(worker.pension_scheme),
      pension_entity: textValue(worker.pension_entity),
      pension_evidence_path: textValue(worker.pension_evidence_path),
      notes: textValue(worker.notes),
      measurements: arrayValue<Record<string, unknown>>(worker.measurements).map(
        (measurement, measurementIndex) => ({
          id: textValue(measurement.id) || `m-${index}-${measurementIndex}`,
          type: textValue(measurement.type),
          date: textValue(measurement.date),
          next_date: textValue(measurement.next_date),
          provider: textValue(measurement.provider),
          result: textValue(measurement.result),
          concept: textValue(measurement.concept),
          notes: textValue(measurement.notes),
          evidence_path: textValue(measurement.evidence_path),
        }),
      ),
    }),
  );
}

function emptyMeasurement(): Omit<Measurement, 'id'> {
  return {
    type: 'Dosimetría',
    date: todayIso(),
    next_date: '',
    provider: '',
    result: '',
    concept: '',
    notes: '',
    evidence_path: '',
  };
}

export function Standard115HighRisk({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const payload = workspace.record?.payload ?? {};
  const formHook = useStandardRecordForm(workspace, onChanged);
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: activitiesData } = useGetSstCriticalActivitiesQuery();
  const [createEvidence, createEvidenceState] =
    useCreateSstStandardEvidenceMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const [workers, setWorkers] = useState<RiskWorker[]>(() =>
    readWorkers(payload),
  );
  const [responsibleName, setResponsibleName] = useState(() =>
    textValue(payload.responsible_name),
  );
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [activityFilter, setActivityFilter] = useState('');
  const [showAllEmployees, setShowAllEmployees] = useState(false);
  const [configuring, setConfiguring] = useState<{
    employeeId: string;
    workerId: string | null;
  } | null>(null);
  const [configDraft, setConfigDraft] = useState({
    critical_activity_code: '',
    risk_level: 'IV',
    start_date: todayIso(),
    pension_scheme: 'Pensión especial',
    pension_entity: '',
    notes: '',
    pension_file: null as File | null,
  });
  const [measurementTarget, setMeasurementTarget] = useState<string | null>(
    null,
  );
  const [measurementDraft, setMeasurementDraft] = useState(emptyMeasurement);
  const [measurementFile, setMeasurementFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const canEdit = canManage && workspace.can_edit;

  const employees = employeesData?.items ?? [];
  const activeEmployees = employees.filter(
    (employee) => employee.employment_status === 'active',
  );
  const catalog = activitiesData?.catalog ?? [];
  const registered = activitiesData?.registered ?? [];
  const activityOptions =
    catalog.length > 0
      ? catalog
      : registered.map((activity) => ({
          code: activity.activity_code,
          name: activity.name,
          measurement_type: activity.measurement_type,
          frequency: activity.frequency,
          unit: activity.unit,
          description: null,
        }));

  useEffect(() => {
    setWorkers(readWorkers(payload));
    setResponsibleName(textValue(payload.responsible_name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.record?.updated_at]);

  const filteredWorkers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return workers.filter((worker) => {
      if (riskFilter && worker.risk_level !== riskFilter) return false;
      if (
        activityFilter &&
        worker.critical_activity_code !== activityFilter
      ) {
        return false;
      }
      if (!term) return true;
      return (
        worker.employee_name.toLowerCase().includes(term) ||
        worker.document_number.toLowerCase().includes(term) ||
        worker.critical_activity_name.toLowerCase().includes(term)
      );
    });
  }, [workers, search, riskFilter, activityFilter]);

  const activeWorkers = workers.filter((worker) => !worker.end_date);
  const withMeasurements = activeWorkers.filter(
    (worker) => worker.measurements.length > 0,
  );
  const withPension = activeWorkers.filter(
    (worker) =>
      worker.pension_scheme === 'Pensión especial' ||
      worker.pension_scheme === 'Régimen general',
  );
  const expiredMeasurements = activeWorkers.flatMap((worker) =>
    worker.measurements.filter((measurement) =>
      isDateExpired(measurement.next_date),
    ),
  );
  const soonMeasurements = activeWorkers.flatMap((worker) =>
    worker.measurements.filter(
      (measurement) =>
        !isDateExpired(measurement.next_date) &&
        isDateSoon(measurement.next_date),
    ),
  );
  const complete =
    activeWorkers.length > 0 &&
    withMeasurements.length === activeWorkers.length &&
    withPension.length > 0;

  const workerByEmployee = new Map(
    activeWorkers.map((worker) => [worker.employee_id, worker]),
  );
  const directory = activeEmployees.filter((employee) => {
    const worker = workerByEmployee.get(employee.id);
    const term = search.trim().toLowerCase();
    if (riskFilter && (!worker || worker.risk_level !== riskFilter)) {
      return false;
    }
    if (
      activityFilter &&
      (!worker || worker.critical_activity_code !== activityFilter)
    ) {
      return false;
    }
    if (!term) return true;
    const name = `${employee.first_name} ${employee.last_name ?? ''}`.toLowerCase();
    return (
      name.includes(term) ||
      employee.document_number.toLowerCase().includes(term) ||
      (employee.position_name ?? '').toLowerCase().includes(term) ||
      (employee.area_name ?? '').toLowerCase().includes(term) ||
      (worker?.critical_activity_name ?? '').toLowerCase().includes(term)
    );
  });
  const visibleDirectory =
    search.trim() || showAllEmployees ? directory : directory.slice(0, 25);
  const configuringEmployee = employees.find(
    (employee) => employee.id === configuring?.employeeId,
  );
  const configuringWorker = configuring?.workerId
    ? workers.find((worker) => worker.id === configuring.workerId) ?? null
    : null;

  function activeWorkerFor(employeeId: string): RiskWorker | null {
    return (
      workers.find(
        (worker) => worker.employee_id === employeeId && !worker.end_date,
      ) ??
      workers.find((worker) => worker.employee_id === employeeId) ??
      null
    );
  }

  function openWorkerConfig(employeeId: string) {
    const existing = activeWorkerFor(employeeId);
    setConfigDraft({
      critical_activity_code: existing?.critical_activity_code ?? '',
      risk_level: existing?.risk_level ?? 'IV',
      start_date: existing?.start_date ?? todayIso(),
      pension_scheme: existing?.pension_scheme ?? 'Pensión especial',
      pension_entity: existing?.pension_entity ?? '',
      notes: existing?.notes ?? '',
      pension_file: null,
    });
    setConfiguring({ employeeId, workerId: existing?.id ?? null });
    setError(null);
    setNotice(null);
  }

  function focusWorker(workerId: string) {
    setMeasurementTarget(workerId);
    window.setTimeout(() => {
      document
        .getElementById(`risk-worker-${workerId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }

  async function saveWorkerConfig() {
    setError(null);
    setNotice(null);
    if (!configuring) return;
    const employee = employees.find(
      (item) => item.id === configuring.employeeId,
    );
    if (!employee) {
      setError('El trabajador no está disponible en el directorio.');
      return;
    }
    if (!configDraft.critical_activity_code) {
      setError('Selecciona la actividad crítica o el factor de riesgo.');
      return;
    }
    if (!configDraft.start_date) {
      setError('Registra la fecha de inicio de la exposición.');
      return;
    }
    const activity = activityOptions.find(
      (item) => item.code === configDraft.critical_activity_code,
    );
    setSaving(true);
    try {
      let pensionEvidencePath =
        activeWorkerFor(employee.id)?.pension_evidence_path ?? '';
      if (configDraft.pension_file) {
        pensionEvidencePath = await uploadPdf(configDraft.pension_file);
        await createEvidence({
          standard_code: '1.1.5',
          title: `Pensión especial · ${employee.first_name} ${employee.last_name ?? ''}`,
          entity_name: configDraft.pension_entity || null,
          file_path: pensionEvidencePath,
          file_name: configDraft.pension_file.name,
          signed_date: todayIso(),
          notes: `Soporte de pensión especial para la actividad ${activity?.name ?? configDraft.critical_activity_code}.`,
        }).unwrap();
      }
      const workerId = configuring.workerId ?? uid();
      const nextWorker: RiskWorker = {
        id: workerId,
        employee_id: employee.id,
        employee_name: `${employee.first_name} ${employee.last_name ?? ''}`.trim(),
        document_number: employee.document_number,
        position_name: employee.position_name ?? '',
        area_name: employee.area_name ?? '',
        critical_activity_code: configDraft.critical_activity_code,
        critical_activity_name:
          activity?.name ?? configDraft.critical_activity_code,
        risk_level: configDraft.risk_level,
        start_date: configDraft.start_date,
        end_date: '',
        pension_scheme: configDraft.pension_scheme,
        pension_entity: configDraft.pension_entity,
        pension_evidence_path: pensionEvidencePath,
        notes: configDraft.notes,
        measurements: configuring.workerId
          ? (workers.find((item) => item.id === configuring.workerId)
              ?.measurements ?? [])
          : [],
      };
      setWorkers((current) => {
        const index = current.findIndex((item) => item.id === workerId);
        if (index >= 0) {
          return current.map((item) =>
            item.id === workerId ? nextWorker : item,
          );
        }
        return [...current, nextWorker];
      });
      setConfiguring(null);
      setNotice(
        'Trabajador actualizado. Puedes registrar sus mediciones periódicas o cargar el soporte de pensión.',
      );
      focusWorker(workerId);
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo guardar el trabajador de alto riesgo.'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function addMeasurement(worker: RiskWorker) {
    setError(null);
    setNotice(null);
    if (!measurementDraft.type || !measurementDraft.date) {
      setError('Selecciona el tipo y la fecha de la medición.');
      return;
    }
    setSaving(true);
    try {
      let evidencePath = measurementDraft.evidence_path;
      if (measurementFile) {
        evidencePath = await uploadPdf(measurementFile);
        await createEvidence({
          standard_code: '1.1.5',
          title: `Medición ${measurementDraft.type} · ${worker.employee_name}`,
          entity_name: measurementDraft.provider || null,
          file_path: evidencePath,
          file_name: measurementFile.name,
          signed_date: measurementDraft.date,
          notes: measurementDraft.notes || measurementDraft.result,
        }).unwrap();
      }
      setWorkers((current) =>
        current.map((item) =>
          item.id === worker.id
            ? {
                ...item,
                measurements: [
                  ...item.measurements,
                  {
                    ...measurementDraft,
                    id: uid(),
                    evidence_path: evidencePath,
                  },
                ],
              }
            : item,
        ),
      );
      setMeasurementDraft(emptyMeasurement());
      setMeasurementFile(null);
      setNotice('Medición agregada al trabajador y al expediente del estándar.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo registrar la medición especial.'),
      );
    } finally {
      setSaving(false);
    }
  }

  function closeExposure(workerId: string) {
    setWorkers((current) =>
      current.map((worker) =>
        worker.id === workerId
          ? { ...worker, end_date: todayIso() }
          : worker,
      ),
    );
  }

  async function save(status: 'in_progress' | 'complete') {
    setError(null);
    setNotice(null);
    if (status === 'complete' && !complete) {
      setError(
        'Para completar el estándar registra trabajadores activos, pensión especial y al menos una medición por trabajador.',
      );
      return;
    }
    setSaving(true);
    try {
      await formHook.saveRecord({
        payload: {
          ...payload,
          responsible_name: responsibleName.trim(),
          workers,
        },
        status,
        summary: `${activeWorkers.length} trabajador(es) de alto riesgo; ${withMeasurements.length} con mediciones; ${withPension.length} con pensión especial.`,
      });
      setNotice(
        status === 'complete'
          ? 'Alto riesgo guardado como completo. La autoevaluación se actualizó.'
          : 'Avance de alto riesgo guardado.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el alto riesgo.'));
    } finally {
      setSaving(false);
    }
  }

  async function attachPensionEvidence(worker: RiskWorker, file: File) {
    setError(null);
    setSaving(true);
    try {
      const path = await uploadPdf(file);
      await createEvidence({
        standard_code: '1.1.5',
        title: `Pensión especial · ${worker.employee_name}`,
        entity_name: worker.pension_entity || null,
        file_path: path,
        file_name: file.name,
        signed_date: todayIso(),
        notes: `Soporte de pensión especial para ${worker.critical_activity_name}.`,
      }).unwrap();
      setWorkers((current) =>
        current.map((item) =>
          item.id === worker.id
            ? { ...item, pension_evidence_path: path }
            : item,
        ),
      );
      setNotice('Soporte de pensión especial cargado.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo cargar el soporte de pensión.'),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className="form-section standard-panel" aria-labelledby="standard-115-title">
        <div className="form-section-heading">
          <h3 id="standard-115-title">
            Trabajadores de alto riesgo y pensión especial
          </h3>
          <p>
            Registra la exposición a actividades críticas, la pensión especial y
            las mediciones periódicas. La dosimetría y las mediciones vencidas
            generan alertas para la autoevaluación.
          </p>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {(error || formHook.error) && (
          <Alert
            tone="error"
            onClose={() => {
              setError(null);
              formHook.setError(null);
            }}
          >
            {error ?? formHook.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada; el alto riesgo quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para modificar el alto riesgo.'}
          </Alert>
        )}

        <label className="field">
          <span>Responsable del alto riesgo</span>
          <input
            className="input"
            value={responsibleName}
            disabled={!canEdit}
            onChange={(event) => setResponsibleName(event.target.value)}
            placeholder="Nombre o cargo que gestiona trabajadores de alto riesgo"
          />
        </label>

        <div className="standard-risk-summary">
          <div>
            <span className="stat-label">Directorio activo</span>
            <strong>{activeEmployees.length}</strong>
          </div>
          <div>
            <span className="stat-label">Marcados alto riesgo</span>
            <strong>{activeWorkers.length}</strong>
            <span className="stat-hint">
              {withMeasurements.length} con mediciones
            </span>
          </div>
          <div>
            <span className="stat-label">Con pensión especial</span>
            <strong>{withPension.length}</strong>
          </div>
          <div>
            <span className="stat-label">Mediciones vencidas</span>
            <strong>{expiredMeasurements.length}</strong>
          </div>
        </div>

        {(expiredMeasurements.length > 0 || soonMeasurements.length > 0) && (
          <Alert
            tone={expiredMeasurements.length > 0 ? 'error' : 'warning'}
            title={
              expiredMeasurements.length > 0
                ? 'Mediciones vencidas'
                : 'Mediciones próximas a vencer'
            }
          >
            {expiredMeasurements.length > 0
              ? `${expiredMeasurements.length} medición(es) tienen la próxima fecha vencida.`
              : `${soonMeasurements.length} medición(es) vencen en los próximos 30 días.`}
          </Alert>
        )}

        {registered.length === 0 && (
          <Alert tone="info">
            No hay actividades críticas registradas para la empresa. Puedes
            seleccionarlas del catálogo o configurarlas en{' '}
            <Link to="/app/sst/actividad-economica">actividad económica</Link>.
          </Alert>
        )}

        <div className="standard-risk-filters">
          <input
            className="input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar trabajador, documento o actividad"
            aria-label="Buscar trabajador de alto riesgo"
          />
          <select
            className="input input--compact"
            value={riskFilter}
            onChange={(event) => setRiskFilter(event.target.value)}
            aria-label="Filtrar por riesgo"
          >
            <option value="">Todos los riesgos</option>
            <option value="IV">Riesgo IV</option>
            <option value="V">Riesgo V</option>
          </select>
          <select
            className="input input--compact"
            value={activityFilter}
            onChange={(event) => setActivityFilter(event.target.value)}
            aria-label="Filtrar por actividad crítica"
          >
            <option value="">Todas las actividades</option>
            {activityOptions.map((activity) => (
              <option key={activity.code} value={activity.code}>
                {activity.name}
              </option>
            ))}
          </select>
        </div>

        <div className="standard-worker-directory">
          <div className="form-section-heading">
            <h4>Directorio de trabajadores activos</h4>
            <p>
              Busca al trabajador y marca solo a quienes estén expuestos a una
              actividad crítica. Desde la misma fila puedes registrar la pensión
              especial y las mediciones periódicas.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Trabajador</th>
                  <th>Cargo / área</th>
                  <th>Alto riesgo</th>
                  <th>Pensión especial</th>
                  <th>Mediciones</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibleDirectory.length === 0 && (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      No hay trabajadores activos con esos filtros.
                    </td>
                  </tr>
                )}
                {visibleDirectory.map((employee) => {
                  const worker = workerByEmployee.get(employee.id) ?? null;
                  const workerExpired = worker?.measurements.some((measurement) =>
                    isDateExpired(measurement.next_date),
                  );
                  const workerSoon = worker?.measurements.some(
                    (measurement) =>
                      !isDateExpired(measurement.next_date) &&
                      isDateSoon(measurement.next_date),
                  );
                  return (
                    <tr key={employee.id}>
                      <td>
                        <div className="table-primary">
                          {employee.first_name} {employee.last_name ?? ''}
                        </div>
                        <div className="table-secondary">
                          {employee.document_number}
                        </div>
                      </td>
                      <td>
                        <div>{employee.position_name ?? 'Sin cargo'}</div>
                        <div className="table-secondary">
                          {employee.area_name ?? 'Sin área'}
                        </div>
                      </td>
                      <td>
                        {worker ? (
                          <>
                            <span className="badge badge--sst">
                              Riesgo {worker.risk_level}
                            </span>
                            <div className="table-secondary">
                              {worker.critical_activity_name}
                            </div>
                          </>
                        ) : (
                          <span className="badge badge--self-pending">
                            No marcado
                          </span>
                        )}
                      </td>
                      <td>
                        {worker ? (
                          <>
                            <span
                              className={
                                worker.pension_scheme === 'Pensión especial'
                                  ? 'badge badge--self-compliant'
                                  : 'badge badge--self-partial'
                              }
                            >
                              {worker.pension_scheme}
                            </span>
                            <div className="table-secondary">
                              {worker.pension_entity || 'Sin entidad'}
                            </div>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {worker ? (
                          <>
                            <span
                              className={
                                workerExpired
                                  ? 'badge badge--self-non-compliant'
                                  : workerSoon
                                    ? 'badge badge--self-partial'
                                    : 'badge badge--none'
                              }
                            >
                              {worker.measurements.length} registrada(s)
                            </span>
                            <div className="table-secondary">
                              {workerExpired
                                ? 'Próxima fecha vencida'
                                : workerSoon
                                  ? 'Próxima fecha cercana'
                                  : 'Sin alerta'}
                            </div>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {canEdit && (
                            <button
                              type="button"
                              className={
                                worker
                                  ? 'button button--ghost button--small'
                                  : 'button button--primary button--small'
                              }
                              onClick={() => openWorkerConfig(employee.id)}
                            >
                              {worker ? 'Editar' : 'Marcar alto riesgo'}
                            </button>
                          )}
                          {worker && canEdit && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => focusWorker(worker.id)}
                            >
                              Mediciones
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!search.trim() &&
            !showAllEmployees &&
            directory.length > visibleDirectory.length && (
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => setShowAllEmployees(true)}
                >
                  Mostrar los {directory.length} trabajadores
                </button>
              </div>
            )}
        </div>

        {filteredWorkers.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <h3>Sin trabajadores de alto riesgo</h3>
            <p>
              Registra los trabajadores expuestos a riesgo IV–V o a actividades
              críticas.
            </p>
          </div>
        ) : (
          <div className="standard-risk-list">
            {filteredWorkers.map((worker) => {
              const expired = worker.measurements.some((measurement) =>
                isDateExpired(measurement.next_date),
              );
              const soon = worker.measurements.some(
                (measurement) =>
                  !isDateExpired(measurement.next_date) &&
                  isDateSoon(measurement.next_date),
              );
              return (
                <article
                  key={worker.id}
                  className={`standard-risk-card${worker.end_date ? ' standard-risk-card--closed' : ''}`}
                >
                  <div className="standard-risk-card__top">
                    <div>
                      <h4>{worker.employee_name}</h4>
                      <p className="table-secondary">
                        {worker.document_number} · {worker.position_name || 'Sin cargo'} ·{' '}
                        {worker.area_name || 'Sin área'}
                      </p>
                      <div className="row-actions">
                        <span className="badge badge--sst">
                          Riesgo {worker.risk_level}
                        </span>
                        <span className="badge badge--none">
                          {worker.critical_activity_name}
                        </span>
                        <span
                          className={
                            worker.pension_scheme === 'Pensión especial'
                              ? 'badge badge--self-compliant'
                              : 'badge badge--self-partial'
                          }
                        >
                          {worker.pension_scheme}
                        </span>
                        {expired ? (
                          <span className="badge badge--self-non-compliant">
                            Medición vencida
                          </span>
                        ) : soon ? (
                          <span className="badge badge--self-partial">
                            Medición próxima
                          </span>
                        ) : null}
                        {worker.end_date && (
                          <span className="badge badge--inactive">
                            Exposición cerrada
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="row-actions">
                      {worker.pension_evidence_path && (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={worker.pension_evidence_path}
                          label="Soporte pensión"
                        />
                      )}
                      {!worker.end_date && canEdit && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => closeExposure(worker.id)}
                        >
                          Cerrar exposición
                        </button>
                      )}
                      {canEdit && !worker.end_date && (
                        <label className="button button--ghost button--small">
                          Cargar soporte pensión
                          <input
                            type="file"
                            accept="application/pdf"
                            hidden
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void attachPensionEvidence(worker, file);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="table-wrap" tabIndex={0}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Medición</th>
                          <th>Fecha</th>
                          <th>Próxima</th>
                          <th>Proveedor</th>
                          <th>Resultado / concepto</th>
                          <th>Soporte</th>
                        </tr>
                      </thead>
                      <tbody>
                        {worker.measurements.length === 0 && (
                          <tr>
                            <td colSpan={6} className="table-empty">
                              Sin mediciones periódicas registradas.
                            </td>
                          </tr>
                        )}
                        {worker.measurements.map((measurement) => (
                          <tr key={measurement.id}>
                            <td>{measurement.type}</td>
                            <td>{formatDate(measurement.date)}</td>
                            <td>
                              <span
                                className={
                                  isDateExpired(measurement.next_date)
                                    ? 'badge badge--self-non-compliant'
                                    : isDateSoon(measurement.next_date)
                                      ? 'badge badge--self-partial'
                                      : ''
                                }
                              >
                                {formatDate(measurement.next_date)}
                              </span>
                            </td>
                            <td>{measurement.provider || '—'}</td>
                            <td>
                              {measurement.result || '—'}
                              {measurement.concept ? ` · ${measurement.concept}` : ''}
                            </td>
                            <td>
                              {measurement.evidence_path ? (
                                <OpenFileButton
                                  bucket="sst-evidence"
                                  path={measurement.evidence_path}
                                  label="Abrir PDF"
                                />
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {canEdit && !worker.end_date && (
                    <div className="standard-measurement-form">
                      {measurementTarget === worker.id ? (
                        <>
                          <div className="form-grid form-grid--three">
                            <label className="field">
                              <span>Tipo</span>
                              <select
                                className="input"
                                value={measurementDraft.type}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    type: event.target.value,
                                  }))
                                }
                              >
                                {MEASUREMENT_TYPES.map((type) => (
                                  <option key={type} value={type}>
                                    {type}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="field">
                              <span>Fecha</span>
                              <input
                                className="input"
                                type="date"
                                value={measurementDraft.date}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    date: event.target.value,
                                  }))
                                }
                              />
                            </label>
                            <label className="field">
                              <span>Próxima fecha</span>
                              <input
                                className="input"
                                type="date"
                                value={measurementDraft.next_date}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    next_date: event.target.value,
                                  }))
                                }
                              />
                            </label>
                            <label className="field">
                              <span>Proveedor</span>
                              <input
                                className="input"
                                value={measurementDraft.provider}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    provider: event.target.value,
                                  }))
                                }
                              />
                            </label>
                            <label className="field">
                              <span>Resultado</span>
                              <input
                                className="input"
                                value={measurementDraft.result}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    result: event.target.value,
                                  }))
                                }
                              />
                            </label>
                            <label className="field">
                              <span>Concepto</span>
                              <input
                                className="input"
                                value={measurementDraft.concept}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    concept: event.target.value,
                                  }))
                                }
                              />
                            </label>
                          </div>
                          <div className="form-grid form-grid--two">
                            <label className="field">
                              <span>PDF de la medición</span>
                              <input
                                className="input"
                                type="file"
                                accept="application/pdf"
                                onChange={(event) =>
                                  setMeasurementFile(
                                    event.target.files?.[0] ?? null,
                                  )
                                }
                              />
                            </label>
                            <label className="field">
                              <span>Notas</span>
                              <input
                                className="input"
                                value={measurementDraft.notes}
                                onChange={(event) =>
                                  setMeasurementDraft((current) => ({
                                    ...current,
                                    notes: event.target.value,
                                  }))
                                }
                              />
                            </label>
                          </div>
                          <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => setMeasurementTarget(null)}
                            >
                              Cerrar
                            </button>
                            <button
                              type="button"
                              className="button button--primary button--small"
                              disabled={saving || createEvidenceState.isLoading}
                              onClick={() => void addMeasurement(worker)}
                            >
                              {saving ? 'Guardando…' : 'Agregar medición'}
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => {
                            setMeasurementTarget(worker.id);
                            setMeasurementDraft(emptyMeasurement());
                            setMeasurementFile(null);
                          }}
                        >
                          Registrar medición
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className="standard-form-footer">
          <span className="table-secondary">
            {complete
              ? 'Trabajadores activos con pensión y mediciones registradas.'
              : 'Faltan mediciones o pensión especial para completar el estándar.'}
          </span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={saving || formHook.saving}
                onClick={() => void save('in_progress')}
              >
                {saving ? 'Guardando…' : 'Guardar avance'}
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={saving || formHook.saving}
                onClick={() => void save('complete')}
              >
                {saving ? 'Guardando…' : 'Guardar como completo'}
              </button>
            </div>
          )}
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />

      <Modal
        open={Boolean(configuring)}
        title="Configurar trabajador de alto riesgo"
        eyebrow={
          configuringEmployee
            ? `${configuringEmployee.first_name} ${configuringEmployee.last_name ?? ''}`
            : 'Trabajador'
        }
        wide
        onClose={() => setConfiguring(null)}
      >
        {configuringEmployee && (
          <div className="standard-worker-config">
            <div className="standard-worker-config__summary">
              <div>
                <span className="stat-label">Documento</span>
                <strong>{configuringEmployee.document_number}</strong>
              </div>
              <div>
                <span className="stat-label">Cargo</span>
                <strong>{configuringEmployee.position_name ?? 'Sin cargo'}</strong>
              </div>
              <div>
                <span className="stat-label">Área</span>
                <strong>{configuringEmployee.area_name ?? 'Sin área'}</strong>
              </div>
              <div>
                <span className="stat-label">Sede</span>
                <strong>{configuringEmployee.site_name}</strong>
              </div>
            </div>

            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Actividad crítica *</span>
                <select
                  className="input"
                  value={configDraft.critical_activity_code}
                  onChange={(event) =>
                    setConfigDraft((current) => ({
                      ...current,
                      critical_activity_code: event.target.value,
                    }))
                  }
                >
                  <option value="">Selecciona la actividad</option>
                  {activityOptions.map((activity) => (
                    <option key={activity.code} value={activity.code}>
                      {activity.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Nivel de riesgo *</span>
                <select
                  className="input"
                  value={configDraft.risk_level}
                  onChange={(event) =>
                    setConfigDraft((current) => ({
                      ...current,
                      risk_level: event.target.value,
                    }))
                  }
                >
                  <option value="IV">Riesgo IV</option>
                  <option value="V">Riesgo V</option>
                </select>
              </label>
              <label className="field">
                <span>Inicio de la exposición *</span>
                <input
                  className="input"
                  type="date"
                  value={configDraft.start_date}
                  onChange={(event) =>
                    setConfigDraft((current) => ({
                      ...current,
                      start_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Pensión especial</span>
                <select
                  className="input"
                  value={configDraft.pension_scheme}
                  onChange={(event) =>
                    setConfigDraft((current) => ({
                      ...current,
                      pension_scheme: event.target.value,
                    }))
                  }
                >
                  {PENSION_SCHEMES.map((scheme) => (
                    <option key={scheme} value={scheme}>
                      {scheme}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Entidad de pensión</span>
                <input
                  className="input"
                  value={configDraft.pension_entity}
                  onChange={(event) =>
                    setConfigDraft((current) => ({
                      ...current,
                      pension_entity: event.target.value,
                    }))
                  }
                  placeholder="Ej.: Colpensiones, fondo privado o entidad"
                />
              </label>
              <label className="field">
                <span>Soporte de pensión especial</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf"
                  onChange={(event) =>
                    setConfigDraft((current) => ({
                      ...current,
                      pension_file: event.target.files?.[0] ?? null,
                    }))
                  }
                />
              </label>
            </div>

            <label className="field">
              <span>Notas</span>
              <textarea
                className="input"
                rows={2}
                value={configDraft.notes}
                onChange={(event) =>
                  setConfigDraft((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Ej.: pensión especial aprobada, soporte pendiente, observaciones del caso."
              />
            </label>

            {configuringWorker && (
              <div className="standard-worker-config__current">
                <span className="table-secondary">
                  Este trabajador ya tiene{' '}
                  {configuringWorker.measurements.length} medición(es)
                  registrada(s) y pensión {configuringWorker.pension_scheme}.
                </span>
                {configuringWorker.pension_evidence_path && (
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={configuringWorker.pension_evidence_path}
                    label="Abrir soporte de pensión"
                  />
                )}
              </div>
            )}

            <div className="standard-form-footer">
              <span className="table-secondary">
                Después de guardar, registra al menos una medición periódica.
              </span>
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setConfiguring(null)}
                  disabled={saving}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => void saveWorkerConfig()}
                  disabled={saving || createEvidenceState.isLoading}
                >
                  {saving ? 'Guardando…' : 'Guardar trabajador'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
