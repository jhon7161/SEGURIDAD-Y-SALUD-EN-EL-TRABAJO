import { evidenceStatus } from './evidenceStatus';
import { currentYear as colombiaCurrentYear } from '../../../lib/year';
import {
  createElement,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetSstStandardWorkspaceQuery,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import { EstandarConexionesPanel } from './EstandarConexionesPanel';
import { StandardAuditPanel } from './StandardAuditPanel';
import { StandardConcreteSummary } from './StandardConcreteSummary';
import { StandardConfigurationPending } from './StandardConfigurationPending';
import { StandardEvidencePanel } from './StandardEvidencePanel';
import {
  STANDARD_BY_CODE,
  STANDARD_DEFINITIONS,
} from './standardDefinitions.generated';
import { getStandardComponent } from './standardComponents.generated';
import { StandardGuidancePanel } from './StandardGuidancePanel';
import { StandardHistoryPanel } from './StandardHistoryPanel';
import { StandardPayloadView } from './StandardPayloadView';
import { StandardMinistryPackage } from './StandardMinistryPackage';
import { StandardOverridePanel } from './StandardOverridePanel';
import { SstPinButton } from './SstPinnedStandards';
import {
  auditResultClass,
  auditResultLabel,
  formatDate,
  formatDateTime,
  isDateExpired,
  statusLabelEs,
} from './standardUi';
import { workspaceStatusClass } from './useStandardRecordForm';
import { StandardDirtyContext } from './StandardDirtyContext';
import { StandardLegalCard, StandardRecordStatus } from './StandardRecordStatus';
import { Standard112LegalSections } from './Standard112LegalSections';
import { SstLegalReferencePanels } from './components/SstLegalReferencePanels';
import { PLANNING_CODES } from './planning';

const PLANNING_CODE_SET = new Set<string>(PLANNING_CODES);

type WorkspaceTab =
  | 'registro'
  | 'conexiones'
  | 'guia'
  | 'historial'
  | 'auditoria'
  | 'paquete';

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'registro', label: 'Registro y evidencias' },
  { id: 'conexiones', label: 'Conexiones' },
  { id: 'guia', label: 'Guía' },
  { id: 'historial', label: 'Historial' },
  { id: 'auditoria', label: 'Auditoría' },
  { id: 'paquete', label: 'Paquete Ministerio' },
];

function currentYear(): number {
  return colombiaCurrentYear;
}

function WorkspaceLoading() {
  return (
    <div className="standard-workspace-loading">
      <div className="table-loading">Cargando el componente dedicado…</div>
    </div>
  );
}

