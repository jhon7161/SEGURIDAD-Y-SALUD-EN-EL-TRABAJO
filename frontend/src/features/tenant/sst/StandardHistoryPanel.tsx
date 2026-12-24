import type { SstStandardWorkspaceResponse } from '../../api/tenantApi';
import { StandardPayloadView } from './StandardPayloadView';
import { formatDateTime } from './standardUi';

interface StandardHistoryPanelProps {
  workspace: SstStandardWorkspaceResponse;
}

const RECORD_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  in_progress: 'En progreso',
  complete: 'Completo',
  verified: 'Verificado',
};

function historyStatusClass(status: string): string {
  if (status === 'complete' || status === 'verified') {
    return 'badge badge--self-compliant';
  }
  if (status === 'in_progress') return 'badge badge--self-partial';
  return 'badge badge--self-pending';
}

export function StandardHistoryPanel({ workspace }: StandardHistoryPanelProps) {
  return (
    <section
      className="form-section standard-panel"
      aria-labelledby="standard-history-title"
    >
      <div className="form-section-heading">
        <h3 id="standard-history-title">Trazabilidad del estándar</h3>
        <p>
          {workspace.standard.code === '1.1.1'
            ? 'Aquí se registran cambios en la documentación, designaciones y retiros; no son nuevas asignaciones por cada guardado. Los períodos de cada responsable están en el historial de designaciones.'
            : 'Cada guardado conserva el estado, el resumen y los datos del registro. Sirve como historial de auditoría ante el Ministerio del Trabajo.'}
        </p>
      </div>

      {workspace.history.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Aún no hay cambios registrados</h3>
          <p>El primer guardado del componente creará la trazabilidad.</p>
        </div>
      ) : (
        <ol className="standard-history">
          {workspace.history.map((entry) => (
            <li key={entry.id} className="standard-history__item">
              <div className="standard-history__top">
                <span className={historyStatusClass(entry.status)}>
                  {RECORD_STATUS_LABELS[entry.status] ?? entry.status}
                </span>
                <span className="table-secondary">
                  {formatDateTime(entry.created_at)}
                </span>
              </div>
              <p>{entry.summary ?? 'Cambio sin resumen.'}</p>
              <span className="table-secondary">
                Usuario:{' '}
                {entry.changed_by_name ??
                  (entry.changed_by ? 'Usuario de la empresa' : 'Sistema')}
              </span>
              {Object.keys(entry.payload ?? {}).length > 0 && (
                <details className="standard-history__details">
                  <summary>Ver datos guardados</summary>
                  <StandardPayloadView
                    payload={entry.payload}
                    fieldSchema={workspace.standard.field_schema}
                  />
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
