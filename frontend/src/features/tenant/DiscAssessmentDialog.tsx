import { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetDiscAssessmentQuery,
  useInterpretDiscAssessmentMutation,
  useSubmitDiscAssessmentMutation,
  type Application,
  type DiscAnswer,
  type DiscDimension,
} from '../api/tenantApi';

interface DiscAssessmentDialogProps {
  open: boolean;
  application: Application | null;
  onClose: () => void;
  onSaved: () => void;
}

const DIMENSIONS: DiscDimension[] = ['D', 'I', 'S', 'C'];
const DIMENSION_COLORS: Record<DiscDimension, string> = {
  D: '#c2410c',
  I: '#b45309',
  S: '#15803d',
  C: '#1d4ed8',
};
const RECOMMENDATION_LABELS = {
  advance: 'Avanzar a la siguiente etapa',
  hold: 'Mantener en evaluación',
  reject: 'No continuar en el proceso',
} as const;

interface AnswerState {
  most?: DiscDimension;
  least?: DiscDimension;
}

function percent(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(100, Math.round(number)));
}

const RADAR_CENTER = 150;
const RADAR_RADIUS = 100;

function radarPoint(index: number, value: number, radius = RADAR_RADIUS) {
  const angle = -Math.PI / 2 + (Math.PI / 2) * index;
  const ratio = Math.max(0, Math.min(100, value)) / 100;
  return {
    x: RADAR_CENTER + Math.cos(angle) * radius * ratio,
    y: RADAR_CENTER + Math.sin(angle) * radius * ratio,
  };
}

function radarPolygon(
  values: Partial<Record<DiscDimension, number>>,
  radius = RADAR_RADIUS,
): string {
  return DIMENSIONS.map((dimension, index) => {
    const point = radarPoint(index, percent(values[dimension]), radius);
    return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
  }).join(' ');
}

