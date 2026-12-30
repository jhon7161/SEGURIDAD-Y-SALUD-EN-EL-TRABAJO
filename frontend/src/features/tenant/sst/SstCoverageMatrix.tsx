import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useDeleteSstEcosystemCoverageRuleMutation,
  useGetSstEcosystemCoverageQuery,
  useGetSstEcosystemCoverageRulesQuery,
  useSaveSstEcosystemCoverageRuleMutation,
  type SstCoverageRule,
  type SstEcosystemCoverageRow,
} from '../../api/tenantApi';
import { componentForStandard } from './sstComponentProgress';
import { SST_COMPONENTS } from './sstComponentsCatalog';
import './SstCoverageMatrix.css';

const DECLARED_CLASS: Record<string, string> = {
  pending: 'badge--self-pending',
  compliant: 'badge--self-compliant',
  partial: 'badge--self-partial',
  non_compliant: 'badge--self-non-compliant',
  not_applicable: 'badge--self-na',
};

const VERIFIED_CLASS: Record<string, string> = {
  verified: 'badge--self-compliant',
  declared_only: 'badge--pending',
  in_progress: 'badge--self-partial',
  non_compliant: 'badge--self-non-compliant',
  not_applicable: 'badge--self-na',
  pending: 'badge--none',
};

const COVERAGE_CLASS: Record<string, string> = {
  complete: 'badge--self-compliant',
  partial: 'badge--self-partial',
  gap: 'badge--self-non-compliant',
  not_applicable: 'badge--self-na',
};

