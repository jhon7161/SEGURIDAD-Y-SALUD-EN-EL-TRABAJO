import { useEffect, useState } from 'react';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useUpdateSelectionInterviewMutation,
  type SelectionInterview,
} from '../api/tenantApi';

interface InterviewResultDialogProps {
  open: boolean;
  interview: SelectionInterview | null;
  onClose: () => void;
  onSaved: () => void;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function InterviewResultDialog({
  open,
  interview,
  onClose,
  onSaved,
}: InterviewResultDialogProps) {
  const [updateInterview, { isLoading: saving }] =
    useUpdateSelectionInterviewMutation();
  const [score, setScore] = useState('');
  const [recommendation, setRecommendation] = useState<
    'advance' | 'hold' | 'reject'
  >('advance');
  const [feedback, setFeedback] = useState('');
  const [candidateConfirmed, setCandidateConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !interview) return;
    setScore(interview.score === null ? '' : String(interview.score));
    setRecommendation(interview.recommendation ?? 'advance');
    setFeedback(interview.feedback ?? '');
    setCandidateConfirmed(interview.candidate_confirmed);
    setError(null);
  }, [open, interview]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!interview) return;
    setError(null);
    if (score === '' && !feedback.trim()) {
      setError('Registra un puntaje o unas observaciones para cerrar la entrevista.');
      return;
    }
    try {
      await updateInterview({
        id: interview.id,
        body: {
          status: 'completed',
          score: score === '' ? null : Number(score),
          recommendation,
          feedback: feedback.trim() || null,
          candidate_confirmed: candidateConfirmed,
        },
      }).unwrap();
      onSaved();
    } catch (saveError) {
      setError(
        queryErrorMessage(saveError, 'No se pudo marcar la entrevista como realizada.'),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Marcar entrevista como realizada"
      eyebrow={
        interview
          ? `${interview.candidate_name} · ${interview.vacancy_title}`
          : 'Agenda de entrevistas'
      }
      onClose={onClose}
    >
      {interview && (
        <form className="form-section" onSubmit={handleSubmit}>
          <div className="interview-context">
            <div>
              <strong>{interview.candidate_name}</strong>
              <p className="table-secondary">
                {formatDate(interview.scheduled_at)} ·{' '}
                {interview.interview_type}
              </p>
            </div>
            <span className="badge badge--self-pending">Agendada</span>
          </div>

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Puntaje de la entrevista (0 a 100)</span>
              <input
                className="input"
                type="number"
                min={0}
                max={100}
                value={score}
                onChange={(event) => setScore(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Recomendación</span>
              <select
                className="input"
                value={recommendation}
                onChange={(event) =>
                  setRecommendation(
                    event.target.value as 'advance' | 'hold' | 'reject',
                  )
                }
              >
                <option value="advance">Avanzar</option>
                <option value="hold">Mantener en evaluación</option>
                <option value="reject">No continuar</option>
              </select>
            </label>
          </div>

          <label className="field">
            <span>Observaciones de la entrevista</span>
            <textarea
              className="input textarea"
              rows={3}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Fortalezas, dudas, disponibilidad, conclusión…"
              maxLength={4000}
            />
          </label>

          <label className="field field--checkbox">
            <span>El candidato confirmó su asistencia</span>
            <input
              type="checkbox"
              checked={candidateConfirmed}
              onChange={(event) =>
                setCandidateConfirmed(event.target.checked)
              }
            />
          </label>

          <p className="form-note">
            Al guardar, la entrevista pasa a <strong>Realizada</strong> y la
            etapa de entrevista se actualiza con el resultado.
          </p>

          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <div className="form-actions">
            <button
              type="submit"
              className="button button--primary"
              disabled={saving}
            >
              {saving ? 'Guardando…' : 'Guardar como realizada'}
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={onClose}
              disabled={saving}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </FullScreenView>
  );
}
