import { useState } from 'react';
import { Alert } from '../../../../components/Alert';
import type {
  SstResourceApprovalInput, SstResourceBudget, SstResourceBudgetRow as Row,
} from '../../../api/tenantApi';
import type { StandardComponentProps } from '../standardComponentTypes';
import { formatCurrency, numberValue, textValue } from '../standardUi';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { BudgetApprovalForm } from './BudgetApprovalForm';
import './itemizedBudget.css';

type Props = StandardComponentProps & { budget: SstResourceBudget };
type Amount = 'approved' | 'executed' | 'committed';

function samePlan(rows: Row[], responsible: string, budget: SstResourceBudget, year: number) {
  const plan = budget.approval?.plan;
  if (!plan || plan.year !== year || plan.responsible_name !== responsible.trim() ||
      plan.resources.length !== rows.length) return false;
  const byId = new Map(plan.resources.map(row => [row.id, row]));
  // La ejecución y los compromisos varían sin alterar la propuesta aprobada.
  return rows.every(row => {
    const item = byId.get(row.id);
    return item && item.name === row.name && item.category === row.category &&
      item.approved === row.approved && item.responsible === row.responsible &&
      item.start_date === row.start_date && item.end_date === row.end_date;
  });
}

export function ItemizedBudget({ workspace, budget, canManage, onChanged }: Props) {
  const form = useStandardRecordForm(workspace, onChanged);
  const payload = workspace.record?.payload ?? {};
  const [responsible, setResponsible] = useState(textValue(payload.responsible_name));
  const [inflation, setInflation] = useState(numberValue(payload.inflation_pct));
  const [manual, setManual] = useState(() => budget.rows.filter(row => row.source === 'manual'));
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Capacitación');
  const [amount, setAmount] = useState(0);
  const [showApproval, setShowApproval] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const canEdit = canManage && workspace.can_edit && !workspace.assessment_finalized && !workspace.cycle_closed;
  const busy = form.saving || uploading;
  const readOnly = !canEdit || busy;
  const epp = budget.rows.find(row => row.source === 'epp');
  const rows = epp ? [epp, ...manual] : manual;
  const sum = (field: Amount) => rows.reduce((total, row) => total + row[field], 0);
  const requested = sum('approved');
  const committed = sum('committed');
  const executed = sum('executed');
  const approval = budget.approval;
  const current = budget.approval_current && samePlan(rows, responsible, budget, workspace.year);
  const approved = approval?.approved_total;
  const state = current ? 'Aprobado con soporte' : approval ? 'Cambios por aprobar' : 'Pendiente de aprobación';

  function add() {
    if (readOnly || !name.trim() || !category.trim() || !(amount > 0)) return;
    setManual([...manual, {
      id: crypto.randomUUID(), source: 'manual', name: name.trim(), category: category.trim(),
      approved: amount, executed: 0, committed: 0, responsible: '', notes: '',
      start_date: '', end_date: '', evidence_path: '',
    }]);
    setName('');
    setAmount(0);
    setNotice('');
  }

  function change(id: string, key: Amount, value: number) {
    setManual(manual.map(row => row.id === id ? { ...row, [key]: value } : row));
    setNotice('');
  }

  async function save(confirmation?: SstResourceApprovalInput) {
    if (readOnly) return;
    setProblem('');
    setNotice('');
    if (!epp) return setProblem('Actualiza la ficha para consultar el presupuesto de EPP.');
    if (name.trim() || amount) return setProblem('Agrega el rubro pendiente antes de guardar.');
    if (confirmation && !responsible.trim()) return setProblem('Indica el responsable de la asignación.');
    if (inflation < 0 || inflation > 100 ||
        rows.some(row => [row.approved, row.executed, row.committed].some(n => !Number.isFinite(n) || n < 0))) {
      return setProblem('Revisa los montos y la inflación de la propuesta.');
    }
    try {
      const saved = await form.saveRecord({
        status: 'in_progress', resource_approval: confirmation,
        payload: { ...payload, resources: rows, responsible_name: responsible.trim(), inflation_pct: inflation },
      });
      if (confirmation) {
        if (!saved.resource_budget?.approval_current ||
            saved.resource_budget.approval?.evidence_id !== confirmation.evidence_id) {
          return setProblem('El servidor no confirmó la aprobación. Revisa el soporte y la vigencia.');
        }
        setShowApproval(false);
        setNotice('Aprobación registrada con soporte y trazabilidad.');
      } else {
        setNotice('Presupuesto guardado. EPP permanece integrado sin duplicar rubros.');
      }
    } catch {
      // El formulario conserva el detalle devuelto por la API y los valores locales.
    }
  }

  const fields: [Amount, string][] = [
    ['approved', 'Monto solicitado'], ['executed', 'Ejecutado'], ['committed', 'Comprometido'],
  ];
  return (
    <section className="itemized-budget" aria-label="Presupuesto por rubros">
      <div className="form-section-heading">
        <h3>Presupuesto por rubros · {workspace.year}</h3>
        <strong>{state}</strong>
      </div>
      <div className="standard-budget-stats">
        <div>Solicitado<strong>{formatCurrency(requested)}</strong></div>
        <div>Aprobado<strong>{approved == null ? 'Sin aprobación registrada' : formatCurrency(approved)}</strong></div>
        <div>Ejecutado<strong>{formatCurrency(executed)}</strong></div>
        <div>Comprometido<strong>{formatCurrency(committed)}</strong></div>
        <div>Disponible<strong>{approved == null ? 'Sin aprobación' : formatCurrency(approved - executed - committed)}</strong></div>
      </div>
      {approval && !current && <Alert tone="warning">
        La aprobación anterior de {formatCurrency(approval.approved_total)} se conserva en el historial.
        Revisa la propuesta y el documento firmado antes de volver a aprobar.
      </Alert>}
      {(problem || form.error) && <Alert tone="error">{problem || form.error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <label className="field">Responsable de la asignación
        <input className="input" maxLength={200} disabled={readOnly} value={responsible}
          onChange={e => { setResponsible(e.target.value); setNotice(''); }} />
      </label>
      {rows.map(row => (
        <article key={row.id} aria-label={row.name} className="form-section">
          <h4>{row.name}</h4>
          <p>{row.category}{row.source === 'epp' ? ' · Actualizado desde el módulo EPP' : ''}</p>
          <div className="itemized-fields">
            {fields.map(([key, label]) => (
              <label key={key} className="field">{label}
                <input type="number" min={0} step="0.01" className="input"
                  disabled={readOnly || row.source === 'epp'} value={row[key]}
                  onChange={e => change(row.id, key, Number(e.target.value))} />
              </label>
            ))}
          </div>
          {canEdit && row.source === 'manual' && (
            <button type="button" className="button button--ghost" disabled={busy}
              onClick={() => { setManual(manual.filter(r => r.id !== row.id)); setNotice(''); }}>
              Quitar rubro
            </button>
          )}
        </article>
      ))}
      {canEdit && <div className="form-section">
        <h4>Nuevo rubro</h4>
        <div className="itemized-fields">
          <label className="field">Nombre del rubro *
            <input className="input" maxLength={200} value={name} disabled={busy} onChange={e => setName(e.target.value)} />
          </label>
          <label className="field">Categoría
            <input className="input" maxLength={100} value={category} disabled={busy} onChange={e => setCategory(e.target.value)} />
          </label>
          <label className="field">Monto solicitado del nuevo rubro
            <input type="number" className="input" min={0} step="0.01" value={amount} disabled={busy}
              onChange={e => setAmount(Number(e.target.value))} />
          </label>
        </div>
        <button type="button" className="button button--ghost" onClick={add}
          disabled={busy || !name.trim() || !category.trim() || amount <= 0}>Agregar rubro</button>
      </div>}
      <details className="form-section standard-budget-projection">
        <summary>Proyección de EPP para {workspace.year + 1}</summary>
        <p>Estimación para todos los {budget.projection.active_workers} trabajadores activos.</p>
        <label className="field">Inflación estimada (%)
          <input className="input" type="number" min={0} max={100} step="0.01"
            value={inflation} disabled={readOnly} onChange={e => setInflation(Number(e.target.value))} />
        </label>
        <strong className="standard-projection__total">{formatCurrency(budget.projection.total * (1 + inflation / 100))}</strong>
      </details>
      {approval && <table className="itemized-support">
        <caption>Última aprobación registrada</caption>
        <thead><tr><th>Fecha</th><th>Dirección</th><th>Soporte</th></tr></thead>
        <tbody><tr>
          <td>{approval.approved_date}</td><td>{approval.approved_by_name}</td>
          <td>{workspace.evidence.find(e => e.id === approval.evidence_id)?.file_name ?? 'Consultar evidencias'}</td>
        </tr></tbody>
      </table>}
      {canEdit && <div className="row-actions">
        <button type="button" className="button button--primary" disabled={busy} data-standard-save="primary"
          onClick={() => void save()}>Guardar presupuesto</button>
        <button type="button" className="button button--ghost" disabled={busy} aria-expanded={showApproval}
          onClick={() => { setShowApproval(!showApproval); setNotice(''); }}>
          {showApproval ? 'Cerrar aprobación' : 'Registrar aprobación'}
        </button>
      </div>}
      {canEdit && showApproval && <BudgetApprovalForm workspace={workspace} busy={busy}
        setUploading={setUploading} confirm={save} />}
    </section>
  );
}
