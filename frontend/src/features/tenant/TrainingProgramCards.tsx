import { formatDateOnly } from '../../lib/format';
import type { SstMatrixRow } from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';

const STATUS_TONES: Record<string, string> = {
  Programada: 'info',
  Ejecutada: 'ok',
  Reprogramada: 'warn',
  Cancelada: 'danger',
};

interface TrainingProgramCardsProps {
  rows: SstMatrixRow[];
}

export function TrainingProgramCards({ rows }: TrainingProgramCardsProps) {
  const sorted = [...rows].sort((a, b) =>
    String(a.cells.scheduled_date ?? '').localeCompare(
      String(b.cells.scheduled_date ?? ''),
    ),
  );

  if (sorted.length === 0) {
    return (
      <p className="table-secondary">
        La empresa aún no ha publicado actividades en el programa de
        capacitación.
      </p>
    );
  }

  return (
    <div className="training-program-grid">
      {sorted.map((row) => {
        const topic = String(row.cells.topic ?? row.cells.activity ?? 'Sin tema');
        const status = String(row.cells.status ?? 'Programada');
        const tone = STATUS_TONES[status] ?? 'info';
        const date = row.cells.scheduled_date
          ? formatDateOnly(String(row.cells.scheduled_date))
          : 'Sin fecha designada';
        const audience = String(row.cells.audience ?? '');
        const responsible = String(row.cells.responsible ?? '');
        return (
          <article key={row.id} className="training-card">
            <span className="training-card__date">{date}</span>
            <strong>{topic}</strong>
            {audience && (
              <span className="table-secondary">Público: {audience}</span>
            )}
            {responsible && (
              <span className="table-secondary">
                Responsable: {responsible}
              </span>
            )}
            <div className="training-card__footer">
              <span
                className={`badge training-card__status training-card__status--${tone}`}
              >
                {status}
              </span>
              {row.attachment?.path ? (
                <OpenFileButton
                  bucket="sst-evidence"
                  path={row.attachment.path}
                  label="Abrir PDF"
                />
              ) : (
                <span className="table-secondary">Sin PDF</span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
