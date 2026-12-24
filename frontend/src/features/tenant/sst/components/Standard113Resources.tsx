import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { queryErrorMessage } from '../../../../lib/api';
import type {
  SstResourceBudget,
  SstResourceExpense,
} from '../../../api/tenantApi';
import { OpenFileButton } from '../../OpenFileButton';
import { StandardEvidencePanel } from '../StandardEvidencePanel';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  formatCurrency,
  formatDate,
  numberValue,
  textValue,
  todayIso,
} from '../standardUi';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useStandardRecordForm } from '../useStandardRecordForm';

const CATEGORIES = [
  'EPP',
  'Dotación y uniformes',
  'Extintores',
  'Botiquines',
  'Capacitación',
  'Exámenes médicos',
  'Mediciones ambientales',
  'Emergencias',
  'Infraestructura',
  'Otros',
];

function newExpense(): SstResourceExpense {
  return {
    id: crypto.randomUUID(),
    date: todayIso(),
    category: 'EPP',
    description: '',
    amount: 0,
    provider: '',
    support_path: '',
    invoice_path: '',
    invoice_name: '',
    contract_path: '',
    contract_name: '',
    notes: '',
  };
}

function expensesFromView(
  view: SstResourceBudget | null | undefined,
): SstResourceExpense[] {
  if (view?.mode === 'simple') return view.expenses ?? [];
  if (view?.mode === 'legacy') {
    return (view.rows ?? [])
      .filter((row) => row.executed > 0)
      .map((row) => ({
        id: row.id,
        date: row.start_date || todayIso(),
        category: row.category || 'Otros',
        description: row.name || 'Gasto registrado',
        amount: row.executed,
        provider: '',
        support_path: row.evidence_path ?? '',
        invoice_path: '',
        invoice_name: '',
        contract_path: '',
        contract_name: '',
        notes: row.notes ?? '',
      }));
  }
  return [];
}

