import { useEffect, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useGetEmployeesQuery,
  useGetEppOverviewQuery,
} from '../../../api/tenantApi';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  arrayValue,
  formatCurrency,
  numberValue,
  textValue,
  todayIso,
} from '../standardUi';
import { useStandardRecordForm } from '../useStandardRecordForm';

interface ResourceRow {
  id: string;
  category: string;
  name: string;
  approved: number;
  executed: number;
  committed: number;
  responsible: string;
  start_date: string;
  end_date: string;
  evidence_path: string;
  notes: string;
}

interface ProjectionItem {
  code: string;
  name: string;
  quantity: number;
  unit_cost: number;
  total: number;
}

interface Projection {
  year: number;
  inflation_pct: number;
  items: ProjectionItem[];
  total: number;
}

const CATEGORIES = [
  'Talento humano',
  'Capacitación',
  'EPP',
  'Mediciones ambientales',
  'Exámenes médicos',
  'Emergencias',
  'Infraestructura',
  'Otros',
];

function newRow(): ResourceRow {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    category: 'Talento humano',
    name: '',
    approved: 0,
    executed: 0,
    committed: 0,
    responsible: '',
    start_date: todayIso(),
    end_date: '',
    evidence_path: '',
    notes: '',
  };
}

function readRows(payload: Record<string, unknown>): ResourceRow[] {
  return arrayValue<Record<string, unknown>>(payload.resources).map(
    (row, index) => ({
      id: textValue(row.id) || `legacy-${index}`,
      category: textValue(row.category) || 'Otros',
      name: textValue(row.name),
      approved: numberValue(row.approved),
      executed: numberValue(row.executed),
      committed: numberValue(row.committed),
      responsible: textValue(row.responsible),
      start_date: textValue(row.start_date),
      end_date: textValue(row.end_date),
      evidence_path: textValue(row.evidence_path),
      notes: textValue(row.notes),
    }),
  );
}

