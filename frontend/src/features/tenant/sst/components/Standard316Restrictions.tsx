import { healthCutoff } from '../healthCoverage';
import { useMemo, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { formatDateOnly } from '../../../../lib/format';
import {
  useGetEmoExamsQuery,
  useGetEmoRecommendationsQuery,
  type EmoExam,
  type EmoRecommendation,
} from '../../../api/tenantApi';
import { StandardRecordMeta } from '../StandardRecordMeta';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

const KIND_LABELS: Record<string, string> = {
  restriction: 'Restricción',
  recommendation: 'Recomendación',
  seguimiento: 'Seguimiento',
};

const EXAM_TYPE_LABELS: Record<string, string> = {
  ingreso: 'Ingreso',
  periodica: 'Periódico',
  post_incapacidad: 'Post-incapacidad',
  egreso: 'Egreso',
  reubicacion: 'Reubicación',
};

function kindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? kind;
}

function examTypeLabel(type: string | null | undefined): string {
  return type ? (EXAM_TYPE_LABELS[type] ?? type) : 'Sin tipo';
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

interface IsoParts {
  year: number;
  month: number;
  day: number;
}

function parseIsoDate(value: string): IsoParts | null {
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return null;
  }
  const [year, month, day] = parts as [number, number, number];
  return { year, month, day };
}

function addMonthsClamped(value: IsoParts, months: number): IsoParts {
  const targetIndex = value.month - 1 + months;
  const year = value.year + Math.floor(targetIndex / 12);
  const month = ((targetIndex % 12) + 12) % 12 + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { year, month, day: Math.min(value.day, lastDay) };
}

