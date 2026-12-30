import { atelPlanUrl } from './sst/eventIndex';
import { api as coverageApi, coverageGaps, TaskCoverage } from './sst/SurveillanceCoverage';
import { eventReview, type EventReview } from './sst/eventReview';
import { ControlEvidence, ControlProof } from './sst/ControlEvidence';
import { ControlAssignment } from './sst/ControlAssignment';
import { followUp, groupControls, openControl, priorities, weekEnd, type Priority } from './sst/followUp';
import './sst/followUp.css';
import { RiskTrace } from './sst/RiskTrace';
import type { AreaDraft } from './hygiene/areaData';
import { GtcEvaluation, timeline } from './sst/GtcEvaluation';
import { useGetAllRiskControlsQuery } from '../api/tenantApi';
import {
  OccupationPicker,
  type OccupationalDraft,
} from './sst/OccupationPicker';
import { CatalogReview } from './sst/CatalogReview';
import {
  sourceOf,
  isPending,
  type CatalogLink,
  type LinkedAssessment,
} from './sst/catalogLink';
import { MasterPicker } from './sst/MasterBoard';
import { hazardCode as sourceCode } from './sst/masterData';
import { CatalogPicker } from './sst/PreventionCatalog';
import { EventCounts, EventNote, useEventIndex } from './sst/EventCounts';
import { useMatrixFullscreen } from '../../components/MatrixFullscreen';
import {
  suggestions,
  inPeriod,
  years,
  readYear,
  currentYear,
} from './sst/prevention';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useCreateRiskAssessmentMutation,
  useCreateRiskControlMutation,
  useDeleteRiskAssessmentMutation,
  useGetAreasQuery,
  useGetPositionsQuery,
  useGetRiskControlsQuery,
  useGetSgsstCatalogItemsQuery,
  useGetRiskMatrixQuery,
  useGetTenantSitesQuery,
  useUpdateRiskAssessmentMutation,
  useUpdateRiskControlMutation,
  type GtcControlType,
  type SstRiskControl,
  type GtcRiskFactor,
  type GtcRiskLevel,
  type SstRiskAssessment,
  type SstRiskAssessmentInput,
} from '../api/tenantApi';

const FACTOR_LABELS: Record<GtcRiskFactor, string> = {
  biologico: 'Biológico',
  fisico: 'Físico',
  quimico: 'Químico',
  psicosocial: 'Psicosocial',
  biomecanico: 'Biomecánico',
  seguridad: 'Condiciones de seguridad',
  fenomenos_naturales: 'Fenómenos naturales',
};

const LEVEL_LABELS: Record<GtcRiskLevel, string> = {
  aceptable: 'Aceptable',
  tolerable: 'Tolerable',
  moderado: 'Moderado',
  importante: 'Importante',
  intolerable: 'Intolerable',
};

const CONTROL_LABELS: Record<GtcControlType, string> = {
  eliminacion: 'Eliminación',
  sustitucion: 'Sustitución',
  ingenieria: 'Ingeniería',
  administrativo: 'Administrativo',
  epp: 'EPP',
};

const CONTROL_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  en_ejecucion: 'En ejecución',
  implementado: 'Implementado · por verificar',
  verificado: 'Verificado',
  cerrado: 'Cerrado',
};

const CONTROL_ORDER: GtcControlType[] = [
  'eliminacion',
  'sustitucion',
  'ingenieria',
  'administrativo',
  'epp',
];

const ASSESSMENT_STATUS: Record<string, string> = {
  borrador: 'Borrador',
  activo: 'Activo',
  revisado: 'Revisado',
  cerrado: 'Cerrado',
};

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function emptyForm(): SstRiskAssessmentInput {
  return {
    site_id: '',
    area_id: '',
    position_id: '',
    hazard_id: '',
    process: '',
    task: '',
    exposure_route: '',
    workers_exposed: 1,
    probability: 3,
    consequence: 3,
    existing_controls: '',
    evaluation_date: todayLocal(),
    review_date: '',
    status: 'activo',
    notes: '',
  };
}

function controlsSummary(assessment: SstRiskAssessment): string {
  return `${assessment.control_count} control${assessment.control_count === 1 ? '' : 'es'}`;
}

