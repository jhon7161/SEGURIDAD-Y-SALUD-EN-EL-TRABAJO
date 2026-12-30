import { useMemo, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { OpenFileButton } from '../../OpenFileButton';
import { formatDate } from '../../../../lib/format';
import {
  useGetEmoExamsQuery,
  useGetEmoRecommendationsQuery,
  type EmoExam,
} from '../../../api/tenantApi';
import { StandardRecordMeta } from '../StandardRecordMeta';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

function monthKey(value: string | null): string {
  if (!value) return 'sin-fecha';
  return value.slice(0, 7);
}

function monthLabel(key: string): string {
  if (key === 'sin-fecha') return 'Sin fecha';
  const [year, month] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, (month ?? 1) - 1, 1));
}



export function Standard314Exams({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data, isLoading, isError } = useGetEmoExamsQuery();
  const { data: recommendationsData } = useGetEmoRecommendationsQuery({
    status: 'active',
  });
  const [selection, setSelection] = useState({ year: workspace.year, value: String(workspace.year) });
  const yearFilter = selection.year === workspace.year ? selection.value : String(workspace.year);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = canManage && workspace.can_edit;

  const exams = data?.items ?? [];
  const recommendations = recommendationsData?.items ?? [];
  const years = Array.from(
    new Set([String(workspace.year), ...exams
        .map((exam) => (exam.performed_date ?? exam.scheduled_date ?? '').slice(0, 4))
        .filter(Boolean)],
    ),
  ).sort((a, b) => b.localeCompare(a));
  const filtered = exams.filter((exam) => {
    if (yearFilter === 'all') return true;
    return (exam.performed_date ?? exam.scheduled_date ?? '').startsWith(
      yearFilter,
    );
  });
  const grouped = useMemo(() => {
    const map = new Map<string, EmoExam[]>();
    for (const exam of filtered) {
      const key = monthKey(exam.performed_date ?? exam.scheduled_date);
      const list = map.get(key) ?? [];
      list.push(exam);
      map.set(key, list);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, items]) => ({
        key,
        label: monthLabel(key),
        items: items.sort((a, b) =>
          (b.performed_date ?? b.scheduled_date ?? '').localeCompare(
            a.performed_date ?? a.scheduled_date ?? '',
          ),
        ),
      }));
  }, [filtered]);
  const byProvider = useMemo(() => {
    const map = new Map<string, number>();
    for (const exam of filtered) {
      const key = exam.provider_name?.trim() || 'Sin IPS registrada';
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [filtered]);
  const withRestrictions = filtered.filter(
    (exam) => exam.active_restrictions > 0,
  ).length;
  const pending = filtered.filter((exam) => exam.status === 'pending').length;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
  const annual = exams.filter((exam) =>
    exam.status === 'finished' && exam.employee_id && exam.exam_type !== 'egreso' &&
    exam.performed_date?.startsWith(workspace.year + '-') && exam.performed_date <= today,
  );
  const workers = new Set(annual.map((exam) => exam.employee_id)).size;
  const annualSummary = `Registro ${workspace.year} · ${annual.length} evaluaciones finalizadas de ${workers} trabajadores, excluidos egresos.`;
  const summary = [
    `${filtered.length} evaluación(es) médica(s) ocupacional(es) en ${yearFilter === 'all' ? 'todo el historial' : yearFilter}.`,
    `${pending} pendiente(s) y ${withRestrictions} con restricciones activas.`,
    `IPS: ${byProvider.map(([name, count]) => `${name} (${count})`).join(', ') || 'sin datos'}.`,
  ].join(' ');

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    if (isLoading || isError) return setError('Espera a que se carguen los exámenes.');
    if (complete && workers === 0) {
      setError('Registra al menos una evaluación finalizada de un trabajador en el año del registro antes de marcar completo.');
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          exam_year: workspace.year,
          workers_evaluated: workers,
          aptitude_results: annualSummary,
          next_exams: String(annual.filter((exam) => exam.next_exam_date && exam.next_exam_date >= today).length),
          matrix_summary: annualSummary,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Evaluaciones médicas guardadas como completas.'
          : 'Avance de evaluaciones médicas guardado.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <StandardRecordMeta
        form={form}
        canEdit={canEdit}
        showSummary={false}
      />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-314-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-314-title">Evaluaciones médicas ocupacionales</h3>
          <p>
            Lista de exámenes ordenada por mes, con la IPS o médico que reporta,
            concepto, restricciones y próximo examen. Se alimenta del módulo EMO.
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
            No se pudieron cargar las evaluaciones médicas. Revisa el módulo EMO.
          </Alert>
        )}

        <div className="emo-summary">
          <div>
            <span className="stat-label">Evaluaciones</span>
            <strong>{filtered.length}</strong>
          </div>
          <div>
            <span className="stat-label">Pendientes</span>
            <strong>{pending}</strong>
          </div>
          <div>
            <span className="stat-label">Con restricciones activas</span>
            <strong>{withRestrictions}</strong>
          </div>
          <div>
            <span className="stat-label">IPS reportantes</span>
            <strong>{byProvider.length}</strong>
          </div>
        </div>

        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Año</span>
            <select
              className="input"
              value={yearFilter}
              onChange={(event) => setSelection({ year: workspace.year, value: event.target.value })}
            >
              <option value="all">Todo el historial</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>

        {byProvider.length > 0 && (
          <div className="emo-provider-list">
            <span className="stat-label">Reporte por IPS</span>
            <div>
              {byProvider.map(([provider, count]) => (
                <span key={provider} className="badge">
                  {provider}: {count}
                </span>
              ))}
            </div>
          </div>
        )}

        {isLoading && <p className="table-secondary">Cargando exámenes…</p>}
        {!isLoading && grouped.length === 0 && (
          <Alert tone="info">
            No hay evaluaciones médicas para el año seleccionado.
          </Alert>
        )}

        {grouped.map((group) => (
          <div key={group.key} className="emo-month">
            <h4>
              {group.label}{' '}
              <span className="table-secondary">({group.items.length})</span>
            </h4>
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table data-table--wide">
                <thead>
                  <tr>
                    <th>Trabajador</th>
                    <th>Tipo</th>
                    <th>IPS / médico</th>
                    <th>Concepto</th>
                    <th>Realizado</th>
                    <th>Próximo</th>
                    <th>Restricciones</th>
                    <th>PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((exam) => (
                    <tr key={exam.id}>
                      <td>
                        <div className="table-primary">{exam.employee_name}</div>
                        <div className="table-secondary">
                          {exam.document_number ?? 'Sin documento'} ·{' '}
                          {exam.area_name ?? 'Sin área'}
                        </div>
                      </td>
                      <td>{exam.exam_type}</td>
                      <td>{exam.provider_name ?? 'Sin IPS'}</td>
                      <td>
                        <div className="table-primary">
                          {exam.concept ?? 'Sin concepto'}
                        </div>
                        <div className="table-secondary">
                          {exam.result_summary ?? ''}
                        </div>
                      </td>
                      <td>{formatDate(exam.performed_date)}</td>
                      <td>{formatDate(exam.next_exam_date)}</td>
                      <td>
                        {exam.active_restrictions > 0 ? (
                          <span className="badge badge--self-partial">
                            {exam.active_restrictions}
                          </span>
                        ) : (
                          <span className="table-secondary">Ninguna</span>
                        )}
                      </td>
                      <td>
                        {exam.document_path ? (
                          <OpenFileButton
                            bucket="employee-documents"
                            path={exam.document_path}
                            label="Abrir"
                          />
                        ) : (
                          <span className="table-secondary">Sin PDF</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {recommendations.length > 0 && (
          <Alert tone="info">
            Hay {recommendations.length} recomendación(es) o restricción(es)
            activas. El detalle se registra en el componente 3.1.6.
          </Alert>
        )}

        <div className="standard-form-footer">
          <span className="table-secondary">{summary}<br />{annualSummary} Los filtros solo cambian la vista.</span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={form.saving}
                data-standard-save="primary"
                onClick={() => void save(false)}
              >
                Guardar avance
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={form.saving}
                data-standard-save="complete"
                onClick={() => void save(true)}
              >
                Guardar como completo
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
