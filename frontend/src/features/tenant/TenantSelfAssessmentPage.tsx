import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { Modal } from '../../components/Modal';
import {
  useFinalizeSstSelfAssessmentMutation,
  useGetSstEconomicActivityQuery,
  useGetSstSelfAssessmentQuery,
  useRecalculateSstSelfAssessmentMutation,
  useUpdateSstSelfAssessmentItemMutation,
  type SstSelfAssessmentCycle,
  type SstSelfAssessmentItem,
  type SstSelfAssessmentItemStatus,
} from '../api/tenantApi';

const STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial',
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

const CYCLE_LABELS: Record<SstSelfAssessmentCycle, string> = {
  planear: 'Planear',
  hacer: 'Hacer',
  verificar: 'Verificar',
  actuar: 'Actuar',
};

const VERIFICATION_LABELS: Record<string, string> = {
  auto: 'Automático',
  mixed: 'Semiautomático',
  manual: 'Manual',
};

function formatPct(value: number): string {
  return `${Number(value).toFixed(1)}%`;
}

function toneForPct(value: number): string {
  if (value < 60) return 'critical';
  if (value <= 85) return 'moderate';
  return 'acceptable';
}

function planExplanation(
  set: string,
  risk: string,
  workers: number,
): string {
  if (set === 'large_60') {
    if (risk === 'IV' || risk === 'V') {
      return `Por tener riesgo ${risk}, aplican los 60 estándares aunque la empresa tenga ${workers} ${
        workers === 1 ? 'trabajador' : 'trabajadores'
      }.`;
    }
    return `Por tener más de 50 trabajadores, aplican los 60 estándares.`;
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
    'Peso',
    'Estado',
    'Fuente',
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
    item.source === 'auto' ? 'Automático' : 'Manual',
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

export function TenantSelfAssessmentPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SstSelfAssessmentItemStatus>(
    'all',
  );
  const [sourceFilter, setSourceFilter] = useState<'all' | 'auto' | 'manual'>(
    'all',
  );
  const [cycleFilter, setCycleFilter] = useState<'all' | SstSelfAssessmentCycle>(
    'all',
  );
  const [editing, setEditing] = useState<SstSelfAssessmentItem | null>(null);
  const [form, setForm] = useState({
    status: 'pending' as SstSelfAssessmentItemStatus,
    evidence: '',
    evidence_url: '',
    responsible: '',
    due_date: '',
    notes: '',
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [finalizeOpen, setFinalizeOpen] = useState(false);

  const { data, isLoading, isError, error } = useGetSstSelfAssessmentQuery({
    year,
  });
  const { data: activityData } = useGetSstEconomicActivityQuery();
  const [updateItem, { isLoading: saving }] =
    useUpdateSstSelfAssessmentItemMutation();
  const [recalculate, { isLoading: recalculating }] =
    useRecalculateSstSelfAssessmentMutation();
  const [finalize, { isLoading: finalizing }] =
    useFinalizeSstSelfAssessmentMutation();

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const isFinalized = data?.assessment.status === 'finalized';
  const formDisabled = isFinalized || !canManage;
  const items = data?.items ?? [];
  const summary = data?.summary;
  const assessment = data?.assessment;
  const focusCode = searchParams.get('standard');

  useEffect(() => {
    if (!focusCode || !data) return;
    const element = document.getElementById(`standard-${focusCode}`);
    element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focusCode, data]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (cycleFilter !== 'all' && item.cycle !== cycleFilter) return false;
      if (!term) return true;
      return (
        item.code.toLowerCase().includes(term) ||
        item.title.toLowerCase().includes(term) ||
        item.group_name.toLowerCase().includes(term) ||
        (item.module_hint ?? '').toLowerCase().includes(term)
      );
    });
  }, [items, search, statusFilter, sourceFilter, cycleFilter]);

  const grouped = useMemo(() => {
    const cycles = new Map<
      string,
      {
        cycle: SstSelfAssessmentCycle;
        label: string;
        groups: Map<string, { name: string; items: SstSelfAssessmentItem[] }>;
      }
    >();
    for (const item of filteredItems) {
      let cycle = cycles.get(item.cycle);
      if (!cycle) {
        cycle = {
          cycle: item.cycle,
          label: CYCLE_LABELS[item.cycle] ?? item.cycle,
          groups: new Map(),
        };
        cycles.set(item.cycle, cycle);
      }
      let group = cycle.groups.get(item.group_code);
      if (!group) {
        group = { name: item.group_name, items: [] };
        cycle.groups.set(item.group_code, group);
      }
      group.items.push(item);
    }
    return Array.from(cycles.values());
  }, [filteredItems]);

  function openEdit(item: SstSelfAssessmentItem) {
    setEditing(item);
    setActionError(null);
    setForm({
      status: item.status,
      evidence: item.evidence ?? '',
      evidence_url: item.evidence_url ?? '',
      responsible: item.responsible ?? '',
      due_date: item.due_date ?? '',
      notes: item.notes ?? '',
    });
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!editing || formDisabled) return;
    setActionError(null);
    try {
      await updateItem({
        id: editing.id,
        body: {
          status: form.status,
          evidence: form.evidence.trim() || null,
          evidence_url: form.evidence_url.trim() || null,
          responsible: form.responsible.trim() || null,
          due_date: form.due_date || null,
          notes: form.notes.trim() || null,
        },
      }).unwrap();
      setEditing(null);
      setNotice('Estándar actualizado y porcentaje recalculado.');
    } catch (err) {
      setActionError(queryErrorMessage(err));
    }
  }

  async function handleRecalculate() {
    setActionError(null);
    setNotice(null);
    try {
      await recalculate({ year }).unwrap();
      setNotice(
        'Evidencia automática actualizada. Las evaluaciones manuales se conservaron.',
      );
    } catch (err) {
      setActionError(queryErrorMessage(err));
    }
  }

  async function handleFinalize() {
    setActionError(null);
    try {
      await finalize({ year }).unwrap();
      setFinalizeOpen(false);
      setNotice('Autoevaluación finalizada. Quedó registrada para el año seleccionado.');
    } catch (err) {
      setActionError(queryErrorMessage(err));
    }
  }

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Autoevaluación</span>
            <h2>Autoevaluación de estándares mínimos</h2>
            <p>Cargando la evaluación y los datos automáticos de la empresa…</p>
          </div>
        </div>
        <div className="table-loading">Cargando autoevaluación…</div>
      </section>
    );
  }

  if (isError || !data || !assessment || !summary) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Autoevaluación</span>
            <h2>Autoevaluación de estándares mínimos</h2>
          </div>
        </div>
        <div style={{ padding: 24 }}>
          <Alert tone="error" title="No se pudo cargar la autoevaluación">
            {queryErrorMessage(error)}
          </Alert>
        </div>
      </section>
    );
  }

  const pendingCount = summary.pending;
  const rating = assessment.rating ?? summary.rating ?? 'critico';
  const complianceTone = toneForPct(assessment.compliance_pct);
  const planLabel = PLAN_LABELS[assessment.standard_set] ?? assessment.standard_set;
  const finalizedDate = assessment.finalized_at
    ? new Intl.DateTimeFormat('es-CO', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(assessment.finalized_at))
    : null;

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Autoevaluación</span>
          <h2>Autoevaluación de estándares mínimos</h2>
          <p>
            Resolución 0312 de 2019 · Tabla de Valores del artículo 27. El
            porcentaje se calcula sobre los estándares aplicables a tu plan.
          </p>
        </div>
        <div className="row-actions">
          <select
            className="input input--compact"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            aria-label="Año de autoevaluación"
          >
            {Array.from({ length: 6 }, (_, index) => currentYear - index).map(
              (value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ),
            )}
          </select>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => downloadCsv(items, year)}
          >
            Exportar CSV
          </button>
          {canManage && !isFinalized && (
            <>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => void handleRecalculate()}
                disabled={recalculating}
              >
                {recalculating ? 'Recalculando…' : 'Recalcular automáticos'}
              </button>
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
        </div>
      </div>

      <div className="self-assessment-body">
        <div className="self-assessment-planbar">
          <span className="badge badge--sst">{planLabel}</span>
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
            to="/app/sst/actividad-economica"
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
          {assessment.auto_refreshed_at && (
            <span className="self-assessment-auto-date">
              Automáticos actualizados:{' '}
              {new Intl.DateTimeFormat('es-CO', {
                dateStyle: 'short',
                timeStyle: 'short',
              }).format(new Date(assessment.auto_refreshed_at))}
            </span>
          )}
        </div>
        <p className="self-assessment-plan-note">
          {planExplanation(
            assessment.standard_set,
            assessment.risk_level,
            assessment.worker_count,
          )}{' '}
          El porcentaje se calcula sobre esos estándares aplicables.
        </p>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {actionError && (
          <Alert tone="error" onClose={() => setActionError(null)}>
            {actionError}
          </Alert>
        )}
        {isFinalized && (
          <Alert tone="info" title="Autoevaluación cerrada">
            Esta evaluación quedó finalizada y es de solo lectura. Para un nuevo
            periodo, selecciona otro año en el selector superior.
          </Alert>
        )}
        {!canManage && !isFinalized && (
          <Alert tone="info">
            Tienes acceso de consulta. Para evaluar estándares o finalizar la
            autoevaluación necesitas el permiso <code>sst.manage</code>.
          </Alert>
        )}

        <div className="stats-grid self-assessment-stats">
          <div className="stat-card stat-card--accent">
            <span className="stat-label">Cumplimiento del plan</span>
            <span className={`stat-value self-assessment-score self-assessment-score--${complianceTone}`}>
              {formatPct(assessment.compliance_pct)}
            </span>
            <span className="stat-hint">
              {RATING_LABELS[rating] ?? rating} · {summary.compliant} de{' '}
              {summary.total} estándares cumplen
            </span>
            <div className="progress-track self-assessment-progress">
              <span
                className={`progress-fill progress-fill--${complianceTone}`}
                style={{ width: `${Math.min(100, assessment.compliance_pct)}%` }}
              />
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-label">Evaluados</span>
            <span className="stat-value">
              {summary.evaluated}
              <small>/{summary.total}</small>
            </span>
            <span className="stat-hint">
              {pendingCount} pendientes de evaluar
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Cumplen</span>
            <span className="stat-value">{summary.compliant}</span>
            <span className="stat-hint">
              {summary.partial} parciales · {summary.non_compliant} no cumplen
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Evidencia automática</span>
            <span className="stat-value">{summary.auto}</span>
            <span className="stat-hint">
              {summary.manual} manuales · {summary.not_applicable} no aplican
            </span>
          </div>
        </div>

        <div className="self-assessment-cycle-grid">
          {data.cycles.map((cycle) => {
            const tone = toneForPct(cycle.compliance_pct);
            return (
              <div className="self-assessment-cycle" key={cycle.cycle}>
                <div className="self-assessment-cycle-top">
                  <strong>{cycle.label}</strong>
                  <span className={`self-assessment-cycle-pct self-assessment-score--${tone}`}>
                    {formatPct(cycle.compliance_pct)}
                  </span>
                </div>
                <div className="progress-track">
                  <span
                    className={`progress-fill progress-fill--${tone}`}
                    style={{ width: `${Math.min(100, cycle.compliance_pct)}%` }}
                  />
                </div>
                <span className="self-assessment-cycle-hint">
                  {cycle.compliant} cumplen · {cycle.partial} parciales ·{' '}
                  {cycle.pending} pendientes
                </span>
              </div>
            );
          })}
        </div>

        <div className="self-assessment-filters">
          <input
            className="input"
            type="search"
            placeholder="Buscar por código, estándar o módulo…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Buscar estándar"
          />
          <select
            className="input input--compact"
            value={cycleFilter}
            onChange={(event) =>
              setCycleFilter(event.target.value as 'all' | SstSelfAssessmentCycle)
            }
            aria-label="Filtrar por ciclo"
          >
            <option value="all">Todos los ciclos</option>
            <option value="planear">Planear</option>
            <option value="hacer">Hacer</option>
            <option value="verificar">Verificar</option>
            <option value="actuar">Actuar</option>
          </select>
          <select
            className="input input--compact"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as 'all' | SstSelfAssessmentItemStatus,
              )
            }
            aria-label="Filtrar por estado"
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
            value={sourceFilter}
            onChange={(event) =>
              setSourceFilter(event.target.value as 'all' | 'auto' | 'manual')
            }
            aria-label="Filtrar por fuente"
          >
            <option value="all">Todas las fuentes</option>
            <option value="auto">Automáticos</option>
            <option value="manual">Manuales</option>
          </select>
          <span className="self-assessment-filter-count">
            {filteredItems.length} de {items.length}
          </span>
        </div>

        {grouped.length === 0 && (
          <div className="empty-state empty-state--compact">
            <h3>No hay estándares con esos filtros</h3>
            <p>Ajusta la búsqueda o limpia los filtros para ver el plan completo.</p>
          </div>
        )}

        {grouped.map((cycle) => (
          <div className="self-assessment-cycle-section" key={cycle.cycle}>
            <div className="self-assessment-cycle-heading">
              <div>
                <span className="eyebrow">Ciclo</span>
                <h3>{cycle.label}</h3>
              </div>
              <span className="self-assessment-cycle-total">
                {Array.from(cycle.groups.values()).reduce(
                  (sum, group) => sum + group.items.length,
                  0,
                )}{' '}
                estándares
              </span>
            </div>

            {Array.from(cycle.groups.values()).map((group) => (
              <div className="self-assessment-group" key={group.name}>
                <div className="self-assessment-group-header">
                  <span>{group.name}</span>
                  <span>
                    {group.items.filter((item) => item.status === 'compliant').length}{' '}
                    / {group.items.length} cumplen
                  </span>
                </div>
                <div className="table-wrap">
                  <table className="data-table data-table--wide self-assessment-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Estándar</th>
                        <th className="table-number">Peso</th>
                        <th>Estado</th>
                        <th>Método</th>
                        <th>Evidencia / acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((item) => (
                        <tr
                          key={item.id}
                          id={`standard-${item.code}`}
                          className={
                            focusCode === item.code
                              ? 'standard-focus-row'
                              : undefined
                          }
                        >
                          <td className="table-primary self-assessment-code">
                            {item.code}
                          </td>
                          <td>
                            <div className="table-primary">{item.title}</div>
                            <div className="table-secondary">
                              {item.description}
                            </div>
                            {item.module_hint && (
                              <span className="badge badge--none self-assessment-hint">
                                {item.module_hint}
                              </span>
                            )}
                          </td>
                          <td className="table-number">{item.weight}</td>
                          <td>
                            <span className={STATUS_CLASSES[item.status]}>
                              {STATUS_LABELS[item.status]}
                            </span>
                            <div className="self-assessment-item-score">
                              {item.score} pts
                            </div>
                          </td>
                          <td>
                            <span className="badge badge--none">
                              {VERIFICATION_LABELS[item.verification_mode] ??
                                item.verification_mode}
                            </span>
                            <div className="self-assessment-source">
                              {item.source === 'auto'
                                ? 'Calculado con datos'
                                : 'Evaluado manualmente'}
                              {item.manual_override ? ' · ajustado' : ''}
                            </div>
                          </td>
                          <td>
                            <div className="self-assessment-evidence">
                              {item.evidence ??
                                item.auto_detail?.summary ??
                                'Sin evidencia registrada.'}
                            </div>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => openEdit(item)}
                              >
                                {formDisabled
                                  ? 'Ver detalle'
                                  : item.status === 'pending'
                                    ? 'Evaluar'
                                    : 'Ajustar'}
                              </button>
                              {item.action_path && (
                                <Link
                                  to={
                                    item.action_path.includes('/sst/autoevaluacion')
                                      ? `/app/sst/estandares?standard=${item.code}`
                                      : item.action_path
                                  }
                                  className="button button--ghost button--small"
                                >
                                  {item.action_label ?? 'Ir al módulo'}
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        title={
          editing
            ? `${editing.code} · ${editing.title}`
            : 'Evaluar estándar'
        }
        eyebrow="Autoevaluación SST"
        onClose={() => {
          setEditing(null);
          setActionError(null);
        }}
        wide
      >
        {editing && (
          <form className="self-assessment-form" onSubmit={handleSave}>
            <Alert tone="info">
              <strong>Criterio de verificación:</strong>{' '}
              {editing.verification_criteria ?? editing.description}
            </Alert>
            {editing.action_path && (
              <div className="row-actions" style={{ justifyContent: 'flex-start' }}>
                <Link
                  to={
                    editing.action_path.includes('/sst/autoevaluacion')
                      ? `/app/sst/estandares?standard=${editing.code}`
                      : editing.action_path
                  }
                  className="button button--primary button--small"
                >
                  {editing.action_label ?? 'Ir al módulo que justifica este estándar'}
                </Link>
                <Link
                  to="/app/sst/estandares"
                  className="button button--ghost button--small"
                >
                  Gestionar responsables y evidencias
                </Link>
              </div>
            )}
            {editing.auto_detail?.summary && (
              <Alert tone="info" title="Detección automática">
                {editing.auto_detail.summary}
                {editing.manual_override && (
                  <div className="self-assessment-auto-note">
                    Esta evaluación fue ajustada manualmente. El recálculo
                    automático no la sobrescribirá.
                  </div>
                )}
              </Alert>
            )}
            {formDisabled && (
              <Alert tone="info" title="Solo lectura">
                {isFinalized
                  ? 'La autoevaluación está finalizada.'
                  : 'Tu rol no tiene el permiso sst.manage.'}{' '}
                Puedes consultar la evidencia, pero no modificar este estándar.
              </Alert>
            )}

            <div className="self-assessment-form-grid">
              <label className="field">
                <span>Resultado *</span>
                <select
                  className="input"
                  value={form.status}
                  disabled={formDisabled}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value as SstSelfAssessmentItemStatus })
                  }
                >
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Responsable</span>
                <input
                  className="input"
                  value={form.responsible}
                  disabled={formDisabled}
                  onChange={(event) =>
                    setForm({ ...form, responsible: event.target.value })
                  }
                  placeholder="Nombre o cargo"
                  maxLength={160}
                />
              </label>
              <label className="field">
                <span>Fecha compromiso</span>
                <input
                  className="input"
                  type="date"
                  value={form.due_date}
                  disabled={formDisabled}
                  onChange={(event) =>
                    setForm({ ...form, due_date: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Enlace de evidencia</span>
                <input
                  className="input"
                  value={form.evidence_url}
                  disabled={formDisabled}
                  onChange={(event) =>
                    setForm({ ...form, evidence_url: event.target.value })
                  }
                  placeholder="URL o ruta del documento"
                  maxLength={600}
                />
              </label>
            </div>

            <label className="field">
              <span>Evidencia y notas de cumplimiento</span>
              <textarea
                className="input"
                rows={4}
                value={form.evidence}
                disabled={formDisabled}
                onChange={(event) =>
                  setForm({ ...form, evidence: event.target.value })
                }
                placeholder="Describe el documento, acta, registro o acción que demuestra el cumplimiento."
                maxLength={4000}
              />
            </label>
            <label className="field">
              <span>Observaciones internas</span>
              <textarea
                className="input"
                rows={3}
                value={form.notes}
                disabled={formDisabled}
                onChange={(event) =>
                  setForm({ ...form, notes: event.target.value })
                }
                placeholder="Notas para el equipo SST, pendientes o próximos pasos."
                maxLength={4000}
              />
            </label>

            {actionError && (
              <Alert tone="error" onClose={() => setActionError(null)}>
                {actionError}
              </Alert>
            )}

            <div className="row-actions">
              {formDisabled ? (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => setEditing(null)}
                >
                  Cerrar
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => setEditing(null)}
                    disabled={saving}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="button button--primary"
                    disabled={saving}
                  >
                    {saving ? 'Guardando…' : 'Guardar evaluación'}
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </Modal>

      <Modal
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
          Después de finalizar, los estándares y sus evidencias quedarán en
          solo lectura. El resultado servirá para el plan de mejoramiento y
          para los reportes del año.
        </p>
        {pendingCount > 0 ? (
          <Alert tone="warning" title="Aún hay estándares pendientes">
            Completa los {pendingCount} estándares pendientes antes de
            finalizar. Puedes usar los filtros para encontrarlos.
          </Alert>
        ) : (
          <Alert tone="info">
            Todos los estándares aplicables tienen un resultado registrado.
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
      </Modal>
    </section>
  );
}
