import { createElement, Suspense } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetSstStandardWorkspaceQuery,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import { StandardConfigurationPending } from './StandardConfigurationPending';
import { STANDARD_BY_CODE } from './standardDefinitions.generated';
import { getStandardComponent } from './standardComponents.generated';
import {
  formatDateTime,
  isDateExpired,
  statusLabelEs,
} from './standardUi';
import { workspaceStatusClass } from './useStandardRecordForm';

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
  canManage,
}: {
  workspace: SstStandardWorkspaceResponse;
  canManage: boolean;
}) {
  const standard = workspace.standard;
  const definition = STANDARD_BY_CODE.get(standard.code);
  const auto = workspace.auto_evidence;
  const phase = definition?.phase ?? standard.phase;
  const record = workspace.record;

  return (
    <>
      <div className="panel-header">
        <div>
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
            <span className="badge badge--none">
              {standard.workspace_type === 'record'
                ? 'Registro específico'
                : standard.workspace_type === 'responsible'
                  ? 'Responsable SST'
                  : standard.workspace_type === 'resources'
                    ? 'Recursos y EPP'
                    : 'Alto riesgo'}
            </span>
            {workspace.assessment_finalized && (
              <span className="badge badge--self-finalized">Finalizada</span>
            )}
            {record?.manual_override && (
              <span className="badge badge--self-partial">Ajuste manual</span>
            )}
          </div>
        </div>
        <div className="row-actions">
          <Link
            to={`/app/sst/autoevaluacion?standard=${standard.code}`}
            className="button button--ghost button--small"
          >
            Volver a autoevaluación
          </Link>
          <Link
            to="/app/sst/estandares"
            className="button button--ghost button--small"
          >
            Todos los estándares
          </Link>
        </div>
      </div>

      <div className="standard-workspace-body">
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
                  ? 'Puedes registrar evidencia'
                  : 'Solo lectura'}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Registro</span>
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
            <span className="stat-label">Detección automática</span>
            <span className="stat-value">
              {auto ? statusLabelEs(auto.status) : 'Sin regla'}
            </span>
            <span className="stat-hint">
              {auto?.summary ??
                'Este estándar se sustenta con el registro y sus evidencias.'}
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
            title="Regla automática del estándar"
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
            La fecha compromiso era {record.due_date}. Actualiza el plan de
            acción o registra la evidencia pendiente.
          </Alert>
        )}
      </div>
    </>
  );
}

export function StandardWorkspacePage() {
  const { code = '' } = useParams();
  const [searchParams] = useSearchParams();
  const context = useAppSelector((state) => state.auth.context);
  const year = Number(searchParams.get('year')) || currentYear();
  const { data, isLoading, isError, error, refetch } =
    useGetSstStandardWorkspaceQuery(
      { code, year },
      { skip: !code || !/^\d+\.\d+\.\d+$/.test(code) },
    );
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;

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
            <p>Cargando criterio, evidencia y trazabilidad…</p>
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
            {queryErrorMessage(error, 'El estándar no tiene un componente disponible.')}
          </Alert>
          <div className="row-actions" style={{ marginTop: 12 }}>
            <Link to="/app/sst/autoevaluacion" className="button button--ghost">
              Volver a autoevaluación
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const Component = getStandardComponent(data.standard.code);

  return (
    <section className="panel panel--module standard-workspace">
      <WorkspaceHeader workspace={data} canManage={canManage} />
      {Component && (
        <Suspense fallback={<WorkspaceLoading />}>
          {createElement(Component, {
            workspace: data,
            canManage,
            onChanged: () => {
              void refetch();
            },
          })}
        </Suspense>
      )}
      {!Component && (
        <div className="standard-workspace-body">
          <StandardConfigurationPending code={data.standard.code} />
        </div>
      )}
    </section>
  );
}
