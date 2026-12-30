import { RecordViews } from '../../RecordViews';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { queryErrorMessage } from '../../../../lib/api';
import { OpenFileButton } from '../../OpenFileButton';
import {
  useCreateSstStandardEvidenceMutation,
  useGetEmployeesQuery,
  useGetHygieneAlertsQuery,
  useGetHygieneDosimetryQuery,
  useGetHygieneMeasurementsQuery,
  useGetSstCriticalActivitiesQuery,
  useGetSstHighRiskCandidatesQuery,
  type DosimetryRecord,
  type HygieneAlert,
  type HygieneMeasurement,
  type SstHighRiskWorker,
} from '../../../api/tenantApi';
import {
  ALERT_STATUS_LABELS,
  FACTOR_LABELS,
  MONTHS,
  SEVERITY_LABELS,
} from '../../hygiene/utils';
import {
  employeeOptionFromTenant,
  type EmployeeOption,
} from '../EmployeeSearchPicker';
import { StandardRecordMeta } from '../StandardRecordMeta';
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
  area_id: string;
  area_name: string;
  critical_activity_code: string;
  critical_activity_name: string;
  risk_level: string;
  start_date: string;
  end_date: string;
  closure_reason: string;
  closure_notes: string;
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

const DOSIMETRY_RESULT_LABELS: Record<string, string> = {
  compliant: 'Dentro de límites',
  warning: 'Alerta preventiva',
  exceeded: 'Fuera de límite',
};

