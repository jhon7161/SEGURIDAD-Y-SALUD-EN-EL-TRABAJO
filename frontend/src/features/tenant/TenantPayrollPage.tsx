import { currentYear } from '../../lib/year';
import { useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import {
  useAddPayrollAdjustmentMutation,
  useApprovePayrollPeriodMutation,
  useCalculatePayrollPeriodMutation,
  useClosePayrollPeriodMutation,
  useCreatePayrollPeriodMutation,
  useGetEmployeesQuery,
  useGetPayrollConceptsQuery,
  useGetPayrollItemQuery,
  useGetPayrollPeriodQuery,
  useGetPayrollPeriodsQuery,
  useGetPayrollSettingsQuery,
  usePayPayrollPeriodMutation,
  useReopenPayrollPeriodMutation,
  useReviewPayrollPeriodMutation,
  type PayrollPeriodStatus,
} from '../api/tenantApi';

const STATUS_LABELS: Record<PayrollPeriodStatus, string> = {
  draft: 'Borrador',
  calculated: 'Calculado',
  reviewed: 'Revisado',
  approved: 'Aprobado',
  paid: 'Pagado',
  closed: 'Cerrado',
};

const STATUS_CLASSES: Record<PayrollPeriodStatus, string> = {
  draft: 'badge badge--self-pending',
  calculated: 'badge badge--self-partial',
  reviewed: 'badge badge--self-partial',
  approved: 'badge badge--self-compliant',
  paid: 'badge badge--active',
  closed: 'badge badge--none',
};

function formatMoney(value: number | undefined | null): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

function monthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

const CURRENT_YEAR = currentYear;
const CURRENT_MONTH = new Date().getMonth() + 1;
const EMPTY_LIST: never[] = [];

export function TenantPayrollPage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canManage = permissions.includes('nm.payroll.manage');
  const canApprove = permissions.includes('nm.payroll.approve');
  const canClose = permissions.includes('nm.payroll.close');
  const currentYear = CURRENT_YEAR;
  const currentMonth = CURRENT_MONTH;

  const [year, setYear] = useState(currentYear);
  const [newMonth, setNewMonth] = useState(currentMonth);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [adjustmentForm, setAdjustmentForm] = useState({
    employee_id: '',
    concept_code: '',
    amount: '',
    reason: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const periodsQuery = useGetPayrollPeriodsQuery(
    { year },
    {
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 5 * 60 * 1000,
    },
  );
  const settingsQuery = useGetPayrollSettingsQuery(
    { year },
    { refetchOnFocus: true, refetchOnReconnect: true },
  );
  const conceptsQuery = useGetPayrollConceptsQuery({});
  const employeesQuery = useGetEmployeesQuery({});
  const periodQuery = useGetPayrollPeriodQuery(selectedPeriodId, {
    skip: !selectedPeriodId,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const itemQuery = useGetPayrollItemQuery(selectedItemId, {
    skip: !selectedItemId,
  });

  const [createPeriod, { isLoading: creating }] =
    useCreatePayrollPeriodMutation();
  const [calculatePeriod, { isLoading: calculating }] =
    useCalculatePayrollPeriodMutation();
  const [reviewPeriod] = useReviewPayrollPeriodMutation();
  const [approvePeriod] = useApprovePayrollPeriodMutation();
  const [payPeriod] = usePayPayrollPeriodMutation();
  const [closePeriod] = useClosePayrollPeriodMutation();
  const [reopenPeriod] = useReopenPayrollPeriodMutation();
  const [addAdjustment, { isLoading: addingAdjustment }] =
    useAddPayrollAdjustmentMutation();

  const periods = periodsQuery.data?.items ?? EMPTY_LIST;
  const detail = periodQuery.data;
  const settings = settingsQuery.data?.settings;
  const concepts = conceptsQuery.data?.items ?? [];
  const employees = employeesQuery.data?.items ?? [];
  const adjustmentConcepts = concepts.filter(
    (concept) =>
      concept.is_active &&
      (concept.concept_type === 'earning' || concept.concept_type === 'deduction'),
  );

  const selectedPeriod = useMemo(
    () => periods.find((period) => period.id === selectedPeriodId) ?? null,
    [periods, selectedPeriodId],
  );

  function selectPeriod(id: string) {
    setSelectedPeriodId(id);
    setSelectedItemId('');
    setError(null);
    setNotice(null);
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const result = await createPeriod({ year, month: newMonth }).unwrap();
      selectPeriod(result.id);
      setNotice('Periodo creado. Ahora puedes calcular la nómina.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear el periodo.'));
    }
  }

  async function handleCalculate() {
    if (!selectedPeriodId) return;
    setError(null);
    setNotice(null);
    try {
      await calculatePeriod(selectedPeriodId).unwrap();
      setNotice('Nómina calculada. Revisa los colaboradores y aprueba el periodo.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo calcular la nómina.'));
    }
  }

  async function handleTransition(
    action: 'review' | 'approve' | 'pay' | 'close',
  ) {
    if (!selectedPeriodId) return;
    setError(null);
    setNotice(null);
    try {
      if (action === 'review') await reviewPeriod(selectedPeriodId).unwrap();
      if (action === 'approve') await approvePeriod(selectedPeriodId).unwrap();
      if (action === 'pay') await payPeriod(selectedPeriodId).unwrap();
      if (action === 'close') await closePeriod(selectedPeriodId).unwrap();
      setNotice(`Periodo actualizado: ${action}.`);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el periodo.'));
    }
  }

  async function handleReopen() {
    if (!selectedPeriodId || reopenReason.trim().length < 5) {
      setError('Escribe el motivo de la reapertura (mínimo 5 caracteres).');
      return;
    }
    setError(null);
    try {
      await reopenPeriod({
        id: selectedPeriodId,
        reason: reopenReason.trim(),
      }).unwrap();
      setReopenReason('');
      setNotice('Periodo reabierto para recálculo.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo reabrir el periodo.'));
    }
  }

  async function handleAdjustment(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!selectedPeriodId) return;
    if (!adjustmentForm.employee_id || !adjustmentForm.concept_code) {
      setError('Selecciona colaborador y concepto.');
      return;
    }
    if (!Number(adjustmentForm.amount)) {
      setError('El valor del ajuste no puede ser cero.');
      return;
    }
    if (adjustmentForm.reason.trim().length < 5) {
      setError('Describe el motivo del ajuste.');
      return;
    }
    try {
      await addAdjustment({
        periodId: selectedPeriodId,
        employee_id: adjustmentForm.employee_id,
        concept_code: adjustmentForm.concept_code,
        amount: Number(adjustmentForm.amount),
        reason: adjustmentForm.reason.trim(),
      }).unwrap();
      setAdjustmentForm({
        employee_id: '',
        concept_code: '',
        amount: '',
        reason: '',
      });
      setNotice('Ajuste registrado. Recalcula el periodo para aplicarlo.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar el ajuste.'));
    }
  }

  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">Nómina</span>
        <span className="module-chip">NM · Nómina mensual</span>
        <h1>Nómina mensual</h1>
        <p>
          Calcula devengos, deducciones, seguridad social, provisiones y
          desprendibles a partir de turnos, novedades y contratos.
        </p>
      </div>

      {error && (
        <Alert tone="error" title="No se pudo completar la operación">
          {error}
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {periodsQuery.isError && (
        <Alert tone="error" title="No se pudieron cargar los periodos">
          {queryErrorMessage(
            periodsQuery.error,
            'Verifica la conexión e inténtalo de nuevo.',
          )}
        </Alert>
      )}

      <section className="panel" aria-labelledby="payroll-periods-title">
        <div className="panel-header panel-header--stack">
          <div>
            <h2 id="payroll-periods-title">Periodos de nómina</h2>
            <p>
              {settings
                ? `SMMLV ${formatMoney(settings.smmlv)} · Auxilio ${formatMoney(settings.transport_allowance)}`
                : 'Cargando parámetros de nómina…'}
            </p>
          </div>
          <div className="toolbar">
            <label className="field field--compact">
              <span>Año</span>
              <input
                className="input"
                type="number"
                min={2020}
                max={2100}
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                aria-label="Año de nómina"
              />
            </label>
          </div>
        </div>

        {canManage && (
          <form className="form-section" onSubmit={handleCreate}>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Nuevo periodo</span>
                <select
                  className="input select"
                  value={newMonth}
                  onChange={(event) => setNewMonth(Number(event.target.value))}
                  aria-label="Mes del nuevo periodo"
                >
                  {Array.from({ length: 12 }, (_, index) => index + 1).map(
                    (month) => (
                      <option key={month} value={month}>
                        {monthLabel(year, month)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <div className="field">
                <span>&nbsp;</span>
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={creating}
                >
                  {creating ? 'Creando…' : 'Crear periodo'}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Periodo</th>
                <th>Estado</th>
                <th>Colaboradores</th>
                <th>Total devengos</th>
                <th>Total deducciones</th>
                <th>Neto</th>
                <th>Costo empleador</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {periodsQuery.isLoading && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Cargando periodos…
                  </td>
                </tr>
              )}
              {periods.map((period) => (
                <tr key={period.id}>
                  <td>
                    <div className="table-primary">
                      {monthLabel(period.year, period.month)}
                    </div>
                    <div className="table-secondary">
                      {period.start_date} a {period.end_date}
                    </div>
                  </td>
                  <td>
                    <span className={STATUS_CLASSES[period.status]}>
                      {STATUS_LABELS[period.status]}
                    </span>
                  </td>
                  <td>{period.totals?.employees ?? 0}</td>
                  <td>{formatMoney(period.totals?.total_earnings)}</td>
                  <td>{formatMoney(period.totals?.total_deductions)}</td>
                  <td>{formatMoney(period.totals?.net_pay)}</td>
                  <td>{formatMoney(period.totals?.employer_cost)}</td>
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => selectPeriod(period.id)}
                    >
                      Abrir
                    </button>
                  </td>
                </tr>
              ))}
              {!periodsQuery.isLoading && periods.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay periodos de nómina para el año seleccionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedPeriodId && (
        <section className="panel" aria-labelledby="payroll-detail-title">
          <div className="panel-header panel-header--stack">
            <div>
              <h2 id="payroll-detail-title">
                {detail
                  ? monthLabel(detail.period.year, detail.period.month)
                  : selectedPeriod
                    ? monthLabel(selectedPeriod.year, selectedPeriod.month)
                    : 'Periodo'}
              </h2>
              <p>
                {detail?.items.length ?? 0} colaboradores · {detail?.period.version ?? 0}{' '}
                versión(es)
              </p>
            </div>
            <div className="row-actions">
              {canManage &&
                detail &&
                ['draft', 'calculated', 'reviewed'].includes(
                  detail.period.status,
                ) && (
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => void handleCalculate()}
                    disabled={calculating}
                  >
                    {calculating ? 'Calculando…' : 'Calcular'}
                  </button>
                )}
              {canApprove && detail?.period.status === 'calculated' && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => void handleTransition('review')}
                >
                  Revisar
                </button>
              )}
              {canApprove &&
                detail &&
                ['calculated', 'reviewed'].includes(detail.period.status) && (
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => void handleTransition('approve')}
                  >
                    Aprobar
                  </button>
                )}
              {canManage && detail?.period.status === 'approved' && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={() => void handleTransition('pay')}
                >
                  Marcar pagado
                </button>
              )}
              {canClose && detail?.period.status === 'paid' && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={() => void handleTransition('close')}
                >
                  Cerrar
                </button>
              )}
              {canClose &&
                detail &&
                ['approved', 'paid', 'closed'].includes(detail.period.status) && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => void handleReopen()}
                  >
                    Reabrir
                  </button>
                )}
            </div>
          </div>

          {detail && (
            <>
              <div className="stats-grid">
                <article className="stat-card">
                  <span className="stat-label">Devengos</span>
                  <strong className="stat-value">
                    {formatMoney(detail.period.totals?.total_earnings)}
                  </strong>
                </article>
                <article className="stat-card">
                  <span className="stat-label">Deducciones</span>
                  <strong className="stat-value">
                    {formatMoney(detail.period.totals?.total_deductions)}
                  </strong>
                </article>
                <article className="stat-card">
                  <span className="stat-label">Neto</span>
                  <strong className="stat-value">
                    {formatMoney(detail.period.totals?.net_pay)}
                  </strong>
                </article>
                <article className="stat-card stat-card--accent">
                  <span className="stat-label">Costo empleador</span>
                  <strong className="stat-value">
                    {formatMoney(detail.period.totals?.employer_cost)}
                  </strong>
                </article>
              </div>

              <div className="table-wrap">
                <table className="data-table data-table--wide">
                  <thead>
                    <tr>
                      <th>Colaborador</th>
                      <th>Salario base</th>
                      <th>Días</th>
                      <th>IBC</th>
                      <th>Devengos</th>
                      <th>Deducciones</th>
                      <th>Aportes</th>
                      <th>Provisiones</th>
                      <th>Neto</th>
                      <th>Costo empleador</th>
                      <th>Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="table-primary">
                            {item.employee_name}
                          </div>
                          <div className="table-secondary">
                            {item.document_number}
                          </div>
                        </td>
                        <td>{formatMoney(item.salary_base)}</td>
                        <td>{item.days_worked}</td>
                        <td>{formatMoney(item.ibc)}</td>
                        <td>{formatMoney(item.total_earnings)}</td>
                        <td>{formatMoney(item.total_deductions)}</td>
                        <td>{formatMoney(item.total_employer_contributions)}</td>
                        <td>{formatMoney(item.total_provisions)}</td>
                        <td>{formatMoney(item.net_pay)}</td>
                        <td>{formatMoney(item.employer_cost)}</td>
                        <td>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => setSelectedItemId(item.id)}
                          >
                            Ver líneas
                          </button>
                        </td>
                      </tr>
                    ))}
                    {detail.items.length === 0 && (
                      <tr>
                        <td colSpan={11} className="table-empty">
                          El periodo no tiene colaboradores calculados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {canClose &&
                ['approved', 'paid', 'closed'].includes(detail.period.status) && (
                  <div className="form-section">
                    <label className="field">
                      <span>Motivo de reapertura</span>
                      <input
                        className="input"
                        value={reopenReason}
                        onChange={(event) => setReopenReason(event.target.value)}
                        placeholder="Ej.: corrección de novedad aprobada"
                      />
                    </label>
                  </div>
                )}

              {canManage &&
                ['draft', 'calculated', 'reviewed'].includes(
                  detail.period.status,
                ) && (
                  <form className="form-section" onSubmit={handleAdjustment}>
                    <div className="form-section-heading">
                      <h3>Agregar ajuste manual</h3>
                      <p>
                        Los ajustes requieren justificación y quedan auditados.
                      </p>
                    </div>
                    <div className="form-grid form-grid--three">
                      <label className="field">
                        <span>Colaborador</span>
                        <select
                          className="input select"
                          value={adjustmentForm.employee_id}
                          onChange={(event) =>
                            setAdjustmentForm({
                              ...adjustmentForm,
                              employee_id: event.target.value,
                            })
                          }
                          aria-label="Colaborador del ajuste"
                        >
                          <option value="">Selecciona</option>
                          {employees.map((employee) => (
                            <option key={employee.id} value={employee.id}>
                              {employee.first_name} {employee.last_name ?? ''}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>Concepto</span>
                        <select
                          className="input select"
                          value={adjustmentForm.concept_code}
                          onChange={(event) =>
                            setAdjustmentForm({
                              ...adjustmentForm,
                              concept_code: event.target.value,
                            })
                          }
                          aria-label="Concepto del ajuste"
                        >
                          <option value="">Selecciona</option>
                          {adjustmentConcepts.map((concept) => (
                            <option key={concept.id} value={concept.code}>
                              {concept.name} ({concept.concept_type})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>Valor</span>
                        <input
                          className="input"
                          type="number"
                          step="0.01"
                          value={adjustmentForm.amount}
                          onChange={(event) =>
                            setAdjustmentForm({
                              ...adjustmentForm,
                              amount: event.target.value,
                            })
                          }
                          aria-label="Valor del ajuste"
                        />
                      </label>
                      <label className="field field--span-2">
                        <span>Motivo</span>
                        <input
                          className="input"
                          value={adjustmentForm.reason}
                          onChange={(event) =>
                            setAdjustmentForm({
                              ...adjustmentForm,
                              reason: event.target.value,
                            })
                          }
                          aria-label="Motivo del ajuste"
                        />
                      </label>
                      <div className="field">
                        <span>&nbsp;</span>
                        <button
                          type="submit"
                          className="button button--primary"
                          disabled={addingAdjustment}
                        >
                          {addingAdjustment ? 'Guardando…' : 'Guardar ajuste'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Historial</th>
                      <th>Estado anterior</th>
                      <th>Estado nuevo</th>
                      <th>Notas</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.approvals.map((approval) => (
                      <tr key={approval.id}>
                        <td>{approval.action}</td>
                        <td>{approval.from_status ?? '—'}</td>
                        <td>{approval.to_status}</td>
                        <td>{approval.notes ?? '—'}</td>
                        <td>{approval.created_at}</td>
                      </tr>
                    ))}
                    {detail.approvals.length === 0 && (
                      <tr>
                        <td colSpan={5} className="table-empty">
                          Sin historial de estados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {selectedItemId && (
        <section className="panel" aria-labelledby="payroll-lines-title">
          <div className="panel-header">
            <div>
              <h2 id="payroll-lines-title">Detalle de líneas</h2>
              <p>
                {itemQuery.data?.item.employee_name ?? 'Colaborador'} ·{' '}
                {formatMoney(itemQuery.data?.item.net_pay)}
              </p>
            </div>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setSelectedItemId('')}
            >
              Cerrar detalle
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Concepto</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                  <th>Base</th>
                  <th>Valor</th>
                  <th>Origen</th>
                </tr>
              </thead>
              <tbody>
                {(itemQuery.data?.lines ?? []).map((line) => (
                  <tr key={line.id}>
                    <td>
                      <div className="table-primary">{line.concept_name}</div>
                      <div className="table-secondary">{line.concept_code}</div>
                    </td>
                    <td>{line.concept_type}</td>
                    <td>{line.quantity}</td>
                    <td>{formatMoney(line.base)}</td>
                    <td>{formatMoney(line.amount)}</td>
                    <td>{line.source ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="panel" aria-labelledby="payroll-concepts-title">
        <div className="panel-header">
          <div>
            <h2 id="payroll-concepts-title">Conceptos configurados</h2>
            <p>
              Devengos, deducciones, aportes y provisiones usados por el motor.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Concepto</th>
                <th>Tipo</th>
                <th>Fórmula</th>
                <th>Tarifa</th>
                <th>IBC</th>
                <th>Activo</th>
              </tr>
            </thead>
            <tbody>
              {concepts.map((concept) => (
                <tr key={concept.id}>
                  <td>{concept.code}</td>
                  <td>{concept.name}</td>
                  <td>{concept.concept_type}</td>
                  <td>{concept.formula_type}</td>
                  <td>{concept.rate}%</td>
                  <td>{concept.is_ibc ? 'Sí' : 'No'}</td>
                  <td>{concept.is_active ? 'Sí' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
