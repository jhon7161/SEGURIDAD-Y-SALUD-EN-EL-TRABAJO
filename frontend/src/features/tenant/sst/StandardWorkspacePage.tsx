import { createElement, Suspense, useLayoutEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetSstStandardWorkspaceQuery,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import { StandardAuditPanel } from './StandardAuditPanel';
import { StandardConfigurationPending } from './StandardConfigurationPending';
import {
  STANDARD_BY_CODE,
  STANDARD_DEFINITIONS,
} from './standardDefinitions.generated';
import { getStandardComponent } from './standardComponents.generated';
import { StandardGuidancePanel } from './StandardGuidancePanel';
import { StandardHistoryPanel } from './StandardHistoryPanel';
import { StandardMinistryPackage } from './StandardMinistryPackage';
import { StandardOverridePanel } from './StandardOverridePanel';
import { SST_DOMAINS } from './sstDomains';
import {
  auditResultClass,
  auditResultLabel,
  formatDate,
  formatDateTime,
  isDateExpired,
  statusLabelEs,
} from './standardUi';
import { workspaceStatusClass } from './useStandardRecordForm';

type WorkspaceTab = 'registro' | 'guia' | 'historial' | 'auditoria' | 'paquete';

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'registro', label: 'Registro y evidencias' },
  { id: 'guia', label: 'Guía' },
  { id: 'historial', label: 'Historial' },
  { id: 'auditoria', label: 'Auditoría' },
  { id: 'paquete', label: 'Paquete Ministerio' },
];

function currentYear(): number {
  return new Date().getFullYear();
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
  domain,
  embedded = false,
  onBack,
}: {
  workspace: SstStandardWorkspaceResponse;
  canAudit: boolean;
  onOpenAudit: () => void;
  previous: { code: string; title: string } | null;
  next: { code: string; title: string } | null;
  year: number;
  position: { index: number; total: number };
  domain: { id: string; title: string } | null;
  embedded?: boolean;
  onBack?: () => void;
}) {
  const standard = workspace.standard;
  const definition = STANDARD_BY_CODE.get(standard.code);
  const phase = definition?.phase ?? standard.phase;
  const record = workspace.record;
  const latestAudit = workspace.audits[0] ?? null;

  return (
    <div className="panel-header">
      <div>
        {!embedded && (
          <div className="standard-workspace-breadcrumb">
            <Link to="/app/sst">Tablero SST</Link>
            <span aria-hidden="true">/</span>
            {domain ? (
              <>
                <Link to={`/app/sst/dominios/${domain.id}`}>
                  {domain.title}
                </Link>
                <span aria-hidden="true">/</span>
              </>
            ) : null}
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
          <span className="badge badge--custom">Fase {phase}</span>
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
        {embedded && onBack ? (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onBack}
          >
            ← Volver a estándares
          </button>
        ) : (
          <Link
            to="/app/sst"
            className="button button--ghost button--small"
          >
            ← Volver al tablero
          </Link>
        )}
        {!embedded && previous && (
          <Link
            to={`/app/sst/cumplimiento/estandares/${previous.code}?year=${year}`}
            className="button button--ghost button--small"
            title={`Anterior: ${previous.code} · ${previous.title}`}
          >
            ← {previous.code}
          </Link>
        )}
        {!embedded && next && (
          <Link
            to={`/app/sst/cumplimiento/estandares/${next.code}?year=${year}`}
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
              to="/app/sst/cumplimiento/auditoria"
              className="button button--ghost button--small"
            >
              Panel de auditoría
            </Link>
            <Link
              to="/app/sst/cumplimiento/mapa"
              className="button button--ghost button--small"
            >
              Mapa PHVA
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
          <span className="stat-label">Evidencias firmadas</span>
          <span className="stat-value">{workspace.evidence.length}</span>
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
            !standard.action_path.includes('/sst/estandares') && (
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
    </div>
  );
}

interface StandardWorkspaceProps {
  code: string;
  year: number;
  requestedTab?: string | null;
  embedded?: boolean;
  onBack?: () => void;
}

export function StandardWorkspace({
  code,
  year,
  requestedTab,
  embedded = false,
  onBack,
}: StandardWorkspaceProps) {
  const context = useAppSelector((state) => state.auth.context);
  const initialTab: WorkspaceTab =
    requestedTab && TABS.some((tab) => tab.id === requestedTab)
      ? (requestedTab as WorkspaceTab)
      : 'registro';
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const orderedStandards = useMemo(
    () =>
      [...STANDARD_DEFINITIONS].sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true }),
      ),
    [],
  );
  const { data, isLoading, isError, error, refetch } =
    useGetSstStandardWorkspaceQuery(
      { code, year },
      { skip: !code || !/^\d+\.\d+\.\d+$/.test(code) },
    );
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const canAudit =
    (context?.permissions.includes('sst.audit') ?? false) &&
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

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Estándar</span>
            <h2>Componente dedicado del estándar</h2>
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
          <Alert tone="error" title="Error al cargar el componente">
            {queryErrorMessage(
              error,
              'El estándar no tiene un componente disponible.',
            )}
          </Alert>
          <div className="row-actions" style={{ marginTop: 12 }}>
            <Link to="/app/sst/cumplimiento/mapa" className="button button--ghost">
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
  const domain =
    SST_DOMAINS.find((item) => item.standards.includes(data.standard.code)) ??
    null;

  return (
    <section
      className={
        embedded
          ? 'standard-workspace standard-workspace--embedded'
          : 'panel panel--module standard-workspace'
      }
    >
      <WorkspaceHeader
        workspace={data}
        canAudit={canAudit}
        onOpenAudit={() => setTab('auditoria')}
        previous={previous}
        next={next}
        year={year}
        position={{
          index: standardIndex >= 0 ? standardIndex + 1 : 1,
          total: orderedStandards.length,
        }}
        domain={domain}
        embedded={embedded}
        onBack={onBack}
      />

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
                onClick={() => setTab(item.id)}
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

        {tab === 'registro' && (
          <div className="standard-workspace-body">
            {Component ? (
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
    </section>
  );
}

export function StandardWorkspacePage() {
  const { code = '' } = useParams();
  const [searchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || currentYear();
  return (
    <StandardWorkspace
      code={code}
      year={year}
      requestedTab={searchParams.get('tab')}
    />
  );
}
