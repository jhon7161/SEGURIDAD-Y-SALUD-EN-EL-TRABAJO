import { colombiaDay, currentYear } from '../../../lib/year';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { useAppSelector } from '../../../app/hooks';
import { queryErrorMessage } from '../../../lib/api';
import {
  useFinalizeSstSelfAssessmentMutation,
  useGetSstEconomicActivityQuery,
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentCycle,
  type SstSelfAssessmentItem,
  type SstSelfAssessmentItemStatus,
  type SstTenantActivitySite,
} from '../../api/tenantApi';
import { SelfAssessmentOfficialForm } from './SelfAssessmentOfficialForm';
import { SstPinButton } from './SstPinnedStandards';
import { SstPlanningChain } from './SstPlanningChain';
import { SstSiteDashboardView } from './SstSiteDashboardView';
import { getSstComponent } from './sstComponentProgress';
import {
  clearSstMapState,
  readSstMapState,
  writeSstMapState,
  type SstMapViewState,
} from './sstStandardsMapState';
import { useSstPlanningContext } from './useSstPlanningContext';

const CYCLE_ORDER: SstSelfAssessmentCycle[] = [
  'planear',
  'hacer',
  'verificar',
  'actuar',
];

const CYCLE_LABELS: Record<SstSelfAssessmentCycle, string> = {
  planear: 'I. Planear',
  hacer: 'II. Hacer',
  verificar: 'III. Verificar',
  actuar: 'IV. Actuar',
};

const CYCLE_DESCRIPTIONS: Record<SstSelfAssessmentCycle, string> = {
  planear:
    'Política, objetivos, evaluación inicial y Plan Anual de Trabajo, además de recursos y capacitación para establecer el SG-SST.',
  hacer:
    'Gestión de la salud, peligros, riesgos y amenazas para ejecutar los controles.',
  verificar:
    'Indicadores, auditoría y revisión para comprobar el desempeño del SG-SST.',
  actuar:
    'Acciones preventivas, correctivas y plan de mejoramiento para cerrar brechas.',
};

const STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial (no cumple)',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

const STATUS_CLASSES: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'badge badge--self-pending',
  compliant: 'badge badge--self-compliant',
  partial: 'badge badge--self-partial',
  non_compliant: 'badge badge--self-non-compliant',
  not_applicable: 'badge badge--self-na',
};

const RATING_LABELS: Record<string, string> = {
  critico: 'Crítico',
  moderadamente_aceptable: 'Moderadamente aceptable',
  aceptable: 'Aceptable',
};

const PLAN_LABELS: Record<string, string> = {
  small_7: 'Plan de 7 estándares',
  medium_21: 'Plan de 21 estándares',
  large_60: 'Plan de 60 estándares',
};

const CURRENT_YEAR = currentYear;
const NOW = new Date();

interface CycleGroup {
  key: string;
  name: string;
  items: SstSelfAssessmentItem[];
  weight: number;
  sortOrder: number;
}

interface CycleView {
  cycle: SstSelfAssessmentCycle;
  label: string;
  description: string;
  items: SstSelfAssessmentItem[];
  groups: CycleGroup[];
  weight: number;
}