function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCoverageCsv(
  rows: SstEcosystemCoverageRow[],
  year: number,
) {
  const header = [
    'Código',
    'Estándar',
    'Componente',
    'Fase',
    'Autoevaluación',
    'Verificación',
    'Evidencias vigentes',
    'Evidencias vencidas',
    'Registro automático',
    'Plan anual (actividades)',
    'Plan anual (ejecutadas)',
    'Capacitación (temas)',
    'Capacitación (ejecutados)',
    'Acciones abiertas',
    'Acciones vencidas',
    'Cobertura (%)',
    'Estado de cobertura',
    'Brechas',
    'Criterios aplicables',
    'Norma',
  ];
  const rowsCsv = rows.map((row) => {
    const component = componentForStandard(row.code);
    return [
      row.code,
      row.title,
      component ? `${component.id} · ${component.shortName}` : 'Sin componente',
      row.cycleLabel,
      row.declaredLabel,
      row.verifiedLabel,
      row.evidenceValid + row.evidenceExpiring,
      row.evidenceExpired,
      row.hasAutoEvidence ? 'Sí' : 'No',
      row.planActivities,
      row.planExecuted,
      row.trainingActivities,
      row.trainingExecuted,
      row.openActions,
      row.overdueActions,
      row.coverage.pct,
      row.coverage.statusLabel,
      row.coverage.gaps.join('; '),
      (row.coverage.criteria ?? []).map((item) => item.label).join('; '),
      row.legalNorm,
    ];
  });
  const csv = [header, ...rowsCsv]
    .map((line) => line.map(csvCell).join(';'))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `matriz-cobertura-sst-${year}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function evidenceSummary(row: SstEcosystemCoverageRow) {
  if (!row.applicable) return 'No aplica en este plan';
  const vigentes = row.evidenceValid + row.evidenceExpiring;
  const parts: string[] = [];
  if (vigentes > 0) parts.push(`${vigentes} vigente(s)`);
  if (row.evidenceExpired > 0) parts.push(`${row.evidenceExpired} vencida(s)`);
  if (row.hasAutoEvidence) parts.push('Registro automático');
  if (!parts.length) return 'Sin evidencia vigente';
  return parts.join(' · ');
}

const RULE_FIELDS = [
  ['require_self_assessment', 'Autoevaluación'],
  ['require_verification', 'Verificación con evidencia'],
  ['require_plan_activity', 'Actividad en el plan anual'],
  ['require_training_activity', 'Actividad de capacitación'],
  ['require_indicator', 'Indicador'],
] as const;

function CoverageRuleEditor({
  code,
  title,
  rule,
  onClose,
}: {
  code: string;
  title: string;
  rule: SstCoverageRule;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    require_self_assessment: rule.require_self_assessment,
    require_verification: rule.require_verification,
    require_plan_activity: rule.require_plan_activity,
    require_training_activity: rule.require_training_activity,
    require_indicator: rule.require_indicator,
    notes: rule.notes ?? '',
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [save, saveState] = useSaveSstEcosystemCoverageRuleMutation();
  const [remove, removeState] = useDeleteSstEcosystemCoverageRuleMutation();

  const hasCriteria = form.require_self_assessment || form.require_verification ||
    form.require_plan_activity || form.require_training_activity || form.require_indicator;

  async function handleSave() {
    setError(null);
    setNotice(null);
    try {
      await save({
        code,
        body: {
          ...form,
          notes: form.notes.trim(),
        },
      }).unwrap();
      setNotice(`Criterios de ${code} actualizados para la empresa.`);
    } catch (saveError) {
      setError(
        queryErrorMessage(saveError, 'No se pudieron guardar los criterios.'),
      );
    }
  }

  async function handleRestore() {
    setError(null);
    setNotice(null);
    try {
      await remove({ code }).unwrap();
      setNotice(`Se restauró la regla global de ${code}.`);
    } catch (removeError) {
      setError(
        queryErrorMessage(removeError, 'No se pudo restaurar la regla global.'),
      );
    }
  }

  return (
    <section
      className="form-section standard-panel sst-coverage-rule-editor"
      aria-labelledby="sst-coverage-rule-title"
    >
      <div className="form-section-heading">
        <div>
          <span className="module-chip">Cobertura por estándar</span>
          <h3 id="sst-coverage-rule-title">
            {code} · {title}
          </h3>
          <p className="table-secondary">
            Solo los criterios marcados se exigen para calcular la cobertura
            de este estándar. La regla global se conserva para las demás
            empresas.
          </p>
        </div>
      </div>
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <div className="sst-coverage-rule-editor__checks">
        {RULE_FIELDS.map(([key, label]) => (
          <label key={key} className="sst-coverage-check">
            <input
              type="checkbox"
              checked={form[key]}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  [key]: event.target.checked,
                }))
              }
            />
            {label}
          </label>
        ))}
      </div>
      <label className="field">
        <span>Justificación del ajuste (opcional)</span>
        <textarea
          className="input"
          rows={2}
          maxLength={600}
          value={form.notes}
          onChange={(event) =>
            setForm((current) => ({ ...current, notes: event.target.value }))
          }
        />
      </label>
      {!hasCriteria && <p role="alert">Selecciona al menos un criterio de cobertura.</p>}
      <div className="row-actions" style={{ marginTop: 10 }}>
        <button
          type="button"
          className="button button--primary button--small"
          disabled={!hasCriteria || saveState.isLoading}
          onClick={() => void handleSave()}
        >
          {saveState.isLoading ? 'Guardando…' : 'Guardar criterios'}
        </button>
        {!rule.inherited && (
          <button
            type="button"
            className="button button--ghost button--small"
            disabled={removeState.isLoading}
            onClick={() => void handleRestore()}
          >
            {removeState.isLoading
              ? 'Restaurando…'
              : 'Volver a la regla global'}
          </button>
        )}
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onClose}
        >
          Cerrar
        </button>
        <span className="table-secondary">
          {rule.inherited ? 'Usando regla global' : 'Ajuste propio de la empresa'}
        </span>
      </div>
    </section>
  );
}

export function SstCoverageMatrix({
  year,
  initialComponent = null,
  onBack,
}: {
  year: number;
  initialComponent?: string | null;
  onBack: () => void;
}) {
  const {
    currentData: data,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetSstEcosystemCoverageQuery(
    { year },
    { refetchOnFocus: true, refetchOnReconnect: true },
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'complete' | 'partial' | 'gap' | 'not_applicable'
  >('all');
  const [componentFilter, setComponentFilter] = useState<string>(
    initialComponent ?? 'all',
  );
  const [gapsOnly, setGapsOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [ruleCode, setRuleCode] = useState<string | null>(null);
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    Boolean(data) &&
    data?.cycle.status !== 'closed' &&
    data?.cycle.status !== 'closing' &&
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const rulesQuery = useGetSstEcosystemCoverageRulesQuery(undefined, {
    skip: !canManage,
  });
  const ruleRow = data?.rows.find((row) => row.code === ruleCode) ?? null;
  const ruleOverride = rulesQuery.data?.items.find(
    (item) => item.standard_code === ruleCode,
  );
  const effectiveRule: SstCoverageRule | null =
    ruleCode && ruleRow
      ? {
          standard_code: ruleCode,
          title: ruleRow.title,
          inherited: ruleOverride?.inherited ?? true,
          require_self_assessment:
            ruleOverride?.require_self_assessment ??
            ruleRow.coverage.rule?.selfAssessment ??
            true,
          require_verification:
            ruleOverride?.require_verification ??
            ruleRow.coverage.rule?.verification ??
            true,
          require_plan_activity:
            ruleOverride?.require_plan_activity ??
            ruleRow.coverage.rule?.planActivity ??
            true,
          require_training_activity:
            ruleOverride?.require_training_activity ??
            ruleRow.coverage.rule?.trainingActivity ??
            true,
          require_indicator:
            ruleOverride?.require_indicator ??
            ruleRow.coverage.rule?.indicator ??
            false,
          notes: ruleOverride?.notes ?? null,
        }
      : null;

  const filtered = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.rows.filter((row) => {
      if (!showAll && !row.applicable) return false;
      if (statusFilter !== 'all' && row.coverage.status !== statusFilter) {
        return false;
      }
      if (componentFilter !== 'all') {
        const component = componentForStandard(row.code);
        if (component?.id !== componentFilter) return false;
      }
      if (gapsOnly && row.coverage.gaps.length === 0) return false;
      if (!term) return true;
      return (
        row.code.toLowerCase().includes(term) ||
        row.title.toLowerCase().includes(term) ||
        row.legalNorm.toLowerCase().includes(term) ||
        (row.moduleHint ?? '').toLowerCase().includes(term) ||
        row.coverage.gaps.join(' ').toLowerCase().includes(term)
      );
    });
  }, [
    componentFilter,
    data,
    gapsOnly,
    search,
    showAll,
    statusFilter,
  ]);

  const grouped = useMemo(
    () =>
      SST_COMPONENTS.map((component) => ({
        component,
        rows: filtered.filter(
          (row) => componentForStandard(row.code)?.id === component.id,
        ),
      })).filter((group) => group.rows.length > 0),
    [filtered],
  );

  if (isLoading) {
    return (
      <section className="panel panel--module sst-coverage-matrix">
        <div className="table-loading" role="status">
          Cargando la matriz de cobertura de los 60 estándares…
        </div>
      </section>
    );
  }

  if (isError || !data) {
    const errorText = queryErrorMessage(
      error,
      'Revisa la conexión e inténtalo de nuevo.',
    );
    const missingMatrix = /no conserva una matriz de cobertura/i.test(
      errorText,
    );
    return (
      <section className="panel panel--module sst-coverage-matrix">
        <Alert
          tone={missingMatrix ? 'warning' : 'error'}
          title={
            missingMatrix
              ? 'Cierre histórico sin matriz de cobertura'
              : 'No se pudo cargar la matriz de cobertura'
          }
        >
          <p>{errorText}</p>
          {missingMatrix ? (
            <Link
              to={`/app/sst?seccion=ciclo&year=${year}`}
              className="button button--ghost button--small"
            >
              Ver resumen del ciclo {year}
            </Link>
          ) : (
            <div className="row-actions" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => void refetch()}
              >
                Reintentar
              </button>
            </div>
          )}
        </Alert>
      </section>
    );
  }

  const { summary } = data;

  return (
    <section
      className="panel panel--module sst-coverage-matrix"
      aria-labelledby="sst-coverage-title"
    >
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Cobertura de estándares</span>
          <h2 id="sst-coverage-title">
            Matriz de cobertura de los 60 estándares
          </h2>
          {data.cycle.status === 'closed' && (
            <p role="status">
              <strong>Vigencia {year} cerrada · Solo lectura. </strong>
              {data.coverageSource === 'snapshot'
                ? 'La matriz conserva los criterios y resultados registrados al cierre.'
                : 'Este cierre no guardó la matriz. Se reconstruyó con los criterios actuales y puede diferir del resultado original.'}
            </p>
          )}
          <p>
            Cruza cada estándar con los criterios configurados para su
            cobertura (autoevaluación, verificación con evidencia, plan anual,
            capacitación e indicador cuando aplique) y las acciones abiertas.
            La cobertura resume el diagnóstico interno y no reemplaza la
            calificación oficial.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onBack}
          >
            Volver al mapa PHVA
          </button>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => downloadCoverageCsv(filtered, year)}
            disabled={filtered.length === 0}
          >
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="sst-coverage-summary" aria-label="Resumen de cobertura">
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Cobertura operativa</span>
          <strong className="stat-value">
            {summary.coveragePct.toLocaleString('es-CO')}%
          </strong>
          <span className="stat-hint">
            {summary.complete} completa(s) · {summary.partial} parcial(es) ·{' '}
            {summary.gap} con brecha
          </span>
          <div className="progress-track">
            <span
              className={`progress-fill progress-fill--${
                summary.coveragePct >= 85
                  ? 'acceptable'
                  : summary.coveragePct >= 60
                    ? 'moderate'
                    : 'critical'
              }`}
              style={{ width: `${Math.min(100, summary.coveragePct)}%` }}
            />
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-label">Catálogo cubierto</span>
          <strong className="stat-value">
            {summary.workspaceCovered}
            <small> / {summary.totalStandards}</small>
          </strong>
          <span className="stat-hint">
            Componentes dedicados · {summary.guideCovered}/
            {summary.totalStandards} con guía · {summary.applicableStandards}{' '}
            aplicables
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Verificados con evidencia</span>
          <strong className="stat-value">
            {summary.verified}
            <small> / {summary.applicableStandards}</small>
          </strong>
          <span className="stat-hint">
            {summary.evaluated} evaluados · {summary.withoutEvidence} sin
            evidencia vigente
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Plan y capacitación</span>
          <strong className="stat-value">
            {summary.withPlan}
            <small> / {summary.applicableStandards}</small>
          </strong>
          <span className="stat-hint">
            Con actividad en el plan · {summary.withTraining} con tema de
            capacitación
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Seguimiento</span>
          <strong className="stat-value">{summary.withOpenActions}</strong>
          <span className="stat-hint">
            Estándares con acciones abiertas · {summary.withOverdueActions} con
            acciones vencidas
          </span>
        </article>
      </div>

      <p className="sst-coverage-note table-secondary">
        Cobertura completa = autoevaluación definida + verificación con
        evidencia vigente o registro automático + actividad activa en el plan
        anual + tema activo en el plan de capacitación. Las actividades
        canceladas no cuentan. En los 60 estándares: {summary.workspaceCovered}{' '}
        con componente dedicado y {summary.guideCovered} con guía.
      </p>

      <div className="sst-coverage-filters">
        <label className="field">
          <span>Buscar estándar</span>
          <input
            className="input"
            type="search"
            value={search}
            placeholder="Código, título, norma o brecha…"
            aria-label="Buscar en la matriz de cobertura"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Cobertura</span>
          <select
            className="input input--compact"
            value={statusFilter}
            aria-label="Filtrar por estado de cobertura"
            onChange={(event) =>
              setStatusFilter(
                event.target.value as
                  | 'all'
                  | 'complete'
                  | 'partial'
                  | 'gap'
                  | 'not_applicable',
              )
            }
          >
            <option value="all">Todos los estados</option>
            <option value="complete">Cobertura completa</option>
            <option value="partial">Cobertura parcial</option>
            <option value="gap">Brecha de cobertura</option>
            <option value="not_applicable">No aplica</option>
          </select>
        </label>
        <label className="field">
          <span>Componente</span>
          <select
            className="input input--compact"
            value={componentFilter}
            aria-label="Filtrar por componente"
            onChange={(event) => setComponentFilter(event.target.value)}
          >
            <option value="all">Los 10 componentes</option>
            {SST_COMPONENTS.map((component) => (
              <option key={component.id} value={component.id}>
                {component.id} · {component.shortName}
              </option>
            ))}
          </select>
        </label>
        <label className="sst-coverage-check">
          <input
            type="checkbox"
            checked={gapsOnly}
            onChange={(event) => setGapsOnly(event.target.checked)}
          />
          Solo con brechas
        </label>
        <label className="sst-coverage-check">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(event) => setShowAll(event.target.checked)}
          />
          Incluir no aplicables
        </label>
        <span className="sst-coverage-count" role="status">
          {filtered.length} de {data.rows.length} estándares
        </span>
      </div>

      {canManage && effectiveRule && ruleRow && (
        <CoverageRuleEditor
          key={effectiveRule.standard_code}
          code={effectiveRule.standard_code}
          title={effectiveRule.title ?? ruleRow.title}
          rule={effectiveRule}
          onClose={() => setRuleCode(null)}
        />
      )}

      {grouped.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>No hay estándares con esos filtros</h3>
          <p>Ajusta la búsqueda o limpia los filtros para ver la matriz.</p>
        </div>
      ) : (
        <div className="table-wrap sst-coverage-table-wrap" tabIndex={0}>
          <table
            className="data-table sst-coverage-table"
            aria-label="Matriz de cobertura de los 60 estándares"
          >
            <thead>
              <tr>
                <th scope="col">Estándar</th>
                <th scope="col">Autoevaluación</th>
                <th scope="col">Verificación</th>
                <th scope="col">Plan anual</th>
                <th scope="col">Capacitación</th>
                <th scope="col">Acciones</th>
                <th scope="col">Cobertura</th>
                <th scope="col">Acceso</th>
              </tr>
            </thead>
            <tbody>
              {grouped.map(({ component, rows }) => {
                const activeRows = rows.filter(
                  (row) => row.coverage.status !== 'not_applicable',
                );
                const avg =
                  activeRows.length > 0
                    ? Math.round(
                        activeRows.reduce(
                          (sum, row) => sum + row.coverage.pct,
                          0,
                        ) / activeRows.length,
                      )
                    : null;
                return (
                  <Fragment key={component.id}>
                    <tr className="sst-coverage-group">
                      <th colSpan={8} scope="rowgroup">
                        Componente {component.id} · {component.shortName}
                        <span>
                          {rows.length} de {component.standards.length}{' '}
                          estándares visibles
                          {avg != null ? ` · cobertura media ${avg}%` : ''}
                        </span>
                      </th>
                    </tr>
                    {rows.map((row) => (
                      <tr key={row.code} data-standard-code={row.code}>
                        <td data-label="Estándar">
                          <div className="table-primary">
                            <span className="eco-code">{row.code}</span>{' '}
                            {row.title}
                          </div>
                          <div className="table-secondary">
                            Fase {row.cycleLabel} · peso {row.weight}
                            {row.moduleHint ? ` · ${row.moduleHint}` : ''}
                          </div>
                          {row.legalNorm && (
                            <div className="table-secondary sst-coverage-norm">
                              {row.legalNorm}
                            </div>
                          )}
                        </td>
                        <td data-label="Autoevaluación">
                          <span
                            className={`badge ${
                              DECLARED_CLASS[row.declaredStatus] ??
                              'badge--none'
                            }`}
                          >
                            {row.declaredLabel}
                          </span>
                          {row.dueDate && (
                            <div className="table-secondary">
                              Compromiso {row.dueDate}
                            </div>
                          )}
                          {!row.applicable && (
                            <div className="table-secondary">
                              Fuera del plan de esta vigencia
                            </div>
                          )}
                        </td>
                        <td data-label="Verificación">
                          <span
                            className={`badge ${
                              VERIFIED_CLASS[row.verifiedStatus] ??
                              'badge--none'
                            }`}
                          >
                            {row.verifiedLabel}
                          </span>
                          <div className="table-secondary">
                            {evidenceSummary(row)}
                          </div>
                        </td>
                        <td data-label="Plan anual">
                          {row.planActivities > 0 ? (
                            <>
                              <strong>
                                {row.planActivities} actividad(es)
                              </strong>
                              <div className="table-secondary">
                                {row.planExecuted} ejecutada(s) ·{' '}
                                <Link
                                  to={`/app/sst?seccion=diseno&paso=plan&year=${year}`}
                                >
                                  Ver plan
                                </Link>
                              </div>
                            </>
                          ) : row.coverage.status === 'not_applicable' ? (
                            <span className="table-secondary">No aplica</span>
                          ) : (
                            <>
                              <span className="badge badge--self-partial">
                                Sin vincular
                              </span>
                              <div className="table-secondary">
                                <Link
                                  to={`/app/sst?seccion=diseno&paso=plan&year=${year}`}
                                >
                                  Agregar al plan
                                </Link>
                              </div>
                            </>
                          )}
                        </td>
                        <td data-label="Capacitación">
                          {row.trainingActivities > 0 ? (
                            <>
                              <strong>
                                {row.trainingActivities} tema(s)
                              </strong>
                              <div className="table-secondary">
                                {row.trainingExecuted} ejecutado(s) ·{' '}
                                <Link
                                  to={`/app/sst?seccion=diseno&paso=capacitacion&year=${year}`}
                                >
                                  Ver plan
                                </Link>
                              </div>
                            </>
                          ) : row.coverage.status === 'not_applicable' ? (
                            <span className="table-secondary">No aplica</span>
                          ) : (
                            <>
                              <span className="badge badge--self-partial">
                                Sin vincular
                              </span>
                              <div className="table-secondary">
                                <Link
                                  to={`/app/sst?seccion=diseno&paso=capacitacion&year=${year}`}
                                >
                                  Agregar tema
                                </Link>
                              </div>
                            </>
                          )}
                        </td>
                        <td data-label="Acciones">
                          {row.openActions > 0 ? (
                            <>
                              <strong>
                                {row.openActions} abierta(s)
                              </strong>
                              {row.overdueActions > 0 && (
                                <div>
                                  <span className="badge badge--inactive">
                                    {row.overdueActions} vencida(s)
                                  </span>
                                </div>
                              )}
                              <div className="table-secondary">
                                <Link
                                  to={`/app/sst/mejora?standard=${row.code}&year=${year}`}
                                >
                                  Abrir acciones
                                </Link>
                              </div>
                            </>
                          ) : (
                            <span className="table-secondary">Sin abiertas</span>
                          )}
                        </td>
                        <td data-label="Cobertura">
                          <span
                            className={`badge ${
                              COVERAGE_CLASS[row.coverage.status] ??
                              'badge--none'
                            }`}
                          >
                            {row.coverage.statusLabel} · {row.coverage.pct}%
                          </span>
                          {(row.coverage.criteria ?? []).length > 0 && (
                            <div className="table-secondary">
                              Criterios:{' '}
                              {row.coverage.criteria!
                                .map(
                                  (criterion) =>
                                    `${criterion.met ? '✓' : '○'} ${criterion.label}`,
                                )
                                .join(' · ')}
                            </div>
                          )}
                          <div className="sst-coverage-gaps">
                            {row.coverage.gaps.length > 0
                              ? row.coverage.gaps.join(' · ')
                              : row.coverage.status === 'not_applicable'
                                ? 'No aplica para esta vigencia'
                                : 'Sin brechas de cobertura'}
                          </div>
                        </td>
                        <td data-label="Acceso">
                          <div className="row-actions">
                            <Link
                              to={row.standardLink}
                              className="button button--primary button--small"
                            >
                              Abrir estándar
                            </Link>
                            {canManage && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => setRuleCode(row.code)}
                              >
                                Ajustar criterios
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