export function Standard113Resources({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const payload = workspace.record?.payload ?? {};
  const view = workspace.resource_budget;
  const formHook = useStandardRecordForm(workspace, onChanged);
  const [approvedTotal, setApprovedTotal] = useState(() =>
    numberValue(view?.budget?.approved_total ?? view?.approved_total),
  );
  const [approvedDate, setApprovedDate] = useState(() =>
    textValue(view?.budget?.approved_date ?? view?.approval?.approved_date),
  );
  const [expenses, setExpenses] = useState<SstResourceExpense[]>(() =>
    expensesFromView(view),
  );
  const [nextYearBase, setNextYearBase] = useState<
    'approved' | 'executed' | 'epp'
  >(() => view?.next_year?.base ?? 'approved');
  const [adjustmentPct, setAdjustmentPct] = useState(() =>
    numberValue(view?.next_year?.adjustment_pct ?? 5),
  );
  const [draft, setDraft] = useState<SstResourceExpense>(newExpense);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const invoiceInput = useRef<HTMLInputElement>(null);
  const contractInput = useRef<HTMLInputElement>(null);
  const { uploadPdf } = useStandardEvidenceUpload();

  const canEdit =
    canManage && workspace.can_edit && !formHook.saving && !uploading;
  const canEditEvidence = canManage && workspace.can_edit;
  const approved = numberValue(approvedTotal);
  const executedTotal = useMemo(
    () =>
      expenses.reduce(
        (sum, item) => sum + numberValue(item.amount),
        0,
      ),
    [expenses],
  );
  const remaining = approved - executedTotal;
  const executionPct =
    approved > 0 ? Math.min(100, (executedTotal / approved) * 100) : 0;
  const eppProjection = view?.projection;
  const baseAmount =
    nextYearBase === 'executed'
      ? executedTotal
      : nextYearBase === 'epp'
        ? numberValue(eppProjection?.total)
        : approved;
  const projectedNextYear =
    baseAmount * (1 + numberValue(adjustmentPct) / 100);

  // El registro recargado es la fuente de verdad después de guardar.
  useEffect(() => {
    setApprovedTotal(
      numberValue(view?.budget?.approved_total ?? view?.approved_total),
    );
    setApprovedDate(
      textValue(view?.budget?.approved_date ?? view?.approval?.approved_date),
    );
    setExpenses(expensesFromView(view));
    setNextYearBase(view?.next_year?.base ?? 'approved');
    setAdjustmentPct(numberValue(view?.next_year?.adjustment_pct ?? 5));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.record?.updated_at, workspace.year]);

  function updateExpense(patch: Partial<SstResourceExpense>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function clearFiles() {
    setInvoiceFile(null);
    setContractFile(null);
    if (invoiceInput.current) invoiceInput.current.value = '';
    if (contractInput.current) contractInput.current.value = '';
  }

  async function commitExpense() {
    setError(null);
    setNotice(null);
    if (!draft.description.trim()) {
      setError('Describe el gasto realizado.');
      return;
    }
    if (!Number.isFinite(draft.amount) || draft.amount <= 0) {
      setError('El valor del gasto debe ser mayor a cero.');
      return;
    }
    setUploading(true);
    try {
      let invoicePath = draft.invoice_path;
      let invoiceName = draft.invoice_name;
      let contractPath = draft.contract_path;
      let contractName = draft.contract_name;
      if (invoiceFile) {
        invoicePath = await uploadPdf(invoiceFile);
        invoiceName = invoiceFile.name;
      }
      if (contractFile) {
        contractPath = await uploadPdf(contractFile);
        contractName = contractFile.name;
      }
      const normalized = {
        ...draft,
        description: draft.description.trim(),
        category: draft.category || 'Otros',
        amount: Number(draft.amount),
        invoice_path: invoicePath,
        invoice_name: invoiceName,
        contract_path: contractPath,
        contract_name: contractName,
      };
      setExpenses((current) =>
        editingId
          ? current.map((item) => (item.id === editingId ? normalized : item))
          : [...current, normalized],
      );
      setDraft(newExpense());
      setEditingId(null);
      setExpenseFormOpen(false);
      clearFiles();
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo subir el PDF del gasto.'),
      );
    } finally {
      setUploading(false);
    }
  }

  function startExpenseForm() {
    setDraft(newExpense());
    setEditingId(null);
    clearFiles();
    setError(null);
    setExpenseFormOpen(true);
  }

  function cancelExpenseForm() {
    setDraft(newExpense());
    setEditingId(null);
    clearFiles();
    setError(null);
    setExpenseFormOpen(false);
  }

  function editExpense(item: SstResourceExpense) {
    setDraft(item);
    setEditingId(item.id);
    clearFiles();
    setError(null);
    setExpenseFormOpen(true);
  }

  function removeExpense(id: string) {
    setExpenses((current) => current.filter((item) => item.id !== id));
    if (editingId === id) {
      setDraft(newExpense());
      setEditingId(null);
      clearFiles();
      setExpenseFormOpen(false);
    }
  }

  async function save() {
    if (!canEdit) return;
    setError(null);
    setNotice(null);
    if (!Number.isFinite(approved) || approved < 0) {
      setError('El presupuesto aprobado debe ser un valor mayor o igual a cero.');
      return;
    }
    if (
      expenses.some(
        (item) =>
          !item.description.trim() ||
          !Number.isFinite(item.amount) ||
          item.amount <= 0,
      )
    ) {
      setError('Revisa los gastos: todos deben tener descripción y valor mayor a cero.');
      return;
    }
    if (
      !Number.isFinite(adjustmentPct) ||
      adjustmentPct < 0 ||
      adjustmentPct > 100
    ) {
      setError('El ajuste para el próximo año debe estar entre 0 y 100 %.');
      return;
    }
    try {
      await formHook.saveRecord({
        payload: {
          ...payload,
          budget: {
            approved_total: approved,
            approved_date: approvedDate,
          },
          expenses,
          next_year: {
            base: nextYearBase,
            adjustment_pct: adjustmentPct,
          },
        },
        status: approved > 0 ? 'complete' : 'in_progress',
        summary: `Presupuesto SST ${workspace.year}: aprobado ${formatCurrency(approved)}; ejecutado ${formatCurrency(executedTotal)}; saldo ${formatCurrency(remaining)}.`,
      });
      setNotice('Presupuesto y gastos guardados. La autoevaluación se actualizó.');
      setExpenseFormOpen(false);
      onChanged();
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo guardar el presupuesto y los gastos.'),
      );
    }
  }

  return (
    <div className="standard-resources">
      <div className="form-section-heading standard-responsible-heading">
        <div>
          <h3 id="standard-113-title">Presupuesto y gastos del SG-SST</h3>
          <p>
            Presupuesto aprobado, gastos ejecutados y proyección del próximo
            año.
          </p>
        </div>
        <button
          type="button"
          className="button button--ghost button--small standard-responsible-evidence-button"
          onClick={() => setEvidenceOpen(true)}
          title="Abre el formulario para cargar un PDF firmado como evidencia específica del estándar 1.1.3"
        >
          {canEditEvidence
            ? 'Cargar evidencia específica del estándar'
            : 'Ver evidencias específicas del estándar'}
        </button>
      </div>

      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {!canEdit && (
        <Alert tone="info">
          {workspace.assessment_finalized
            ? 'La autoevaluación está finalizada; el presupuesto quedó en solo lectura.'
            : 'Necesitas el permiso sst.manage para modificar el presupuesto.'}
        </Alert>
      )}

      <div className="standard-risk-summary">
        <div>
          <span className="stat-label">Presupuesto aprobado</span>
          <strong>{formatCurrency(approved)}</strong>
        </div>
        <div>
          <span className="stat-label">Ejecutado</span>
          <strong>{formatCurrency(executedTotal)}</strong>
        </div>
        <div>
          <span className="stat-label">Saldo disponible</span>
          <strong>{formatCurrency(remaining)}</strong>
        </div>
        <div>
          <span className="stat-label">Proyección {workspace.year + 1}</span>
          <strong>{formatCurrency(projectedNextYear)}</strong>
        </div>
      </div>

      <div className="standard-resource-progress">
        <div
          className="standard-resource-progress__bar"
          style={{ width: `${executionPct.toFixed(1)}%` }}
        />
        <span>{executionPct.toFixed(1)} % ejecutado</span>
      </div>

      <section className="form-section">
        <div className="form-section-heading">
          <h3>Presupuesto aprobado para {workspace.year}</h3>
          <p>
            Monto total aprobado por la dirección; los gastos ejecutados se
            descuentan de este valor.
          </p>
        </div>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Presupuesto aprobado *</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={approvedTotal}
              disabled={!canEdit}
              onChange={(event) => setApprovedTotal(Number(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Fecha de aprobación</span>
            <input
              className="input"
              type="date"
              value={approvedDate}
              disabled={!canEdit}
              onChange={(event) => setApprovedDate(event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="form-section standard-expense-matrix">
        <div className="form-section-heading">
          <h3>Gastos ejecutados</h3>
          <p>
            Compras y pagos del SG-SST descontados del presupuesto aprobado.
          </p>
        </div>

        <div className="standard-expense-toolbar">
          <div className="row-actions">
            {canEdit && (
              <button
                type="button"
                className="button button--primary button--small"
                aria-expanded={expenseFormOpen && !editingId}
                aria-controls="expense-quick-form"
                onClick={startExpenseForm}
              >
                <span aria-hidden="true">＋ </span>
                Agregar gasto
              </button>
            )}
            <span className="table-secondary standard-expense-toolbar__meta">
              {expenses.length} gasto{expenses.length === 1 ? '' : 's'} · Total{' '}
              {formatCurrency(executedTotal)}
            </span>
          </div>
        </div>

        {canEdit && expenseFormOpen && (
          <div id="expense-quick-form" className="standard-expense-form">
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Fecha</span>
                <input
                  className="input"
                  type="date"
                  value={draft.date}
                  onChange={(event) => updateExpense({ date: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Categoría</span>
                <select
                  className="input select"
                  value={draft.category}
                  onChange={(event) =>
                    updateExpense({ category: event.target.value })
                  }
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Valor *</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.amount}
                  onChange={(event) =>
                    updateExpense({ amount: Number(event.target.value) })
                  }
                />
              </label>
            </div>
            <label className="field">
              <span>Descripción *</span>
              <input
                className="input"
                value={draft.description}
                onChange={(event) =>
                  updateExpense({ description: event.target.value })
                }
                placeholder="Ej.: botas mensajero, recarga de extintores"
              />
            </label>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Factura (PDF)</span>
                <input
                  ref={invoiceInput}
                  className="input"
                  type="file"
                  accept="application/pdf"
                  disabled={!canEdit}
                  onChange={(event) =>
                    setInvoiceFile(event.target.files?.[0] ?? null)
                  }
                />
                {(draft.invoice_name || invoiceFile) && (
                  <small className="table-secondary">
                    {invoiceFile?.name ?? draft.invoice_name}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        if (invoiceInput.current) invoiceInput.current.value = '';
                        setInvoiceFile(null);
                        updateExpense({ invoice_path: '', invoice_name: '' });
                      }}
                    >
                      Quitar
                    </button>
                  </small>
                )}
              </label>
              <label className="field">
                <span>Contrato (PDF, para compras grandes)</span>
                <input
                  ref={contractInput}
                  className="input"
                  type="file"
                  accept="application/pdf"
                  disabled={!canEdit}
                  onChange={(event) =>
                    setContractFile(event.target.files?.[0] ?? null)
                  }
                />
                {(draft.contract_name || contractFile) && (
                  <small className="table-secondary">
                    {contractFile?.name ?? draft.contract_name}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        if (contractInput.current) contractInput.current.value = '';
                        setContractFile(null);
                        updateExpense({ contract_path: '', contract_name: '' });
                      }}
                    >
                      Quitar
                    </button>
                  </small>
                )}
              </label>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="button button--primary button--small"
                disabled={uploading}
                onClick={() => void commitExpense()}
              >
                {uploading
                  ? 'Guardando…'
                  : editingId
                    ? 'Actualizar gasto'
                    : 'Guardar gasto'}
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={cancelExpenseForm}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Categoría</th>
                <th>Descripción</th>
                <th>Valor</th>
                <th>Factura</th>
                <th>Contrato</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Aún no hay gastos registrados.
                  </td>
                </tr>
              )}
              {expenses.map((item) => (
                <tr key={item.id}>
                  <td>{item.date ? formatDate(item.date) : '—'}</td>
                  <td>{item.category}</td>
                  <td>{item.description}</td>
                  <td>{formatCurrency(item.amount)}</td>
                  <td>
                    {item.invoice_path ? (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.invoice_path}
                        label="Factura"
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {item.contract_path ? (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.contract_path}
                        label="Contrato"
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {canEdit && (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => editExpense(item)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => removeExpense(item.id)}
                        >
                          Quitar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}><strong>Total ejecutado</strong></td>
                <td><strong>{formatCurrency(executedTotal)}</strong></td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-heading">
          <h3>Presupuesto del próximo año</h3>
          <p>
            Calcula el presupuesto de {workspace.year + 1} con base en lo
            aprobado, lo ejecutado o la proyección de EPP.
          </p>
        </div>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Base de cálculo</span>
            <select
              className="input select"
              value={nextYearBase}
              disabled={!canEdit}
              onChange={(event) =>
                setNextYearBase(
                  event.target.value as 'approved' | 'executed' | 'epp',
                )
              }
            >
              <option value="approved">Presupuesto aprobado</option>
              <option value="executed">Gastos ejecutados</option>
              <option value="epp">Proyección de EPP</option>
            </select>
          </label>
          <label className="field">
            <span>Ajuste / inflación (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={adjustmentPct}
              disabled={!canEdit}
              onChange={(event) => setAdjustmentPct(Number(event.target.value))}
            />
          </label>
        </div>
        <div className="standard-next-year-result">
          <div>
            <span className="stat-label">Base seleccionada</span>
            <strong>{formatCurrency(baseAmount)}</strong>
          </div>
          <div>
            <span className="stat-label">Ajuste aplicado</span>
            <strong>{numberValue(adjustmentPct).toFixed(1)} %</strong>
          </div>
          <div>
            <span className="stat-label">Presupuesto sugerido {workspace.year + 1}</span>
            <strong>{formatCurrency(projectedNextYear)}</strong>
          </div>
        </div>
      </section>

      {eppProjection && eppProjection.items.length > 0 && (
        <details className="form-section">
          <summary>
            Proyección de EPP desde la matriz: {formatCurrency(eppProjection.total)}
          </summary>
          <p className="table-secondary">
            Referencia calculada con la matriz de EPP por cargo y los
            trabajadores activos. No se descuenta del presupuesto hasta que
            registres el gasto.
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Elemento</th>
                  <th>Cantidad</th>
                  <th>Trabajadores</th>
                  <th>Costo unitario</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {eppProjection.items.map((item) => (
                  <tr key={item.code}>
                    <td>{item.name}</td>
                    <td>{item.quantity}</td>
                    <td>{item.workers}</td>
                    <td>{formatCurrency(item.unit_cost)}</td>
                    <td>{formatCurrency(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <div className="row-actions standard-resource-save">
        <button
          type="button"
          className="button button--primary"
          disabled={!canEdit}
          data-standard-save="primary"
          onClick={() => void save()}
        >
          {formHook.saving ? 'Guardando…' : 'Guardar presupuesto y gastos'}
        </button>
      </div>

      <FullScreenView
        open={evidenceOpen}
        title="Cargar evidencia específica del estándar"
        eyebrow="1.1.3 · Asignación de recursos para el SG-SST"
        onClose={() => setEvidenceOpen(false)}
      >
        <StandardEvidencePanel
          workspace={workspace}
          canManage={canManage}
          onChanged={onChanged}
          embedded
        />
      </FullScreenView>
    </div>
  );
}