function article28Info(rating: string): {
  label: string;
  action: string;
  months: number | null;
} {
  if (rating === 'critico') {
    return {
      label: 'Crítico',
      action:
        'Plan de Mejoramiento inmediato y reporte de avances a la ARL en máximo 3 meses. Seguimiento anual y plan de visita del Ministerio del Trabajo.',
      months: 3,
    };
  }
  if (rating === 'moderadamente_aceptable') {
    return {
      label: 'Moderadamente aceptable',
      action:
        'Plan de Mejoramiento y reporte de avances a la ARL en máximo 6 meses. Plan de visita del Ministerio del Trabajo.',
      months: 6,
    };
  }
  return {
    label: 'Aceptable',
    action:
      'Mantener la calificación y las evidencias a disposición del Ministerio. Incluir las mejoras detectadas en el Plan Anual de Trabajo.',
    months: null,
  };
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

function formatPct(value: number): string {
  return `${Number(value).toFixed(1)}%`;
}

function shortDate(value: string | null | undefined): string {
  if (!value) return 'Sin fecha';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

function planExplanation(set: string, risk: string, workers: number): string {
  if (set === 'large_60') {
    if (risk === 'IV' || risk === 'V') {
      return `Por tener riesgo ${risk}, aplican los 60 estándares aunque la empresa tenga ${workers} ${
        workers === 1 ? 'trabajador' : 'trabajadores'
      }.`;
    }
    return 'Por tener más de 50 trabajadores, aplican los 60 estándares.';
  }
  if (set === 'medium_21') {
    return `Por tener entre 11 y 50 trabajadores y riesgo ${risk}, aplican 21 estándares.`;
  }
  return `Por tener 10 o menos trabajadores y riesgo ${risk}, aplican 7 estándares.`;
}

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(items: SstSelfAssessmentItem[], year: number): void {
  const header = [
    'Código',
    'Estándar',
    'Ciclo',
    'Grupo',
    'Valor',
    'Estado',
    'Puntaje',
    'Evidencia',
    'Responsable',
    'Fecha compromiso',
    'Observaciones',
  ];
  const rows = items.map((item) => [
    item.code,
    item.title,
    CYCLE_LABELS[item.cycle] ?? item.cycle,
    item.group_name,
    item.weight,
    STATUS_LABELS[item.status],
    item.score,
    item.evidence ?? item.auto_detail?.summary ?? '',
    item.responsible ?? '',
    item.due_date ?? '',
    item.notes ?? '',
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map((value) => csvCell(value)).join(';'))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `autoevaluacion-sst-${year}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function buildCycles(items: SstSelfAssessmentItem[]): CycleView[] {
  return CYCLE_ORDER.map((cycle) => {
    const cycleItems = items
      .filter((item) => item.cycle === cycle)
      .sort((a, b) => a.sort_order - b.sort_order);
    const groupMap = new Map<string, CycleGroup>();
    for (const item of cycleItems) {
      const existing = groupMap.get(item.group_name) ?? {
        key: item.group_name,
        name: item.group_name,
        items: [],
        weight: 0,
        sortOrder: item.sort_order,
      };
      existing.items.push(item);
      existing.weight += item.weight;
      existing.sortOrder = Math.min(existing.sortOrder, item.sort_order);
      groupMap.set(item.group_name, existing);
    }
    return {
      cycle,
      label: CYCLE_LABELS[cycle],
      description: CYCLE_DESCRIPTIONS[cycle],
      items: cycleItems,
      groups: [...groupMap.values()].sort((a, b) => a.sortOrder - b.sortOrder),
      weight: cycleItems.reduce((sum, item) => sum + item.weight, 0),
    };
  }).filter((cycle) => cycle.items.length > 0);
}

interface SstStandardsMapPageProps {
  componentId?: string | null;
  criticalComponent?: { id: string; shortName: string; pct: number } | null;
  onSelectComponent?: (id: string) => void;
  onOpenDocuments?: () => void;
  onOpenGlossary?: () => void;
  onStateChange?: (state: Omit<SstMapViewState, 'scrollY'>) => void;
}

export function SstStandardsMapPage({
  componentId = null,
  criticalComponent = null,
  onSelectComponent,
  onOpenDocuments,
  onOpenGlossary,
  onStateChange,
}: SstStandardsMapPageProps = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [year, setYear] = useState(
    () => Number(searchParams.get('year')) || CURRENT_YEAR,
  );
  const component = useMemo(
    () => getSstComponent(componentId),
    [componentId],
  );
  const componentCodes = useMemo(
    () => (component ? new Set(component.standards) : null),
    [component],
  );
  const location = useLocation();
  const context = useAppSelector((state) => state.auth.context);
  const { currentData: data, isLoading, isError } = useGetSstSelfAssessmentQuery(
    { year },
    {
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 5 * 60 * 1000,
    },
  );
  const { data: activityData } = useGetSstEconomicActivityQuery();
  const { currentData: managementData } = useGetSstManagementRecordsQuery({ year });
  const planning = useSstPlanningContext(year);
  const [finalize, { isLoading: finalizing }] =
    useFinalizeSstSelfAssessmentMutation();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | SstSelfAssessmentItemStatus
  >('all');
  const [cycleFilter, setCycleFilter] = useState<
    'all' | SstSelfAssessmentCycle
  >('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'auto' | 'manual'>(
    'all',
  );
  const [officialOpen, setOfficialOpen] = useState(false);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingScroll, setPendingScroll] = useState<number | null>(null);
  const [selectedSite, setSelectedSite] =
    useState<SstTenantActivitySite | null>(null);
  const restoredMapState = useRef(false);

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const allItems = useMemo(() => data?.items ?? [], [data?.items]);
  const assessment = data?.assessment;
  const summary = data?.summary;
  const isFinalized = assessment?.status === 'finalized';
  const rating = assessment?.rating ?? summary?.rating ?? 'critico';
  const article = article28Info(rating);
  const planLabel = assessment
    ? (PLAN_LABELS[assessment.standard_set] ?? assessment.standard_set)
    : null;
  const finalizedDate = assessment?.finalized_at
    ? new Intl.DateTimeFormat('es-CO', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(assessment.finalized_at))
    : null;
  const autoRefreshedDate = assessment?.auto_refreshed_at
    ? new Intl.DateTimeFormat('es-CO', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(assessment.auto_refreshed_at))
    : null;
  const baseDate = assessment?.finalized_at
    ? new Date(assessment.finalized_at)
    : NOW;
  const articleDeadline =
    article.months != null ? addMonths(baseDate, article.months) : null;
  const articleDeadlineLabel = articleDeadline
    ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(
        articleDeadline,
      )
    : null;

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (componentCodes && !componentCodes.has(item.code)) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (cycleFilter !== 'all' && item.cycle !== cycleFilter) return false;
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (!term) return true;
      return (
        item.code.toLowerCase().includes(term) ||
        item.title.toLowerCase().includes(term) ||
        item.group_name.toLowerCase().includes(term) ||
        (item.module_hint ?? '').toLowerCase().includes(term)
      );
    });
  }, [
    allItems,
    componentCodes,
    search,
    statusFilter,
    cycleFilter,
    sourceFilter,
  ]);

  const cycles = useMemo(() => buildCycles(filteredItems), [filteredItems]);
  const allCycles = useMemo(() => buildCycles(allItems), [allItems]);
  const uniqueCodes = useMemo(
    () => new Set(allItems.map((item) => item.code)).size,
    [allItems],
  );
  const cycleSummaryByCycle = useMemo(
    () => new Map((data?.cycles ?? []).map((cycle) => [cycle.cycle, cycle])),
    [data?.cycles],
  );
  const expectedCount = assessment?.applicable_standard_count ?? 60;
  const isFullSet = expectedCount === 60;
  const complete =
    allItems.length === expectedCount && uniqueCodes === allItems.length;
  const pendingCount = summary?.pending ?? 0;
  const partialCount = summary?.partial ?? 0;

  const now = new Date();
  const todayIso = colombiaDay(now);
  const in14DaysIso = colombiaDay(new Date(now.getTime() + 14 * 86400000));
  const attention = useMemo(() => {
    const withDueDate = allItems.filter(
      (item) =>
        (item.status === 'pending' || item.status === 'partial') &&
        Boolean(item.due_date),
    );
    const overdue = withDueDate
      .filter((item) => (item.due_date ?? '') < todayIso)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    const upcoming = withDueDate
      .filter(
        (item) =>
          (item.due_date ?? '') >= todayIso &&
          (item.due_date ?? '') <= in14DaysIso,
      )
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    const openActions = (managementData?.items ?? [])
      .filter(
        (record) =>
          (record.status === 'planned' || record.status === 'in_progress') &&
          record.metadata?.kind !== 'arl_contract',
      )
      .sort((a, b) =>
        (a.due_date ?? '9999-12-31').localeCompare(
          b.due_date ?? '9999-12-31',
        ),
      );
    return {
      overdue,
      upcoming,
      openActions,
      overdueActions: openActions.filter(
        (record) => record.due_date && record.due_date < todayIso,
      ),
    };
  }, [allItems, managementData?.items, todayIso, in14DaysIso]);

  useEffect(() => {
    const fromUrl = Number(searchParams.get('year')) || CURRENT_YEAR;
    if (fromUrl !== year) setYear(fromUrl);
  }, [searchParams, year]);

  useEffect(() => {
    onStateChange?.({ year, search, statusFilter, cycleFilter, sourceFilter });
  }, [onStateChange, year, search, statusFilter, cycleFilter, sourceFilter]);

  useEffect(() => {
    if (!location.hash) return;
    const element = document.getElementById(location.hash.slice(1));
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, allItems.length, componentId]);

  useEffect(() => {
    if (restoredMapState.current) return;
    restoredMapState.current = true;
    const state = readSstMapState();
    if (!state) return;
    try {
      if (state.year) {
        setYear(state.year);
        const current = new URLSearchParams(window.location.search);
        const seccion = current.get('seccion');
        current.delete('estandar');
        current.delete('tab');
        if (seccion) current.set('seccion', seccion);
        current.set('year', String(state.year));
        setSearchParams(current, { replace: true });
      }
      if (typeof state.search === 'string') setSearch(state.search);
      if (state.statusFilter) setStatusFilter(state.statusFilter);
      if (state.cycleFilter) setCycleFilter(state.cycleFilter);
      if (state.sourceFilter) setSourceFilter(state.sourceFilter);
      if (typeof state.scrollY === 'number' && state.scrollY > 0) {
        setPendingScroll(state.scrollY);
      }
      clearSstMapState();
    } catch {
      clearSstMapState();
    }
  }, [setSearchParams]);

  useEffect(() => {
    if (pendingScroll == null || isLoading || cycles.length === 0) return;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: pendingScroll, behavior: 'auto' });
      setPendingScroll(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [cycles.length, isLoading, pendingScroll]);

  function rememberMapState() {
    writeSstMapState({
      year,
      search,
      statusFilter,
      cycleFilter,
      sourceFilter,
      scrollY: window.scrollY,
    });
  }

  async function handleFinalize() {
    setActionError(null);
    setNotice(null);
    try {
      await finalize({ year }).unwrap();
      setFinalizeOpen(false);
      setNotice(
        'Autoevaluación finalizada. El mapa quedó en solo lectura para este año.',
      );
    } catch (error) {
      setActionError(
        queryErrorMessage(error, 'No se pudo finalizar la autoevaluación.'),
      );
    }
  }

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="table-loading">Cargando el mapa PHVA…</div>
      </section>
    );
  }

  if (isError || !data || !assessment || !summary) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar el mapa PHVA. Revisa la autoevaluación del año.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module sst-phva-map">
      <div className="panel-header">
        <div>
          <span className="module-chip">
            {component
              ? `SST · Componente ${component.id}`
              : 'SST · Mapa PHVA'}
          </span>
          <h2>
            {component
              ? `Componente ${component.id} · ${component.shortName}`
              : isFullSet
                ? 'Los 60 estándares por ciclo PHVA'
                : 'Estándares aplicables por ciclo PHVA'}
          </h2>
          <p>
            {component
              ? `${component.description} Elige un estándar para abrirlo aquí mismo; la botonera superior permanece.`
              : 'Abre los estándares por ciclo o fija los que usas más para tenerlos a un clic.'}
          </p>
        </div>
        <div className="row-actions">
          <Link
            to={
              '/app/sst?' +
              new URLSearchParams({
                seccion: 'mapa',
                year: String(year),
                vista: 'cobertura',
                ...(component ? { componente: component.id } : {}),
              })
            }
            className="button button--ghost button--small"
          >
            Matriz de cobertura
          </Link>
          {!component && criticalComponent && onSelectComponent && (
            <button
              type="button"
              className="button button--ghost button--small sst-map-focus"
              onClick={() => onSelectComponent(criticalComponent.id)}
              title={`Ver el componente ${criticalComponent.id} · ${criticalComponent.shortName}`}
            >
              Foco sugerido: {criticalComponent.id} ·{' '}
              {formatPct(criticalComponent.pct)}
            </button>
          )}
          {onOpenGlossary && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onOpenGlossary}
              title="Glosario oficial del SG-SST"
            >
              Glosario SST
            </button>
          )}
          {onOpenDocuments && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={onOpenDocuments}
              title="Documentos exigidos por el artículo 2.2.4.6.12"
            >
              Documentos del SG-SST
            </button>
          )}
        </div>
      </div>

      <details className="sst-phva-evaluation">
        <summary>Autoevaluación 0312 y reportes</summary>
        <div className="row-actions sst-phva-evaluation__actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => downloadCsv(allItems, year)}
          >
            Exportar CSV
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setOfficialOpen(true)}
          >
            Formato oficial 0312
          </button>
          <Link
            to="/app/sst?seccion=auditoria"
            className="button button--ghost button--small"
          >
            Panel de auditoría
          </Link>
          <Link
            to={`/app/sst?seccion=estandares&estandar=2.6.1&year=${year}&tab=registro`}
            className="button button--ghost button--small"
          >
            Rendición de cuentas
          </Link>
          {canManage && !isFinalized && (
            <>
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => {
                  setActionError(null);
                  setFinalizeOpen(true);
                }}
                disabled={pendingCount > 0}
                title={
                  pendingCount > 0
                    ? `Completa ${pendingCount} estándares pendientes antes de finalizar`
                    : 'Finalizar autoevaluación'
                }
              >
                Finalizar
              </button>
            </>
          )}
          {isFinalized && (
            <span className="badge badge--self-finalized">Finalizada</span>
          )}
        </div>

        <div
          className="self-assessment-planbar"
          style={{ margin: '0 16px 14px' }}
        >
          {planLabel && <span className="badge badge--sst">{planLabel}</span>}
          <span className="badge badge--none">
            Riesgo {assessment.risk_level}
          </span>
          <span className="badge badge--none">
            {assessment.worker_count}{' '}
            {assessment.worker_count === 1 ? 'trabajador' : 'trabajadores'}
          </span>
          <span className="badge badge--none">
            {summary.total} estándares aplicables
          </span>
          {activityData?.main_activity && (
            <span className="badge badge--sst">
              CIIU {activityData.main_activity.code} ·{' '}
              {activityData.main_activity.class_name}
            </span>
          )}
          {activityData?.profile && (
            <span className="badge badge--custom">
              Perfil {activityData.profile.name}
            </span>
          )}
          <Link
            to="/app/sst/direccion?seccion=actividad-economica"
            className="button button--ghost button--small"
          >
            Actividad económica
          </Link>
          {isFinalized ? (
            <span className="badge badge--self-finalized">
              Finalizada {finalizedDate ?? ''}
            </span>
          ) : (
            <span className="badge badge--pending">Borrador</span>
          )}
          {autoRefreshedDate && (
            <span className="self-assessment-auto-date">
              Automáticos actualizados: {autoRefreshedDate}
            </span>
          )}
        </div>
        <p
          className="self-assessment-plan-note"
          style={{ margin: '0 16px 14px' }}
        >
          {planExplanation(
            assessment.standard_set,
            assessment.risk_level,
            assessment.worker_count,
          )}{' '}
          El porcentaje se calcula sobre esos estándares aplicables.
        </p>

        <div className="stats-grid" style={{ padding: '0 16px 14px' }}>
          <article className="stat-card stat-card--accent">
            <span className="stat-label">Cumplimiento del plan</span>
            <strong className="stat-value">
              {formatPct(assessment.compliance_pct)}
            </strong>
            <span className="stat-hint">
              {RATING_LABELS[rating] ?? rating} · {summary.compliant} de{' '}
              {summary.total} estándares cumplen
            </span>
            <div className="progress-track self-assessment-progress">
              <span
                className={`progress-fill progress-fill--${
                  rating === 'critico'
                    ? 'critical'
                    : rating === 'moderadamente_aceptable'
                      ? 'moderate'
                      : 'acceptable'
                }`}
                style={{
                  width: `${Math.min(100, assessment.compliance_pct)}%`,
                }}
              />
            </div>
          </article>
          <article className="stat-card">
            <span className="stat-label">Evaluados</span>
            <strong className="stat-value">
              {summary.evaluated}
              <small>/{summary.total}</small>
            </strong>
            <span className="stat-hint">{pendingCount} pendientes</span>
          </article>
          <article className="stat-card">
            <span className="stat-label">Cumplen</span>
            <strong className="stat-value">{summary.compliant}</strong>
            <span className="stat-hint">
              {partialCount} parciales · {summary.non_compliant} no cumplen
            </span>
          </article>
          <article className="stat-card">
            <span className="stat-label">Evidencia automática</span>
            <strong className="stat-value">{summary.auto}</strong>
            <span className="stat-hint">
              {summary.manual} manuales · {summary.not_applicable} no aplican
            </span>
          </article>
        </div>

        {notice && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="success" onClose={() => setNotice(null)}>
              {notice}
            </Alert>
          </div>
        )}
        {actionError && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="error" onClose={() => setActionError(null)}>
              {actionError}
            </Alert>
          </div>
        )}
        {isFinalized && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="info" title="Autoevaluación cerrada">
              Esta evaluación quedó finalizada y es de solo lectura. Para un
              nuevo periodo, selecciona otro año en el selector superior.
            </Alert>
          </div>
        )}
        {!canManage && !isFinalized && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="info">
              Tienes acceso de consulta. Para evaluar estándares o finalizar la
              autoevaluación necesitas el permiso <code>sst.manage</code>.
            </Alert>
          </div>
        )}

        <div
          className={`self-assessment-article28 self-assessment-article28--${
            rating === 'critico'
              ? 'critical'
              : rating === 'moderadamente_aceptable'
                ? 'moderate'
                : 'acceptable'
          }`}
          style={{ margin: '0 16px 14px' }}
        >
          <div>
            <span className="eyebrow">
              Artículo 28 · Planes de mejoramiento
            </span>
            <h3>{article.label}</h3>
            <p>{article.action}</p>
            {articleDeadlineLabel && (
              <p>
                <strong>Fecha límite del reporte de avances a la ARL:</strong>{' '}
                {articleDeadlineLabel}
              </p>
            )}
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setOfficialOpen(true)}
            >
              Ver formato oficial 0312
            </button>
            {rating !== 'aceptable' && (
              <Link
                to={`/app/sst/mejora?type=mejora&standard=7.1.4&new=1&title=${encodeURIComponent(
                  `Plan de mejoramiento ${assessment.year} · Artículo 28`,
                )}&description=${encodeURIComponent(
                  `Resultado de autoevaluación: ${formatPct(
                    assessment.compliance_pct,
                  )} · ${article.label}. ${article.action}${
                    articleDeadlineLabel
                      ? ` Fecha límite del reporte de avances a la ARL: ${articleDeadlineLabel}.`
                      : ''
                  }`,
                )}`}
                className="button button--primary button--small"
              >
                Crear plan de mejoramiento
              </Link>
            )}
          </div>
        </div>
      </details>

      {activityData && activityData.sites.length > 0 && (
        <div className="sst-sites-strip">
          <div className="sst-sites-strip__head">
            <div>
              <span className="eyebrow">Sedes de la empresa</span>
              <strong>
                {activityData.sites.length} sede(s), cada una con su propio
                riesgo y operación
              </strong>
            </div>
            <Link
              to="/app/sst/direccion?seccion=actividad-economica"
              className="button button--ghost button--small"
            >
              Configurar sedes
            </Link>
          </div>
          <div className="sst-sites-strip__grid">
            {activityData.sites.map((site) => (
              <button
                key={site.id}
                type="button"
                className="sst-site-card"
                onClick={() => setSelectedSite(site)}
                aria-label={`Abrir SG-SST de ${site.name}`}
              >
                <div className="sst-site-card__head">
                  <span
                    className={`badge ${site.is_main ? 'badge--sst' : 'badge--none'}`}
                  >
                    {site.is_main ? 'Principal' : 'Sede'}
                  </span>
                  <span className="badge badge--none">
                    Riesgo {site.effective_risk ?? '—'}
                  </span>
                </div>
                <strong>{site.name}</strong>
                <span className="table-secondary">
                  {site.activity_description ??
                    (activityData.main_activity
                      ? `Actividad de la empresa: ${activityData.main_activity.class_name}`
                      : 'Sin actividad específica')}
                </span>
                <span className="table-secondary">
                  {site.worker_count}{' '}
                  {site.worker_count === 1 ? 'trabajador' : 'trabajadores'}
                </span>
                <span className="sst-site-card__hint">
                  Abrir SG-SST de la sede →
                </span>
              </button>
            ))}
          </div>
          <p className="table-secondary sst-sites-strip__note">
            El cumplimiento legal se consolida por empresa; cada sede conserva
            su actividad, riesgo y operación. Las actividades críticas del
            perfil se pueden cargar por sede desde Actividad económica.
          </p>
        </div>
      )}

      <div className="sst-my-day">
        <div className="sst-my-day__head">
          <div>
            <span className="eyebrow">Mi día SST</span>
            <strong>Qué requiere atención hoy</strong>
          </div>
          <Link
            to="/app/sst/mejora"
            className="button button--ghost button--small"
          >
            Abrir plan de mejora
          </Link>
        </div>
        <div className="sst-my-day__grid">
          <article
            className={`sst-my-day__card${attention.overdue.length > 0 ? ' sst-my-day__card--danger' : ''}`}
          >
            <span className="stat-label">Estándares vencidos</span>
            <strong>{attention.overdue.length}</strong>
            <span className="table-secondary">
              Fecha compromiso anterior a hoy
            </span>
            <ul>
              {attention.overdue.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <span>
                    {item.code} · {item.title}
                  </span>
                  <span>{shortDate(item.due_date)}</span>
                </li>
              ))}
              {attention.overdue.length === 0 && (
                <li className="table-secondary">Nada vencido.</li>
              )}
            </ul>
          </article>
          <article className="sst-my-day__card">
            <span className="stat-label">Próximos 14 días</span>
            <strong>{attention.upcoming.length}</strong>
            <span className="table-secondary">Estándares por vencer</span>
            <ul>
              {attention.upcoming.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <span>
                    {item.code} · {item.title}
                  </span>
                  <span>{shortDate(item.due_date)}</span>
                </li>
              ))}
              {attention.upcoming.length === 0 && (
                <li className="table-secondary">Sin vencimientos próximos.</li>
              )}
            </ul>
          </article>
          <article
            className={`sst-my-day__card${attention.overdueActions.length > 0 ? ' sst-my-day__card--danger' : ''}`}
          >
            <span className="stat-label">Acciones abiertas</span>
            <strong>{attention.openActions.length}</strong>
            <span className="table-secondary">
              {attention.overdueActions.length} vencida(s)
            </span>
            <ul>
              {attention.openActions.slice(0, 3).map((record) => (
                <li key={record.id}>
                  <span>{record.title}</span>
                  <span>{shortDate(record.due_date)}</span>
                </li>
              ))}
              {attention.openActions.length === 0 && (
                <li className="table-secondary">Sin acciones abiertas.</li>
              )}
            </ul>
          </article>
        </div>
      </div>

      <div className="sst-phva-summary">
        {CYCLE_ORDER.map((cycle) => {
          const cycleView = allCycles.find((item) => item.cycle === cycle);
          if (!cycleView) return null;
          const cycleSummary = cycleSummaryByCycle.get(cycle);
          return (
            <a
              key={cycle}
              href={`#${cycle}`}
              className="sst-phva-summary__item"
            >
              <span>{cycleView.label}</span>
              <strong>{cycleView.items.length}</strong>
              <small>
                {cycleView.weight.toFixed(2)}% del plan
                {cycleSummary
                  ? ` · ${formatPct(cycleSummary.compliance_pct)} cumplimiento`
                  : ''}
              </small>
            </a>
          );
        })}
      </div>

      {!complete && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning">
            El mapa tiene {allItems.length} estándares y {uniqueCodes} códigos
            únicos. Se esperaban {expectedCount}. Revisa la configuración del
            año antes de usarlo como índice oficial.
          </Alert>
        </div>
      )}

      <div
        className="self-assessment-filters"
        style={{ padding: '0 16px 12px' }}
      >
        <input
          className="input"
          type="search"
          placeholder="Buscar por código, estándar o grupo…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Buscar estándar en el mapa PHVA"
        />
        <select
          className="input input--compact"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(
              event.target.value as 'all' | SstSelfAssessmentItemStatus,
            )
          }
          aria-label="Filtrar por estado de autoevaluación"
        >
          <option value="all">Todos los estados</option>
          <option value="pending">Pendientes</option>
          <option value="compliant">Cumplen</option>
          <option value="partial">Parciales</option>
          <option value="non_compliant">No cumplen</option>
          <option value="not_applicable">No aplica</option>
        </select>
        <select
          className="input input--compact"
          value={cycleFilter}
          onChange={(event) =>
            setCycleFilter(event.target.value as 'all' | SstSelfAssessmentCycle)
          }
          aria-label="Filtrar por ciclo PHVA"
        >
          <option value="all">Todos los ciclos</option>
          <option value="planear">Planear</option>
          <option value="hacer">Hacer</option>
          <option value="verificar">Verificar</option>
          <option value="actuar">Actuar</option>
        </select>
        <select
          className="input input--compact"
          value={sourceFilter}
          onChange={(event) =>
            setSourceFilter(event.target.value as 'all' | 'auto' | 'manual')
          }
          aria-label="Filtrar por fuente de evaluación"
        >
          <option value="all">Todas las fuentes</option>
          <option value="auto">Automáticos</option>
          <option value="manual">Manuales</option>
        </select>
        <span className="self-assessment-filter-count">
          {filteredItems.length} de {allItems.length}
        </span>
      </div>

      <div className="sst-phva-cycles">
        {cycles.length === 0 && (
          <div className="empty-state empty-state--compact">
            <h3>No hay estándares con esos filtros</h3>
            <p>Ajusta la búsqueda o limpia los filtros.</p>
          </div>
        )}
        {cycles.map((cycle) => (
          <section
            key={cycle.cycle}
            id={cycle.cycle}
            className="sst-phva-cycle"
            aria-labelledby={`phva-${cycle.cycle}`}
          >
            <div className="sst-phva-cycle__head">
              <div>
                <span className="eyebrow">Ciclo PHVA</span>
                <h3 id={`phva-${cycle.cycle}`}>{cycle.label}</h3>
                <p>{cycle.description}</p>
              </div>
              <span className="sst-phva-cycle__count">
                {cycle.items.length} estándares · {cycle.weight.toFixed(2)}%
                {cycleSummaryByCycle.get(cycle.cycle)
                  ? ` · ${formatPct(
                      cycleSummaryByCycle.get(cycle.cycle)!.compliance_pct,
                    )} cumplimiento`
                  : ''}
              </span>
            </div>

            {cycle.cycle === 'planear' && (
              <div className="sst-phva-planning-route">
                <SstPlanningChain
                  steps={planning.steps}
                  warning={planning.warning}
                  loading={planning.isLoading}
                  compact
                  linkSteps={false}
                  title="Ruta de planeación dentro de Planear"
                  description="La política define los objetivos; la evaluación inicial prioriza las brechas; el plan anual las convierte en actividades."
                />
              </div>
            )}

            {cycle.groups.map((group) => (
              <div className="sst-phva-group" key={group.key}>
                <div className="sst-phva-group__head">
                  <h4>{group.name}</h4>
                  <span>
                    {group.items.length} estándares · {group.weight.toFixed(2)}%
                  </span>
                </div>
                <div className="table-wrap">
                  <table className="data-table sst-phva-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Estándar</th>
                        <th className="table-number">Valor</th>
                        <th>Estado</th>
                        <th className="table-number">Puntaje</th>
                        <th>Acceso</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((item) => (
                        <tr key={item.code}>
                          <td className="table-primary" data-label="Código">
                            {item.code}
                          </td>
                          <td data-label="Estándar">
                            <div className="table-primary">{item.title}</div>
                            <div className="table-secondary">
                              {item.module_hint ?? 'Estándar del SG-SST'}
                            </div>
                          </td>
                          <td className="table-number" data-label="Valor">
                            {item.weight}
                          </td>
                          <td data-label="Estado">
                            <span className={STATUS_CLASSES[item.status]}>
                              {STATUS_LABELS[item.status]}
                            </span>
                            <div className="table-secondary">
                              {item.source === 'auto'
                                ? 'Calculado con datos'
                                : 'Evaluado manualmente'}
                              {item.manual_override ? ' · ajustado' : ''}
                            </div>
                          </td>
                          <td className="table-number" data-label="Puntaje">
                            {item.score}
                          </td>
                          <td className="table-actions" data-label="Acceso">
                            <Link
                              to={`/app/sst?seccion=estandares&estandar=${item.code}&year=${year}${
                                component ? `&componente=${component.id}` : ''
                              }`}
                              className="button button--primary button--small"
                              onClick={rememberMapState}
                            >
                              Abrir estándar
                            </Link>
                            <SstPinButton code={item.code} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>

      <SelfAssessmentOfficialForm
        open={officialOpen}
        onClose={() => setOfficialOpen(false)}
        data={data}
      />

      {selectedSite && (
        <SstSiteDashboardView
          site={selectedSite}
          year={year}
          onClose={() => setSelectedSite(null)}
        />
      )}

      <FullScreenView
        open={finalizeOpen}
        title="Finalizar autoevaluación"
        eyebrow={`Año ${year}`}
        onClose={() => setFinalizeOpen(false)}
      >
        <p>
          Vas a cerrar la autoevaluación de <strong>{year}</strong> con{' '}
          <strong>{formatPct(assessment.compliance_pct)}</strong> de
          cumplimiento y concepto{' '}
          <strong>{RATING_LABELS[rating] ?? rating}</strong>.
        </p>
        <p>
          Después de finalizar, los estándares y sus evidencias quedarán en solo
          lectura. El resultado servirá para el plan de mejoramiento y para los
          reportes del año.
        </p>
        {pendingCount > 0 ? (
          <Alert tone="warning" title="Aún hay estándares pendientes">
            Completa los {pendingCount} estándares pendientes antes de
            finalizar.
          </Alert>
        ) : (
          <Alert tone="info">
            Todos los estándares aplicables tienen un resultado registrado.
          </Alert>
        )}
        {partialCount > 0 && (
          <Alert tone="warning" title="Ítems parciales">
            Los {partialCount} ítems parciales se calificarán como{' '}
            <strong>No cumple</strong> en el formato oficial. Solo los ítems
            Cumple y No aplica reciben puntaje.
          </Alert>
        )}
        {actionError && (
          <Alert tone="error" onClose={() => setActionError(null)}>
            {actionError}
          </Alert>
        )}
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setFinalizeOpen(false)}
            disabled={finalizing}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => void handleFinalize()}
            disabled={finalizing || pendingCount > 0}
          >
            {finalizing ? 'Finalizando…' : 'Confirmar y finalizar'}
          </button>
        </div>
      </FullScreenView>
    </section>
  );
}
