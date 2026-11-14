import { OpenFileButton } from '../../OpenFileButton';
import { formatDateOnly } from '../../../../lib/format';
import type { SstMatrixRow } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('1.2.1');

const STATUS_TONES: Record<string, string> = {
  Programada: 'info',
  Ejecutada: 'ok',
  Reprogramada: 'warn',
  Cancelada: 'danger',
};

const BOARD_STATUSES = [
  'Programada',
  'Ejecutada',
  'Reprogramada',
  'Cancelada',
];

function TrainingBoard({ rows }: { rows: SstMatrixRow[] }) {
  const grouped = new Map<string, SstMatrixRow[]>();
  for (const status of BOARD_STATUSES) grouped.set(status, []);
  for (const row of rows) {
    const status = String(row.cells.status ?? 'Programada');
    const key = BOARD_STATUSES.includes(status) ? status : 'Programada';
    grouped.get(key)?.push(row);
  }

  return (
    <div className="training-board-wrap">
      <div className="form-section-heading">
        <div>
          <span className="module-chip">SST · Capacitación</span>
          <h4>Tablero del programa de capacitación</h4>
          <p>
            Las tarjetas se actualizan al editar la matriz. El PDF de cada
            actividad se carga en la columna <strong>PDF actividad</strong> de la
            fila y queda disponible en la tarjeta.
          </p>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="table-secondary">
          Aún no hay capacitaciones. Usa <strong>+ Fila</strong> en la matriz o
          <strong> Agregar ejemplo</strong> para iniciar el programa.
        </p>
      ) : (
        <div className="training-board">
          {BOARD_STATUSES.map((status) => {
            const items = grouped.get(status) ?? [];
            return (
              <section
                key={status}
                className={`training-board__column training-board__column--${
                  STATUS_TONES[status]
                }`}
              >
                <header>
                  <span>{status}</span>
                  <strong>{items.length}</strong>
                </header>
                <div className="training-board__cards">
                  {items.length === 0 && (
                    <p className="table-secondary">Sin actividades.</p>
                  )}
                  {items.map((row) => {
                    const topic = String(
                      row.cells.topic ?? row.cells.activity ?? 'Sin tema',
                    );
                    const date = row.cells.scheduled_date
                      ? formatDateOnly(String(row.cells.scheduled_date))
                      : 'Sin fecha';
                    const audience = String(row.cells.audience ?? '');
                    const responsible = String(row.cells.responsible ?? '');
                    return (
                      <article key={row.id} className="training-card">
                        <strong>{topic}</strong>
                        <span className="training-card__date">{date}</span>
                        {audience && (
                          <span className="table-secondary">
                            Público: {audience}
                          </span>
                        )}
                        {responsible && (
                          <span className="table-secondary">
                            Responsable: {responsible}
                          </span>
                        )}
                        <div className="training-card__footer">
                          <span
                            className={`badge training-card__status training-card__status--${
                              STATUS_TONES[status]
                            }`}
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
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Standard121(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={({ rows }) => <TrainingBoard rows={rows} />}
    />
  );
}