function uid(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readApiWorkers(
  workers: SstHighRiskWorker[] | null | undefined,
): RiskWorker[] {
  return (workers ?? []).map((worker) => ({
    id: worker.id,
    employee_id: worker.employee_id,
    employee_name: worker.employee_name,
    document_number: worker.document_number ?? '',
    position_name: worker.position_name ?? '',
    area_id: worker.area_id ?? '',
    area_name: worker.area_name ?? '',
    critical_activity_code: worker.critical_activity_code,
    critical_activity_name: worker.critical_activity_name,
    risk_level: worker.risk_level,
    start_date: worker.start_date,
    end_date: worker.end_date ?? '',
    closure_reason: worker.closure_reason ?? '',
    closure_notes: worker.closure_notes ?? '',
    pension_scheme: worker.pension_scheme ?? '',
    pension_entity: worker.pension_entity ?? '',
    pension_evidence_path: worker.pension_evidence_path ?? '',
    notes: worker.notes ?? '',
    measurements: worker.measurements.map((measurement) => ({
      id: measurement.id,
      type: measurement.type,
      date: measurement.date,
      next_date: measurement.next_date ?? '',
      provider: measurement.provider ?? '',
      result: measurement.result ?? '',
      concept: measurement.concept ?? '',
      notes: measurement.notes ?? '',
      evidence_path: measurement.evidence_path ?? '',
    })),
  }));
}

function readWorkers(payload: Record<string, unknown>): RiskWorker[] {
  return arrayValue<Record<string, unknown>>(payload.workers).map(
    (worker, index) => ({
      id: textValue(worker.id) || `legacy-${index}`,
      employee_id: textValue(worker.employee_id),
      employee_name: textValue(worker.employee_name),
      document_number: textValue(worker.document_number),
      position_name: textValue(worker.position_name),
      area_id: textValue(worker.area_id),
      area_name: textValue(worker.area_name),
      critical_activity_code: textValue(worker.critical_activity_code),
      critical_activity_name: textValue(worker.critical_activity_name),
      risk_level: textValue(worker.risk_level) || 'IV',
      start_date: textValue(worker.start_date),
      end_date: textValue(worker.end_date),
      closure_reason: textValue(worker.closure_reason),
      closure_notes: textValue(worker.closure_notes),
      pension_scheme: textValue(worker.pension_scheme),
      pension_entity: textValue(worker.pension_entity),
      pension_evidence_path: textValue(worker.pension_evidence_path),
      notes: textValue(worker.notes),
      measurements: arrayValue<Record<string, unknown>>(
        worker.measurements,
      ).map((measurement, measurementIndex) => ({
        id: textValue(measurement.id) || `m-${index}-${measurementIndex}`,
        type: textValue(measurement.type),
        date: textValue(measurement.date),
        next_date: textValue(measurement.next_date),
        provider: textValue(measurement.provider),
        result: textValue(measurement.result),
        concept: textValue(measurement.concept),
        notes: textValue(measurement.notes),
        evidence_path: textValue(measurement.evidence_path),
      })),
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
  const [workerSearch, setWorkerSearch] = useState('');
  const workerSearchTerm = workerSearch.trim();
  const { data: employeeSearchData, isFetching: searchingEmployees } =
    useGetEmployeesQuery(
      { search: workerSearchTerm },
      { skip: workerSearchTerm.length < 2 },
    );
  const { data: activitiesData } = useGetSstCriticalActivitiesQuery();
  const { data: highRiskCandidatesData } = useGetSstHighRiskCandidatesQuery();
  const { data: dosimetryData } = useGetHygieneDosimetryQuery({
    year: workspace.year,
  });
  const { data: hygieneAlertsData } = useGetHygieneAlertsQuery();
  const { data: hygieneMeasurementsData } = useGetHygieneMeasurementsQuery({
    year: workspace.year,
  });
  const [createEvidence, createEvidenceState] =
    useCreateSstStandardEvidenceMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const [workers, setWorkers] = useState<RiskWorker[]>(() => {
    const fromPayload = readWorkers(payload);
    return fromPayload.length > 0 || payload.workers_initialized === true
      ? fromPayload
      : readApiWorkers(workspace.high_risk_workers);
  });
  const [responsibleName, setResponsibleName] = useState(() =>
    textValue(payload.responsible_name),
  );
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [activityFilter, setActivityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'closed' | 'all'>(
    'active',
  );
  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [closing, setClosing] = useState<{
    workerId: string;
    reason: string;
    date: string;
    notes: string;
  } | null>(null);
  const [configuring, setConfiguring] = useState<{
    employee: EmployeeOption;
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
  const [showCandidatesModal, setShowCandidatesModal] = useState(false);
  const [selectedCandidates, setSelectedCandidates] = useState<Set<string>>(
    new Set(),
  );
  const canEdit = canManage && workspace.can_edit;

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
    const fromPayload = readWorkers(payload);
    setWorkers(
      fromPayload.length > 0 || payload.workers_initialized === true
        ? fromPayload
        : readApiWorkers(workspace.high_risk_workers),
    );
    setResponsibleName(textValue(payload.responsible_name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.record?.updated_at, workspace.year]);

  const filteredWorkers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return workers.filter((worker) => {
      if (statusFilter === 'active' && worker.end_date) return false;
      if (statusFilter === 'closed' && !worker.end_date) return false;
      if (riskFilter && worker.risk_level !== riskFilter) return false;
      if (activityFilter && worker.critical_activity_code !== activityFilter) {
        return false;
      }
      if (!term) return true;
      return (
        worker.employee_name.toLowerCase().includes(term) ||
        worker.document_number.toLowerCase().includes(term) ||
        worker.critical_activity_name.toLowerCase().includes(term)
      );
    });
  }, [workers, search, riskFilter, activityFilter, statusFilter]);

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
  const cutoff = today < `${workspace.year}-12-31` ? today : `${workspace.year}-12-31`;
  const activeWorkers = workers.filter(worker =>
    cutoff >= `${workspace.year}-01-01` && worker.start_date && worker.start_date <= cutoff &&
    (!worker.end_date || worker.end_date >= cutoff),
  );
  const closedWorkers = workers.filter((worker) => worker.end_date);
  const withMeasurements = activeWorkers.filter(
    (worker) => worker.measurements.some(measurement =>
      measurement.date >= worker.start_date && measurement.date <= cutoff &&
      (!measurement.next_date || measurement.next_date >= cutoff),
    ),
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
  const dosimetryByEmployee = useMemo(() => {
    const map = new Map<string, DosimetryRecord>();
    for (const record of dosimetryData?.items ?? []) {
      if (!map.has(record.employee_id)) map.set(record.employee_id, record);
    }
    return map;
  }, [dosimetryData]);
  const dosimetryById = useMemo(() => {
    const map = new Map<string, DosimetryRecord>();
    for (const record of dosimetryData?.items ?? []) {
      map.set(record.id, record);
    }
    return map;
  }, [dosimetryData]);
  const measurementById = useMemo(() => {
    const map = new Map<string, HygieneMeasurement>();
    for (const record of hygieneMeasurementsData?.items ?? []) {
      map.set(record.id, record);
    }
    return map;
  }, [hygieneMeasurementsData]);
  const activeHygieneAlerts = useMemo(
    () =>
      (hygieneAlertsData?.items ?? []).filter(
        (alert) => alert.status !== 'closed',
      ),
    [hygieneAlertsData],
  );
  const criticalHygieneAlerts = activeHygieneAlerts.filter(
    (alert) => alert.severity === 'critical',
  );
  const radiationWorkers = activeWorkers.filter(
    (worker) => worker.critical_activity_code === 'IONIZING_RADIATION',
  );
  const missingDosimetry = radiationWorkers.filter(
    (worker) => !dosimetryByEmployee.has(worker.employee_id),
  );
  const highRiskEmployeeIds = new Set(
    activeWorkers.map((worker) => worker.employee_id),
  );
  const dosimetryAlerts = [...dosimetryByEmployee.entries()]
    .filter(
      ([employeeId, record]) =>
        highRiskEmployeeIds.has(employeeId) && record.result !== 'compliant',
    )
    .map(([, record]) => record);
  const complete =
    activeWorkers.length > 0 &&
    withMeasurements.length === activeWorkers.length &&
    withPension.length === activeWorkers.length &&
    missingDosimetry.length === 0;

  const configuredEmployeeIds = new Set(
    activeWorkers.map((worker) => worker.employee_id),
  );
  const candidateEmployees = (employeeSearchData?.items ?? [])
    .filter((employee) => employee.employment_status === 'active')
    .filter((employee) => !configuredEmployeeIds.has(employee.id))
    .slice(0, 8);
  const configuringEmployee = configuring?.employee ?? null;
  const configuringWorker = configuring?.workerId
    ? (workers.find((worker) => worker.id === configuring.workerId) ?? null)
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

  function workerHygieneAlerts(worker: RiskWorker): HygieneAlert[] {
    return activeHygieneAlerts.filter((alert) => {
      if (alert.employee_id) return alert.employee_id === worker.employee_id;
      if (worker.area_id && alert.area_id) {
        return alert.area_id === worker.area_id;
      }
      return Boolean(
        worker.area_name &&
        alert.area_name &&
        alert.area_name === worker.area_name,
      );
    });
  }

  function alertPeriodLabel(alert: HygieneAlert): string {
    const dosimetry = dosimetryById.get(alert.source_id);
    if (dosimetry) {
      return `${MONTHS[dosimetry.month - 1] ?? dosimetry.month} ${dosimetry.year}`;
    }
    const measurement = measurementById.get(alert.source_id);
    if (measurement) {
      const [year, month] = measurement.measured_at
        .slice(0, 10)
        .split('-')
        .map(Number);
      if (year && month) {
        return `${MONTHS[month - 1] ?? month} ${year}`;
      }
    }
    return formatDate(alert.created_at);
  }

  function alertValueLabel(alert: HygieneAlert): string {
    const dosimetry = dosimetryById.get(alert.source_id);
    if (dosimetry) {
      return `${dosimetry.dose_msv} mSv · acumulado ${dosimetry.annual_accumulated_msv} mSv`;
    }
    const measurement = measurementById.get(alert.source_id);
    if (measurement) {
      return `${measurement.value} ${measurement.unit}`;
    }
    if (alert.measured_value !== null) {
      return `${alert.measured_value}${
        alert.limit_value !== null ? ` / límite ${alert.limit_value}` : ''
      }`;
    }
    return '—';
  }

  // Activities with legal right to special pension (according to Colombian law)
  const specialPensionActivities = [
    'minería subterránea',
    'altas temperaturas',
    'radiaciones ionizantes',
    'sustancias cancerígenas',
    'control de tránsito aéreo',
    'extinción de incendios',
    'custodia penitenciaria',
    'INPEC',
  ];

  // Derive hazard areas and Risk 5 candidates for manual selection
  const hazardRisks = specialPensionActivities;
  const candidatesData = highRiskCandidatesData?.items ?? [];
  const configuredCandidateIds = new Set(
    workers.map((w) => `${w.employee_id}|${w.critical_activity_code}`),
  );

  const availableCandidates = candidatesData.filter(
    (candidate) =>
      !configuredCandidateIds.has(
        `${candidate.employee_id}|${candidate.critical_activity_code}`,
      ),
  );

  const risk5Candidates = availableCandidates.filter(
    (candidate) => candidate.risk_level === 'V',
  );

  const uniqueAreas = Array.from(
    new Map(
      availableCandidates
        .filter((c) =>
          hazardRisks.some((h) => c.hazard_name?.toLowerCase().includes(h)),
        )
        .map((c) => [c.area_name, c]),
    ).values(),
  ).sort((a, b) => (a.area_name ?? '').localeCompare(b.area_name ?? ''));

  function toggleCandidateSelection(candidateId: string) {
    setSelectedCandidates((current) => {
      const next = new Set(current);
      if (next.has(candidateId)) {
        next.delete(candidateId);
      } else {
        next.add(candidateId);
      }
      return next;
    });
  }

  function addSelectedCandidates() {
    setError(null);
    setNotice(null);

    const toAdd = availableCandidates.filter((c) =>
      selectedCandidates.has(`${c.employee_id}|${c.critical_activity_code}`),
    );

    if (toAdd.length === 0) {
      setNotice('Selecciona al menos un trabajador para agregar.');
      return;
    }

    const newWorkers = toAdd.map((candidate) => ({
      id: uid(),
      employee_id: candidate.employee_id,
      employee_name: candidate.employee_name,
      document_number: candidate.document_number,
      position_name: candidate.position_name ?? '',
      area_id: candidate.area_id ?? '',
      area_name: candidate.area_name ?? '',
      critical_activity_code: candidate.critical_activity_code,
      critical_activity_name: candidate.critical_activity_name,
      risk_level: candidate.risk_level,
      start_date: todayIso(),
      end_date: '',
      closure_reason: '',
      closure_notes: '',
      pension_scheme: 'Pendiente de trámite',
      pension_entity: '',
      pension_evidence_path: '',
      notes: `Agregado manualmente desde ${candidate.hazard_name ?? 'matriz de riesgos'}.`,
      measurements: [] as Measurement[],
    }));

    setWorkers((current) => [...current, ...newWorkers]);
    setSelectedCandidates(new Set());
    setShowCandidatesModal(false);
    setNotice(
      `Se agregaron ${newWorkers.length} trabajador(es) de alto riesgo. Completa pensión y mediciones.`,
    );
  }

  function workerOption(worker: RiskWorker): EmployeeOption {
    return {
      id: worker.employee_id,
      full_name: worker.employee_name,
      document_number: worker.document_number,
      position_id: null,
      position_name: worker.position_name,
      area_id: worker.area_id,
      area_name: worker.area_name,
      site_name: null,
    };
  }

  function openWorkerConfig(employee: EmployeeOption) {
    const existing = activeWorkerFor(employee.id);
    setConfigDraft({
      critical_activity_code: existing?.critical_activity_code ?? '',
      risk_level: existing?.risk_level ?? 'IV',
      start_date: existing?.start_date ?? todayIso(),
      pension_scheme: existing?.pension_scheme ?? 'Pensión especial',
      pension_entity: existing?.pension_entity ?? '',
      notes: existing?.notes ?? '',
      pension_file: null,
    });
    setConfiguring({ employee, workerId: existing?.id ?? null });
    setError(null);
    setNotice(null);
  }

  function focusWorker(workerId: string) {
    setDetailsOpen(true);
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
    const employee = configuring.employee;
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
          year: workspace.year,
          standard_code: '1.1.5',
          title: `Pensión especial · ${employee.full_name}`,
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
        employee_name: employee.full_name,
        document_number: employee.document_number,
        position_name: employee.position_name ?? '',
        area_id: employee.area_id ?? '',
        area_name: employee.area_name ?? '',
        critical_activity_code: configDraft.critical_activity_code,
        critical_activity_name:
          activity?.name ?? configDraft.critical_activity_code,
        risk_level: configDraft.risk_level,
        start_date: configDraft.start_date,
        end_date: configuringWorker?.end_date ?? '',
        closure_reason: configuringWorker?.closure_reason ?? '',
        closure_notes: configuringWorker?.closure_notes ?? '',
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
        queryErrorMessage(
          err,
          'No se pudo guardar el trabajador de alto riesgo.',
        ),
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
          year: workspace.year,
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
      setNotice(
        'Medición agregada al trabajador y al expediente del estándar.',
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo registrar la medición especial.'),
      );
    } finally {
      setSaving(false);
    }
  }

  function openCloseExposure(workerId: string) {
    setClosing({
      workerId,
      reason: 'Renuncia',
      date: todayIso(),
      notes: '',
    });
  }

  function confirmCloseExposure() {
    if (!closing) return;
    if (!closing.reason || !closing.date) {
      setError('Indica el motivo y la fecha de cierre de la exposición.');
      return;
    }
    if (closing.reason === 'Otra causa' && !closing.notes.trim()) {
      setError('Describe la otra causa del cierre de la exposición.');
      return;
    }
    setWorkers((current) =>
      current.map((worker) =>
        worker.id === closing.workerId
          ? {
              ...worker,
              end_date: closing.date,
              closure_reason: closing.reason,
              closure_notes: closing.notes.trim(),
            }
          : worker,
      ),
    );
    setClosing(null);
    setExpandedWorkerId(closing.workerId);
    setNotice(
      'Exposición cerrada. El trabajador queda en la lista de cerrados y conserva su historial. Guarda los cambios para confirmar.',
    );
  }

  function reopenExposure(workerId: string) {
    setWorkers((current) =>
      current.map((worker) =>
        worker.id === workerId
          ? {
              ...worker,
              end_date: '',
              closure_reason: '',
              closure_notes: '',
            }
          : worker,
      ),
    );
    setExpandedWorkerId(workerId);
    setNotice(
      'Exposición reabierta. El trabajador vuelve a la lista de activos. Guarda los cambios para confirmar.',
    );
  }

  async function save(status: 'in_progress' | 'complete') {
    setError(null);
    setNotice(null);
    if (status === 'complete' && !complete) {
      setError(
        'Para completar el estándar registra trabajadores activos, régimen pensional y al menos una medición vigente por trabajador y dosimetría del año para quienes están expuestos a radiaciones ionizantes.',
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
          workers_initialized: true,
        },
        status,
        summary: `${activeWorkers.length} trabajador(es) de alto riesgo; ${withMeasurements.length} con mediciones; ${withPension.length} con régimen pensional; ${radiationWorkers.length - missingDosimetry.length}/${radiationWorkers.length} con dosimetría.`,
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
        year: workspace.year,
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
      <StandardRecordMeta
        form={formHook}
        canEdit={canEdit}
        showSummary={false}
      />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-115-title"
      >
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
            <span className="stat-label">Trabajadores de alto riesgo</span>
            <strong>{activeWorkers.length}</strong>
          </div>
          <div>
            <span className="stat-label">Con mediciones vigentes</span>
            <strong>{withMeasurements.length}</strong>
          </div>
          <div>
            <span className="stat-label">Con régimen pensional</span>
            <strong>{withPension.length}</strong>
          </div>
          <div>
            <span className="stat-label">Mediciones vencidas</span>
            <strong>{expiredMeasurements.length}</strong>
          </div>
          {radiationWorkers.length > 0 && (
            <div>
              <span className="stat-label">Dosimetría del año</span>
              <strong>
                {radiationWorkers.length - missingDosimetry.length}/
                {radiationWorkers.length}
              </strong>
            </div>
          )}
          {closedWorkers.length > 0 && (
            <div>
              <span className="stat-label">Exposiciones cerradas</span>
              <strong>{closedWorkers.length}</strong>
            </div>
          )}
          {activeHygieneAlerts.length > 0 && (
            <div>
              <span className="stat-label">Alertas de higiene</span>
              <strong>{activeHygieneAlerts.length}</strong>
              <span className="table-secondary">
                {criticalHygieneAlerts.length} crítica(s)
              </span>
            </div>
          )}
        </div>

        {(missingDosimetry.length > 0 || dosimetryAlerts.length > 0) && (
          <Alert
            tone={dosimetryAlerts.length > 0 ? 'error' : 'warning'}
            title="Dosimetría pendiente o en alerta"
          >
            {missingDosimetry.length > 0 &&
              `${missingDosimetry.length} trabajador(es) expuestos a radiaciones no tienen dosimetría registrada en Higiene. `}
            {dosimetryAlerts.length > 0 &&
              `${dosimetryAlerts.length} registro(s) de dosimetría están en alerta o fuera del límite. `}
            <Link to="/app/sst/riesgos?seccion=higiene">
              Abrir Higiene → Dosimetría
            </Link>
            .
          </Alert>
        )}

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

        {activeHygieneAlerts.length > 0 && (
          <Alert
            tone={criticalHygieneAlerts.length > 0 ? 'error' : 'warning'}
            title="Alertas de higiene del periodo"
          >
            {activeHygieneAlerts.length} alerta(s) abierta(s) o atendida(s);{' '}
            {criticalHygieneAlerts.length} son críticas. Se cruzan con cada
            trabajador cuando coinciden el empleado o su área, y conservan el
            registro mensual que las originó.{' '}
            <Link to="/app/sst/riesgos?seccion=higiene&tab=alertas">
              Abrir Higiene → Alertas
            </Link>
            .
          </Alert>
        )}

        {registered.length === 0 && (
          <Alert tone="info">
            No hay actividades críticas registradas para la empresa. Puedes
            seleccionarlas del catálogo o configurarlas en{' '}
            <Link to="/app/sst/direccion?seccion=actividad-economica">
              actividad económica
            </Link>
            .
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
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as 'active' | 'closed' | 'all')
            }
            aria-label="Filtrar por estado de exposición"
          >
            <option value="active">Exposición activa</option>
            <option value="closed">Exposición cerrada</option>
            <option value="all">Todos</option>
          </select>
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

        {canEdit && (
          <div className="row-actions" style={{ justifyContent: 'flex-start' }}>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowCandidatesModal(true)}
            >
              Seleccionar trabajadores de alto riesgo
            </button>
          </div>
        )}

        {closedWorkers.length > 0 && (
          <div
            className="row-actions"
            style={{ justifyContent: 'flex-start', marginTop: 8 }}
          >
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                setStatusFilter(statusFilter === 'closed' ? 'active' : 'closed')
              }
            >
              {statusFilter === 'closed'
                ? 'Volver a exposiciones activas'
                : `Ver histórico de exposiciones cerradas (${closedWorkers.length})`}
            </button>
          </div>
        )}

        {filteredWorkers.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <h3>
              {statusFilter === 'closed'
                ? 'Sin exposiciones cerradas'
                : 'Sin trabajadores de alto riesgo'}
            </h3>
            <p>
              {statusFilter === 'closed'
                ? 'Los trabajadores que cierren su exposición por renuncia, cambio de área o terminación aparecerán aquí.'
                : 'Registra los trabajadores expuestos a riesgo IV–V o a actividades críticas.'}
            </p>
          </div>
        ) : (
          <>
            <section
              className="standard-risk-matrix-panel"
              aria-labelledby="standard-risk-matrix-title"
            >
              <div className="standard-risk-matrix-head">
                <div>
                  <h4 id="standard-risk-matrix-title">
                    Matriz de trabajadores de alto riesgo
                  </h4>
                  <p className="table-secondary">
                    Una fila por trabajador con su actividad crítica, riesgo,
                    pensión, mediciones, dosimetría y alertas de higiene.
                  </p>
                </div>
                <span className="badge badge--none">
                  {filteredWorkers.length} trabajador(es)
                </span>
              </div>
              <div className="table-wrap" tabIndex={0}>
                <table
                  className="data-table data-table--wide standard-risk-matrix"
                  aria-label="Matriz de trabajadores de alto riesgo"
                >
                  <colgroup>
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '7%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '7%' }} />
                    <col style={{ width: '10%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Trabajador</th>
                      <th>Cargo / área</th>
                      <th>Actividad crítica</th>
                      <th>Riesgo</th>
                      <th>Exposición</th>
                      <th>Pensión especial</th>
                      <th>Mediciones</th>
                      <th>Alertas higiene</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkers.map((worker) => {
                      const expired = worker.measurements.some((measurement) =>
                        isDateExpired(measurement.next_date),
                      );
                      const soon = worker.measurements.some(
                        (measurement) =>
                          !isDateExpired(measurement.next_date) &&
                          isDateSoon(measurement.next_date),
                      );
                      const dosimetry = dosimetryByEmployee.get(
                        worker.employee_id,
                      );
                      const workerAlerts = workerHygieneAlerts(worker);
                      const nextMeasurement = [...worker.measurements]
                        .filter((measurement) => measurement.next_date)
                        .sort((a, b) =>
                          a.next_date.localeCompare(b.next_date),
                        )[0];
                      const isRadiation =
                        worker.critical_activity_code === 'IONIZING_RADIATION';
                      return (
                        <tr
                          key={worker.id}
                          className={
                            worker.end_date
                              ? 'standard-risk-matrix__row--closed'
                              : undefined
                          }
                        >
                          <td>
                            <div className="table-primary">
                              {worker.employee_name}
                            </div>
                            <div className="table-secondary">
                              {worker.document_number || 'Sin documento'}
                            </div>
                          </td>
                          <td>
                            <div>{worker.position_name || 'Sin cargo'}</div>
                            <div className="table-secondary">
                              {worker.area_name || 'Sin área'}
                            </div>
                          </td>
                          <td>
                            <div>{worker.critical_activity_name}</div>
                            {worker.critical_activity_code && (
                              <div className="table-secondary">
                                {worker.critical_activity_code}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className="badge badge--sst">
                              Riesgo {worker.risk_level}
                            </span>
                          </td>
                          <td>
                            <div>{formatDate(worker.start_date)}</div>
                            {worker.end_date ? (
                              <>
                                <div className="table-secondary">
                                  Cierre {formatDate(worker.end_date)}
                                </div>
                                <span className="badge badge--inactive">
                                  Cerrada
                                </span>
                              </>
                            ) : (
                              <span className="badge badge--self-compliant">
                                Activa
                              </span>
                            )}
                            {worker.closure_reason && (
                              <div className="table-secondary">
                                {worker.closure_reason}
                              </div>
                            )}
                          </td>
                          <td>
                            <div>
                              {worker.pension_scheme || 'Sin registrar'}
                            </div>
                            {worker.pension_entity && (
                              <div className="table-secondary">
                                {worker.pension_entity}
                              </div>
                            )}
                            {worker.pension_evidence_path && (
                              <OpenFileButton
                                bucket="sst-evidence"
                                path={worker.pension_evidence_path}
                                label="Ver soporte"
                              />
                            )}
                          </td>
                          <td>
                            <div>
                              {worker.measurements.length === 1
                                ? '1 medición'
                                : `${worker.measurements.length} mediciones`}
                            </div>
                            {expired ? (
                              <span className="badge badge--self-non-compliant">
                                Vencida
                              </span>
                            ) : soon ? (
                              <span className="badge badge--self-partial">
                                Próxima
                              </span>
                            ) : nextMeasurement ? (
                              <div className="table-secondary">
                                Próxima: {formatDate(nextMeasurement.next_date)}
                              </div>
                            ) : (
                              <div className="table-secondary">
                                Sin programar
                              </div>
                            )}
                            {(dosimetry || isRadiation) && (
                              <div className="table-secondary">
                                {dosimetry
                                  ? `Dosimetría: ${dosimetry.dose_msv} mSv · ${
                                      DOSIMETRY_RESULT_LABELS[
                                        dosimetry.result
                                      ] ?? dosimetry.result
                                    }`
                                  : 'Sin dosimetría'}
                              </div>
                            )}
                          </td>
                          <td>
                            {workerAlerts.length > 0 ? (
                              <>
                                <div>{workerAlerts.length} alerta(s)</div>
                                <span
                                  className={
                                    workerAlerts.some(
                                      (alert) => alert.severity === 'critical',
                                    )
                                      ? 'badge badge--self-non-compliant'
                                      : 'badge badge--self-partial'
                                  }
                                >
                                  {workerAlerts.some(
                                    (alert) => alert.severity === 'critical',
                                  )
                                    ? 'Crítica'
                                    : 'Alerta'}
                                </span>
                              </>
                            ) : (
                              <span className="table-secondary">
                                Sin alertas
                              </span>
                            )}
                          </td>
                          <td className="table-actions">
                            <div className="row-actions">
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => {
                                  setDetailsOpen(true);
                                  window.setTimeout(() => {
                                    document
                                      .getElementById(
                                        `risk-worker-${worker.id}`,
                                      )
                                      ?.scrollIntoView({
                                        behavior: 'smooth',
                                        block: 'center',
                                      });
                                  }, 60);
                                }}
                              >
                                Detalle
                              </button>
                              {canEdit && !worker.end_date && (
                                <>
                                  <button
                                    type="button"
                                    className="button button--ghost button--small"
                                    title="Registrar medición"
                                    aria-label={`Registrar medición a ${worker.employee_name}`}
                                    onClick={() => focusWorker(worker.id)}
                                  >
                                    Medición
                                  </button>
                                  <button
                                    type="button"
                                    className="button button--ghost button--small"
                                    title="Editar trabajador"
                                    aria-label={`Editar trabajador ${worker.employee_name}`}
                                    onClick={() =>
                                      openWorkerConfig(workerOption(worker))
                                    }
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    className="button button--ghost button--small"
                                    title="Cerrar exposición"
                                    aria-label={`Cerrar exposición de ${worker.employee_name}`}
                                    onClick={() => openCloseExposure(worker.id)}
                                  >
                                    Cerrar
                                  </button>
                                </>
                              )}
                              {canEdit && worker.end_date && (
                                <button
                                  type="button"
                                  className="button button--ghost button--small"
                                  title="Reabrir exposición"
                                  aria-label={`Reabrir exposición de ${worker.employee_name}`}
                                  onClick={() => reopenExposure(worker.id)}
                                >
                                  Reabrir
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
            </section>

            <div className="row-actions standard-risk-matrix__actions">
              <button
                type="button"
                className="button button--ghost button--small"
                aria-expanded={detailsOpen}
                aria-controls="standard-risk-details"
                onClick={() => setDetailsOpen((current) => !current)}
              >
                {detailsOpen
                  ? 'Ocultar detalle por trabajador'
                  : `Ver detalle por trabajador (${filteredWorkers.length})`}
              </button>
            </div>

            {detailsOpen && (
              <RecordViews
                id="standard-risk-details"
                title="Trabajadores de alto riesgo"
                grid="standard-risk-list"
                columns={['Trabajador', 'Mediciones', 'Alertas', 'Acciones']}
              >
                {(matrix) =>
                  filteredWorkers.map((worker) => {
                    const expired = worker.measurements.some((measurement) =>
                      isDateExpired(measurement.next_date),
                    );
                    const soon = worker.measurements.some(
                      (measurement) =>
                        !isDateExpired(measurement.next_date) &&
                        isDateSoon(measurement.next_date),
                    );
                    const dosimetry = dosimetryByEmployee.get(
                      worker.employee_id,
                    );
                    const workerAlerts = workerHygieneAlerts(worker);
                    const cellTrabajador = (
                      <div className="standard-risk-card__top">
                        <div>
                          <h4>
                            {worker.end_date ? (
                              <button
                                type="button"
                                className="link-button standard-risk-card__name"
                                onClick={() =>
                                  setExpandedWorkerId(
                                    expandedWorkerId === worker.id
                                      ? null
                                      : worker.id,
                                  )
                                }
                              >
                                {worker.employee_name}
                              </button>
                            ) : (
                              worker.employee_name
                            )}
                          </h4>
                          <p className="table-secondary">
                            {worker.document_number} ·{' '}
                            {worker.position_name || 'Sin cargo'} ·{' '}
                            {worker.area_name || 'Sin área'}
                          </p>
                          {worker.end_date && (
                            <p className="table-secondary">
                              Cerrada el {formatDate(worker.end_date)}
                              {worker.closure_reason
                                ? ` · ${worker.closure_reason}`
                                : ''}
                              {worker.closure_notes
                                ? ` · ${worker.closure_notes}`
                                : ''}
                              {' · '}
                              <button
                                type="button"
                                className="link-button"
                                onClick={() =>
                                  setExpandedWorkerId(
                                    expandedWorkerId === worker.id
                                      ? null
                                      : worker.id,
                                  )
                                }
                              >
                                {expandedWorkerId === worker.id
                                  ? 'Ocultar registro'
                                  : 'Ver registro'}
                              </button>
                            </p>
                          )}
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
                            {dosimetry ? (
                              dosimetry.result !== 'compliant' ? (
                                <span className="badge badge--self-non-compliant">
                                  Dosimetría en alerta
                                </span>
                              ) : null
                            ) : worker.critical_activity_code ===
                              'IONIZING_RADIATION' ? (
                              <span className="badge badge--self-non-compliant">
                                Sin dosimetría
                              </span>
                            ) : null}
                            {workerAlerts.length > 0 && (
                              <span
                                className={
                                  workerAlerts.some(
                                    (alert) => alert.severity === 'critical',
                                  )
                                    ? 'badge badge--self-non-compliant'
                                    : 'badge badge--self-partial'
                                }
                              >
                                Alerta higiene
                                {workerAlerts.some(
                                  (alert) => alert.severity === 'critical',
                                )
                                  ? ' crítica'
                                  : ''}
                              </span>
                            )}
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
                            <>
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() =>
                                  openWorkerConfig(workerOption(worker))
                                }
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => openCloseExposure(worker.id)}
                              >
                                Cerrar exposición
                              </button>
                            </>
                          )}
                          {worker.end_date && canEdit && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => reopenExposure(worker.id)}
                            >
                              Reabrir exposición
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
                                  if (file)
                                    void attachPensionEvidence(worker, file);
                                }}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    );
                    const cellMediciones = (!worker.end_date ||
                      expandedWorkerId === worker.id) && (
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
                            {worker.measurements.length === 0 && !dosimetry && (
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
                                  {measurement.concept
                                    ? ` · ${measurement.concept}`
                                    : ''}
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
                            {dosimetry && (
                              <tr>
                                <td>Dosimetría (Higiene)</td>
                                <td>{formatDate(dosimetry.measured_at)}</td>
                                <td>—</td>
                                <td>{dosimetry.provider || '—'}</td>
                                <td>
                                  <span
                                    className={
                                      dosimetry.result === 'compliant'
                                        ? 'badge badge--self-compliant'
                                        : 'badge badge--self-non-compliant'
                                    }
                                  >
                                    {dosimetry.dose_msv} mSv
                                  </span>{' '}
                                  Acumulado {dosimetry.annual_accumulated_msv}{' '}
                                  mSv ·{' '}
                                  {DOSIMETRY_RESULT_LABELS[dosimetry.result] ??
                                    dosimetry.result}
                                </td>
                                <td>
                                  {dosimetry.document_path ? (
                                    <OpenFileButton
                                      bucket="employee-documents"
                                      path={dosimetry.document_path}
                                      label="Abrir PDF"
                                    />
                                  ) : (
                                    '—'
                                  )}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    );
                    const cellAlertas = workerAlerts.length > 0 && (
                      <div className="standard-hygiene-alerts">
                        <h5>Alertas de higiene y registro mensual</h5>
                        <div className="table-wrap" tabIndex={0}>
                          <table className="data-table data-table--wide">
                            <thead>
                              <tr>
                                <th>Factor</th>
                                <th>Alerta</th>
                                <th>Registro mensual</th>
                                <th>Valor medido</th>
                                <th>Severidad</th>
                                <th>Estado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {workerAlerts.map((alert) => (
                                <tr key={alert.id}>
                                  <td>
                                    {FACTOR_LABELS[alert.factor] ??
                                      alert.factor}
                                  </td>
                                  <td>
                                    <strong>{alert.title}</strong>
                                    <div className="table-secondary">
                                      {alert.area_name ?? 'Sin área'} ·{' '}
                                      {alert.protocol}
                                    </div>
                                  </td>
                                  <td>{alertPeriodLabel(alert)}</td>
                                  <td>{alertValueLabel(alert)}</td>
                                  <td>
                                    <span
                                      className={
                                        alert.severity === 'critical'
                                          ? 'badge badge--self-non-compliant'
                                          : 'badge badge--self-partial'
                                      }
                                    >
                                      {SEVERITY_LABELS[alert.severity] ??
                                        alert.severity}
                                    </span>
                                  </td>
                                  <td>
                                    <span
                                      className={
                                        alert.status === 'open'
                                          ? 'badge badge--self-non-compliant'
                                          : alert.status === 'acknowledged'
                                            ? 'badge badge--self-partial'
                                            : 'badge badge--self-compliant'
                                      }
                                    >
                                      {ALERT_STATUS_LABELS[alert.status] ??
                                        alert.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                    const cellAcciones = canEdit && !worker.end_date && (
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
                            <div
                              className="row-actions"
                              style={{ justifyContent: 'flex-end' }}
                            >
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
                                disabled={
                                  saving || createEvidenceState.isLoading
                                }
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
                    );
                    return matrix ? (
                      <tr key={worker.id} id={`risk-worker-${worker.id}`}>
                        <td>{cellTrabajador}</td>
                        <td>{cellMediciones}</td>
                        <td>{cellAlertas}</td>
                        <td>{cellAcciones}</td>
                      </tr>
                    ) : (
                      <article
                        key={worker.id}
                        id={`risk-worker-${worker.id}`}
                        className={`standard-risk-card${worker.end_date ? ' standard-risk-card--closed' : ''}`}
                      >
                        {cellTrabajador}

                        {cellMediciones}

                        {cellAlertas}

                        {cellAcciones}
                      </article>
                    );
                  })
                }
              </RecordViews>
            )}
          </>
        )}

        <div className="standard-worker-search">
          <div className="form-section-heading">
            <h4>Agregar trabajador de alto riesgo</h4>
            <p>
              Busca por nombre o cédula. Solo se muestran coincidencias, no todo
              el directorio, para que funcione igual con 10 o con 500
              trabajadores.
            </p>
          </div>
          <label className="field">
            <span>Buscar trabajador</span>
            <input
              className="input"
              type="search"
              value={workerSearch}
              onChange={(event) => setWorkerSearch(event.target.value)}
              placeholder="Ej.: 10101004 o Camila"
              aria-label="Buscar trabajador por nombre o cédula"
            />
          </label>
          {workerSearchTerm.length === 1 && (
            <span className="table-secondary">
              Escribe al menos 2 caracteres para buscar.
            </span>
          )}
          {workerSearchTerm.length >= 2 && (
            <div className="standard-worker-candidates" aria-live="polite">
              {searchingEmployees && (
                <p className="table-secondary">Buscando trabajadores…</p>
              )}
              {!searchingEmployees && candidateEmployees.length === 0 && (
                <p className="table-secondary">
                  No se encontraron trabajadores activos con ese nombre o
                  cédula, o ya están marcados como alto riesgo.
                </p>
              )}
              {candidateEmployees.map((employee) => {
                const option = employeeOptionFromTenant(employee);
                return (
                  <article
                    key={employee.id}
                    className="standard-worker-candidate"
                  >
                    <div>
                      <strong>{option.full_name}</strong>
                      <span>
                        {option.document_number} ·{' '}
                        {option.position_name ?? 'Sin cargo'} ·{' '}
                        {option.area_name ?? 'Sin área'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      onClick={() => openWorkerConfig(option)}
                    >
                      Agregar
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {activeHygieneAlerts.length > 0 && (
          <div className="standard-hygiene-alerts">
            <h5>Alertas de higiene y registro mensual</h5>
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table data-table--wide">
                <thead>
                  <tr>
                    <th>Trabajador / área</th>
                    <th>Factor</th>
                    <th>Alerta</th>
                    <th>Registro mensual</th>
                    <th>Valor medido</th>
                    <th>Severidad</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {activeHygieneAlerts.map((alert) => (
                    <tr key={alert.id}>
                      <td>
                        <strong>
                          {alert.employee_name ??
                            alert.area_name ??
                            'Sin asignar'}
                        </strong>
                        <div className="table-secondary">
                          {alert.area_name ?? 'Sin área'}
                          {alert.site_name ? ` · ${alert.site_name}` : ''}
                        </div>
                      </td>
                      <td>{FACTOR_LABELS[alert.factor] ?? alert.factor}</td>
                      <td>
                        <strong>{alert.title}</strong>
                        <div className="table-secondary">{alert.protocol}</div>
                      </td>
                      <td>{alertPeriodLabel(alert)}</td>
                      <td>{alertValueLabel(alert)}</td>
                      <td>
                        <span
                          className={
                            alert.severity === 'critical'
                              ? 'badge badge--self-non-compliant'
                              : 'badge badge--self-partial'
                          }
                        >
                          {SEVERITY_LABELS[alert.severity] ?? alert.severity}
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            alert.status === 'open'
                              ? 'badge badge--self-non-compliant'
                              : alert.status === 'acknowledged'
                                ? 'badge badge--self-partial'
                                : 'badge badge--self-compliant'
                          }
                        >
                          {ALERT_STATUS_LABELS[alert.status] ?? alert.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
                data-standard-save="primary"
                onClick={() => void save('in_progress')}
              >
                {saving ? 'Guardando…' : 'Guardar avance'}
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={saving || formHook.saving}
                data-standard-save="complete"
                onClick={() => void save('complete')}
              >
                {saving ? 'Guardando…' : 'Guardar como completo'}
              </button>
            </div>
          )}
        </div>
      </section>

      <FullScreenView
        open={Boolean(configuring)}
        title="Configurar trabajador de alto riesgo"
        eyebrow={configuringEmployee?.full_name ?? 'Trabajador'}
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
                <strong>
                  {configuringEmployee.position_name ?? 'Sin cargo'}
                </strong>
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
      </FullScreenView>

      <FullScreenView
        open={showCandidatesModal}
        title="Seleccionar trabajadores de alto riesgo"
        eyebrow="Actividades con derecho a pensión especial"
        wide
        onClose={() => {
          setShowCandidatesModal(false);
          setSelectedCandidates(new Set());
        }}
      >
        <div className="standard-candidates-selection">
          {uniqueAreas.length > 0 && (
            <div className="standard-candidates-section">
              <h4>Áreas con actividades de alto riesgo</h4>
              <p className="table-secondary">
                Estas áreas tienen trabajadores en actividades con derecho a
                pensión especial: minería subterránea, altas temperaturas,
                radiaciones ionizantes, sustancias cancerígenas, control de
                tránsito aéreo, extinción de incendios, custodia penitenciaria.
              </p>
              <div className="standard-areas-list">
                {uniqueAreas.map((candidate) => (
                  <article
                    key={`area-${candidate.area_name}`}
                    className="standard-area-card"
                  >
                    <div>
                      <strong>{candidate.area_name}</strong>
                      <span className="table-secondary">
                        {candidate.hazard_name}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {risk5Candidates.length > 0 && (
            <div className="standard-candidates-section">
              <h4>Trabajadores con Riesgo V disponibles</h4>
              <p className="table-secondary">
                Selecciona los trabajadores que deben ser marcados para pensión
                especial.
              </p>
              <div className="standard-risk5-list">
                {risk5Candidates.map((candidate) => {
                  const candidateId = `${candidate.employee_id}|${candidate.critical_activity_code}`;
                  const isSelected = selectedCandidates.has(candidateId);
                  return (
                    <label key={candidateId} className="standard-risk5-item">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCandidateSelection(candidateId)}
                      />
                      <div>
                        <strong>{candidate.employee_name}</strong>
                        <span className="table-secondary">
                          {candidate.document_number} ·{' '}
                          {candidate.position_name ?? 'Sin cargo'} ·{' '}
                          {candidate.area_name ?? 'Sin área'}
                        </span>
                        <div className="row-actions">
                          <span className="badge badge--sst">
                            Riesgo {candidate.risk_level}
                          </span>
                          <span className="table-secondary">
                            {candidate.critical_activity_name}
                          </span>
                        </div>
                        <span
                          className="table-secondary"
                          style={{ fontSize: '0.85em' }}
                        >
                          Riesgo ARL: {candidate.hazard_name}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {risk5Candidates.length === 0 && (
            <div className="empty-state empty-state--compact">
              <p>No hay trabajadores de alto riesgo nuevos para agregar.</p>
            </div>
          )}

          <div className="standard-form-footer">
            <span className="table-secondary">
              {selectedCandidates.size} trabajador(es) seleccionado(s)
            </span>
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setShowCandidatesModal(false);
                  setSelectedCandidates(new Set());
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={selectedCandidates.size === 0 || saving}
                onClick={() => addSelectedCandidates()}
              >
                {saving
                  ? 'Agregando…'
                  : `Agregar ${selectedCandidates.size} trabajador(es)`}
              </button>
            </div>
          </div>
        </div>
      </FullScreenView>

      <FullScreenView
        open={Boolean(closing)}
        title="Cerrar exposición del trabajador"
        onClose={() => setClosing(null)}
      >
        {closing && (
          <form
            className="form-section"
            onSubmit={(event) => {
              event.preventDefault();
              confirmCloseExposure();
            }}
          >
            <p className="table-secondary">
              Trabajador:{' '}
              <strong>
                {workers.find((worker) => worker.id === closing.workerId)
                  ?.employee_name ?? 'Sin nombre'}
              </strong>
            </p>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Motivo del cierre *</span>
                <select
                  className="input select"
                  value={closing.reason}
                  onChange={(event) =>
                    setClosing({ ...closing, reason: event.target.value })
                  }
                >
                  <option value="Renuncia">Renuncia</option>
                  <option value="Cambio de área">Cambio de área</option>
                  <option value="Cambio de cargo">Cambio de cargo</option>
                  <option value="Terminación de contrato">
                    Terminación de contrato
                  </option>
                  <option value="Otra causa">Otra causa</option>
                </select>
              </label>
              <label className="field">
                <span>Fecha de cierre *</span>
                <input
                  className="input"
                  type="date"
                  value={closing.date}
                  onChange={(event) =>
                    setClosing({ ...closing, date: event.target.value })
                  }
                  required
                />
              </label>
            </div>
            <label className="field">
              <span>Observaciones</span>
              <textarea
                className="input"
                rows={3}
                value={closing.notes}
                onChange={(event) =>
                  setClosing({ ...closing, notes: event.target.value })
                }
                placeholder="Ej.: renuncia voluntaria, traslado a otra área o terminación del contrato."
              />
            </label>
            <div className="form-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setClosing(null)}
              >
                Cancelar
              </button>
              <button type="submit" className="button button--primary">
                Confirmar cierre
              </button>
            </div>
          </form>
        )}
      </FullScreenView>
    </>
  );
}
