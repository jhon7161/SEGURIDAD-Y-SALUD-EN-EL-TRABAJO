import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDate } from '../../../../lib/format';
import {
  useGetEmoRecommendationsQuery,
  type EmoRecommendation,
} from '../../../api/tenantApi';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

const KIND_LABELS: Record<string, string> = {
  restriction: 'Restricción',
  recommendation: 'Recomendación',
  seguimiento: 'Seguimiento',
};

function kindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? kind;
}

function groupByEmployee(items: EmoRecommendation[]) {
  const map = new Map<string, { employee_name: string; items: EmoRecommendation[] }>();
  for (const item of items) {
    const current = map.get(item.employee_id) ?? {
      employee_name: item.employee_name,
      items: [],
    };
    current.items.push(item);
    map.set(item.employee_id, current);
  }
  return [...map.values()].sort((a, b) =>
    a.employee_name.localeCompare(b.employee_name),
  );
}

export function Standard316Restrictions({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data, isLoading, isError } = useGetEmoRecommendationsQuery({
    status: 'active',
  });
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = canManage && workspace.can_edit;

  const items = data?.items ?? [];
  const filtered = items.filter((item) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      item.employee_name.toLowerCase().includes(term) ||
      item.description.toLowerCase().includes(term)
    );
  });
  const grouped = useMemo(() => groupByEmployee(filtered), [filtered]);
  const permanent = filtered.filter((item) => item.is_permanent).length;
  const withRiskLimit = filtered.filter((item) => item.max_risk_level).length;
  const summary = [
    `${filtered.length} recomendación(es) o restricción(es) activas en ${grouped.length} trabajador(es).`,
    `${permanent} son permanentes.`,
    `${withRiskLimit} tienen límite de nivel de riesgo.`,
  ].join(' ');

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    if (complete && filtered.length === 0) {
      setError(
        'Registra al menos una recomendación o restricción antes de marcar completo.',
      );
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          recommendations_count: filtered.length,
          implemented_count: filtered.filter((item) => item.status === 'active')
            .length,
          actions: summary,
          verification_date: new Date().toISOString().slice(0, 10),
          matrix_summary: summary,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Restricciones y recomendaciones guardadas como completas.'
          : 'Avance guardado.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel"
        aria-labelledby="standard-316-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-316-title">
            Restricciones y recomendaciones médico-laborales
          </h3>
          <p>
            Lista de trabajadores con recomendaciones o restricciones activas,
            emitidas en las evaluaciones médicas ocupacionales. Se alimenta del
            módulo EMO.
          </p>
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
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {isError && (
          <Alert tone="error">
            No se pudieron cargar las recomendaciones. Revisa el módulo EMO.
          </Alert>
        )}

        <div className="emo-summary">
          <div>
            <span className="stat-label">Recomendaciones activas</span>
            <strong>{filtered.length}</strong>
          </div>
          <div>
            <span className="stat-label">Trabajadores</span>
            <strong>{grouped.length}</strong>
          </div>
          <div>
            <span className="stat-label">Permanentes</span>
            <strong>{permanent}</strong>
          </div>
          <div>
            <span className="stat-label">Con límite de riesgo</span>
            <strong>{withRiskLimit}</strong>
          </div>
        </div>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar trabajador o recomendación</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej.: Camila o restricción de carga"
            />
          </label>
          <div className="row-actions" style={{ alignItems: 'end' }}>
            <Link to="/app/sst/salud/emo" className="button button--ghost button--small">
              Abrir módulo EMO
            </Link>
            <Link
              to="/app/sst/cumplimiento/estandares/3.1.4?tab=registro"
              className="button button--ghost button--small"
            >
              Ver evaluaciones médicas
            </Link>
          </div>
        </div>

        {isLoading && <p className="table-secondary">Cargando recomendaciones…</p>}
        {!isLoading && grouped.length === 0 && (
          <Alert tone="info">
            No hay trabajadores con recomendaciones o restricciones activas.
          </Alert>
        )}

        <div className="emo-worker-list">
          {grouped.map((group) => (
            <article key={group.employee_name} className="emo-worker">
              <h4>{group.employee_name}</h4>
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Descripción</th>
                      <th>Permanente</th>
                      <th>Vigencia</th>
                      <th>Nivel de riesgo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => (
                      <tr key={item.id}>
                        <td>{kindLabel(item.kind)}</td>
                        <td>{item.description}</td>
                        <td>{item.is_permanent ? 'Sí' : 'No'}</td>
                        <td>
                          {formatDate(item.start_date)} —{' '}
                          {item.end_date
                            ? formatDate(item.end_date)
                            : 'sin vencimiento'}
                        </td>
                        <td>{item.max_risk_level ?? 'Sin límite'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
        </div>

        <div className="standard-form-footer">
          <span className="table-secondary">{summary}</span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={form.saving}
                onClick={() => void save(false)}
              >
                Guardar avance
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={form.saving}
                onClick={() => void save(true)}
              >
                Guardar como completo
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
