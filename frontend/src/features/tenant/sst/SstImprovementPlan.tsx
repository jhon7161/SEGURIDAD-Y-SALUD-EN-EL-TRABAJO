import { timeline } from './GtcEvaluation';
import { AtelCorrections, type CorrectionOrigin } from './AtelCorrections';
import { useAppSelector } from '../../../app/hooks';
import { inspectionPlanUrl } from './InspectionPlan';
import { confirmAction } from '../../../lib/confirm';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateSstManagementRecordMutation,
  useDeleteSstManagementRecordMutation,
  useGetTenantUsersQuery,
  useGetRiskMatrixQuery,
  useGetSstAuditsQuery,
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
  type SstManagementRecordStatus,
  type SstMatrixRow,
} from '../../api/tenantApi';
import { SstImprovementPlanReports } from './SstImprovementPlanReports';
import type { StandardComponentProps } from './standardComponentTypes';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

type ImprovementStandard = '7.1.1' | '7.1.2' | '7.1.3' | '7.1.4';

const STANDARD_LABELS: Record<ImprovementStandard, string> = {
  '7.1.1': '7.1.1 · Acciones preventivas y correctivas',
  '7.1.2': '7.1.2 · Revisión de la alta dirección',
  '7.1.3': '7.1.3 · Investigaciones AT/EL',
  '7.1.4': '7.1.4 · Plan de mejoramiento',
};

const STATUS_LABELS: Record<string, string> = {
  planned: 'Abierta',
  in_progress: 'En ejecución',
  completed: 'Cerrada',
  verified: 'Verificada',
  cancelled: 'Cancelada',
};

const STATUS_CLASSES: Record<string, string> = {
  Abierta: 'badge--self-pending',
  'En ejecución': 'badge--self-partial',
  Cerrada: 'badge--self-compliant',
  Verificada: 'badge--self-compliant',
  Cancelada: 'badge--self-na',
};

type StatusKey = 'open' | 'in_progress' | 'closed' | 'cancelled';

interface PlanAction {
  id: string;
  recordId: string | null;
  title: string;
  description: string;
  standards: string[];
  source: string;
  responsible: string;
  startDate: string | null;
  dueDate: string | null;
  status: string;
  statusKey: StatusKey;
  progress: number;
  effectiveness: string;
  followUp: string;
  resources: string;
  evidencePath: string | null;
  evidenceName: string | null;
  readOnly: boolean;
  originLink: string | null;
  eventId?: string;
  riskLink?: string;
  riskLabel?: string;
}