function radarLabelPosition(index: number) {
  const point = radarPoint(index, 100, RADAR_RADIUS + 28);
  const anchors = ['middle', 'end', 'middle', 'start'] as const;
  return { ...point, anchor: anchors[index] ?? 'middle' };
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

const EMPTY_LIST: never[] = [];

export function DiscAssessmentDialog({
  open,
  application,
  onClose,
  onSaved,
}: DiscAssessmentDialogProps) {
  const { data, isLoading } = useGetDiscAssessmentQuery(
    application?.id ?? '',
    { skip: !open || !application },
  );
  const [submitDisc, { isLoading: submitting }] =
    useSubmitDiscAssessmentMutation();
  const [interpretDisc, { isLoading: interpreting }] =
    useInterpretDiscAssessmentMutation();
  const permissions = useAppSelector(
    (state) => state.auth.context?.permissions ?? [],
  );
  const canInterpret = permissions.includes('selection.manage');

  const [answers, setAnswers] = useState<Record<number, AnswerState>>({});
  const [interpretation, setInterpretation] = useState('');
  const [strengths, setStrengths] = useState('');
  const [risks, setRisks] = useState('');
  const [recommendation, setRecommendation] =
    useState<keyof typeof RECOMMENDATION_LABELS>('advance');
  const [score, setScore] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const assessment = data?.assessment ?? null;
  const questions = data?.questions ?? EMPTY_LIST;
  const dimensions = data?.dimensions;
  const reviewed = assessment?.status === 'reviewed';
  const saving = submitting || interpreting;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNotice(null);
    if (!assessment) {
      setAnswers({});
      setInterpretation('');
      setStrengths('');
      setRisks('');
      setRecommendation('advance');
      setScore('');
      return;
    }
    const next: Record<number, AnswerState> = {};
    for (const answer of assessment.answers) {
      next[answer.question_id] = {
        most: answer.most,
        least: answer.least,
      };
    }
    setAnswers(next);
    setInterpretation(assessment.interpretation ?? '');
    setStrengths(assessment.strengths ?? '');
    setRisks(assessment.risks ?? '');
    setRecommendation(assessment.recommendation ?? 'advance');
    setScore(assessment.score === null ? '' : String(assessment.score));
    // Se sincroniza al cargar o cambiar de evaluación, no en cada refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, assessment?.id]);

  const answeredCount = useMemo(
    () =>
      questions.filter(
        (question) =>
          answers[question.id]?.most && answers[question.id]?.least,
      ).length,
    [questions, answers],
  );
  const complete = questions.length > 0 && answeredCount === questions.length;

  async function handleSubmitTest(event: React.FormEvent) {
    event.preventDefault();
    if (!application) return;
    setError(null);
    setNotice(null);

    const payload: DiscAnswer[] = [];
    for (const question of questions) {
      const answer = answers[question.id];
      if (!answer?.most || !answer?.least) {
        setError('Debes responder todas las preguntas de la prueba.');
        return;
      }
      if (answer.most === answer.least) {
        setError(
          'En cada pregunta debes elegir una opción diferente para “más” y “menos”.',
        );
        return;
      }
      payload.push({
        question_id: question.id,
        most: answer.most,
        least: answer.least,
      });
    }

    try {
      await submitDisc({
        applicationId: application.id,
        answers: payload,
      }).unwrap();
      setNotice('Resultados DISC calculados. Ahora registra la lectura psicológica.');
      onSaved();
    } catch (submitError) {
      setError(
        queryErrorMessage(submitError, 'No se pudo registrar la prueba DISC.'),
      );
    }
  }

  async function handleInterpret(event: React.FormEvent) {
    event.preventDefault();
    if (!application) return;
    setError(null);
    setNotice(null);
    if (interpretation.trim().length < 10) {
      setError('La lectura psicológica debe tener al menos 10 caracteres.');
      return;
    }

    try {
      await interpretDisc({
        applicationId: application.id,
        body: {
          interpretation: interpretation.trim(),
          strengths: strengths.trim() || null,
          risks: risks.trim() || null,
          recommendation,
          score: score === '' ? null : Number(score),
        },
      }).unwrap();
      setNotice('Lectura psicológica registrada y asociada a la etapa de pruebas.');
      onSaved();
    } catch (interpretError) {
      setError(
        queryErrorMessage(
          interpretError,
          'No se pudo guardar la lectura psicológica.',
        ),
      );
    }
  }

  function printReport() {
    if (!assessment || !application) return;
    const title = `Prueba DISC · ${application.full_name}`;
    const percentageRows = DIMENSIONS.map((dimension) => {
      const value = percent(assessment.scores.percentages?.[dimension]);
      return `<tr><td>${escapeHtml(
        dimensions?.[dimension]?.label ?? dimension,
      )}</td><td>${value}%</td></tr>`;
    }).join('');
    const popup = window.open('', '_blank', 'width=900,height=700');
    if (!popup) return;
    popup.document.write(`<!doctype html><html lang="es"><head>
      <meta charset="utf-8" />
      <title>${escapeHtml(title)}</title>
      <style>
        body { font-family: Arial, Helvetica, sans-serif; color: #111827; margin: 32px; }
        h1 { margin: 0 0 4px; font-size: 24px; }
        h2 { font-size: 16px; margin-top: 24px; border-bottom: 1px solid #d1d5db; padding-bottom: 6px; }
        .muted { color: #4b5563; font-size: 13px; }
        table { border-collapse: collapse; width: 100%; margin-top: 8px; }
        th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; }
        th { background: #f3f4f6; }
        .profile { margin-top: 12px; padding: 12px; background: #f9fafb; border-left: 4px solid #c9a227; }
        .block { white-space: pre-wrap; line-height: 1.5; }
      </style>
    </head><body>
      <h1>${escapeHtml(title)}</h1>
      <p class="muted">${escapeHtml(application.vacancy_title ?? 'Vacante')} · ${escapeHtml(
        application.document_number ?? '',
      )}</p>
      <div class="profile">
        <strong>Perfil ${escapeHtml(assessment.profile_code)} · ${escapeHtml(
          assessment.profile_name,
        )}</strong><br />
        <span class="muted">Puntaje de ajuste: ${escapeHtml(
          assessment.score ?? '—',
        )}</span>
      </div>
      <h2>Resultados por dimensión</h2>
      <table><thead><tr><th>Dimensión</th><th>Porcentaje</th></tr></thead><tbody>${percentageRows}</tbody></table>
      <h2>Lectura psicológica</h2>
      <p class="block">${escapeHtml(assessment.interpretation ?? 'Pendiente de lectura psicológica.')}</p>
      ${assessment.strengths ? `<h2>Fortalezas</h2><p class="block">${escapeHtml(assessment.strengths)}</p>` : ''}
      ${assessment.risks ? `<h2>Aspectos a observar</h2><p class="block">${escapeHtml(assessment.risks)}</p>` : ''}
      <p class="muted">Recomendación: ${escapeHtml(
        assessment.recommendation
          ? RECOMMENDATION_LABELS[assessment.recommendation]
          : 'Pendiente',
      )}<br />
      Psicólogo: ${escapeHtml(assessment.interpreted_by_name ?? '—')} · ${escapeHtml(
        formatDate(assessment.interpreted_at),
      )}</p>
    </body></html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  }

  return (
    <FullScreenView
      open={open}
      title="Prueba DISC y lectura psicológica"
      eyebrow={
        application
          ? `${application.full_name} · ${application.vacancy_title ?? 'Vacante'}`
          : 'Selección'
      }
      onClose={onClose}
      wide
    >
      <div className="form-section">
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

        {isLoading ? (
          <div className="notifications-empty">
            <span className="spinner" aria-hidden="true" />
            Cargando prueba DISC…
          </div>
        ) : !assessment ? (
          <form onSubmit={handleSubmitTest}>
            <div className="form-section-heading">
              <h3>Cuestionario DISC</h3>
              <p>
                Responde las 20 preguntas eligiendo lo que más y lo que menos te
                describe. El resultado queda asociado a la etapa de pruebas y
                requiere la lectura de un psicólogo.
              </p>
              <p className="table-secondary">
                {answeredCount} de {questions.length} preguntas respondidas.
              </p>
            </div>

            <div className="disc-questions">
              {questions.map((question) => {
                const answer = answers[question.id] ?? {};
                return (
                  <fieldset className="disc-question" key={question.id}>
                    <legend>
                      {question.id}. {question.prompt}
                    </legend>
                    <div className="form-grid form-grid--two">
                      <label className="field">
                        <span>Lo que más me describe</span>
                        <select
                          className="input"
                          value={answer.most ?? ''}
                          onChange={(event) =>
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: {
                                ...current[question.id],
                                most: event.target.value as DiscDimension,
                              },
                            }))
                          }
                        >
                          <option value="">Selecciona…</option>
                          {question.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.value} · {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>Lo que menos me describe</span>
                        <select
                          className="input"
                          value={answer.least ?? ''}
                          onChange={(event) =>
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: {
                                ...current[question.id],
                                least: event.target.value as DiscDimension,
                              },
                            }))
                          }
                        >
                          <option value="">Selecciona…</option>
                          {question.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.value} · {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </fieldset>
                );
              })}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="button button--primary"
                disabled={!complete || saving}
              >
                {saving ? 'Calculando…' : 'Calcular resultados'}
              </button>
            </div>
          </form>
        ) : (
          <div className="disc-assessment">
            <div className="disc-profile-card">
              <div>
                <span className="eyebrow">Resultado DISC</span>
                <h3>
                  Perfil {assessment.profile_code} · {assessment.profile_name}
                </h3>
                <p className="table-secondary">
                  {reviewed ? 'Lectura psicológica registrada' : 'Pendiente de lectura psicológica'} ·{' '}
                  {formatDate(assessment.completed_at)}
                </p>
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={printReport}
                >
                  Imprimir reporte
                </button>
              </div>
            </div>

            <div className="disc-results-grid">
              <div className="disc-chart">
                <svg
                  viewBox="0 0 300 300"
                  role="img"
                  aria-labelledby="disc-chart-title disc-chart-description"
                >
                  <title id="disc-chart-title">
                    Gráfica de resultados DISC
                  </title>
                  <desc id="disc-chart-description">
                    {DIMENSIONS.map(
                      (dimension) =>
                        `${dimensions?.[dimension]?.label ?? dimension}: ${percent(
                          assessment.scores.percentages?.[dimension],
                        )}%`,
                    ).join('. ')}
                  </desc>
                  {[25, 50, 75, 100].map((level) => (
                    <polygon
                      key={level}
                      className="disc-chart-grid"
                      points={radarPolygon(
                        {
                          D: level,
                          I: level,
                          S: level,
                          C: level,
                        },
                      )}
                    />
                  ))}
                  {DIMENSIONS.map((dimension, index) => {
                    const point = radarPoint(index, 100);
                    return (
                      <line
                        key={`axis-${dimension}`}
                        className="disc-chart-axis"
                        x1={RADAR_CENTER}
                        y1={RADAR_CENTER}
                        x2={point.x}
                        y2={point.y}
                      />
                    );
                  })}
                  <polygon
                    className="disc-chart-area"
                    points={radarPolygon(assessment.scores.percentages ?? {})}
                  />
                  {DIMENSIONS.map((dimension, index) => {
                    const value = percent(
                      assessment.scores.percentages?.[dimension],
                    );
                    const point = radarPoint(index, value);
                    return (
                      <circle
                        key={`dot-${dimension}`}
                        className="disc-chart-dot"
                        cx={point.x}
                        cy={point.y}
                        r={4}
                        fill={DIMENSION_COLORS[dimension]}
                      />
                    );
                  })}
                  {DIMENSIONS.map((dimension, index) => {
                    const position = radarLabelPosition(index);
                    return (
                      <text
                        key={`label-${dimension}`}
                        x={position.x}
                        y={position.y}
                        textAnchor={position.anchor}
                        dominantBaseline="middle"
                      >
                        <tspan className="disc-chart-label">
                          {dimensions?.[dimension]?.label ?? dimension}
                        </tspan>
                        <tspan
                          className="disc-chart-value"
                          x={position.x}
                          dy="15"
                        >
                          {percent(
                            assessment.scores.percentages?.[dimension],
                          )}
                          %
                        </tspan>
                      </text>
                    );
                  })}
                </svg>
              </div>

              <div className="disc-bars">
                {DIMENSIONS.map((dimension) => {
                  const value = percent(
                    assessment.scores.percentages?.[dimension],
                  );
                  return (
                    <div className="disc-result-row" key={dimension}>
                      <span className="disc-result-label">
                        {dimensions?.[dimension]?.label ?? dimension}
                      </span>
                      <div className="disc-result-track">
                        <div
                          className="disc-result-bar"
                          style={{
                            width: `${value}%`,
                            background: DIMENSION_COLORS[dimension],
                          }}
                        />
                      </div>
                      <strong>{value}%</strong>
                    </div>
                  );
                })}
              </div>
            </div>

            {reviewed ? (
              <div className="disc-reading">
                <h3>Lectura psicológica</h3>
                <p className="disc-reading-text">
                  {assessment.interpretation ?? 'Sin interpretación registrada.'}
                </p>
                {assessment.strengths && (
                  <>
                    <h4>Fortalezas</h4>
                    <p className="disc-reading-text">{assessment.strengths}</p>
                  </>
                )}
                {assessment.risks && (
                  <>
                    <h4>Aspectos a observar</h4>
                    <p className="disc-reading-text">{assessment.risks}</p>
                  </>
                )}
                <p className="table-secondary">
                  Recomendación:{' '}
                  {assessment.recommendation
                    ? RECOMMENDATION_LABELS[assessment.recommendation]
                    : 'Pendiente'}{' '}
                  · {assessment.interpreted_by_name ?? 'Psicólogo'} ·{' '}
                  {formatDate(assessment.interpreted_at)}
                </p>
              </div>
            ) : canInterpret ? (
              <form className="form-section" onSubmit={handleInterpret}>
                <div className="form-section-heading">
                  <h3>Lectura del psicólogo</h3>
                  <p>
                    Esta lectura queda como evidencia de la etapa de pruebas y
                    habilita o bloquea el avance del candidato.
                  </p>
                </div>
                <label className="field">
                  <span>Interpretación *</span>
                  <textarea
                    className="input textarea"
                    rows={4}
                    value={interpretation}
                    onChange={(event) => setInterpretation(event.target.value)}
                    maxLength={8000}
                  />
                </label>
                <div className="form-grid form-grid--two">
                  <label className="field">
                    <span>Fortalezas</span>
                    <textarea
                      className="input textarea"
                      rows={2}
                      value={strengths}
                      onChange={(event) => setStrengths(event.target.value)}
                      maxLength={4000}
                    />
                  </label>
                  <label className="field">
                    <span>Aspectos a observar</span>
                    <textarea
                      className="input textarea"
                      rows={2}
                      value={risks}
                      onChange={(event) => setRisks(event.target.value)}
                      maxLength={4000}
                    />
                  </label>
                  <label className="field">
                    <span>Recomendación</span>
                    <select
                      className="input"
                      value={recommendation}
                      onChange={(event) =>
                        setRecommendation(
                          event.target.value as keyof typeof RECOMMENDATION_LABELS,
                        )
                      }
                    >
                      {Object.entries(RECOMMENDATION_LABELS).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="field">
                    <span>Puntaje de ajuste (0 a 100)</span>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      max={100}
                      value={score}
                      onChange={(event) => setScore(event.target.value)}
                    />
                  </label>
                </div>
                <div className="form-actions">
                  <button
                    type="submit"
                    className="button button--primary"
                    disabled={saving}
                  >
                    {saving ? 'Guardando…' : 'Guardar lectura psicológica'}
                  </button>
                </div>
              </form>
            ) : (
              <Alert tone="info">
                La prueba está completa. Un usuario con permiso de selección
                debe registrar la lectura psicológica para cerrar esta etapa.
              </Alert>
            )}
          </div>
        )}
      </div>
    </FullScreenView>
  );
}