export function TenantRisksPage({
  section = 'gtc45',
  embedded = false,
  initialDraft,
  clearDraft,
}: {
  section?: string;
  embedded?: boolean;
  initialDraft?: OccupationalDraft | AreaDraft;
  clearDraft?: () => void;
} = {}) {
  const fullscreen = useMatrixFullscreen();
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;

  const catalog = useGetSgsstCatalogItemsQuery('CAT-004', {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    pollingInterval: 90000,
  });
  const items = (catalog.currentData?.items ?? []).filter(
    (i) => i.tenant_id === context?.tenant_id,
  );
  const sources = new Map(
    items.flatMap((i) => [[i.id, i] as const, [i.item_code, i] as const]),
  );
  const origin =
    initialDraft && 'area_link' in initialDraft ? initialDraft : undefined;
  const [activity, setActivity] = useState(origin?.activity ?? '');
  const [filters, setFilters] = useState({
    search: '',
    factor: '',
    level: '',
    areaId: new URLSearchParams(window.location.search).get('area') ?? '',
    positionId: new URLSearchParams(window.location.search).get('cargo') ?? '',
  });
  const [expandedFilters, setExpandedFilters] = useState(false);
  const refinements = [
    filters.factor,
    filters.level,
    filters.areaId,
    filters.positionId,
  ].filter(Boolean).length;
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(filters.search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);
  const queryArgs = useMemo(
    () => ({
      search: term || undefined,
      factor: (filters.factor || undefined) as GtcRiskFactor | undefined,
      level: (filters.level || undefined) as GtcRiskLevel | undefined,
      area_id: filters.areaId || undefined,
      position_id: filters.positionId || undefined,
    }),
    [term, filters.factor, filters.level, filters.areaId, filters.positionId],
  );
  const { data, isLoading, isError } = useGetRiskMatrixQuery(queryArgs);
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();

  const [createRisk, { isLoading: creating }] =
    useCreateRiskAssessmentMutation();
  const [updateRisk] = useUpdateRiskAssessmentMutation();
  const [deleteRisk, { isLoading: deleting }] =
    useDeleteRiskAssessmentMutation();
  const [createControl, { isLoading: creatingControl }] =
    useCreateRiskControlMutation();
  const [updateControl, { isLoading: updatingControl }] =
    useUpdateRiskControlMutation();

  const [createOpen, setCreateOpen] = useState(!!initialDraft && canManage);
  function closeForm() {
    setCreateOpen(false);
    clearDraft?.();
  }
  const [picker, setPicker] = useState(false);
  const [pending, confirmChange] = useState<OccupationalDraft>();
  function applyOccupation(item: OccupationalDraft) {
    if (origin) {
      setFormError(
        'Conserva la tarea de la ficha del área o vuelve a elegirla desde el tablero.',
      );
      return;
    }
    setActivity('');
    setForm((f) => ({
      ...f,
      ...item,
      catalog_link: item.catalog_link,
      probability: 0,
      consequence: 0,
      workers_exposed: 0,
      existing_controls: '',
    }));
    setNeedle('');
    confirmChange(undefined);
    setPicker(false);
    setFormError(null);
  }
  const [form, setForm] = useState<
    SstRiskAssessmentInput & { catalog_link?: CatalogLink }
  >(() =>
    initialDraft && canManage
      ? {
          ...emptyForm(),
          evaluation_date: readYear(window.location.search) === currentYear ? todayLocal() : '',
          ...initialDraft,
          probability: 0,
          consequence: 0,
          workers_exposed: 0,
        }
      : emptyForm(),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const bound =
    !!origin ||
    !!(
      data?.assessments.find((r) => r.id === editingId) as
        { area_profile_id?: string } | undefined
    )?.area_profile_id;
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [traceId, setTraceId] = useState('');
  const traced = data?.assessments.find(row => row.id === traceId);
  const [detail, setDetail] = useState<SstRiskAssessment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SstRiskAssessment | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const controlsQuery = useGetRiskControlsQuery(detail?.id ?? '', {
    skip: !detail,
  });

  const levels = data?.levels ?? [];
  const hazards = data?.hazards ?? [];
  const [needle, setNeedle] = useState('');
  const [period, setPeriod] = useState(() =>
    new URLSearchParams(window.location.search).has('year')
      ? String(readYear(window.location.search))
      : '',
  );
  const events = useEventIndex(/^[0-9]{4}$/.test(period) ? period : '');
  const controlList = useGetAllRiskControlsQuery();
  const [riskParams, setRiskParams] = useSearchParams();
  const target = section === 'gtc45' ? riskParams.get('revisionRiesgo') : null;
  const [view, choose] = useState(target ? 'Residual' : 'Completa');
  const [inherit, carry] = useState(() => new URLSearchParams(window.location.search).get('anteriores') === '1');
  const year = /^\d{4}$/.test(period) ? Number(period) : currentYear;
  const catalogYear = !editingId && form.catalog_link && /^\d{4}$/.test(period) ? year : null;
  const mode =
    section === 'intervencion'
      ? 'Controles'
      : section === 'seguimiento'
        ? 'Seguimiento'
        : view;
  const today = todayLocal();
  const [priority, prioritize] = useState<Priority>('all');
  const grouped = useMemo(() => groupControls(controlList.currentData?.items ?? []), [controlList.currentData]);
  const canSeeCoverage = !!context?.permissions.includes('sst.medical.read') && !!context?.permissions.includes('sst.read');
  const coverage = coverageApi.useSurveillanceCoverageQuery(
    { tenant: context?.tenant_id ?? '', year },
    { skip: mode !== 'Seguimiento' || !canSeeCoverage || !context?.tenant_id, refetchOnMountOrArgChange: true },
  );
  const byTask = useMemo(() => new Map(coverage.currentData?.items.map(t => [t.id, t])), [coverage.currentData]);
  const tags = new Map<string, Set<Priority>>();
  const signals = new Map<string, EventReview>();
  const end = weekEnd(today);
  const scoped = (data?.assessments ?? []).filter((row) => {
    if (target && row.id !== target) return false;
    const track = timeline(row);
    const history = track.filter((x) => x.year === year);
    const linked = events.groups.get('risk:' + row.id)?.records.length;
    const due = (grouped.get(row.id) ?? []).filter(c =>
      !/^\d{4}$/.test(period) ||
      (Number(row.evaluation_date.slice(0, 4)) <= year &&
        (!c.due_date || Number(c.due_date.slice(0, 4)) <= year)));
    const review = !!(row.status !== 'cerrado' && row.review_date && row.review_date <= today && row.review_date.slice(0, 4) <= String(year));
    const taskCoverage = mode === 'Seguimiento' && canSeeCoverage && !coverage.isError ? byTask.get(row.id) : undefined;
    const carried = (mode === 'Seguimiento' || mode === 'Controles') &&
      Number(row.evaluation_date.slice(0,4)) <= year && (due.some(openControl) || review);
    if (
      !inPeriod(row, period) &&
      !(
        period === String(year) &&
        (linked || carried || taskCoverage || history.length ||
          (inherit &&
            row.status !== 'cerrado' &&
            Number(row.evaluation_date.slice(0, 4)) < year))
      )
    )
      return false;
    if (linked && !events.status) {
      const signal = eventReview(events.groups.get('risk:' + row.id)!.records, year, history[0]?.at);
      if (signal) signals.set(row.id, signal);
    }
    if (mode === 'Historial') return !!track.length;
    if (mode === 'Siniestralidad') return !!linked;
    if (mode === 'Seguimiento') {
      const flags = followUp(due, today, end, review, row.status !== 'cerrado' && !history.length && row.evaluation_date.slice(0,4) <= String(year), !!linked);
      if (signals.get(row.id)?.pending) flags.add('eventReview');
      if (taskCoverage && coverageGaps(taskCoverage).length) {
        flags.add('surveillance');
        flags.add('all');
      }
      if (!flags.size) return false;
      tags.set(row.id, flags);
    }
    return true;
  });
  const assessments = mode === 'Seguimiento'
    ? scoped.filter(row=>tags.get(row.id)?.has(priority))
    : scoped;
  const areas = areasData?.items ?? [];
  const positions = positionsData?.items ?? [];
  const sites = sitesData?.items ?? [];
  const selectedHazard = hazards.find((item) => item.id === form.hazard_id);
  const projectedScore = Number(form.probability) * Number(form.consequence);
  const projectedLevel = levels.find(
    (level) =>
      projectedScore >= level.min_score && projectedScore <= level.max_score,
  );

  const factorOptions = Array.from(
    new Set(hazards.map((hazard) => hazard.factor)),
  );

  function openCreate() {
    setActivity('');
    setPicker(false);
    confirmChange(undefined);
    setNeedle('');
    setForm({
      ...emptyForm(),
      area_id: filters.areaId,
      position_id: filters.positionId,
      site_id: areas.find((a) => a.id === filters.areaId)?.site_id ?? '',
      evaluation_date: year === currentYear ? todayLocal() : '',
      probability: 0,
      consequence: 0,
      workers_exposed: 0,
    });
    setEditingId(null);
    setFormError(null);
    setCreateOpen(true);
  }

  function openEdit(assessment: SstRiskAssessment) {
    setActivity('');
    setPicker(false);
    confirmChange(undefined);
    setNeedle('');
    setForm({
      site_id: assessment.site_id ?? '',
      area_id: assessment.area_id ?? '',
      position_id: assessment.position_id ?? '',
      hazard_id: assessment.hazard_id,
      process: assessment.process ?? '',
      task: assessment.task,
      exposure_route: assessment.exposure_route ?? '',
      workers_exposed: assessment.workers_exposed,
      probability: assessment.probability,
      consequence: assessment.consequence,
      existing_controls: assessment.existing_controls ?? '',
      evaluation_date: assessment.evaluation_date,
      review_date: assessment.review_date ?? '',
      status: assessment.status,
      notes: assessment.notes ?? '',
    });
    setEditingId(assessment.id);
    setFormError(null);
    setCreateOpen(true);
  }

  async function submitForm() {
    setFormError(null);
    if (!form.hazard_id || !form.task.trim()) {
      setFormError('Selecciona el peligro y describe la tarea evaluada.');
      return;
    }
    if (!form.area_id && !form.position_id) {
      setFormError('Asocia el riesgo a un área o a un cargo.');
      return;
    }
    if (
      !Number.isInteger(form.workers_exposed) ||
      Number(form.workers_exposed) < 1 ||
      [form.probability, form.consequence].some(
        (n) => !Number.isInteger(n) || n < 1 || n > 5,
      )
    ) {
      setFormError(
        'Completa el número de expuestos, la probabilidad y la consecuencia para el puesto real.',
      );
      return;
    }
    if (catalogYear && !form.evaluation_date?.startsWith(catalogYear + '-')) {
      setFormError('Registra la fecha real de evaluación en ' + catalogYear + '.');
      return;
    }
    if (
      form.catalog_link &&
      (!form.site_id || !form.area_id || !form.position_id || !activity.trim())
    ) {
      setFormError(
        'Completa sede, área, cargo y actividad para vincular la ficha.',
      );
      return;
    }
    if (
      origin &&
      !editingId &&
      (form.site_id !== origin.site_id ||
        form.area_id !== origin.area_id ||
        form.position_id !== origin.position_id ||
        form.process !== origin.process ||
        form.task !== origin.task ||
        activity !== origin.activity ||
        form.evaluation_date?.slice(0, 4) !== String(origin.profileYear))
    ) {
      setFormError(
        'La ficha exige conservar su ubicación, cargo, proceso, actividad, tarea y vigencia.',
      );
      return;
    }
    const finalNotes = [
      form.notes?.trim(),
      activity.trim() ? 'Actividad: ' + activity.trim() : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (finalNotes.length > 4000) {
      setFormError('Las notas no pueden superar 4000 caracteres.');
      return;
    }
    if (pending) {
      setFormError('Confirma o descarta la ficha pendiente antes de guardar.');
      return;
    }
    const payload: SstRiskAssessmentInput = {
      ...form,
      ...(origin && !editingId ? { area_link: origin.area_link } : {}),
      site_id: form.site_id || null,
      area_id: form.area_id || null,
      position_id: form.position_id || null,
      process: form.process?.trim() || null,
      exposure_route: form.exposure_route?.trim() || null,
      existing_controls: form.existing_controls?.trim() || null,
      review_date: form.review_date || null,
      notes: finalNotes || null,
      workers_exposed: Number(form.workers_exposed) || 1,
      probability: Number(form.probability),
      consequence: Number(form.consequence),
    };
    try {
      if (editingId) {
        await updateRisk({ id: editingId, body: payload }).unwrap();
        setSuccess('Evaluación de riesgo actualizada.');
      } else {
        await createRisk(payload).unwrap();
        setSuccess(
          'Peligro registrado y riesgo valorado en la escala interna.',
        );
      }
      if (
        period &&
        payload.evaluation_date &&
        !inPeriod(
          {
            evaluation_date: payload.evaluation_date,
            status: payload.status ?? 'activo',
          },
          period,
        )
      )
        setPeriod('');
      closeForm();
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo guardar la evaluación de riesgo.'),
      );
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setActionError(null);
    try {
      await deleteRisk(deleteTarget.id).unwrap();
      setSuccess('Evaluación de riesgo archivada.');
      setDeleteTarget(null);
    } catch (err) {
      setActionError(queryErrorMessage(err, 'No se pudo archivar el riesgo.'));
    }
  }

  async function changeControlStatus(control: SstRiskControl, status: string) {
    if (status === 'verificado' && !window.confirm('¿Confirmas que revisaste el control «' + control.description + '»? Se registrará la fecha de verificación.')) return;
    if (status === 'cerrado' && !control.verified_at && !window.confirm('Este control no tiene fecha de verificación. ¿Cerrar sin registrar verificación?')) return;
    if (control.verified_at && !['verificado','cerrado'].includes(status) && !window.confirm('Al reabrir el control se quitará la fecha de verificación actual. ¿Continuar?')) return;
    setActionError(null);
    setSuccess(null);
    try {
      const body = {status, expected_status: control.status, expected_evidence_path: control.evidence_path ?? null};
      await updateControl({
        id: control.id,
        body,
      }).unwrap();
      await controlsQuery.refetch();
      setSuccess(
        `Estado del control actualizado a ${status.replace('_', ' ')}.`,
      );
    } catch (err) {
      setActionError(
        queryErrorMessage(err, 'No se pudo actualizar el estado del control.'),
      );
    }
  }

  return (
    <section
      data-expanded={fullscreen.expanded}
      className={embedded ? 'risk-matrix-live' : 'panel panel--module'}
    >
      {embedded ? (
        <div className="risk-matrix-live__toolbar">
          <div>
            <strong>Matriz GTC 45 en vivo</strong>
            <span className="table-secondary">
              Los cambios se guardan en la misma matriz operativa de riesgos.
            </span>
          </div>
          <div className="row-actions">
            {fullscreen.button}
            <Link
              className="button button--ghost button--small"
              to={
                '/app/sst/riesgos?seccion=catalogo' +
                (/^[0-9]{4}$/.test(period) ? '&year=' + period : '')
              }
            >
              Tablero maestro
            </Link>
            {canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={openCreate}
              >
                Nuevo peligro
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="panel-header risk-heading">
          <div>
            <span className="module-chip">SST · GTC 45</span>
            <h2>
              Matriz de identificación de peligros y valoración de riesgos
            </h2>
            <p>
              Peligros por área y cargo, probabilidad, consecuencia, nivel de
              riesgo y controles en la jerarquía de la GTC 45.
            </p>
          </div>
          <div className="row-actions">
            {fullscreen.button}
            <Link
              className="button button--ghost button--small"
              to={
                '/app/sst/riesgos?seccion=catalogo' +
                (/^[0-9]{4}$/.test(period) ? '&year=' + period : '')
              }
            >
              Tablero maestro
            </Link>
            {canManage && (
              <>
                <Link
                  to="/app/sst/riesgos?seccion=matrices&source=risks"
                  className="button button--ghost button--small"
                >
                  Crear matriz flexible
                </Link>
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={openCreate}
                >
                  Nuevo peligro
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="form-section risk-filters">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Fecha de valoración</span>
            <select
              className="input"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="">Todas las vigencias</option>
              <option value="pending">Sin cerrar antes de {currentYear}</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              placeholder="Peligro, tarea o proceso"
              value={filters.search}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, search: event.target.value }))
              }
            />
          </label>
          <button
            type="button"
            className="button button--ghost"
            aria-expanded={expandedFilters}
            onClick={() => setExpandedFilters((value) => !value)}
          >
            {expandedFilters ? 'Menos filtros' : 'Más filtros'}
            {refinements ? ' (' + refinements + ')' : ''}
          </button>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <span>&nbsp;</span>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                setPeriod('');
                prioritize('all');
                setFilters({
                  search: '',
                  factor: '',
                  level: '',
                  areaId: '',
                  positionId: '',
                });
              }}
            >
              Limpiar filtros
            </button>
          </div>
        </div>
        {expandedFilters && (
          <div className="form-grid risk-refinements">
            <label className="field">
              <span>Factor de riesgo</span>
              <select
                className="input"
                value={filters.factor}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    factor: event.target.value,
                  }))
                }
              >
                <option value="">Todos</option>
                {factorOptions.map((factor) => (
                  <option key={factor} value={factor}>
                    {FACTOR_LABELS[factor]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Nivel de riesgo</span>
              <select
                className="input"
                value={filters.level}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, level: event.target.value }))
                }
              >
                <option value="">Todos</option>
                {levels.map((level) => (
                  <option key={level.level} value={level.level}>
                    {LEVEL_LABELS[level.level]} ({level.min_score}–
                    {level.max_score})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Área</span>
              <select
                className="input"
                value={filters.areaId}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    areaId: event.target.value,
                  }))
                }
              >
                <option value="">Todas</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Cargo</span>
              <select
                className="input"
                value={filters.positionId}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    positionId: event.target.value,
                  }))
                }
              >
                <option value="">Todos</option>
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      <div
        className="stats-grid risk-levels"
        role="group"
        aria-label="Filtrar por nivel de riesgo"
      >
        <button
          className="stat-card stat-card--module"
          type="button"
          aria-pressed={!filters.level}
          onClick={() => setFilters((prev) => ({ ...prev, level: '' }))}
        >
          <span className="stat-label">Peligros valorados</span>
          <strong className="stat-value">
            {isLoading || isError ? '—' : assessments.length}
          </strong>
          <span className="stat-hint">
            {filters.level ? 'Quitar nivel' : 'Todos los niveles'}
          </span>
        </button>
        {levels.map((level) => (
          <button
            type="button"
            aria-pressed={filters.level === level.level}
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                level: prev.level === level.level ? '' : level.level,
              }))
            }
            key={level.level}
            className="stat-card"
            style={{ borderLeftColor: level.color }}
          >
            <span className="stat-label">{LEVEL_LABELS[level.level]}</span>
            <strong className="stat-value">
              {isLoading ||
              isError ||
              (filters.level && filters.level !== level.level)
                ? '—'
                : assessments.filter((row) => row.risk_level === level.level)
                    .length}
            </strong>
            <span className="stat-hint">
              {level.min_score}–{level.max_score} puntos
            </span>
          </button>
        ))}
      </div>

      {success && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudo cargar la matriz de riesgos.</Alert>
        </div>
      )}
      {actionError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setActionError(null)}>
            {actionError}
          </Alert>
        </div>
      )}

      <div className="row-actions" style={{ flexWrap: 'wrap' }}>
        {section === 'gtc45' ? (
          [
            'Completa',
            'Inicial',
            'Residual',
            'Controles',
            'Siniestralidad',
            'Historial',
          ].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={v === view}
              className={
                'button button--small ' +
                (v === view ? 'button--primary' : 'button--ghost')
              }
              onClick={() => choose(v)}
            >
              {v}
            </button>
          ))
        ) : (
          <strong>
            {mode} · {assessments.length} registros
          </strong>
        )}
        {mode === 'Seguimiento' && (
          <><Link className="button" to={'/app/sst/riesgos?seccion=seguimiento&vista=eficacia&year=' + year}>Eficacia de controles</Link>
          <Link className="button" to={'/app/sst/riesgos?seccion=seguimiento&vista=areas&year=' + year}>Resultados por área</Link></>
        )}
        {period === String(year) && (
          <label>
            <input
              type="checkbox"
              checked={inherit}
              onChange={(e) => carry(e.target.checked)}
            />{' '}
            Incluir abiertos de años anteriores
          </label>
        )}
      </div>
      {target && (
        <div className="row-actions">
          {riskParams.get('investigacionAtel') && <Link to={atelPlanUrl(riskParams.get('investigacionAtel')!, String(year))}>Volver a acciones correctivas</Link>}
          <strong>{riskParams.has('investigacionAtel') ? 'Reevaluación por investigación AT/EL' : riskParams.has('controlMejora') ? 'Revisión desde el plan de mejoramiento' : 'Tarea seleccionada en vigilancia epidemiológica'}</strong>
          <button type="button" className="button button--ghost" onClick={() => {
            const next = new URLSearchParams(riskParams);
            next.delete('revisionRiesgo');
            next.delete('controlMejora');
            next.delete('investigacionAtel');
            setRiskParams(next);
            choose('Completa');
          }}>Ver toda la matriz</button>
        </div>
      )}
      {mode === 'Seguimiento' && <>
        <div className="risk-followup" role="group" aria-label="Prioridades de seguimiento">
          {(Object.keys(priorities) as Priority[]).filter(k=>k!=='surveillance'||canSeeCoverage).map(k=>
            <button key={k} type="button" data-kind={k} disabled={k==='surveillance' && (!coverage.currentData || coverage.isError)} aria-pressed={priority===k}
              onClick={()=>prioritize(priority===k?'all':k)}>
              {priorities[k]}<strong>{(k==='surveillance' && (!coverage.currentData || coverage.isError)) || isLoading || isError || !controlList.currentData || controlList.isError || events.status
                ? '—' : scoped.filter(row=>tags.get(row.id)?.has(k)).length}</strong>
            </button>)}
        </div>
        {canSeeCoverage && coverage.isError && <p role="alert">Cobertura de vigilancia no disponible. <button type="button" onClick={()=>void coverage.refetch()}>Reintentar cobertura</button></p>}
        <small>Cada cifra cuenta tareas, no controles. Una tarea puede aparecer en varias categorías. Los plazos se comparan con hoy ({today}). Se incluyen pendientes de años anteriores. «Revisar por eventos» compara los eventos de {year} con la última valoración GTC 45 de esa vigencia.</small>
      </>}
      {section === 'intervencion' && (
        <div className="row-actions">
          <Link to={'/app/sst?seccion=diseno&paso=plan&year=' + year}>
            Plan de trabajo
          </Link>
          <Link to={'/app/sst?seccion=diseno&paso=capacitacion&year=' + year}>
            Plan de capacitación
          </Link>
        </div>
      )}
      <p>
        Valoración GTC 45 · {year}. Selecciona la vigencia para reevaluar
        registros anteriores. P × C es la escala interna independiente.
      </p>
      {controlList.isError && <p role="alert">Controles no disponibles.</p>}
      <EventNote events={events} />
      {traced && <RiskTrace key={traced.id} row={traced} initialYear={year} today={today} close={() => setTraceId('')} />}
      <div
        className="table-wrap risk-register"
        role="region"
        aria-label="Peligros valorados y controles"
        tabIndex={0}
      >
        <table className="data-table data-table--wide record-list">
          <thead>
            <tr>
              <th>Peligro</th>
              <th>Área / cargo</th>
              <th>Tarea y exposición</th>
              <th>GTC 45 · {year}</th>
              {mode === 'Completa' && (
                <>
                  <th>P × C interna</th>
                  <th>Nivel interno</th>
                </>
              )}
              <th>Controles</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={mode === 'Completa' ? 8 : 6}>
                  <span className="table-secondary">Cargando matriz…</span>
                </td>
              </tr>
            )}
            {!isError && !isLoading && assessments.length === 0 && (
              <tr>
                <td colSpan={mode === 'Completa' ? 8 : 6}>
                  <span className="table-secondary">
                    {mode === 'Seguimiento' ? 'Sin tareas para esta prioridad y los filtros actuales.' : period || Object.values(filters).some(Boolean)
                      ? 'No hay peligros con los filtros seleccionados.'
                      : 'Aún no hay peligros valorados.'}
                  </span>
                </td>
              </tr>
            )}
            {assessments.map((assessment) => {
              const assigned = grouped.get(assessment.id) ?? [];
              const linked = events.groups.get('risk:' + assessment.id)?.records
                .length;
              const band = levels.find(
                (level) => level.level === assessment.risk_level,
              );
              return (
                <tr key={assessment.id}>
                  <td data-label="Peligro">
                    <div className="table-primary">
                      {assessment.hazard_name}
                    </div>
                    <div className="table-secondary">
                      {assessment.hazard_code} ·{' '}
                      {FACTOR_LABELS[assessment.factor]}
                    </div>
                    <EventCounts events={events} id={'risk:' + assessment.id} />
                  </td>
                  <td data-label="Área y cargo">
                    <div className="table-primary">
                      {assessment.area_name ?? 'Sin área'}
                    </div>
                    <div className="table-secondary">
                      {assessment.position_name ?? 'Sin cargo'}
                      {assessment.site_name ? ` · ${assessment.site_name}` : ''}
                    </div>
                  </td>
                  <td data-label="Tarea y exposición">
                    <div className="table-primary">{assessment.task}</div>
                    {assessment.notes?.startsWith('[CUOC ') && (
                      <small>{assessment.notes.split('\n')[0]}</small>
                    )}
                    <div className="table-secondary">
                      {assessment.process ? `${assessment.process} · ` : ''}
                      {assessment.exposure_route ??
                        'Sin vía de exposición'} · {assessment.workers_exposed}{' '}
                      expuesto
                      {assessment.workers_exposed === 1 ? '' : 's'}
                    </div>
                    {mode === 'Seguimiento' && canSeeCoverage && !coverage.isError && byTask.has(assessment.id) && (
                      <TaskCoverage task={byTask.get(assessment.id)!} year={year} />
                    )}
                  </td>
                  <td data-label="GTC 45">
                    <GtcEvaluation
                      key={year}
                      row={assessment}
                      signal={signals.get(assessment.id)}
                      year={year}
                      manage={
                        canManage &&
                        year >= Number(assessment.evaluation_date.slice(0, 4))
                      }
                      controls={assigned}
                      linkedControl={target ? riskParams.get('controlMejora') : null}
                      review={() => setDetail(assessment)}
                      mode={mode}
                    />
                    {!!linked && !signals.has(assessment.id) && <small>Eventos vinculados en el histórico</small>}
                    {assessment.review_date && (
                      <div>Revisión {assessment.review_date}</div>
                    )}
                  </td>
                  {mode === 'Completa' && (
                    <>
                      <td data-label="Valoración">
                        <div className="table-primary">
                          {assessment.probability} × {assessment.consequence} ={' '}
                          {assessment.risk_score}
                        </div>
                        <div className="table-secondary">
                          P × C · {assessment.evaluation_date}
                        </div>
                      </td>
                      <td data-label="Nivel">
                        <span
                          className="badge risk-badge"
                          style={{
                            borderColor: band?.color,
                            background: `${band?.color ?? '#64748b'}1f`,
                          }}
                        >
                          {LEVEL_LABELS[assessment.risk_level]}
                        </span>
                      </td>
                    </>
                  )}
                  <td data-label="Controles">
                    {['Seguimiento', 'Controles', 'Residual'].includes(mode) &&
                      assigned.map((c) => (
                        <p key={c.id}>
                          {c.description} · {CONTROL_STATUS_LABELS[c.status] ?? c.status} ·{' '}
                          {c.responsible || 'Por asignar'} ·{' '}
                          {c.due_date || 'Sin fecha'}{' '}
                          {c.due_date &&
                            c.due_date < today &&
                            !['verificado', 'cerrado'].includes(c.status) && (
                              <strong>Vencido</strong>
                            )}
                        </p>
                      ))}
                    {isPending(assessment, sourceOf(assessment, sources)) && (
                      <button
                        className="button button--ghost button--small"
                        type="button"
                        onClick={() => setDetail(assessment)}
                      >
                        Revisar propuesta
                      </button>
                    )}
                    <span className="table-secondary">
                      {controlsSummary(assessment)}
                    </span>
                    <div className="table-secondary">
                      {ASSESSMENT_STATUS[assessment.status] ??
                        assessment.status}
                    </div>
                  </td>
                  <td data-label="Acciones" className="table-actions">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => {
                          setDetail(assessment);
                          setActionError(null);
                        }}
                      >
                        Controles
                      </button>
                      <button type="button" className="button button--ghost button--small" onClick={() => setTraceId(assessment.id)}>
                        Trazabilidad
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(assessment)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => {
                              setDeleteTarget(assessment);
                              setActionError(null);
                            }}
                          >
                            Archivar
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

      <FullScreenView
        open={createOpen}
        title={
          editingId ? 'Editar evaluación de riesgo' : 'Nuevo peligro GTC 45'
        }
        eyebrow="SST · Matriz de riesgos"
        wide
        onClose={closeForm}
      >
        <div className="form-section">
          <div className="form-section-heading">
            <h3>Ubicación y peligro</h3>
            <p>Asocia el peligro a la sede, área y cargo donde se presenta.</p>
          </div>
          {!editingId && (
            <div>
              <button
                type="button"
                className="button button--primary"
                aria-expanded={picker}
                onClick={() => {
                  setPicker(!picker);
                  confirmChange(undefined);
                }}
              >
                {picker
                  ? 'Cerrar catálogo CUOC'
                  : 'Elegir ocupación y tarea · CUOC'}
              </button>
              {picker && (
                <OccupationPicker
                  embedded
                  onPick={(item) => {
                    if (
                      form.task ||
                      form.notes ||
                      form.exposure_route ||
                      form.existing_controls ||
                      form.hazard_id
                    )
                      confirmChange(item);
                    else applyOccupation(item);
                  }}
                />
              )}
              {pending && (
                <div role="alert">
                  Reemplazar la tarea por «{pending.task}» cambiará el peligro,
                  la exposición, las notas y los controles del borrador. Se
                  reiniciarán el número de expuestos y la puntuación.
                  <button
                    className="button"
                    type="button"
                    onClick={() => applyOccupation(pending)}
                  >
                    Reemplazar borrador
                  </button>
                  <button
                    className="button"
                    type="button"
                    onClick={() => confirmChange(undefined)}
                  >
                    Conservar borrador
                  </button>
                </div>
              )}
            </div>
          )}
          {form.notes?.startsWith('[CUOC ') && (
            <div className="form-section">
              <strong>{form.notes.split('\n')[0]}</strong>
              <p style={{ whiteSpace: 'pre-line' }}>
                {form.notes.split('\n').slice(1, 4).join('\n')}
              </p>
              <p>
                Revisa el peligro asociado y adapta la tarea, el evento y las
                medidas propuestas en Notas. Selecciona el área o cargo real de
                esta empresa.
              </p>
            </div>
          )}
          {origin && !editingId && (
            <p role="status">
              Desde la ficha del área · {origin.activity} · {origin.task}.
              Registra la fecha real de la evaluación en {origin.profileYear}.
            </p>
          )}
          {form.catalog_link && (
            <label className="field">
              <span>Actividad * · Ficha vinculada a la empresa</span>
              <input
                className="input"
                maxLength={250}
                readOnly={!!origin && !editingId}
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
              />
              <small>
                Confirma sede, área, cargo y tarea. La valoración se guardará al
                pulsar Guardar evaluación.
              </small>
            </label>
          )}
          <MasterPicker
            mode="matrix"
            apply={(item) => {
              const h = hazards.find((h) => h.code === sourceCode(item));
              if (!h)
                return 'El peligro no está disponible en la matriz. Revisa los filtros.';
              if (form.hazard_id && form.hazard_id !== h.id)
                return 'Ya hay otro peligro seleccionado. Limpia el selector para cambiarlo.';
              const marker = '[' + item.code + ']';
              if (form.notes?.includes(marker))
                return 'Ficha ya cargada. Revisa las medidas en Notas.';
              const notes = [
                form.notes,
                marker + ' ' + item.risk + ' · Propuestas por evaluar',
                item.steps,
              ]
                .filter(Boolean)
                .join('\n');
              if (notes.length > 4000)
                return 'No hay espacio en Notas. Reduce el texto antes de cargar.';
              setNeedle('');
              const linked = sources.get('PREV-' + item.code);
              setForm((f) => ({
                ...f,
                hazard_id: h.id,
                notes,
                exposure_route: f.exposure_route || item.risk,
                catalog_link:
                  f.catalog_link ??
                  (!editingId &&
                  linked?.is_active &&
                  linked.metadata.steps === item.steps
                    ? {
                        id: linked.id,
                        proposal: item.steps,
                        expected_notes: null,
                        revision: 0,
                      }
                    : undefined),
              }));
              return 'Peligro seleccionado. Edita las propuestas en Notas y completa la valoración.';
            }}
          />
          <CatalogPicker
            matrix
            site={form.site_id}
            onUse={(text, hazard, risk) => {
              if (hazard && form.catalog_link && hazard !== form.hazard_id) {
                setFormError(
                  'Usa otra valoración para cambiar el peligro vinculado.',
                );
                return;
              }
              if (hazard) setNeedle('');
              setForm((f) =>
                hazard
                  ? {
                      ...f,
                      hazard_id: hazard,
                      task: f.task || risk?.task || '',
                      process: f.process || risk?.process || '',
                    }
                  : {
                      ...f,
                      notes: [
                        ...new Set([...(f.notes || '').split('\n'), text]),
                      ]
                        .filter(Boolean)
                        .join('\n'),
                    },
              );
            }}
          />
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Buscar en el catálogo</span>
              <input
                type="search"
                className="input"
                placeholder="Código, factor o nombre"
                value={needle}
                onChange={(e) => setNeedle(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Peligro GTC 45 *</span>
              <select
                className="input"
                disabled={
                  !!form.catalog_link ||
                  !!(
                    assessments.find((r) => r.id === editingId) as
                      LinkedAssessment | undefined
                  )?.catalog_history?.length
                }
                value={form.hazard_id}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    hazard_id: event.target.value,
                  }))
                }
              >
                <option value="">Selecciona…</option>
                {hazards
                  .filter(
                    (h) =>
                      h.id === form.hazard_id ||
                      [h.name, h.code, FACTOR_LABELS[h.factor]]
                        .join(' ')
                        .toLocaleLowerCase()
                        .normalize('NFD')
                        .replace(/\p{M}/gu, '')
                        .includes(
                          needle
                            .trim()
                            .toLocaleLowerCase()
                            .normalize('NFD')
                            .replace(/\p{M}/gu, ''),
                        ),
                  )
                  .map((hazard) => (
                    <option key={hazard.id} value={hazard.id}>
                      {hazard.code} · {hazard.name} (
                      {FACTOR_LABELS[hazard.factor]})
                    </option>
                  ))}
              </select>
            </label>
            {selectedHazard && (
              <EventCounts events={events} id={'hazard:' + selectedHazard.id} />
            )}
            {selectedHazard?.description && (
              <div className="field">
                <span>Descripción del peligro</span>
                <div className="table-secondary">
                  {selectedHazard.description}
                </div>
              </div>
            )}
            <label className="field">
              <span>Sede</span>
              <select
                className="input"
                disabled={bound}
                value={form.site_id ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, site_id: event.target.value }))
                }
              >
                <option value="">Sin sede específica</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Área *</span>
              <select
                className="input"
                disabled={bound}
                value={form.area_id ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, area_id: event.target.value }))
                }
              >
                <option value="">Sin área</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Cargo *</span>
              <select
                className="input"
                disabled={bound}
                value={form.position_id ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    position_id: event.target.value,
                  }))
                }
              >
                <option value="">Sin cargo</option>
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Proceso</span>
              <input
                className="input"
                placeholder="Ej. Producción"
                readOnly={bound}
                value={form.process ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, process: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Tarea evaluada *</span>
              <input
                className="input"
                placeholder="Descripción de la tarea"
                readOnly={bound}
                value={form.task}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, task: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Evento o vía de exposición</span>
              <input
                className="input"
                placeholder="Inhalatoria, dérmica, ocular…"
                value={form.exposure_route ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    exposure_route: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Trabajadores expuestos</span>
              <input
                className="input"
                type="number"
                min={1}
                value={form.workers_exposed || ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    workers_exposed: Number(event.target.value),
                  }))
                }
              />
            </label>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <h3>Valoración del riesgo</h3>
            <p>
              Escala interna simplificada de 1 a 5 para probabilidad y
              consecuencia. No equivale al cálculo completo de la GTC 45.
            </p>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Probabilidad (1–5)</span>
              <input
                className="input"
                type="number"
                min={1}
                max={5}
                value={form.probability || ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    probability: Number(event.target.value),
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Consecuencia (1–5)</span>
              <input
                className="input"
                type="number"
                min={1}
                max={5}
                value={form.consequence || ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    consequence: Number(event.target.value),
                  }))
                }
              />
            </label>
            <div className="field">
              <span>Resultado</span>
              <div className="risk-score-preview">
                <strong>{projectedScore || 'Pendiente'}</strong>
                <span
                  className="badge risk-badge"
                  style={{
                    borderColor: projectedLevel?.color,
                    background: `${projectedLevel?.color ?? '#64748b'}1f`,
                  }}
                >
                  {projectedScore > 0 && projectedLevel
                    ? LEVEL_LABELS[projectedLevel.level]
                    : 'Sin banda'}
                </span>
              </div>
            </div>
          </div>
          <label className="field">
            <span>Controles existentes</span>
            <textarea
              className="input"
              rows={2}
              value={form.existing_controls ?? ''}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  existing_controls: event.target.value,
                }))
              }
            />
          </label>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha de evaluación{catalogYear ? ' · ' + catalogYear : ''}</span>
              <input
                className="input"
                type="date"
                required={!!catalogYear}
                min={catalogYear ? catalogYear + '-01-01' : undefined}
                max={catalogYear ? catalogYear + '-12-31' : undefined}
                value={form.evaluation_date ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    evaluation_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Próxima revisión</span>
              <input
                className="input"
                type="date"
                value={form.review_date ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    review_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={form.status ?? 'activo'}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, status: event.target.value }))
                }
              >
                {Object.entries(ASSESSMENT_STATUS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Notas y medidas propuestas</span>
              <textarea
                rows={6}
                maxLength={4000}
                className="input"
                value={form.notes ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, notes: event.target.value }))
                }
              />
            </label>
          </div>
        </div>

        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={closeForm}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={creating}
            onClick={() => void submitForm()}
          >
            {creating ? 'Guardando…' : 'Guardar evaluación'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={Boolean(detail)}
        title={detail ? `${detail.hazard_name} · ${detail.task}` : ''}
        eyebrow={`GTC 45 · ${detail ? LEVEL_LABELS[detail.risk_level] : ''}`}
        wide
        onClose={() => setDetail(null)}
      >
        {detail && (
          <>
            {actionError && <Alert tone="error" onClose={() => setActionError(null)}>{actionError}</Alert>}
            <div className="detail-grid">
              <div>
                <dt>Valoración</dt>
                <dd>
                  {detail.probability} × {detail.consequence} ={' '}
                  <strong>{detail.risk_score}</strong>
                </dd>
              </div>
              <div>
                <dt>Nivel</dt>
                <dd>{LEVEL_LABELS[detail.risk_level]}</dd>
              </div>
              <div>
                <dt>Área / cargo</dt>
                <dd>
                  {detail.area_name ?? 'Sin área'} ·{' '}
                  {detail.position_name ?? 'Sin cargo'}
                </dd>
              </div>
              <div>
                <dt>Trabajadores expuestos</dt>
                <dd>{detail.workers_exposed}</dd>
              </div>
              <div>
                <dt>Vía de exposición</dt>
                <dd>{detail.exposure_route ?? '—'}</dd>
              </div>
              <div>
                <dt>Revisión</dt>
                <dd>{detail.review_date ?? 'Sin programar'}</dd>
              </div>
            </div>
            <CatalogReview
              key={
                detail.id +
                String(sourceOf(detail, sources)?.id) +
                JSON.stringify(sourceOf(detail, sources)?.metadata)
              }
              row={detail}
              item={sourceOf(detail, sources)}
              manage={canManage && !catalog.isError}
              onSaved={setDetail}
            />
            {detail.notes && (
              <div className="form-section">
                <h3>Notas y propuestas</h3>
                <p style={{ whiteSpace: 'pre-line' }}>{detail.notes}</p>
              </div>
            )}
            {detail.existing_controls && (
              <div className="form-section">
                <div className="form-section-heading">
                  <h3>Controles existentes</h3>
                </div>
                <p>{detail.existing_controls}</p>
              </div>
            )}

            <div className="form-section">
              <div className="form-section-heading">
                <h3>Controles por jerarquía</h3>
                <p>
                  Eliminación → sustitución → ingeniería → administrativo → EPP.
                </p>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Control</th>
                      <th>Responsable</th>
                      <th>Vence</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!controlsQuery.currentData && <tr><td colSpan={5}>{controlsQuery.isError ? 'No se pudieron consultar los controles.' : 'Consultando controles…'}</td></tr>}
                    {controlsQuery.currentData?.items.length === 0 && (
                      <tr>
                        <td colSpan={5}>
                          <span className="table-secondary">
                            Sin controles registrados.
                          </span>
                        </td>
                      </tr>
                    )}
                    {(controlsQuery.currentData?.items ?? []).map((control) => (
                      <tr key={control.id}>
                        <td>{CONTROL_LABELS[control.control_type]}</td>
                        <td>{control.description}
                          <ControlProof control={control} />
                          {canManage && <ControlEvidence control={control} key={control.id} />}
                          {canManage && openControl(control) && <div><ControlAssignment control={control} /></div>}
                        </td>
                        <td>{control.responsible ?? '—'}</td>
                        <td>{control.due_date ?? '—'}</td>
                        <td>
                          <select
                            className="input input--compact"
                            value={control.status}
                            disabled={!canManage || updatingControl}
                            aria-label={`Estado del control ${control.description}`}
                            onChange={(event) =>
                              void changeControlStatus(
                                control,
                                event.target.value,
                              )
                            }
                          >
                            {Object.entries(CONTROL_STATUS_LABELS).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {canManage && (
                <ControlForm
                  key={detail.id}
                  hazardCode={detail.hazard_code}
                  notes={detail.notes}
                  assessmentId={detail.id}
                  creating={creatingControl}
                  onCreate={async (body) => {
                    setActionError(null);
                    try {
                      await createControl({
                        assessmentId: detail.id,
                        body,
                      }).unwrap();
                      setSuccess('Control agregado a la jerarquía.');
                    } catch (err) {
                      setActionError(
                        queryErrorMessage(
                          err,
                          'No se pudo agregar el control.',
                        ),
                      );
                    }
                  }}
                />
              )}
            </div>
            {actionError && <Alert tone="error">{actionError}</Alert>}
          </>
        )}
      </FullScreenView>

      <FullScreenView
        open={Boolean(deleteTarget)}
        title="Archivar evaluación de riesgo"
        eyebrow="Confirmación"
        onClose={() => setDeleteTarget(null)}
      >
        <p>
          ¿Archivar el peligro <strong>{deleteTarget?.hazard_name}</strong> de
          la tarea <strong>{deleteTarget?.task}</strong>? Dejará de aparecer en
          la matriz, pero se conserva el historial.
        </p>
        {actionError && <Alert tone="error">{actionError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setDeleteTarget(null)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={deleting}
            onClick={() => void confirmDelete()}
          >
            {deleting ? 'Archivando…' : 'Archivar'}
          </button>
        </div>
      </FullScreenView>
    </section>
  );
}

function ControlForm({
  notes,
  hazardCode,
  assessmentId,
  creating,
  onCreate,
}: {
  notes?: string | null;
  hazardCode: string;
  assessmentId: string;
  creating: boolean;
  onCreate: (body: {
    control_type: GtcControlType;
    description: string;
    hierarchy_order: number;
    responsible?: string | null;
    due_date?: string | null;
    status?: string;
  }) => Promise<void>;
}) {
  const [controlType, setControlType] =
    useState<GtcControlType>('administrativo');
  const [description, setDescription] = useState('');
  const [responsible, setResponsible] = useState('');
  const [dueDate, setDueDate] = useState('');

  const idea = suggestions[hazardCode];
  async function submit() {
    if (description.trim().length < 3) return;
    await onCreate({
      control_type: controlType,
      description: description.trim(),
      hierarchy_order: CONTROL_ORDER.indexOf(controlType) + 1,
      responsible: responsible.trim() || null,
      due_date: dueDate || null,
    });
    setDescription('');
    setResponsible('');
    setDueDate('');
  }

  return (
    <div className="risk-control-form" data-assessment={assessmentId}>
      {notes &&
        (notes.includes('Propuestas por evaluar') ||
          notes.startsWith('[CUOC ')) && (
          <div>
            <strong>Medidas propuestas · revisar antes de implementar</strong>
            {CONTROL_ORDER.map((type) => {
              const prefix =
                (type === 'administrativo' && notes.includes('Administrativos:')
                  ? 'Administrativos'
                  : CONTROL_LABELS[type]) + ': ';
              const proposal = notes
                .split('\n')
                .find((v) => v.startsWith(prefix))
                ?.slice(prefix.length)
                .trim();
              if (!proposal || proposal.startsWith('No aplica')) return null;
              return (
                <p key={type}>
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    disabled={!!description.trim()}
                    onClick={() => {
                      setControlType(type);
                      setDescription(proposal);
                    }}
                  >
                    Usar {CONTROL_LABELS[type]}
                  </button>{' '}
                  {proposal}
                </p>
              );
            })}
          </div>
        )}
      {idea && (
        <MasterPicker
          mode="control"
          base={hazardCode}
          apply={(item) => {
            if (description.trim())
              return 'Ya tienes un borrador. Revísalo antes de cargar otra medida.';
            const first = item.steps.split('\n')[0];
            const type = CONTROL_ORDER.find((k) =>
              first.startsWith(CONTROL_LABELS[k] + ':'),
            );
            if (!type) return 'Conserva la categoría al comienzo de la medida.';
            setControlType(type);
            setDescription(first.slice(first.indexOf(':') + 1).trim());
            return 'Medida cargada. Verifica su categoría y responsable antes de guardar.';
          }}
        />
      )}
      {idea && (
        <div className="form-section">
          <strong>Medida para evaluar · {CONTROL_LABELS[idea[0]]}</strong>
          <p>
            {idea[1]}. Valida su pertinencia para la tarea y prioriza la
            eliminación o sustitución.
          </p>
          <button
            type="button"
            className="button button--ghost"
            disabled={!!description.trim()}
            onClick={() => {
              setControlType(idea[0]);
              setDescription(idea[1]);
            }}
          >
            Usar como borrador
          </button>
        </div>
      )}
      <div className="form-grid form-grid--three">
        <label className="field">
          <span>Tipo de control</span>
          <select
            className="input"
            value={controlType}
            onChange={(event) =>
              setControlType(event.target.value as GtcControlType)
            }
          >
            {CONTROL_ORDER.map((type) => (
              <option key={type} value={type}>
                {CONTROL_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Responsable</span>
          <input
            className="input"
            value={responsible}
            onChange={(event) => setResponsible(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Fecha límite</span>
          <input
            className="input"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </label>
      </div>
      <label className="field">
        <span>Descripción del control</span>
        <input
          className="input"
          placeholder="Acción concreta para eliminar o reducir el riesgo"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="button button--primary button--small"
          disabled={creating || description.trim().length < 3}
          onClick={() => void submit()}
        >
          {creating ? 'Agregando…' : 'Agregar control'}
        </button>
      </div>
    </div>
  );
}