interface ActionDraft {
  title: string;
  description: string;
  source: string;
  responsible: string;
  startDate: string;
  dueDate: string;
  status: SstManagementRecordStatus;
  progress: string;
  effectiveness: string;
  followUp: string;
  resources: string;
  standards: string[];
  evidence: File | null;
  evidencePath: string | null;
  evidenceName: string | null;
}

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function addDaysLocal(dateValue: string, days: number): string {
  const [year, month, day] = dateValue.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function metaText(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string {
  const value = metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function managementStatusKey(status: string): StatusKey {
  if (status === 'completed' || status === 'verified') return 'closed';
  if (status === 'cancelled') return 'cancelled';
  if (status === 'in_progress') return 'in_progress';
  return 'open';
}

function legacyStatusKey(status: string): StatusKey {
  const normalized = status.toLowerCase();
  if (normalized.includes('cerrad') || normalized.includes('verific')) {
    return 'closed';
  }
  if (normalized.includes('cancel')) return 'cancelled';
  if (normalized.includes('ejecuci')) return 'in_progress';
  return 'open';
}

function progressFromStatus(
  status: SstManagementRecordStatus,
  progress: number,
): number {
  if (status === 'completed' || status === 'verified') return 100;
  return progress;
}

function sourceLabel(source: string): string {
  if (source === 'atel_follow_up') return 'Investigación AT/EL';
  if (source === 'execution_review') return 'Reevaluación de eficacia';
  if (source === 'job_relocation') return 'Reubicación laboral';
  if (source === 'environmental_measurement') return 'Medición ambiental';
  if (source === 'area_inspection') return 'Inspección de área';
  if (source === 'committee_meeting') return 'Reunión de comité';
  if (source === 'emergency_drill') return 'Simulacro de emergencia';
  if (source === 'equipment_inspection') return 'Inspección de equipos';
  if (source === 'equipment_maintenance') return 'Mantenimiento de equipos';
  if (source === 'improvement_plan') return 'Plan de mejoramiento';
  if (source === 'self_assessment') return 'Autoevaluación 0312';
  if (source === 'audit_ministry')
    return 'Recomendación del Ministerio del Trabajo';
  return source || 'Plan de mejoramiento';
}

function improvementStandards(record: SstManagementRecord): string[] {
  const standards = record.standard_codes.filter(Boolean);
  return standards.length > 0 ? standards : ['7.1.1', '7.1.4'];
}

function recordToAction(record: SstManagementRecord): PlanAction {
  const assessment = metaText(record.metadata, 'risk_assessment_id');
  const control = metaText(record.metadata, 'risk_control_id');
  const year = String(record.metadata?.risk_year ?? record.start_date?.slice(0, 4) ?? '');
  const eventId = record.metadata?.source === 'atel_follow_up' ? metaText(record.metadata,'atel_event_id') : '';
  const riskLink = assessment && (control || eventId) && /^20[0-9]{2}$/.test(year)
    ? '/app/sst/riesgos?' + new URLSearchParams({
        seccion: 'gtc45', year, anteriores: '1', revisionRiesgo: assessment,
        ...(eventId ? {investigacionAtel:eventId} : {controlMejora:control}),
      })
    : undefined;
  const status = STATUS_LABELS[record.status] ?? 'Abierta';
  return {
    id: `record-${record.id}`,
    riskLink, eventId,
    riskLabel: [metaText(record.metadata, 'hazard_name'), metaText(record.metadata, 'control_description'),
      eventId && metaText(record.metadata,'risk_task'),
      eventId && (record.metadata.baseline_revision ? 'NR al abrir ' + String(record.metadata.baseline_nr ?? '—') : 'Sin valoración inicial al abrir'),
      eventId && (record.metadata.residual_revision ? 'Residual al cierre · rev. ' + String(record.metadata.residual_revision) + ' · NR ' + String(record.metadata.residual_nr ?? '—') + ' · ' + String(record.metadata.residual_level ?? '') : 'Reevaluación pendiente de verificar'),
    ].filter(Boolean).join(' · '),
    recordId: record.id,
    title: record.title,
    description: record.description ?? '',
    standards: improvementStandards(record),
    source: sourceLabel(metaText(record.metadata, 'source')),
    responsible:
      record.employee_name ??
      record.user_name ??
      metaText(record.metadata, 'responsible') ??
      'Responsable SST',
    startDate: record.start_date,
    dueDate: record.due_date,
    status,
    statusKey: managementStatusKey(record.status),
    progress: record.progress,
    effectiveness: metaText(record.metadata, 'effectiveness') || 'Pendiente',
    followUp: metaText(record.metadata, 'follow_up'),
    resources: metaText(record.metadata, 'resources'),
    evidencePath: record.evidence_path,
    evidenceName: record.evidence_name,
    readOnly: false,
    originLink: eventId ? '/app/sst/eventos?eventoAtel=' + encodeURIComponent(eventId) :
      metaText(record.metadata, 'source') === 'equipment_inspection'
        ? '/app/sst?seccion=estandares&estandar=4.2.4&tab=registro'
        : metaText(record.metadata, 'source') === 'equipment_maintenance'
          ? '/app/sst?seccion=estandares&estandar=4.2.5&tab=registro'
          : null,
  };
}

function legacyToAction(
  row: SstMatrixRow,
  standardCode: string,
): PlanAction {
  const text = (key: string) => {
    const value = row.cells[key];
    return value === null || value === undefined ? '' : String(value);
  };
  const status = text('status') || 'Abierta';
  return {
    id: `legacy-${row.id}`,
    recordId: null,
    title: text('action') || 'Acción de la matriz anterior',
    description: text('cause'),
    standards: [standardCode],
    source: text('source') || 'Matriz anterior',
    responsible: text('responsible') || 'Responsable SST',
    startDate: text('start_date') || text('event_date') || null,
    dueDate: text('due_date') || null,
    status,
    statusKey: legacyStatusKey(status),
    progress:
      status.toLowerCase().includes('cerrad') ||
      status.toLowerCase().includes('verific')
        ? 100
        : status.toLowerCase().includes('ejecuci')
          ? 50
          : 0,
    effectiveness: text('effectiveness') || 'Pendiente',
    followUp: '',
    resources: text('resources') || text('recursos'),
    evidencePath: row.attachment?.path ?? null,
    evidenceName: row.attachment?.name ?? (text('evidence') || null),
    readOnly: true,
    originLink: null,
  };
}

function emptyDraft(standardCode: ImprovementStandard): ActionDraft {
  return {
    title: '',
    description: '',
    source: sourceLabel(
      standardCode === '7.1.3'
        ? 'Investigación AT/EL'
        : standardCode === '7.1.2'
          ? 'Revisión de la alta dirección'
          : 'improvement_plan',
    ),
    responsible: '',
    startDate: todayLocal(),
    dueDate: '',
    status: 'planned',
    progress: '0',
    effectiveness: 'Pendiente',
    followUp: '',
    resources: '',
    standards:
      standardCode === '7.1.4'
        ? ['7.1.4']
        : [standardCode, '7.1.4'],
    evidence: null,
    evidencePath: null,
    evidenceName: null,
  };
}

function actionToDraft(action: PlanAction): ActionDraft {
  return {
    title: action.title,
    description: action.description,
    source: action.source,
    responsible: action.responsible,
    startDate: action.startDate ?? todayLocal(),
    dueDate: action.dueDate ?? '',
    status:
      action.statusKey === 'closed'
        ? action.status === 'Verificada'
          ? 'verified'
          : 'completed'
        : action.statusKey === 'cancelled'
          ? 'cancelled'
          : action.statusKey === 'in_progress'
            ? 'in_progress'
            : 'planned',
    progress: String(action.progress),
    effectiveness: action.effectiveness,
    followUp: action.followUp,
    resources: action.resources,
    standards: action.standards,
    evidence: null,
    evidencePath: action.evidencePath,
    evidenceName: action.evidenceName,
  };
}

export function SstImprovementPlan({
  workspace,
  canManage,
  onChanged,
  standardCode,
}: StandardComponentProps & { standardCode: ImprovementStandard }) {
  const { currentData: improvementsData, isLoading: loadingImprovements, isError: improvementsError } =
    useGetSstManagementRecordsQuery({ record_type: 'mejora', year: workspace.year });
  const { data: atelData, isLoading: loadingAtel, isError: atelError } =
    useGetSstManagementRecordsQuery({ record_type: 'atel' });
  const { data: assessmentData } = useGetSstSelfAssessmentQuery({
    year: workspace.year,
  });
  const { data: auditsData } = useGetSstAuditsQuery({ year: workspace.year });
  const [createRecord, { isLoading: creating }] =
    useCreateSstManagementRecordMutation();
  const [updateRecord, { isLoading: updating }] =
    useUpdateSstManagementRecordMutation();
  const [deleteRecord] = useDeleteSstManagementRecordMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const [creatingGaps, setCreatingGaps] = useState(false);
  const [creatingAuditActions, setCreatingAuditActions] = useState(false);

  const [standardFilter, setStandardFilter] = useState<
    'all' | ImprovementStandard
  >(standardCode);
  const [statusFilter, setStatusFilter] = useState<
    'all' | StatusKey | 'overdue'
  >('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [assignment,setAssignment]=useState<string|undefined>();
  const canAssign=useAppSelector(s=>s.auth.context?.permissions.includes('membership.read'));
  const users=useGetTenantUsersQuery(undefined,{skip:!modalOpen||!canAssign});
  const recipients=(users.currentData?.items??[]).filter(u=>u.user_id&&u.status==='active');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ActionDraft>(() => emptyDraft(standardCode));
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [legacyImported, setLegacyImported] = useState(false);
  const canEdit = canManage && workspace.can_edit;

  const [approvedRevision, setApprovedRevision] = useState<number | null>(null);
  const [origin, setOrigin] = useState<CorrectionOrigin | null>(null);
  const improvementActions = useMemo(
    () => (improvementsData?.items ?? [])
      .filter(item => item.metadata?.source !== 'atel_follow_up' || Number(item.metadata.year) === workspace.year)
      .map(recordToAction),
    [improvementsData?.items, workspace.year],
  );
  const legacyRows = useMemo(() => {
    const stored = workspace.record?.payload?.matrix_rows;
    return Array.isArray(stored) ? (stored as SstMatrixRow[]) : [];
  }, [workspace.record?.payload]);
  const legacyActions = useMemo(
    () =>
      legacyImported
        ? []
        : legacyRows.map((row) => legacyToAction(row, standardCode)),
    [legacyImported, legacyRows, standardCode],
  );
  const actions = useMemo(
    () =>
      [...improvementActions, ...legacyActions].sort((a, b) =>
        (b.dueDate ?? b.startDate ?? '').localeCompare(
          a.dueDate ?? a.startDate ?? '',
        ),
      ),
    [improvementActions, legacyActions],
  );

  const gapCandidates = useMemo(() => {
    const covered = new Set<string>();
    for (const action of actions) {
      if (action.statusKey === 'cancelled') continue;
      for (const code of action.standards) covered.add(code);
    }
    return (assessmentData?.items ?? []).filter(
      (item) =>
        (item.status === 'non_compliant' || item.status === 'partial') &&
        !covered.has(item.code),
    );
  }, [actions, assessmentData?.items]);

  const auditCandidates = useMemo(() => {
    const covered = new Set(
      (improvementsData?.items ?? [])
        .map((record) => metaText(record.metadata, 'audit_id'))
        .filter(Boolean),
    );
    return (auditsData?.items ?? []).filter(
      (audit) => audit.status === 'issued' && !covered.has(audit.id),
    );
  }, [auditsData?.items, improvementsData?.items]);

  const [params, setParams] = useSearchParams();
  const investigation = params.get('investigacionAtel');
  const focused = params.get('accionTablero') || params.get('accionEficacia') || params.get('accionReubicacion') || params.get('accionMedicion') || params.get('accionInspeccion') || params.get('accionComite') || params.get('accionSimulacro') || params.get('accionEquipo');
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (investigation) return actions.filter(action => action.eventId === investigation);
    if (focused) return actions.filter(action => action.recordId === focused);
    return actions.filter((action) => {
      if (
        standardFilter !== 'all' &&
        !action.standards.includes(standardFilter)
      ) {
        return false;
      }
      if (statusFilter === 'overdue') {
        if (
          !action.dueDate ||
          action.dueDate >= todayLocal() ||
          action.statusKey === 'closed' ||
          action.statusKey === 'cancelled'
        ) {
          return false;
        }
      } else if (
        statusFilter !== 'all' &&
        action.statusKey !== statusFilter
      ) {
        return false;
      }
      if (!term) return true;
      return `${action.title} ${action.description} ${action.source} ${action.responsible} ${action.resources}`
        .toLowerCase()
        .includes(term);
    });
  }, [actions, search, standardFilter, statusFilter, focused, investigation]);

  const summary = useMemo(() => {
    const open = filtered.filter((action) => action.statusKey === 'open').length;
    const inProgress = filtered.filter(
      (action) => action.statusKey === 'in_progress',
    ).length;
    const closed = filtered.filter(
      (action) => action.statusKey === 'closed',
    ).length;
    const overdue = filtered.filter(
      (action) =>
        action.dueDate &&
        action.dueDate < todayLocal() &&
        action.statusKey !== 'closed' &&
        action.statusKey !== 'cancelled',
    ).length;
    const effective = filtered.filter(
      (action) => action.effectiveness === 'Eficaz',
    ).length;
    return { total: filtered.length, open, inProgress, closed, overdue, effective };
  }, [filtered]);

  function startCorrection(link: CorrectionOrigin) {
    openCreate();
    setOrigin(link);
    setDraft({
      ...emptyDraft('7.1.3'),
      title: link.proposal.slice(0,240),
      description: link.proposal.length > 240 ? link.proposal.slice(0,5000) : '',
      startDate: todayLocal().startsWith(link.year + '-') && todayLocal() >= link.date ? todayLocal() : '',
    });
  }

  function openCreate() {
    setOrigin(null);
    setApprovedRevision(null);
    setAssignment(undefined);
    setEditingId(null);
    setDraft(emptyDraft(standardCode));
    setNotice(null);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(action: PlanAction) {
    setOrigin(null);
    setApprovedRevision(null);
    if (action.readOnly || !action.recordId) return;
    setAssignment(undefined);
    setEditingId(action.recordId);
    setDraft(actionToDraft(action));
    setNotice(null);
    setError(null);
    setModalOpen(true);
  }

  const original = improvementsData?.items.find(item => item.id === editingId);
  const recipient=assignment??original?.responsible_user_id??'';
  const linkedControl = metaText(original?.metadata, 'risk_control_id');

  const fromAtel = !!origin || original?.metadata?.source === 'atel_follow_up';
  const closingAtel = fromAtel && ['completed','verified'].includes(draft.status);
  const assessmentId = metaText(original?.metadata, 'risk_assessment_id');
  const matrix = useGetRiskMatrixQuery({assessment_id: assessmentId}, {
    skip: !modalOpen || !closingAtel || !assessmentId,
    refetchOnMountOrArgChange: true,
  });
  const selectedRisk = matrix.currentData?.assessments.find(r => r.id === assessmentId);
  const latest = selectedRisk && timeline(selectedRisk).find(e => e.year === workspace.year);
  const residual = latest && latest.revision > Math.max(1,Number(original?.metadata?.baseline_revision)) &&
    latest.controls?.length && !matrix.isError && !matrix.isFetching ? latest : null;
  const fromCommittee = metaText(original?.metadata, 'source') === 'committee_meeting';
  const fromMove = metaText(original?.metadata, 'source') === 'job_relocation';
  const fromReview = metaText(original?.metadata, 'source') === 'execution_review';
  const fromMeasurement = metaText(original?.metadata, 'source') === 'environmental_measurement';
  const inspectionOrDrill = ['equipment_inspection', 'emergency_drill'].includes(metaText(original?.metadata, 'source'));
  async function saveAction() {
    setError(null);
    setNotice(null);
    if (!canEdit || (fromAtel && (origin?.year ?? original?.metadata?.year) !== workspace.year)) {
      setError('Revisa la vigencia y los permisos de edición.');
      return;
    }
    if (origin && (draft.startDate < origin.date || !draft.startDate.startsWith(workspace.year + '-'))) {
      setError('Indica un inicio en la vigencia, a partir de la fecha del evento.');
      return;
    }
    if (closingAtel && (!residual || approvedRevision !== residual.revision)) {
      setError('Confirma la revisión residual de la acción antes del cierre.');
      return;
    }
    if (fromAtel && !closingAtel && draft.status !== 'cancelled' && draft.effectiveness === 'Eficaz') {
      setError('Confirma la eficacia al cerrar la acción con la reevaluación residual.');
      return;
    }
    if (editingId && !original) {
      setError('La acción ya no está disponible. Actualiza el plan.');
      return;
    }
    if ((linkedControl || fromMove || fromMeasurement || inspectionOrDrill || fromCommittee) && draft.status === 'verified' && draft.effectiveness !== 'Eficaz') {
      setError('Para verificar el cierre, confirma la eficacia. Si el control falló, continúa el seguimiento.');
      return;
    }
    if ((linkedControl || fromMove || fromMeasurement || inspectionOrDrill || fromCommittee) && draft.effectiveness !== 'Pendiente' && !draft.followUp.trim()) {
      setError('Describe cómo comprobaste la eficacia y qué resultado obtuviste.');
      return;
    }
    if ((fromMove || fromReview || fromAtel) && (!draft.responsible.trim() || !draft.dueDate || !draft.startDate || draft.dueDate < draft.startDate)) {
      setError('Indica el responsable y un plazo desde la fecha de inicio.');
      return;
    }
    if ((fromMove || fromReview || fromAtel) && ['completed','verified'].includes(draft.status) && (!draft.evidencePath && !draft.evidence || draft.effectiveness !== 'Eficaz' || !draft.followUp.trim())) {
      setError('Para cerrar el seguimiento, adjunta evidencia, documenta la revisión y confirma la eficacia.');
      return;
    }
    if (draft.title.trim().length < 3) {
      setError('Escribe una acción de al menos 3 caracteres.');
      return;
    }
    if (draft.standards.length === 0) {
      setError('Selecciona al menos un estándar de mejoramiento.');
      return;
    }
    try {
      let evidencePath = draft.evidencePath;
      let evidenceName = draft.evidenceName;
      if (draft.evidence) {
        evidencePath = await uploadPdf(draft.evidence);
        evidenceName = draft.evidence.name;
      }
      const status = draft.status;
      const body = {
        record_type: 'mejora' as const,
        ...(assignment!==undefined ? { responsible_user_id:assignment||null, responsible_employee_id:null } : {}),
        ...((inspectionOrDrill || fromMove || fromMeasurement) && original ? { site_id: original.site_id } : {}),
        standard_codes: draft.standards,
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        start_date: draft.startDate || null,
        due_date: draft.dueDate || null,
        status,
        progress: draft.progress
          ? progressFromStatus(status, Number(draft.progress))
          : 0,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        metadata: {
          ...original?.metadata,
          year: workspace.year,
          source: origin ? 'atel_follow_up' : metaText(original?.metadata, 'source') || 'improvement_plan',
          ...(origin ? { atel_event_id:origin.eventId, risk_assessment_id:origin.assessmentId, year:origin.year } : {}),
          ...(fromAtel ? {residual_revision:closingAtel ? approvedRevision : null} : {}),
          responsible: draft.responsible.trim(),
          source_label: draft.source.trim() || 'Plan de mejoramiento',
          effectiveness: draft.effectiveness,
          follow_up: draft.followUp.trim(),
          resources: draft.resources.trim(),
        },
      };
      if (editingId) {
        await updateRecord({ id: editingId, body }).unwrap();
        setNotice('Acción actualizada con su seguimiento.');
      } else {
        await createRecord(body).unwrap();
        setNotice('Acción creada y agregada al plan de mejoramiento.');
      }
      setModalOpen(false);
      onChanged();
    } catch (saveError) {
      setError(
        queryErrorMessage(saveError, 'No se pudo guardar la acción de mejora.'),
      );
    }
  }

  async function createGapActions() {
    if (!canEdit || gapCandidates.length === 0 || creatingGaps) return;
    setError(null);
    setNotice(null);
    setCreatingGaps(true);
    const today = todayLocal();
    const dueDate = addDaysLocal(today, 30);
    let created = 0;
    try {
      for (let start = 0; start < gapCandidates.length; start += 5) {
        const chunk = gapCandidates.slice(start, start + 5);
        await Promise.all(
          chunk.map(async (item) => {
            const statusLabel =
              item.status === 'partial' ? 'Parcial' : 'No cumple';
            const detail = [
              item.verification_criteria ?? '',
              item.notes ?? '',
            ]
              .filter(Boolean)
              .join(' ');
            await createRecord({
              record_type: 'mejora',
              standard_codes: Array.from(new Set([item.code, '7.1.4'])),
              title: `Cerrar brecha ${item.code} · ${item.title}`.slice(0, 240),
              description: `${statusLabel} en la autoevaluación ${workspace.year}. ${detail}`
                .trim()
                .slice(0, 5000),
              start_date: today,
              due_date: dueDate,
              status: 'planned',
              progress: 0,
              metadata: {
                year: workspace.year,
                source: 'self_assessment',
                source_label: 'Autoevaluación 0312',
                assessment_year: workspace.year,
                effectiveness: 'Pendiente',
                follow_up: '',
                resources: '',
              },
            }).unwrap();
          }),
        );
        created += chunk.length;
      }
      setNotice(
        `Se crearon ${created} acción(es) para las brechas de la autoevaluación.`,
      );
      onChanged();
    } catch (gapError) {
      setError(
        queryErrorMessage(
          gapError,
          'No se pudieron crear las acciones de las brechas.',
        ),
      );
    } finally {
      setCreatingGaps(false);
    }
  }

  async function createAuditPlanActions() {
    if (!canEdit || auditCandidates.length === 0 || creatingAuditActions) {
      return;
    }
    setError(null);
    setNotice(null);
    setCreatingAuditActions(true);
    const today = todayLocal();
    let created = 0;
    try {
      for (let start = 0; start < auditCandidates.length; start += 5) {
        const chunk = auditCandidates.slice(start, start + 5);
        await Promise.all(
          chunk.map(async (audit) => {
            const dueDate =
              audit.due_date && audit.due_date >= today
                ? audit.due_date
                : addDaysLocal(today, 30);
            await createRecord({
              record_type: 'mejora',
              standard_codes: Array.from(
                new Set([audit.standard_code, '7.1.4']),
              ),
              title:
                `Plan Ministerio ${audit.standard_code} · ${audit.audit_date}`.slice(
                  0,
                  240,
                ),
              description:
                `Hallazgos: ${audit.findings}\n\nRecomendación: ${audit.recommendation}`.slice(
                  0,
                  5000,
                ),
              start_date: today,
              due_date: dueDate,
              status: 'planned',
              progress: 0,
              metadata: {
                year: workspace.year,
                source: 'audit_ministry',
                source_label: 'Recomendación del Ministerio del Trabajo',
                audit_id: audit.id,
                source_standard_code: audit.standard_code,
                effectiveness: 'Pendiente',
                follow_up: '',
                resources: '',
              },
            }).unwrap();
          }),
        );
        created += chunk.length;
      }
      setNotice(
        `Se crearon ${created} acción(es) para las recomendaciones del Ministerio del Trabajo.`,
      );
      onChanged();
    } catch (auditError) {
      setError(
        queryErrorMessage(
          auditError,
          'No se pudieron convertir las recomendaciones del Ministerio.',
        ),
      );
    } finally {
      setCreatingAuditActions(false);
    }
  }

  async function importLegacy() {
    if (!canEdit || legacyRows.length === 0) return;
    setError(null);
    setNotice(null);
    try {
      for (const row of legacyRows) {
        const action = legacyToAction(row, standardCode);
        await createRecord({
          record_type: 'mejora',
          standard_codes: [standardCode, '7.1.4'],
          title: action.title,
          description: action.description || null,
          start_date: action.startDate,
          due_date: action.dueDate,
          status: action.statusKey === 'closed' ? 'completed' : 'planned',
          progress: action.progress,
          metadata: {
            year: workspace.year,
            source: 'improvement_plan',
            source_label: 'Importado de la matriz anterior',
            effectiveness: action.effectiveness,
            follow_up: action.followUp,
            resources: action.resources,
          },
        }).unwrap();
      }
      setLegacyImported(true);
      setNotice(
        `Se importaron ${legacyRows.length} registro(s) de la matriz anterior al plan de mejoramiento.`,
      );
      onChanged();
    } catch (importError) {
      setError(
        queryErrorMessage(
          importError,
          'No se pudieron importar los registros anteriores.',
        ),
      );
    }
  }

  async function removeAction(action: PlanAction) {
    if (!action.recordId || action.readOnly) return;
    if (!await confirmAction(`¿Eliminar la acción “${action.title}”?`)) return;
    try {
      await deleteRecord(action.recordId).unwrap();
      setNotice('Acción eliminada del plan.');
      onChanged();
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar la acción.'),
      );
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel improvement-plan"
        aria-labelledby="improvement-plan-title"
      >
        <div className="form-section-heading">
          <span className="module-chip">SST · Actuar</span>
          <h3 id="improvement-plan-title">
            {standardCode === '7.1.4'
              ? 'Plan de mejoramiento'
              : 'Acciones preventivas y correctivas'}
          </h3>
          <p>
            Un solo plan para todas las acciones del SG-SST. Al entrar a un
            estándar se filtra lo que se ha hecho para ese estándar; puedes
            cambiar el filtro para ver el plan completo. Incluye seguimiento,
            responsable, fechas, eficacia y evidencia.
          </p>
        </div>

        <Alert tone="info" title="Acciones preventivas y correctivas con seguimiento">
          Las acciones se toman de las investigaciones AT/EL, de las
          inspecciones y mantenimientos de equipos y de las acciones que crees
          en este plan. Revisa el responsable, la fecha de compromiso, el estado
          y verifica la eficacia del cierre.
        </Alert>

        {investigation && (
          <Alert tone="info">Acciones de la investigación seleccionada · {workspace.year}
            <button type="button" className="button button--ghost" onClick={() => {
              const next=new URLSearchParams(params);
              next.delete('investigacionAtel');
              setParams(next,{replace:true});
            }}>Ver todo el plan</button>
          </Alert>
        )}
        {focused && (
          <Alert tone="info">
            {loadingImprovements ? 'Consultando acción…' : filtered.length ? (params.has('accionTablero') ? 'Acción seleccionada desde Alertas y vencimientos.' : params.has('accionEficacia') ? 'Reevaluación seleccionada desde el plan anual.' : params.has('accionReubicacion') ? 'Seguimiento de reubicación seleccionado.' : params.has('accionMedicion') ? 'Acción seleccionada desde Mediciones ambientales.' : params.has('accionInspeccion') ? 'Acción seleccionada desde Inspecciones.' : params.has('accionComite') ? 'Compromiso seleccionado desde Comités.' : 'Acción seleccionada desde Emergencias.') : 'Acción no disponible para esta empresa o usuario.'}
            <button type="button" className="button button--secondary" onClick={() => {
              const next = new URLSearchParams(params);
              next.delete('accionEquipo');
              next.delete('accionSimulacro');
              next.delete('accionComite');
              next.delete('accionTablero');
              next.delete('accionEficacia');
              next.delete('accionReubicacion');
              next.delete('accionMedicion');
              next.delete('accionInspeccion');
              setParams(next, { replace: true });
            }}>Ver todo el plan</button>
          </Alert>
        )}
        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && !modalOpen && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            La autoevaluación está finalizada o no tienes el permiso sst.manage:
            el plan quedó en solo lectura.
          </Alert>
        )}

        <div className="improvement-plan__toolbar">
          <div className="row-actions">
            {canEdit && !investigation && (
              <button
                type="button"
                className="button button--primary"
                onClick={openCreate}
              >
                + Nueva acción
              </button>
            )}
            {canEdit &&
              standardCode === '7.1.4' &&
              gapCandidates.length > 0 && (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => void createGapActions()}
                  disabled={creatingGaps || creatingAuditActions}
                >
                  {creatingGaps
                    ? 'Creando acciones…'
                    : `Consolidar ${gapCandidates.length} brecha(s) de la autoevaluación`}
                </button>
              )}
            {canEdit &&
              standardCode === '7.1.4' &&
              auditCandidates.length > 0 && (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => void createAuditPlanActions()}
                  disabled={creatingGaps || creatingAuditActions}
                >
                  {creatingAuditActions
                    ? 'Creando plan…'
                    : `Convertir ${auditCandidates.length} recomendación(es) del Ministerio`}
                </button>
              )}
            {canEdit && legacyActions.length > 0 && (
              <button
                type="button"
                className="button button--ghost"
                onClick={() => void importLegacy()}
              >
                Importar {legacyActions.length} registro(s) de la matriz anterior
              </button>
            )}
          </div>
          <label className="field field--compact">
            <span>Filtrar por estándar</span>
            <select
              className="input"
              disabled={!!investigation || !!focused}
              value={standardFilter}
              onChange={(event) =>
                setStandardFilter(
                  event.target.value as 'all' | ImprovementStandard,
                )
              }
            >
              <option value={standardCode}>
                {STANDARD_LABELS[standardCode]}
              </option>
              <option value="all">Todos los estándares del plan</option>
              {(Object.keys(STANDARD_LABELS) as ImprovementStandard[])
                .filter((code) => code !== standardCode)
                .map((code) => (
                  <option key={code} value={code}>
                    {STANDARD_LABELS[code]}
                  </option>
                ))}
            </select>
          </label>
        </div>

        {!focused && (investigation || ['all','7.1.3','7.1.4'].includes(standardFilter)) && (
          atelError || improvementsError ? <Alert tone="error">No se pudieron consultar los eventos y las acciones.</Alert> :
          atelData && improvementsData && <AtelCorrections events={atelData.items} actions={improvementsData.items}
            year={workspace.year} eventId={investigation} canEdit={canEdit} start={startCorrection} />
        )}
        <div className="improvement-plan__summary">
          <div>
            <span className="stat-label">Acciones</span>
            <strong>{summary.total}</strong>
          </div>
          <div>
            <span className="stat-label">Abiertas</span>
            <strong>{summary.open}</strong>
          </div>
          <div>
            <span className="stat-label">En ejecución</span>
            <strong>{summary.inProgress}</strong>
          </div>
          <div>
            <span className="stat-label">Cerradas</span>
            <strong>{summary.closed}</strong>
          </div>
          <div>
            <span className="stat-label">Vencidas</span>
            <strong className={summary.overdue > 0 ? 'improvement-overdue' : undefined}>
              {summary.overdue}
            </strong>
          </div>
          <div>
            <span className="stat-label">Eficacia verificada</span>
            <strong>{summary.effective}</strong>
          </div>
        </div>

        <div className="improvement-plan__filters">
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              type="search"
              disabled={!!investigation || !!focused}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Acción, causa, responsable u origen"
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              disabled={!!investigation || !!focused}
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as 'all' | StatusKey | 'overdue',
                )
              }
            >
              <option value="all">Todos</option>
              <option value="open">Abiertas</option>
              <option value="in_progress">En ejecución</option>
              <option value="closed">Cerradas</option>
              <option value="cancelled">Canceladas</option>
              <option value="overdue">Vencidas</option>
            </select>
          </label>
        </div>

        {(loadingImprovements || loadingAtel) && (
          <p className="table-secondary">Cargando plan de mejoramiento…</p>
        )}
        {!loadingImprovements && !loadingAtel && filtered.length === 0 && (
          <Alert tone="info">
            {investigation ? 'Todavía no hay acciones guardadas para esta investigación en la vigencia seleccionada.' :
              'No hay acciones para el filtro seleccionado. Crea la primera acción o cambia el filtro de estándar.'}
          </Alert>
        )}
        {filtered.length > 0 && (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide improvement-plan__table">
              <thead>
                <tr>
                  <th>Acción y origen</th>
                  <th>Estándar</th>
                  <th>Responsable</th>
                  <th>Fechas</th>
                  <th>Estado</th>
                  <th>Eficacia y seguimiento</th>
                  <th>Evidencia</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((action) => {
                  const overdue =
                    action.dueDate &&
                    action.dueDate < todayLocal() &&
                    action.statusKey !== 'closed' &&
                    action.statusKey !== 'cancelled';
                  return (
                    <tr
                      key={action.id}
                      className={overdue ? 'improvement-plan__row--overdue' : undefined}
                    >
                      <td>
                        <strong>{action.title}</strong>
                        <div className="table-secondary">{action.source}</div>
                        {action.eventId && action.originLink && <Link to={action.originLink}>Ver investigación de origen</Link>}
                        {action.description && (
                          <div className="table-secondary">
                            {action.description}
                          </div>
                        )}
                        {action.resources && (
                          <div className="table-secondary">
                            <strong>Recursos:</strong> {action.resources}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="improvement-plan__standards">
                          {action.standards.map((code) => (
                            <span key={code} className="badge badge--sst">
                              {code}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>{action.responsible}</td>
                      <td>
                        <div>Inicio: {formatDateOnly(action.startDate)}</div>
                        <div className={overdue ? 'improvement-overdue' : 'table-secondary'}>
                          Compromiso: {formatDateOnly(action.dueDate)}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${STATUS_CLASSES[action.status] ?? 'badge--none'}`}>
                          {action.status}
                        </span>
                        <div className="table-secondary">
                          Avance {action.progress}%
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            action.effectiveness === 'Eficaz'
                              ? 'badge--self-compliant'
                              : action.effectiveness === 'No eficaz'
                                ? 'badge--self-non-compliant'
                                : 'badge--self-pending'
                          }`}
                        >
                          {action.effectiveness}
                        </span>
                        {action.source === 'Inspección de área' && action.recordId && canEdit &&
                          (action.statusKey === 'open' || action.statusKey === 'in_progress') && (
                          <div>
                            <Link to={inspectionPlanUrl(action.recordId, Math.max(workspace.year, Number((action.dueDate || action.startDate)?.slice(0, 4)) || workspace.year))}>
                              Programar corrección en el plan anual
                            </Link>
                          </div>
                        )}
                        {action.riskLink && (
                          <div className="table-secondary">
                            <div>{action.riskLabel}</div>
                            <Link to={action.riskLink}>Revisar riesgo en GTC 45</Link>
                          </div>
                        )}
                        {action.followUp && (
                          <div className="table-secondary">
                            {action.followUp}
                          </div>
                        )}
                      </td>
                      <td>
                        {action.evidencePath ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={action.evidencePath}
                            label="Ver evidencia"
                          />
                        ) : (
                          <span className="table-secondary">Sin archivo</span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {action.readOnly ? (
                            action.originLink ? (
                              <Link
                                to={action.originLink}
                                className="button button--ghost button--small"
                              >
                                Ver origen
                              </Link>
                            ) : (
                              <span className="table-secondary">
                                Histórico
                              </span>
                            )
                          ) : (
                            <>
                              <button
                                type="button"
                                className="button button--primary button--small"
                                disabled={!canEdit || (!!action.eventId && action.statusKey === 'cancelled')}
                                onClick={() => openEdit(action)}
                              >
                                Seguimiento
                              </button>
                              <button
                                type="button"
                                className="button button--danger button--small"
                                disabled={!canEdit}
                                onClick={() => void removeAction(action)}
                              >
                                Eliminar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="table-secondary">
          Las acciones de inspecciones y mantenimientos de equipos se crean
          automáticamente y aparecen en 7.1.1 y 7.1.4. Las acciones de
          investigaciones AT/EL se consultan en 7.1.3 y 7.1.4. El seguimiento se
          actualiza desde este mismo componente.
        </p>
      </section>

      {standardCode === '7.1.4' && (
        <SstImprovementPlanReports
          year={workspace.year}
          canEdit={canEdit}
          onChanged={onChanged}
        />
      )}

      <FullScreenView
        open={modalOpen}
        wide
        title={editingId ? 'Actualizar acción de mejora' : 'Nueva acción de mejora'}
        eyebrow="SST · Plan de mejoramiento"
        onClose={() => setModalOpen(false)}
      >
        {error && <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>}
        {fromAtel && <Alert tone="info">
          {origin?.label ?? metaText(original?.metadata,'hazard_name')} · Para cerrar, guarda una reevaluación residual en GTC 45 después de abrir la acción, documenta el resultado y adjunta evidencia. Evita datos clínicos o personales.
        </Alert>}
        {closingAtel && (
          <section className="panel" aria-label="Confirmación del riesgo residual">
            {matrix.isFetching ? <p>Consultando la GTC 45…</p> :
              residual ? <>
                <strong>Revisión {residual.revision} · NR {residual.nr ?? '—'} · {residual.level}</strong>
                <p>{residual.reason}</p>
                <ul>{residual.controls.map(control => <li key={control.id}>{control.description}</li>)}</ul>
                <label><input type="checkbox" checked={approvedRevision === residual.revision}
                  onChange={e => setApprovedRevision(e.target.checked ? residual.revision : null)} />
                  Confirmo que esta reevaluación corresponde a la acción correctiva.
                </label>
              </> : <p>{matrix.isError ? 'No se pudo consultar la matriz.' : 'Falta una reevaluación posterior a la apertura de la acción.'}</p>}
            <button type="button" className="button button--ghost button--small"
              disabled={matrix.isFetching || matrix.isUninitialized}
              onClick={() => void matrix.refetch()}>Actualizar valoración</button>
          </section>
        )}
        {fromReview && <Alert tone="info">Registra los ajustes, el resultado de la reevaluación y la evidencia. La valoración original se conserva.</Alert>}
        {fromMove && <Alert tone="info">Verifica los ajustes del puesto y adjunta evidencia sin datos médicos ni identificadores del trabajador.</Alert>}
        {fromCommittee && <Alert tone="info">Compromiso general de comité. Omite datos confidenciales del acta y de los casos en el seguimiento y los archivos.</Alert>}
        {inspectionOrDrill && (
          <Alert tone="info">
            {metaText(original?.metadata, 'equipment_name') || 'Simulacro'} · {metaText(original?.metadata, 'findings') || original?.description}
          </Alert>
        )}
        {linkedControl && (
          <Alert tone="info">
            {metaText(original?.metadata, 'control_description')} · {fromMeasurement ? 'Medición ambiental' : 'NR al inspeccionar'} {!fromMeasurement && String(original?.metadata?.annual_nr ?? 'sin valorar')}.
            Registra el resultado de la verificación. La reevaluación del riesgo se realiza en GTC 45.
          </Alert>
        )}
        <div className="form-grid form-grid--three">
          <label className="field improvement-plan__notes">
            <span>Acción de mejora</span>
            <input
              className="input"
              value={draft.title}
              onChange={(event) =>
                setDraft((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="Ej.: Señalizar piso húmedo y ajustar ruta de limpieza"
            />
          </label>
          <label className="field">
            <span>Origen</span>
            <input
              className="input"
              readOnly={fromAtel}
              value={draft.source}
              onChange={(event) =>
                setDraft((current) => ({ ...current, source: event.target.value }))
              }
              placeholder="Ej.: Inspección, auditoría, AT/EL"
            />
          </label>
          <label className="field">
            <span>Responsable</span>
            <input
              readOnly={!!recipient||!!original?.responsible_employee_id&&assignment===undefined}
              className="input"
              value={draft.responsible}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  responsible: event.target.value,
                }))
              }
              placeholder="Nombre o cargo responsable"
            />
          </label>
          {canAssign && <label className="field">
            <span>Cuenta responsable para avisos</span>
            <select className="input" aria-label="Cuenta responsable para avisos" value={recipient} disabled={users.isLoading || users.isError}
              onChange={e=>{
                const id=e.target.value;
                if (id === recipient) return;
                const user=recipients.find(u=>u.user_id===id);
                setAssignment(id);
                setDraft(d=>({...d,responsible:user?(user.full_name||user.email):''}));
              }}>
              <option value="">{original?.responsible_employee_id&&assignment===undefined?'Trabajador vinculado':'Solo nombre o cargo'}</option>
              {recipient&&!recipients.some(u=>u.user_id===recipient)&&<option value={recipient}>{original?.user_name||'Cuenta vinculada'}</option>}
              {recipients.map(u=><option key={u.user_id} value={u.user_id!}>{u.full_name} · {u.email}</option>)}
            </select>
            <small>{users.isError?'No se pudo cargar el directorio. Se conserva la asignación.':'Los avisos requieren fecha límite y acceso SST a la sede. Un nombre escrito no asigna una cuenta.'}</small>
          </label>}
          <label className="field">
            <span>Fecha de inicio</span>
            <input
              className="input"
              type="date"
              min={origin?.date}
              max={origin ? origin.year + '-12-31' : undefined}
              readOnly={fromMove || fromReview || (fromAtel && !origin)}
              value={draft.startDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  startDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Fecha de compromiso</span>
            <input
              className="input"
              type="date"
              min={fromAtel ? draft.startDate : undefined}
              value={draft.dueDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  dueDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={draft.status}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  status: event.target.value as SstManagementRecordStatus,
                }))
              }
            >
              <option value="planned">Abierta</option>
              <option value="in_progress">En ejecución</option>
              <option disabled={!!origin} value="completed">Cerrada</option>
              <option disabled={!!origin} value="verified">Verificada</option>
              <option disabled={!!origin} value="cancelled">Cancelada</option>
            </select>
          </label>
          <label className="field">
            <span>Avance (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              value={draft.progress}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  progress: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Eficacia</span>
            <select
              className="input"
              value={draft.effectiveness}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  effectiveness: event.target.value,
                }))
              }
            >
              <option value="Pendiente">Pendiente</option>
              <option value="Eficaz">Eficaz</option>
              <option value="No eficaz">No eficaz</option>
            </select>
          </label>
          <label className="field">
            <span>Evidencia (PDF)</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              aria-label="Evidencia de la acción de mejora"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  evidence: event.target.files?.[0] ?? null,
                }))
              }
            />
            {draft.evidenceName && !draft.evidence && (
              <span className="table-secondary">
                Actual: {draft.evidenceName}
              </span>
            )}
          </label>
          <label className="field improvement-plan__notes">
            <span>Descripción o causa</span>
            <textarea
              className="input"
              rows={2}
              value={draft.description}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </label>
          <label className="field improvement-plan__notes">
            <span>Recursos administrativos y financieros</span>
            <textarea
              className="input"
              rows={2}
              value={draft.resources}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  resources: event.target.value,
                }))
              }
              placeholder="Ej.: presupuesto aprobado, personal asignado, compras, capacitaciones y soportes."
            />
          </label>
          <label className="field improvement-plan__notes">
            <span>Seguimiento y verificación de eficacia</span>
            <textarea
              className="input"
              rows={2}
              value={draft.followUp}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  followUp: event.target.value,
                }))
              }
              placeholder="Fecha de verificación, resultados y acciones pendientes."
            />
          </label>
        </div>
        <fieldset className="improvement-plan__standards-fieldset">
          <legend>Estándares del plan de mejoramiento</legend>
          <div className="improvement-plan__standards-grid">
            {(Object.keys(STANDARD_LABELS) as ImprovementStandard[]).map(
              (code) => (
                <label key={code} className="checkbox-field">
                  <input
                    type="checkbox"
                    disabled={fromAtel && ['7.1.3','7.1.4'].includes(code)}
                    checked={draft.standards.includes(code)}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        standards: event.target.checked
                          ? [...current.standards, code]
                          : current.standards.filter(
                              (value) => value !== code,
                            ),
                      }))
                    }
                  />
                  <span>{STANDARD_LABELS[code]}</span>
                </label>
              ),
            )}
          </div>
        </fieldset>
        <div className="row-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button button--primary"
            data-standard-save="primary"
            disabled={creating || updating}
            onClick={() => void saveAction()}
          >
            {creating || updating
              ? 'Guardando…'
              : editingId
                ? 'Actualizar acción'
                : 'Guardar acción'}
          </button>
        </div>
      </FullScreenView>
    </>
  );
}