export function Standard113Resources({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const payload = workspace.record?.payload ?? {};
  const formHook = useStandardRecordForm(workspace, onChanged);
  const { data: eppData } = useGetEppOverviewQuery();
  const { data: employeesData } = useGetEmployeesQuery({});
  const [rows, setRows] = useState<ResourceRow[]>(() => readRows(payload));
  const [responsibleName, setResponsibleName] = useState(() =>
    textValue(payload.responsible_name),
  );
  const [inflation, setInflation] = useState(() =>
    numberValue(
      (payload.epp_projection as Record<string, unknown> | undefined)
        ?.inflation_pct,
    ),
  );
  const [draft, setDraft] = useState<ResourceRow>(newRow);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const canEdit = canManage && workspace.can_edit;
  const matrix = eppData?.matrix ?? [];
  const catalog = eppData?.catalog ?? [];
  const employees = employeesData?.items ?? [];
  const activeEmployees = employees.filter(
    (employee) => employee.employment_status === 'active',
  );

  useEffect(() => {
    setRows(readRows(payload));
    setResponsibleName(textValue(payload.responsible_name));
    setInflation(
      numberValue(
        (payload.epp_projection as Record<string, unknown> | undefined)
          ?.inflation_pct,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.record?.updated_at]);

  const projection: Projection = (() => {
    const aggregate = new Map<string, ProjectionItem>();
    for (const item of matrix) {
      const workers = activeEmployees.filter(
        (employee) =>
          employee.position_id === item.position_id &&
          (!item.area_id || employee.area_id === item.area_id),
      ).length;
      if (workers === 0) continue;
      const replacements = item.replacement_frequency_days
        ? Math.max(1, Math.ceil(365 / item.replacement_frequency_days))
        : 1;
      const quantity = workers * item.quantity * replacements;
      const catalogItem = catalog.find((entry) => entry.id === item.epp_id);
      const unitCost = Number(catalogItem?.reference_unit_cost ?? 0);
      const key = item.epp_code;
      const current = aggregate.get(key) ?? {
        code: item.epp_code,
        name: item.epp_name,
        quantity: 0,
        unit_cost: unitCost,
        total: 0,
      };
      current.quantity += quantity;
      current.unit_cost = unitCost;
      current.total = current.quantity * unitCost;
      aggregate.set(key, current);
    }
    const items = Array.from(aggregate.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const total = items.reduce((sum, item) => sum + item.total, 0);
    return {
      year: workspace.year + 1,
      inflation_pct: inflation,
      items,
      total,
    };
  })();

  const totals = rows.reduce(
    (acc, row) => ({
      approved: acc.approved + row.approved,
      executed: acc.executed + row.executed,
      committed: acc.committed + row.committed,
    }),
    { approved: 0, executed: 0, committed: 0 },
  );
  const available = totals.approved - totals.executed - totals.committed;
  const projectedWithInflation =
    projection.total * (1 + projection.inflation_pct / 100);
  const complete = rows.length > 0 && totals.approved > 0;

  function updateRow(id: string, patch: Partial<ResourceRow>) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }

  function addRow() {
    if (!draft.name.trim()) {
      setError('Escribe el nombre del rubro presupuestal.');
      return;
    }
    if (draft.approved < 0 || draft.executed < 0 || draft.committed < 0) {
      setError('Los valores del presupuesto no pueden ser negativos.');
      return;
    }
    setRows((current) => [...current, { ...draft, id: newRow().id }]);
    setDraft(newRow());
    setError(null);
  }

  function addEppBudgetRow() {
    const budget = eppData?.budget;
    if (!budget) {
      setError(
        'El módulo EPP no tiene presupuesto anual. Regístralo en SST · EPP.',
      );
      return;
    }
    setRows((current) => {
      const existing = current.find((row) => row.category === 'EPP');
      if (existing) {
        return current.map((row) =>
          row.id === existing.id
            ? {
                ...row,
                name: 'Presupuesto EPP del módulo',
                approved: Number(budget.projected_amount),
                executed: Number(budget.executed_amount),
                notes: budget.notes ?? '',
              }
            : row,
        );
      }
      return [
        ...current,
        {
          ...newRow(),
          id: newRow().id,
          category: 'EPP',
          name: 'Presupuesto EPP del módulo',
          approved: Number(budget.projected_amount),
          executed: Number(budget.executed_amount),
          notes: budget.notes ?? '',
        },
      ];
    });
    setNotice('Presupuesto EPP vinculado como rubro de la asignación.');
  }

  async function save(status: 'in_progress' | 'complete') {
    setError(null);
    setNotice(null);
    if (status === 'complete' && !complete) {
      setError('Registra al menos un rubro con presupuesto aprobado mayor a cero.');
      return;
    }
    setSaving(true);
    try {
      await formHook.saveRecord({
        payload: {
          ...payload,
          responsible_name: responsibleName.trim(),
          resources: rows,
          epp_projection: projection,
          epp_budget_reference: eppData?.budget ?? null,
        },
        status,
        summary: `Presupuesto SST ${workspace.year}: aprobado ${formatCurrency(
          totals.approved,
        )}; ejecutado ${formatCurrency(totals.executed)}.`,
      });
      setNotice(
        status === 'complete'
          ? 'Asignación de recursos guardada como completa.'
          : 'Avance de recursos guardado.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la asignación.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className="form-section standard-panel" aria-labelledby="standard-113-title">
        <div className="form-section-heading">
          <h3 id="standard-113-title">Asignación de recursos para el SG-SST</h3>
          <p>
            Registra el presupuesto aprobado, lo ejecutado y lo comprometido por
            rubro. La proyección de EPP se calcula con la matriz por cargo y los
            trabajadores activos.
          </p>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {(error || formHook.error) && (
          <Alert
            tone="error"
            onClose={() => {
              setError(null);
              formHook.setError(null);
            }}
          >
            {error ?? formHook.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada; el presupuesto quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para modificar los recursos.'}
          </Alert>
        )}

        <label className="field">
          <span>Responsable de la asignación</span>
          <input
            className="input"
            value={responsibleName}
            disabled={!canEdit}
            onChange={(event) => setResponsibleName(event.target.value)}
            placeholder="Nombre o cargo que administra el presupuesto SST"
          />
        </label>

        <div className="standard-resource-stats">
          <div>
            <span className="stat-label">Aprobado</span>
            <strong>{formatCurrency(totals.approved)}</strong>
          </div>
          <div>
            <span className="stat-label">Ejecutado</span>
            <strong>{formatCurrency(totals.executed)}</strong>
          </div>
          <div>
            <span className="stat-label">Comprometido</span>
            <strong>{formatCurrency(totals.committed)}</strong>
          </div>
          <div>
            <span className="stat-label">Disponible</span>
            <strong>{formatCurrency(available)}</strong>
          </div>
        </div>

        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Categoría</th>
                <th>Rubro</th>
                <th>Aprobado</th>
                <th>Ejecutado</th>
                <th>Comprometido</th>
                <th>Responsable / fechas</th>
                <th>Evidencia</th>
                {canEdit && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="table-empty">
                    Aún no hay rubros. Agrega el primero o vincula el presupuesto
                    de EPP.
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <select
                      className="input input--compact"
                      value={row.category}
                      disabled={!canEdit}
                      aria-label={`Categoría del rubro ${row.name || row.category}`}
                      onChange={(event) =>
                        updateRow(row.id, { category: event.target.value })
                      }
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      className="input"
                      value={row.name}
                      disabled={!canEdit}
                      aria-label="Nombre del rubro"
                      onChange={(event) =>
                        updateRow(row.id, { name: event.target.value })
                      }
                    />
                    <input
                      className="input"
                      value={row.notes}
                      disabled={!canEdit}
                      placeholder="Notas"
                      aria-label="Notas del rubro"
                      onChange={(event) =>
                        updateRow(row.id, { notes: event.target.value })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className="input input--compact"
                      type="number"
                      min={0}
                      value={row.approved}
                      disabled={!canEdit}
                      aria-label="Valor aprobado"
                      onChange={(event) =>
                        updateRow(row.id, {
                          approved: numberValue(event.target.value),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className="input input--compact"
                      type="number"
                      min={0}
                      value={row.executed}
                      disabled={!canEdit}
                      aria-label="Valor ejecutado"
                      onChange={(event) =>
                        updateRow(row.id, {
                          executed: numberValue(event.target.value),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className="input input--compact"
                      type="number"
                      min={0}
                      value={row.committed}
                      disabled={!canEdit}
                      aria-label="Valor comprometido"
                      onChange={(event) =>
                        updateRow(row.id, {
                          committed: numberValue(event.target.value),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      value={row.responsible}
                      disabled={!canEdit}
                      placeholder="Responsable"
                      aria-label="Responsable del rubro"
                      onChange={(event) =>
                        updateRow(row.id, { responsible: event.target.value })
                      }
                    />
                    <div className="standard-inline-dates">
                      <input
                        className="input input--compact"
                        type="date"
                        value={row.start_date}
                        disabled={!canEdit}
                        aria-label="Fecha de inicio"
                        onChange={(event) =>
                          updateRow(row.id, { start_date: event.target.value })
                        }
                      />
                      <input
                        className="input input--compact"
                        type="date"
                        value={row.end_date}
                        disabled={!canEdit}
                        aria-label="Fecha de fin"
                        onChange={(event) =>
                          updateRow(row.id, { end_date: event.target.value })
                        }
                      />
                    </div>
                  </td>
                  <td>
                    <input
                      className="input"
                      value={row.evidence_path}
                      disabled={!canEdit}
                      placeholder="Ruta o referencia"
                      aria-label="Evidencia del rubro"
                      onChange={(event) =>
                        updateRow(row.id, { evidence_path: event.target.value })
                      }
                    />
                  </td>
                  {canEdit && (
                    <td>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() =>
                          setRows((current) =>
                            current.filter((item) => item.id !== row.id),
                          )
                        }
                      >
                        Quitar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canEdit && (
          <div className="standard-add-row">
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Categoría</span>
                <select
                  className="input"
                  value={draft.category}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      category: event.target.value,
                    }))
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
                <span>Nombre del rubro *</span>
                <input
                  className="input"
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Ej.: EPP anual, mediciones, capacitación"
                />
              </label>
              <label className="field">
                <span>Aprobado</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={draft.approved}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      approved: numberValue(event.target.value),
                    }))
                  }
                />
              </label>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={addEppBudgetRow}
              >
                Vincular presupuesto EPP
              </button>
              <button
                type="button"
                className="button button--primary button--small"
                onClick={addRow}
              >
                Agregar rubro
              </button>
            </div>
          </div>
        )}

        <div className="standard-projection">
          <div className="form-section-heading">
            <h3>Proyección de EPP {projection.year}</h3>
            <p>
              Calculada desde la matriz de EPP por cargo, la cantidad de
              trabajadores activos y la frecuencia de reposición. Ajusta la
              inflación para el presupuesto del siguiente año.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Inflación estimada (%)</span>
              <input
                className="input"
                type="number"
                step="0.1"
                min={0}
                value={inflation}
                disabled={!canEdit}
                onChange={(event) =>
                  setInflation(numberValue(event.target.value))
                }
              />
            </label>
            <div className="standard-projection__total">
              <span className="stat-label">Total con inflación</span>
              <strong>{formatCurrency(projectedWithInflation)}</strong>
              <span className="table-secondary">
                Base {formatCurrency(projection.total)} · {projection.items.length}{' '}
                ítems
              </span>
            </div>
          </div>

          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>EPP</th>
                  <th>Cantidad</th>
                  <th>Costo unitario</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {projection.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="table-empty">
                      No hay matriz de EPP por cargo o trabajadores activos para
                      proyectar.
                    </td>
                  </tr>
                )}
                {projection.items.map((item) => (
                  <tr key={item.code}>
                    <td>
                      <div className="table-primary">{item.name}</div>
                      <div className="table-secondary">{item.code}</div>
                    </td>
                    <td>{Math.ceil(item.quantity)}</td>
                    <td>{formatCurrency(item.unit_cost)}</td>
                    <td>{formatCurrency(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="standard-form-footer">
          <span className="table-secondary">
            {complete
              ? 'Presupuesto aprobado registrado. Adjunta el acto o certificado en evidencias.'
              : 'Registra al menos un rubro con presupuesto aprobado.'}
          </span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={saving || formHook.saving}
                onClick={() => void save('in_progress')}
              >
                {saving ? 'Guardando…' : 'Guardar avance'}
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={saving || formHook.saving}
                onClick={() => void save('complete')}
              >
                {saving ? 'Guardando…' : 'Guardar como completo'}
              </button>
            </div>
          )}
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />
    </>
  );
}
