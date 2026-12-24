import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import {
  useCloseComplianceYearMutation,
  useGetComplianceInstancesQuery,
  useGetComplianceSummaryQuery,
  useGetComplianceYearCloseQuery,
} from '../api/tenantApi';
import {
  CompliancePageHeader,
  useComplianceYear,
} from './ComplianceChrome';
import {
  AREA_SHORT_LABELS,
  STATUS_CLASSES,
  STATUS_LABELS,
  assessmentSummary,
  defaultAnnualYear,
  downloadClosurePackage,
  downloadComplianceCsv,
  formatPercent,
  ratingLabel,
} from './complianceUi';

const STEP_LABELS = [
  'Revisar obligaciones',
  'Autoevaluación e indicadores',
  'Plan de la siguiente vigencia',
  'Cerrar y radicar',
];

export function ComplianceClosurePage({ hideNav = false }: { hideNav?: boolean } = {}) {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canClose = permissions.includes('compliance.close') && !context?.read_only;
  const [year, setYear] = useComplianceYear(defaultAnnualYear);

  const closeQuery = useGetComplianceYearCloseQuery({ year });
  const summaryQuery = useGetComplianceSummaryQuery({ year });
  const instancesQuery = useGetComplianceInstancesQuery({ year, limit: 1000 });
  const [closeYear, closeState] = useCloseComplianceYearMutation();

  const closeData = closeQuery.data;
  const summary = summaryQuery.data;
  const items = instancesQuery.data?.items ?? [];
  const closure = closeData?.closure ?? summary?.closure ?? null;
  const closed = closure?.status === 'closed';
  const counts = closeData?.counts ?? summary?.counts;
  const blockers = useMemo(() => {
    const list: string[] = [];
    if (!closeData) return list;
    if (closeData.counts.open > 0) {
      list.push(
        `Hay ${closeData.counts.open} obligación(es) pendientes o en progreso.`,
      );
    }
    if (closeData.missingJustification > 0) {
      list.push(
        `Hay ${closeData.missingJustification} obligación(es) marcadas como «No aplica» sin justificación.`,
      );
    }
    return list;
  }, [closeData]);
  const canAdvanceStep1 = Boolean(closeData?.canClose) && blockers.length === 0;

  const [step, setStep] = useState(1);
  const [initialized, setInitialized] = useState(false);
  const [confirmSelfAssessment, setConfirmSelfAssessment] = useState(false);
  const [confirmNextPlan, setConfirmNextPlan] = useState(false);
  const [notes, setNotes] = useState('');
  const [radicatedAt, setRadicatedAt] = useState('');
  const [radicationNumber, setRadicationNumber] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInitialized(false);
    setStep(1);
    setConfirmSelfAssessment(false);
    setConfirmNextPlan(false);
    setNotice(null);
    setError(null);
  }, [year]);

  useEffect(() => {
    if (initialized || !closeData) return;
    setInitialized(true);
    if (closeData.closure?.status === 'closed') {
      setStep(4);
      setConfirmSelfAssessment(true);
      setConfirmNextPlan(true);
    }
    setNotes(closeData.closure?.notes ?? '');
    setRadicatedAt(closeData.closure?.radicated_at ?? '');
    setRadicationNumber(closeData.closure?.radication_number ?? '');
  }, [closeData, initialized]);

  const openItems = useMemo(
    () =>
      items.filter((item) =>
        ['pending', 'in_progress', 'overdue', 'due_soon'].includes(
          item.effective_status,
        ),
      ),
    [items],
  );
  const isLoading =
    closeQuery.isLoading || summaryQuery.isLoading || instancesQuery.isLoading;
  const loadError = closeQuery.isError
    ? queryErrorMessage(
        closeQuery.error,
        'No se pudo cargar el estado de cierre anual.',
      )
    : summaryQuery.isError
      ? queryErrorMessage(
          summaryQuery.error,
          'No se pudo cargar el resumen de cumplimiento.',
        )
      : null;

  function downloadPackage() {
    if (!summary) return;
    downloadClosurePackage(year, summary, items, closure);
  }

  async function handleClose(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!confirmSelfAssessment || !confirmNextPlan) {
      setError('Debes confirmar la autoevaluación y el plan de la siguiente vigencia.');
      return;
    }
    try {
      await closeYear({
        year,
        body: {
          confirm_self_assessment: confirmSelfAssessment,
          confirm_next_plan: confirmNextPlan,
          notes: notes.trim() || null,
          radicated_at: radicatedAt || null,
          radication_number: radicationNumber.trim() || null,
        },
      }).unwrap();
      setNotice(
        closed
          ? 'Datos de radicación actualizados.'
          : `Vigencia ${year} cerrada correctamente. Ya puedes descargar el paquete de cierre.`,
      );
    } catch (closeError) {
      setError(
        queryErrorMessage(
          closeError,
          'No se pudo cerrar la vigencia. Revisa las obligaciones pendientes.',
        ),
      );
    }
  }

  function selectStep(nextStep: number) {
    if (nextStep === 1) {
      setStep(1);
      return;
    }
    if (!closed && !canAdvanceStep1) {
      setStep(1);
      return;
    }
    if (nextStep >= 3 && !confirmSelfAssessment) {
      setStep(2);
      return;
    }
    if (nextStep === 4 && !confirmNextPlan) {
      setStep(3);
      return;
    }
    setStep(nextStep);
  }

  return (
    <section className="compliance-page" aria-labelledby="compliance-closure-title">
      <CompliancePageHeader
        title={`Cierre anual ${year}`}
        description="Concluye la vigencia en cuatro pasos: revisa obligaciones, confirma la autoevaluación, verifica el plan siguiente y registra la radicación."
        year={year}
        onYearChange={setYear}
        showNav={!hideNav}
        actions={
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={downloadPackage}
            disabled={!summary}
          >
            Descargar paquete de cierre
          </button>
        }
      />

      <div id="compliance-closure-title" className="sr-only">
        Cierre anual de cumplimiento {year}
      </div>

      {context?.read_only && (
        <Alert tone="info" title="Modo solo lectura">
          Puedes consultar el estado de cierre y descargar el paquete, pero no
          cerrar ni radicar la vigencia.
        </Alert>
      )}
      {!context?.read_only && !canClose && (
        <Alert tone="info" title="Solo consulta de cierre">
          Cerrar y radicar la vigencia requiere el permiso{' '}
          <code>compliance.close</code>. Puedes revisar el checklist y
          descargar el paquete de cierre.
        </Alert>
      )}

      {loadError && (
        <Alert tone="error" title="No se pudo cargar el cierre anual">
          <p>{loadError}</p>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              void closeQuery.refetch();
              void summaryQuery.refetch();
              void instancesQuery.refetch();
            }}
          >
            Reintentar
          </button>
        </Alert>
      )}

      {isLoading ? (
        <div className="compliance-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Cargando cierre anual…
        </div>
      ) : closeData && counts && summary ? (
        <>
          {closed && (
            <Alert tone="success" title={`Vigencia ${year} cerrada`}>
              Cerrada el {formatDateTime(closure?.closed_at)}. Puedes descargar
              el paquete de cierre y actualizar los datos de radicación cuando
              los tengas.
            </Alert>
          )}
          {!closed && blockers.length > 0 && (
            <Alert tone="warning" title="Aún no se puede cerrar la vigencia">
              <ul className="compliance-blocker-list">
                {blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
              <Link
                to={`/app/cumplimiento?seccion=calendario&year=${year}&view=list`}
                className="button button--ghost button--small"
              >
                Resolver obligaciones pendientes
              </Link>
            </Alert>
          )}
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

          <div className="compliance-closure-layout">
            <aside className="panel compliance-panel compliance-closure-steps" aria-label="Pasos del cierre anual">
              <ol>
                {STEP_LABELS.map((label, index) => {
                  const number = index + 1;
                  const disabled =
                    number > 1 &&
                    !closed &&
                    (number === 2
                      ? !canAdvanceStep1
                      : number === 3
                        ? !confirmSelfAssessment && !closed
                        : !confirmNextPlan && !closed);
                  return (
                    <li key={label}>
                      <button
                        type="button"
                        className={`compliance-step-button${
                          step === number ? ' compliance-step-button--active' : ''
                        }${number < step ? ' compliance-step-button--done' : ''}`}
                        onClick={() => selectStep(number)}
                        aria-current={step === number ? 'step' : undefined}
                        disabled={disabled}
                      >
                        <span className="compliance-step-button__number">
                          {number < step || closed ? '✓' : number}
                        </span>
                        <span>
                          <strong>{label}</strong>
                          <small>
                            {number === 1
                              ? `${counts.open} abiertas · ${counts.done} cumplidas`
                              : number === 2
                                ? assessmentSummary(closeData.selfAssessment)
                                : number === 3
                                  ? `Plan ${year + 1}`
                                  : closed
                                    ? 'Vigencia cerrada'
                                    : 'Cierre y radicación'}
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="compliance-closure-score">
                <span className="stat-label">Cumplimiento de {year}</span>
                <strong>{formatPercent(counts.completion_pct)}</strong>
                <div
                  className="compliance-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(counts.completion_pct)}
                  aria-label="Porcentaje de cumplimiento de la vigencia"
                >
                  <span
                    style={{ width: `${Math.min(100, counts.completion_pct)}%` }}
                  />
                </div>
                <span className="table-secondary">
                  {counts.done} cumplidas · {counts.not_applicable} no aplica ·{' '}
                  {counts.overdue} vencidas
                </span>
              </div>
            </aside>

            <div className="compliance-closure-content">
              {step === 1 && (
                <section className="panel compliance-panel" aria-labelledby="closure-step-1">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow">Paso 1 de 4</span>
                      <h2 id="closure-step-1">Revisar obligaciones de la vigencia</h2>
                      <p>
                        Antes de cerrar, todas las obligaciones deben estar
                        cumplidas o marcadas como «No aplica» con justificación.
                      </p>
                    </div>
                    <span className="count-pill">
                      {counts.done + counts.not_applicable} / {counts.total}
                    </span>
                  </div>

                  <div className="compliance-closure-kpis">
                    <div>
                      <span className="stat-label">Cumplidas</span>
                      <strong>{counts.done}</strong>
                    </div>
                    <div>
                      <span className="stat-label">No aplica</span>
                      <strong>{counts.not_applicable}</strong>
                    </div>
                    <div>
                      <span className="stat-label">Abiertas</span>
                      <strong>{counts.open}</strong>
                    </div>
                    <div>
                      <span className="stat-label">Sin justificar</span>
                      <strong>{closeData.missingJustification}</strong>
                    </div>
                  </div>

                  {openItems.length === 0 ? (
                    <Alert tone="info">
                      No hay obligaciones abiertas. Puedes continuar con la
                      autoevaluación y el plan de la siguiente vigencia.
                    </Alert>
                  ) : (
                    <>
                      <h3 className="compliance-subheading">
                        Obligaciones por resolver ({openItems.length})
                      </h3>
                      <div className="table-wrap">
                        <table className="data-table compliance-table">
                          <thead>
                            <tr>
                              <th>Obligación</th>
                              <th>Área</th>
                              <th>Vence</th>
                              <th>Estado</th>
                              <th>Responsable</th>
                            </tr>
                          </thead>
                          <tbody>
                            {openItems.slice(0, 12).map((item) => (
                              <tr key={item.id}>
                                <td>
                                  <Link
                                    to={`/app/cumplimiento?obligacion=${item.id}`}
                                    className="table-primary compliance-item-link"
                                  >
                                    {item.title}
                                  </Link>
                                </td>
                                <td>{AREA_SHORT_LABELS[item.area] ?? item.area}</td>
                                <td>{item.due_date}</td>
                                <td>
                                  <span className={STATUS_CLASSES[item.effective_status]}>
                                    {STATUS_LABELS[item.effective_status]}
                                  </span>
                                </td>
                                <td>{item.responsible_name ?? 'Sin asignar'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {openItems.length > 12 && (
                        <p className="table-secondary">
                          Se muestran las primeras 12 obligaciones abiertas de{' '}
                          {openItems.length}.{' '}
                          <Link
                            to={`/app/cumplimiento?seccion=calendario&year=${year}&view=list`}
                            className="compliance-inline-link"
                          >
                            Ver todas en el calendario
                          </Link>
                        </p>
                      )}
                    </>
                  )}

                  <div className="compliance-step-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        downloadComplianceCsv(
                          `obligaciones-para-cierre-${year}.csv`,
                          items,
                        )
                      }
                      disabled={items.length === 0}
                    >
                      Exportar detalle CSV
                    </button>
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={() => setStep(2)}
                      disabled={!canAdvanceStep1 || closed}
                    >
                      Continuar a autoevaluación
                    </button>
                  </div>
                </section>
              )}

              {step === 2 && (
                <section className="panel compliance-panel" aria-labelledby="closure-step-2">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow">Paso 2 de 4</span>
                      <h2 id="closure-step-2">Autoevaluación e indicadores</h2>
                      <p>
                        Confirma que la autoevaluación de estándares mínimos y
                        los indicadores de la vigencia están revisados.
                      </p>
                    </div>
                  </div>

                  <div className="compliance-assessment-card">
                    <div>
                      <span className="stat-label">Autoevaluación {year}</span>
                      <strong>
                        {closeData.selfAssessment
                          ? formatPercent(closeData.selfAssessment.compliance_pct)
                          : 'Sin registrar'}
                      </strong>
                      <p>
                        {closeData.selfAssessment
                          ? `${ratingLabel(closeData.selfAssessment.rating)} · estado ${closeData.selfAssessment.status}`
                          : 'No hay autoevaluación de la vigencia. Puedes continuar y registrarla en el Mapa PHVA.'}
                      </p>
                    </div>
                    <div className="row-actions">
                      <Link
                        to={`/app/sst?seccion=mapa&year=${year}`}
                        className="button button--ghost button--small"
                      >
                        Abrir Mapa PHVA
                      </Link>
                      <Link
                        to={`/app/sst?seccion=mediciones&year=${year}`}
                        className="button button--ghost button--small"
                      >
                        Ver indicadores
                      </Link>
                    </div>
                  </div>

                  <label className="checkbox-field compliance-confirm">
                    <input
                      type="checkbox"
                      checked={confirmSelfAssessment}
                      disabled={closed}
                      onChange={(event) =>
                        setConfirmSelfAssessment(event.target.checked)
                      }
                    />
                    <span>
                      Confirmo que la autoevaluación de estándares mínimos y los
                      indicadores del año fueron revisados por la empresa.
                    </span>
                  </label>

                  <div className="compliance-step-actions">
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => setStep(1)}
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={() => setStep(3)}
                      disabled={!confirmSelfAssessment || closed}
                    >
                      Continuar al plan siguiente
                    </button>
                  </div>
                </section>
              )}

              {step === 3 && (
                <section className="panel compliance-panel" aria-labelledby="closure-step-3">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow">Paso 3 de 4</span>
                      <h2 id="closure-step-3">Plan de acción de {year + 1}</h2>
                      <p>
                        Verifica que la siguiente vigencia tenga su plan anual y
                        presupuesto programados antes de cerrar {year}.
                      </p>
                    </div>
                  </div>

                  <div className="compliance-next-plan">
                    <div>
                      <h3>Vigencia {year + 1}</h3>
                      <p className="table-secondary">
                        Las obligaciones de la próxima vigencia se materializan
                        automáticamente al abrir su calendario. Conserva {year}{' '}
                        para comparar el avance y el histórico.
                      </p>
                    </div>
                    <div className="row-actions">
                      <Link
                        to={`/app/cumplimiento?year=${year + 1}`}
                        className="button button--ghost button--small"
                      >
                        Abrir tablero {year + 1}
                      </Link>
                      <Link
                        to={`/app/cumplimiento?seccion=calendario&year=${year + 1}&view=year`}
                        className="button button--ghost button--small"
                      >
                        Ver calendario {year + 1}
                      </Link>
                    </div>
                  </div>

                  <label className="checkbox-field compliance-confirm">
                    <input
                      type="checkbox"
                      checked={confirmNextPlan}
                      disabled={closed}
                      onChange={(event) =>
                        setConfirmNextPlan(event.target.checked)
                      }
                    />
                    <span>
                      Confirmo que el Plan Anual de Trabajo, el presupuesto y las
                      responsabilidades de {year + 1} quedaron definidos.
                    </span>
                  </label>

                  <div className="compliance-step-actions">
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => setStep(2)}
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={() => setStep(4)}
                      disabled={!confirmNextPlan || closed}
                    >
                      Continuar al cierre
                    </button>
                  </div>
                </section>
              )}

              {step === 4 && (
                <section className="panel compliance-panel" aria-labelledby="closure-step-4">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow">Paso 4 de 4</span>
                      <h2 id="closure-step-4">
                        {closed ? 'Radicación y cierre registrado' : 'Cerrar y radicar la vigencia'}
                      </h2>
                      <p>
                        {closed
                          ? 'La vigencia está cerrada. Puedes actualizar los datos de radicación y descargar el paquete.'
                          : 'Registra los datos de radicación si ya los tienes. El cierre conserva el resumen y las evidencias de la vigencia.'}
                      </p>
                    </div>
                    {closed && (
                      <span className="badge badge--comp-done">Cerrada</span>
                    )}
                  </div>

                  {closed && (
                    <dl className="compliance-facts compliance-closure-summary">
                      <div>
                        <dt>Cierre registrado</dt>
                        <dd>{formatDateTime(closure?.closed_at)}</dd>
                      </div>
                      <div>
                        <dt>Cumplimiento final</dt>
                        <dd>{formatPercent(counts.completion_pct)}</dd>
                      </div>
                      <div>
                        <dt>Autoevaluación</dt>
                        <dd>{assessmentSummary(closeData.selfAssessment)}</dd>
                      </div>
                    </dl>
                  )}

                  <form className="compliance-close-form" onSubmit={handleClose}>
                    <label className="field">
                      <span>Observaciones del cierre</span>
                      <textarea
                        className="input"
                        rows={3}
                        maxLength={4000}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        disabled={!canClose || closeState.isLoading}
                        placeholder="Acuerdos, compromisos o contexto del cierre anual."
                      />
                    </label>
                    <div className="form-grid form-grid--two">
                      <label className="field">
                        <span>Fecha de radicación</span>
                        <input
                          className="input"
                          type="date"
                          value={radicatedAt}
                          onChange={(event) => setRadicatedAt(event.target.value)}
                          disabled={!canClose || closeState.isLoading}
                        />
                      </label>
                      <label className="field">
                        <span>Número de radicado</span>
                        <input
                          className="input"
                          value={radicationNumber}
                          maxLength={200}
                          onChange={(event) =>
                            setRadicationNumber(event.target.value)
                          }
                          disabled={!canClose || closeState.isLoading}
                          placeholder="Ej. Radicado SGRL / ARL 2027-001"
                        />
                      </label>
                    </div>

                    {!closed && (
                      <div className="compliance-confirm-summary">
                        <p>
                          <strong>Checklist:</strong>{' '}
                          {blocksLabel(canAdvanceStep1)} ·{' '}
                          {confirmSelfAssessment ? 'autoevaluación confirmada' : 'autoevaluación pendiente'} ·{' '}
                          {confirmNextPlan ? 'plan siguiente confirmado' : 'plan siguiente pendiente'}
                        </p>
                      </div>
                    )}

                    {error && (
                      <Alert tone="error" role="alert">
                        {error}
                      </Alert>
                    )}

                    <div className="compliance-step-actions">
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => setStep(3)}
                        disabled={closed}
                      >
                        Volver
                      </button>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={downloadPackage}
                          disabled={!summary}
                        >
                          Descargar paquete
                        </button>
                        <button
                          type="submit"
                          className="button button--primary"
                          disabled={
                            !canClose ||
                            closeState.isLoading ||
                            (!closed &&
                              (!canAdvanceStep1 ||
                                !confirmSelfAssessment ||
                                !confirmNextPlan))
                          }
                        >
                          {closeState.isLoading
                            ? 'Guardando…'
                            : closed
                              ? 'Actualizar radicación'
                              : `Cerrar vigencia ${year}`}
                        </button>
                      </div>
                    </div>
                  </form>
                </section>
              )}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

function blocksLabel(canClose: boolean): string {
  return canClose
    ? 'obligaciones resueltas'
    : 'obligaciones pendientes por resolver';
}