function utcMillis(parts: IsoParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function daysBetween(from: IsoParts, to: IsoParts): number {
  return Math.round((utcMillis(to) - utcMillis(from)) / 86_400_000);
}

function relativeExamLabel(dateIso: string | null): {
  text: string;
  tone: string;
} {
  if (!dateIso) {
    return { text: 'Sin programar', tone: 'badge--self-pending' };
  }
  const target = parseIsoDate(dateIso);
  const today = parseIsoDate(todayIso());
  if (!target || !today) {
    return { text: 'Sin programar', tone: 'badge--self-pending' };
  }
  const days = daysBetween(today, target);
  if (days < 0) {
    const elapsed = Math.abs(days);
    return {
      text: `Vencido hace ${elapsed} día${elapsed === 1 ? '' : 's'}`,
      tone: 'badge--self-non-compliant',
    };
  }
  if (days === 0) {
    return { text: 'Hoy', tone: 'badge--self-partial' };
  }
  if (days <= 30) {
    return {
      text: `En ${days} día${days === 1 ? '' : 's'}`,
      tone: 'badge--self-partial',
    };
  }
  let months = (target.year - today.year) * 12 + (target.month - today.month);
  if (target.day < today.day) months -= 1;
  months = Math.max(0, months);
  const anchor = addMonthsClamped(today, months);
  const remainingDays = daysBetween(anchor, target);
  if (months === 0) {
    return {
      text: `En ${days} día${days === 1 ? '' : 's'}`,
      tone: 'badge--self-compliant',
    };
  }
  return {
    text: `En ${months} mes${months === 1 ? '' : 'es'}${
      remainingDays > 0
        ? ` y ${remainingDays} día${remainingDays === 1 ? '' : 's'}`
        : ''
    }`,
    tone: 'badge--self-compliant',
  };
}

function pickNextExam(exams: EmoExam[]): EmoExam | null {
  const withDate = exams
    .filter(
      (exam): exam is EmoExam & { next_exam_date: string } =>
        Boolean(exam.next_exam_date),
    )
    .sort((a, b) => a.next_exam_date.localeCompare(b.next_exam_date));
  if (withDate.length === 0) return null;
  const today = todayIso();
  return (
    withDate.find((exam) => exam.next_exam_date >= today) ??
    withDate[withDate.length - 1]
  );
}

interface WorkerGroup {
  employee_id: string;
  employee_name: string;
  items: EmoRecommendation[];
  restrictions: EmoRecommendation[];
  nextExam: EmoExam | null;
}

function groupByEmployee(
  items: EmoRecommendation[],
  examsByEmployee: Map<string, EmoExam[]>,
): WorkerGroup[] {
  const map = new Map<string, WorkerGroup>();
  for (const item of items) {
    const current = map.get(item.employee_id) ?? {
      employee_id: item.employee_id,
      employee_name: item.employee_name,
      items: [],
      restrictions: [],
      nextExam: null,
    };
    current.items.push(item);
    if (item.kind === 'restriction') current.restrictions.push(item);
    map.set(item.employee_id, current);
  }
  return [...map.values()]
    .map((group) => ({
      ...group,
      nextExam: pickNextExam(examsByEmployee.get(group.employee_id) ?? []),
    }))
    .sort((a, b) => a.employee_name.localeCompare(b.employee_name, 'es'));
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
  const { data: examsData } = useGetEmoExamsQuery();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = canManage && workspace.can_edit;

  const examsByEmployee = useMemo(() => {
    const map = new Map<string, EmoExam[]>();
    for (const exam of examsData?.items ?? []) {
      if (!exam.employee_id) continue;
      const current = map.get(exam.employee_id) ?? [];
      current.push(exam);
      map.set(exam.employee_id, current);
    }
    return map;
  }, [examsData?.items]);

  const cutoff = healthCutoff(workspace.year);
  const items = (data?.items ?? []).filter((item) =>
    cutoff >= workspace.year + '-01-01' && (!item.start_date || item.start_date <= cutoff) &&
    (!item.end_date || item.end_date >= cutoff),
  );
  const allGroups = groupByEmployee(items, examsByEmployee);
  const filtered = items.filter((item) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      item.employee_name.toLowerCase().includes(term) ||
      item.description.toLowerCase().includes(term) ||
      kindLabel(item.kind).toLowerCase().includes(term)
    );
  });
  const grouped = useMemo(
    () => groupByEmployee(filtered, examsByEmployee),
    [examsByEmployee, filtered],
  );
  const permanent = items.filter((item) => item.is_permanent).length;
  const withRiskLimit = items.filter((item) => item.max_risk_level).length;
  const relocationRestrictions = items.filter(
    (item) => item.kind === 'restriction',
  ).length;
  const workersWithRelocation = allGroups.filter(
    (group) => group.restrictions.length > 0,
  ).length;
  const summary = [
    `${items.length} recomendación(es) o restricción(es) activas en ${allGroups.length} trabajador(es).`,
    `${relocationRestrictions} restricción(es) registradas en ${workersWithRelocation} trabajador(es).`,
    `${permanent} son permanentes.`,
    `${withRiskLimit} tienen límite de nivel de riesgo.`,
  ].join(' ');

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    if (isLoading || isError) return setError('Espera a que se carguen las recomendaciones.');
    if (complete && items.length === 0) {
      setError(
        'Registra al menos una recomendación o restricción antes de marcar completo.',
      );
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          recommendations_count: items.length,
          implemented_count: null,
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
      <StandardRecordMeta form={form} canEdit={canEdit} />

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
            emitidas en las evaluaciones médicas ocupacionales. Muestra la
            restricción registrada y el tiempo restante para
            el próximo examen. Se alimenta del módulo EMO.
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
            <strong>{items.length}</strong>
          </div>
          <div>
            <span className="stat-label">Trabajadores</span>
            <strong>{allGroups.length}</strong>
          </div>
          <div>
            <span className="stat-label">
              Restricciones registradas
            </span>
            <strong>{relocationRestrictions}</strong>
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
            <span>Buscar trabajador, restricción o recomendación</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej.: Camila o restricción de carga"
            />
          </label>
        </div>

        {isLoading && <p className="table-secondary">Cargando recomendaciones…</p>}
        {!isLoading && grouped.length === 0 && (
          <Alert tone="info">
            No hay trabajadores con recomendaciones o restricciones activas.
          </Alert>
        )}

        <div className="emo-worker-list">
          {grouped.map((group) => {
            const nextDate = group.nextExam?.next_exam_date ?? null;
            const relative = relativeExamLabel(nextDate);
            return (
              <article key={group.employee_id} className="emo-worker">
                <div className="standard-316-worker-head">
                  <div>
                    <h4>{group.employee_name}</h4>
                    <p className="table-secondary">
                      {group.items.length} novedad
                      {group.items.length === 1 ? '' : 'es'} activa
                      {group.items.length === 1 ? '' : 's'}
                      {group.restrictions.length > 0
                        ? ` · ${group.restrictions.length} restricción${
                            group.restrictions.length === 1 ? '' : 'es'
                          }`
                        : ''}
                    </p>
                  </div>
                  <div className="standard-316-next-exam">
                    <span className="stat-label">Próximo examen</span>
                    {nextDate ? (
                      <>
                        <strong>{formatDateOnly(nextDate)}</strong>
                        <span className={`badge ${relative.tone}`}>
                          {relative.text}
                        </span>
                        <span className="table-secondary">
                          {examTypeLabel(group.nextExam?.exam_type)}
                          {group.nextExam?.provider_name
                            ? ` · ${group.nextExam.provider_name}`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <span className="table-secondary">
                        Sin próximo examen programado
                      </span>
                    )}
                  </div>
                </div>
                <div className="table-wrap" tabIndex={0}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Tipo</th>
                        <th>Restricción o recomendación</th>
                        <th>Es restricción</th>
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
                          <td>
                            {item.kind === 'restriction' ? (
                              <span className="badge badge--self-partial">
                                Sí
                              </span>
                            ) : (
                              <span className="table-secondary">No</span>
                            )}
                          </td>
                          <td>{item.is_permanent ? 'Sí' : 'No'}</td>
                          <td>
                            {formatDateOnly(item.start_date)} –{' '}
                            {item.end_date
                              ? formatDateOnly(item.end_date)
                              : 'sin vencimiento'}
                          </td>
                          <td>{item.max_risk_level ?? 'Sin límite'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>

        <div className="standard-form-footer">
          <span className="table-secondary">{summary} La búsqueda solo cambia la lista. Una restricción no implica reubicación.</span>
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