function WorkspaceHeader({
  workspace,
  canAudit,
  onOpenAudit,
  previous,
  next,
  year,
  position,
  embedded = false,
  onBack,
  standardQuery,
}: {
  workspace: SstStandardWorkspaceResponse;
  canAudit: boolean;
  onOpenAudit: () => void;
  previous: { code: string; title: string } | null;
  next: { code: string; title: string } | null;
  year: number;
  position: { index: number; total: number };
  embedded?: boolean;
  onBack?: () => void;
  standardQuery: string;
}) {
  const standard = workspace.standard;
  const record = workspace.record;
  const latestAudit = workspace.audits[0] ?? null;

  return (
    <div className="panel-header">
      <div>
        {!embedded && (
          <div className="standard-workspace-breadcrumb">
            <span className="standard-workspace-breadcrumb__root">
              Mapa PHVA
            </span>
            <span aria-hidden="true">/</span>
            <span>Estándar {standard.code}</span>
          </div>
        )}
        <span className="module-chip">SST · Estándar {standard.code}</span>
        <h2>{standard.title}</h2>
        <p>{standard.description}</p>
        <div className="row-actions" style={{ marginTop: 10 }}>
          <span className={workspaceStatusClass(workspace.effective_status)}>
            {statusLabelEs(workspace.effective_status)}
          </span>
          <span className="badge badge--sst">{standard.cycle}</span>
          <span className="badge badge--none">{standard.group_name}</span>
          <span className="badge badge--none">Peso {standard.weight}</span>
          {latestAudit && (
            <span className={auditResultClass(latestAudit.result)}>
              Auditoría: {auditResultLabel(latestAudit.result)}
            </span>
          )}
          {workspace.assessment_finalized && (
            <span className="badge badge--self-finalized">Finalizada</span>
          )}
          {record?.manual_override && (
            <span className="badge badge--self-partial">Ajuste manual</span>
          )}
        </div>
      </div>
      <div className="row-actions">
        <SstPinButton code={standard.code} />
        {embedded ? (
          onBack ? (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onBack}
            >
              ← Volver al mapa PHVA
            </button>
          ) : null
        ) : (
          <Link
            to={`/app/sst?seccion=mapa&year=${year}`}
            className="button button--primary button--small"
          >
            ← Volver al mapa PHVA
          </Link>
        )}
        {!embedded && previous && (
          <Link
            to={`/app/sst?seccion=estandares&estandar=${previous.code}&${standardQuery}`}
            className="button button--ghost button--small"
            title={`Anterior: ${previous.code} · ${previous.title}`}
          >
            ← {previous.code}
          </Link>
        )}
        {!embedded && next && (
          <Link
            to={`/app/sst?seccion=estandares&estandar=${next.code}&${standardQuery}`}
            className="button button--ghost button--small"
            title={`Siguiente: ${next.code} · ${next.title}`}
          >
            {next.code} →
          </Link>
        )}
        <span className="badge badge--none">
          Estándar {position.index} de {position.total}
        </span>
        {canAudit && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={onOpenAudit}
          >
            Evaluar como auditor
          </button>
        )}
        {!embedded && (
          <>
            <Link
              to="/app/sst?seccion=auditoria"
              className="button button--ghost button--small"
            >
              Panel de auditoría
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function OverviewTab({
  workspace,
  canManage,
}: {
  workspace: SstStandardWorkspaceResponse;
  canManage: boolean;
}) {
  const standard = workspace.standard;
  const definition = STANDARD_BY_CODE.get(standard.code);
  const auto = workspace.auto_evidence;
  const record = workspace.record;
  const latestAudit = workspace.audits[0] ?? null;

  return (
    <div className="standard-workspace-body">
      <StandardGuidancePanel code={standard.code} />

      {standard.code === '2.7.1' && <SstLegalReferencePanels />}

      <div className="stats-grid standard-workspace-stats">
        <div className="stat-card stat-card--accent">
          <span className="stat-label">Estado efectivo</span>
          <span className="stat-value">
            {statusLabelEs(workspace.effective_status)}
          </span>
          <span className="stat-hint">
            {workspace.assessment_finalized
              ? 'Autoevaluación finalizada'
              : canManage
                ? 'La empresa puede registrar evidencia'
                : 'Consulta de evidencia'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Registro de la empresa</span>
          <span className="stat-value">
            {record
              ? record.status === 'complete'
                ? 'Completo'
                : record.status === 'in_progress'
                  ? 'En progreso'
                  : record.status === 'verified'
                    ? 'Verificado'
                    : 'Borrador'
              : 'Sin iniciar'}
          </span>
          <span className="stat-hint">
            {record
              ? `Actualizado ${formatDateTime(record.updated_at)}`
              : 'Diligencia el componente para iniciar'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{workspace.cycle_closed ? 'Soportes históricos' : 'Soportes válidos en ' + workspace.year}</span>
          <span className="stat-value">
            {workspace.cycle_closed ? workspace.evidence.length : (
              <>{workspace.evidence.filter(item => item.year === workspace.year && evidenceStatus(item).eligible).length} de {workspace.evidence.length}</>
            )}
          </span>
          <span className="stat-hint">
            {workspace.history.length} cambio(s) trazados
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Auditoría del Ministerio</span>
          <span className="stat-value">
            {latestAudit ? auditResultLabel(latestAudit.result) : 'Sin evaluar'}
          </span>
          <span className="stat-hint">
            {latestAudit
              ? `${latestAudit.auditor_name} · ${formatDate(latestAudit.audit_date)}`
              : 'Pendiente de evaluación externa'}
          </span>
        </div>
      </div>

      <div className="standard-criterion-grid">
        <div className="standard-criterion-card">
          <span className="eyebrow">Criterio de verificación</span>
          <p>
            {standard.verification_criteria ??
              'El criterio se documenta con la evidencia específica del componente.'}
          </p>
        </div>
        <div className="standard-criterion-card">
          <span className="eyebrow">Qué debe demostrar</span>
          <p>
            {definition?.fields.length
              ? `${definition.fields.length} campos propios del estándar, evidencia firmada, responsable y fechas.`
              : standard.module_hint ??
                'Componente especializado con evidencia propia del estándar.'}
          </p>
          {standard.action_path &&
            !standard.action_path.includes('/estandares/') && (
              <Link
                to={standard.action_path}
                className="button button--ghost button--small"
              >
                {standard.action_label ?? 'Abrir módulo relacionado'}
              </Link>
            )}
        </div>
      </div>

      {auto && (
        <Alert
          tone={
            auto.status === 'non_compliant'
              ? 'error'
              : auto.status === 'partial'
                ? 'warning'
                : 'info'
          }
          title="Detección automática"
        >
          <p>{auto.summary}</p>
          <div className="row-actions">
            {Object.entries(auto.metrics).map(([key, value]) => (
              <span key={key} className="badge badge--none">
                {key}: {value}
              </span>
            ))}
          </div>
        </Alert>
      )}
      {record?.manual_override && record.override_status && (
        <Alert tone="warning" title="Ajuste manual vigente">
          Estado {statusLabelEs(record.override_status)}. Motivo:{' '}
          {record.override_reason ?? 'Sin motivo'} ·{' '}
          {formatDateTime(record.override_at)}
        </Alert>
      )}
      {record?.due_date && isDateExpired(record.due_date) && (
        <Alert tone="warning" title="Fecha compromiso vencida">
          La fecha compromiso era {formatDate(record.due_date)}. Actualiza el
          plan de acción o registra la evidencia pendiente.
        </Alert>
      )}
      {latestAudit && latestAudit.status === 'issued' && (
        <Alert tone="warning" title="Recomendación de auditoría abierta">
          {latestAudit.recommendation} · Fecha compromiso:{' '}
          {formatDate(latestAudit.due_date)}.
        </Alert>
      )}
      {standard.code === '1.1.2' && <Standard112LegalSections />}
      <StandardLegalCard workspace={workspace} />
    </div>
  );
}

interface StandardWorkspaceProps {
  code: string;
  year: number;
  requestedTab?: string | null;
  embedded?: boolean;
  onBack?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  syncTabToUrl?: boolean;
}

export function StandardWorkspace({
  code,
  year,
  requestedTab,
  embedded = false,
  onBack,
  onDirtyChange,
  syncTabToUrl = false,
}: StandardWorkspaceProps) {
  const context = useAppSelector((state) => state.auth.context);
  const [workspaceParams, setWorkspaceParams] = useSearchParams();
  const initialTab: WorkspaceTab =
    requestedTab && TABS.some((tab) => tab.id === requestedTab)
      ? (requestedTab as WorkspaceTab)
      : 'registro';
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  function selectTab(nextTab: WorkspaceTab) {
    setTab(nextTab);
    if (!syncTabToUrl) return;
    const next = new URLSearchParams(workspaceParams);
    next.set('tab', nextTab);
    setWorkspaceParams(next, { replace: true });
  }
  const orderedStandards = useMemo(
    () =>
      [...STANDARD_DEFINITIONS].sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true }),
      ),
    [],
  );
  const standardQuery = useMemo(
    () => new URLSearchParams({ year: String(year) }).toString(),
    [year],
  );
  const { currentData: data, isLoading, isFetching, isError, error, refetch } =
    useGetSstStandardWorkspaceQuery(
      { code, year },
      { skip: !code || !/^\d+\.\d+\.\d+$/.test(code) },
    );
  const canManage =
    !data?.cycle_closed && (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const canAudit =
    !data?.cycle_closed && (context?.permissions.includes('sst.audit') ?? false) &&
    !context?.read_only;
  const canViewOverride = Boolean(
    canManage ||
      canAudit ||
      (context?.roles ?? []).some((role) =>
        [
          'company_admin',
          'site_admin',
          'sst_manager',
          'hr_manager',
          'national_hr_manager',
          'national_sst_coordinator',
        ].includes(role),
      ),
  );

  useLayoutEffect(() => {
    const nextTab =
      requestedTab && TABS.some((item) => item.id === requestedTab)
        ? (requestedTab as WorkspaceTab)
        : 'registro';
    setTab(nextTab);
    if (!embedded) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [embedded, requestedTab, code]);

  const containerRef = useRef<HTMLElement | null>(null);
  const [dirtyKeys, setDirtyKeys] = useState<Record<string, true>>({});
  const reportDirty = useCallback((key: string, dirty: boolean) => {
    setDirtyKeys((current) => {
      if (dirty === Boolean(current[key])) return current;
      const next = { ...current };
      if (dirty) next[key] = true;
      else delete next[key];
      return next;
    });
  }, []);
  const dirtyReporter = useMemo(() => ({ report: reportDirty }), [reportDirty]);
  const isDirty = Object.keys(dirtyKeys).length > 0;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(
    () => () => {
      onDirtyChange?.(false);
    },
    [onDirtyChange],
  );

  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 's'
      ) {
        return;
      }
      const target =
        containerRef.current?.querySelector<HTMLButtonElement>(
          '.full-screen-view [data-standard-save="primary"]:not(:disabled)',
        ) ??
        containerRef.current?.querySelector<HTMLButtonElement>(
          '[data-standard-save="primary"]:not(:disabled)',
        );
      if (!target) return;
      event.preventDefault();
      target.click();
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  if (!code || !/^\d+\.\d+\.\d+$/.test(code)) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 24 }}>
          <Alert tone="error" title="Código de estándar inválido">
            La ruta debe incluir un código con el formato 1.1.1.
          </Alert>
        </div>
      </section>
    );
  }

  if (isLoading || (isFetching && !data)) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Estándar</span>
            <h2>Estándar {code}</h2>
            <p>Cargando guía, evidencia y trazabilidad…</p>
          </div>
        </div>
        <WorkspaceLoading />
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Estándar</span>
            <h2>No se pudo abrir el estándar</h2>
          </div>
        </div>
        <div style={{ padding: 24 }}>
          <Alert tone="error" title="Error al cargar el estándar">
            {queryErrorMessage(
              error,
              'El estándar no tiene contenido disponible.',
            )}
          </Alert>
          <div className="row-actions" style={{ marginTop: 12 }}>
            <Link
              to={`/app/sst?seccion=mapa&year=${year}`}
              className="button button--ghost"
            >
              Volver al mapa PHVA
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const Component = getStandardComponent(data.standard.code);
  const standardIndex = orderedStandards.findIndex(
    (standard) => standard.code === data.standard.code,
  );
  const previous =
    standardIndex > 0 ? orderedStandards[standardIndex - 1] : null;
  const next =
    standardIndex >= 0 && standardIndex < orderedStandards.length - 1
      ? orderedStandards[standardIndex + 1]
      : null;
  const visiblePrevious =
    PLANNING_CODE_SET.has(data.standard.code) &&
    previous &&
    PLANNING_CODE_SET.has(previous.code)
      ? null
      : previous;
  const visibleNext =
    PLANNING_CODE_SET.has(data.standard.code) &&
    next &&
    PLANNING_CODE_SET.has(next.code)
      ? null
      : next;

  return (
    <StandardDirtyContext.Provider value={dirtyReporter}>
    <section
      ref={containerRef}
      className={
        embedded
          ? 'standard-workspace standard-workspace--embedded'
          : 'panel panel--module standard-workspace'
      }
    >
      <WorkspaceHeader
        workspace={data}
        canAudit={canAudit}
        onOpenAudit={() => selectTab('auditoria')}
        previous={visiblePrevious}
        next={visibleNext}
        year={year}
        position={{
          index: standardIndex >= 0 ? standardIndex + 1 : 1,
          total: orderedStandards.length,
        }}
        embedded={embedded}
        onBack={onBack}
        standardQuery={standardQuery}
      />

      {data.standard.code === '2.1.1' &&
        data.assessment_item?.manual_override &&
        data.assessment_item.override_reason === 'Evidencia registrada en el componente 2.1.1' && (
          <Alert tone="warning" title="Calificación anterior de la política por revisar">
            El guardado de la ficha pudo dejar una calificación manual en {data.year}.
            {data.cycle_closed || data.assessment_finalized
              ? ' Se conserva el resultado histórico. Consulta la publicación y el PDF firmado con el responsable de SST.'
              : ' El recálculo conserva ese valor. Revisa la publicación y el PDF firmado con el responsable de SST antes del cierre.'}
          </Alert>
        )}
      {!data.cycle_closed && !data.assessment_finalized && data.standard.auto_rule &&
        data.assessment_item?.manual_override && !data.assessment_item.override_reason?.trim() && (
          <Alert tone="warning" title="Ajuste de autoevaluación sin justificación">
            El estándar {data.standard.code} tiene una calificación manual en {data.year}.
            El recálculo automático conserva ese valor. Revisa el soporte y el motivo
            del ajuste con el responsable de SST antes del cierre.
          </Alert>
        )}
      {!data.cycle_closed && data.record?.responsible_employee_id && !data.record.responsible_user_id && (
        <Alert tone="warning" title="Responsable sin usuario asignado en la ficha">
          La ficha identifica al colaborador, pero no tiene una cuenta para notificarle la tarea.
          Confirma la entrega por otro canal o vincula su usuario y actualiza la asignación.
        </Alert>
      )}
      {data.unassigned_record && (
        <details className="form-section standard-panel">
          <summary>Ficha anterior sin vigencia asignada · Solo lectura</summary>
          <p>Última edición {formatDateTime(data.unassigned_record.updated_at)}.
            Esta ficha se conserva como referencia. No acredita cumplimiento en {year}.</p>
          {data.unassigned_record.summary && <p>{data.unassigned_record.summary}</p>}
          <StandardPayloadView payload={data.unassigned_record.payload} fieldSchema={data.standard.field_schema} />
        </details>
      )}
      {data.cycle_closed && (
        <Alert tone="info" title={`Vigencia ${year} · Solo lectura`}>
          {data.historical_source === 'unavailable'
            ? 'No se conservó una versión verificable de la ficha anterior al cierre.'
            : data.historical_source === 'history'
              ? 'Se muestra la última versión del historial anterior al cierre. Puede faltar información del responsable o de los ajustes manuales.'
              : 'Se muestra la ficha disponible al cierre. Los datos operativos actuales no se recalculan.'}
        </Alert>
      )}
      <div className="standard-workspace-layout standard-workspace-layout--full">
        <div className="standard-workspace-main">
          <div className="standard-tabbar" role="tablist" aria-label="Secciones del estándar">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`standard-tab-${item.id}`}
                aria-selected={tab === item.id}
                aria-controls={`standard-panel-${item.id}`}
                className={`standard-tab${tab === item.id ? ' standard-tab--active' : ''}`}
                onClick={() => selectTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

      <div
        role="tabpanel"
        id={`standard-panel-${tab}`}
        aria-labelledby={`standard-tab-${tab}`}
        className="standard-tab-panel"
      >
        {tab === 'guia' && (
          <OverviewTab workspace={data} canManage={canManage} />
        )}

        {tab === 'conexiones' && (
          <div className="standard-workspace-body">
            <EstandarConexionesPanel code={data.standard.code} year={year} />
          </div>
        )}

        {tab === 'registro' && (
          <div className="standard-workspace-body">
            <StandardConcreteSummary
              code={data.standard.code}
              onOpenGuide={() => selectTab('guia')}
              onOpenEvidence={() => setEvidenceOpen(true)}
              evidenceLabel={
                canManage && data.can_edit
                  ? 'Agregar evidencia del estándar'
                  : 'Ver evidencias del estándar'
              }
            />
            {!data.cycle_closed && <StandardRecordStatus workspace={data} />}
            {data.cycle_closed ? (
              data.record && (
                <section className="form-section standard-panel">
                  <h3>Ficha al cierre · {formatDateTime(data.record.updated_at)}</h3>
                  {data.record.summary && <p>{data.record.summary}</p>}
                  <StandardPayloadView
                    payload={data.record.payload}
                    fieldSchema={data.standard.field_schema}
                  />
                </section>
              )
            ) : Component ? (
              <Suspense fallback={<WorkspaceLoading />}>
                {createElement(Component, {
                  workspace: data,
                  canManage,
                  onChanged: () => {
                    void refetch();
                  },
                })}
              </Suspense>
            ) : (
              <StandardConfigurationPending code={data.standard.code} />
            )}
          </div>
        )}

        {tab === 'historial' && (
          <div className="standard-workspace-body">
            <StandardHistoryPanel workspace={data} />
          </div>
        )}

        {tab === 'auditoria' && (
          <div className="standard-workspace-body">
            <StandardAuditPanel
              workspace={data}
              canAudit={canAudit}
              onChanged={() => {
                void refetch();
              }}
            />
            {canViewOverride && (
              <StandardOverridePanel
                key={`override-${data.standard.code}`}
                workspace={data}
                canManage={canManage}
                onChanged={() => {
                  void refetch();
                }}
              />
            )}
          </div>
        )}

        {tab === 'paquete' && (
          <div className="standard-workspace-body">
            <StandardMinistryPackage workspace={data} />
          </div>
        )}
          </div>
        </div>
      </div>
      {isDirty && (
        <div className="standard-dirty-bar" role="status" aria-live="polite">
          <span>
            <strong>Cambios sin guardar</strong> en este estándar.
          </span>
          <span className="standard-dirty-bar__hint">
            Usa Guardar del estándar o Ctrl + S
          </span>
        </div>
      )}
      <FullScreenView
        open={evidenceOpen}
        title="Evidencias específicas del estándar"
        eyebrow={`${data.standard.code} · ${data.standard.title}`}
        onClose={() => setEvidenceOpen(false)}
      >
        <StandardEvidencePanel
          key={`${data.standard.code}-${data.year}`}
          workspace={data}
          canManage={canManage}
          onChanged={() => {
            void refetch();
          }}
          embedded
        />
      </FullScreenView>
    </section>
    </StandardDirtyContext.Provider>
  );
}

export function StandardWorkspacePage({
  code: codeProp,
}: {
  code?: string;
} = {}) {
  const { code: routeCode = '' } = useParams();
  const code = codeProp ?? routeCode;
  const [searchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || currentYear();
  return (
    <StandardWorkspace
      code={code}
      year={year}
      requestedTab={searchParams.get('tab') as string | null}
      syncTabToUrl
    />
  );
}
