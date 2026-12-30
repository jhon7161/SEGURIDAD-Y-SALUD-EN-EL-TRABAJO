import { Link } from 'react-router-dom';
import type { SstManagementRecord } from '../../api/tenantApi';
import { linksOf } from './eventIndex';

export type CorrectionOrigin = {
  eventId: string;
  assessmentId: string;
  year: number;
  date: string;
  label: string;
  proposal: string;
};

export function AtelCorrections({
  events,
  actions,
  year,
  eventId,
  canEdit,
  start,
}: {
  events: SstManagementRecord[];
  actions: SstManagementRecord[];
  year: number;
  eventId: string | null;
  canEdit: boolean;
  start: (origin: CorrectionOrigin) => void;
}) {
  const taken = new Set(
    actions
      .filter(
        (a) =>
          a.metadata?.source === 'atel_follow_up' && a.status !== 'cancelled',
      )
      .map(
        (a) =>
          String(a.metadata.atel_event_id) +
          ':' +
          String(a.metadata.risk_assessment_id),
      ),
  );
  const proposals = events.flatMap((event) => {
    const date = event.start_date;
    const proposal = String(event.metadata?.actions ?? '').trim();
    if (
      event.record_type !== 'atel' ||
      event.status === 'cancelled' ||
      !date?.startsWith(year + '-') ||
      (eventId && event.id !== eventId) ||
      !proposal
    )
      return [];
    const links = linksOf(event.metadata).filter(
      (l) =>
        l.key.startsWith('risk:') &&
        l.association === 'Confirmada' &&
        (!event.site_id || !l.siteId || l.siteId === event.site_id),
    );
    const risks = [
      ...new Map(links.map((l) => [l.key.slice(5), l.label])).entries(),
    ];
    const pending = risks.filter(([id]) => !taken.has(event.id + ':' + id));
    if (risks.length && !pending.length) return [];
    return [{ event, date, proposal, pending }];
  });
  if (!proposals.length) return null;
  return (
    <details open={!!eventId} className="panel">
      <summary>
        Investigaciones con propuestas pendientes · {proposals.length}
      </summary>
      <p>
        Revisa la propuesta antes de asignar una acción por valoración
        confirmada. Solo las acciones guardadas entran en los indicadores del
        plan.
      </p>
      {proposals.map(({ event, date, proposal, pending }) => (
        <article key={event.id} className="stat-card">
          <Link
            to={'/app/sst/eventos?eventoAtel=' + encodeURIComponent(event.id)}
          >
            Ver investigación · {String(event.metadata.event_type ?? 'AT/EL')} ·{' '}
            {date}
          </Link>
          <p>{proposal}</p>
          {!pending.length || !String(event.metadata.causes ?? '').trim() ? (
            <p>
              Registra la causa y confirma la valoración específica en la
              investigación.
            </p>
          ) : (
            pending.map(([assessmentId, label]) => (
              <div className="row-actions" key={assessmentId}>
                <span>{label}</span>
                {canEdit && (
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() =>
                      start({
                        eventId: event.id,
                        assessmentId,
                        label,
                        proposal,
                        year,
                        date,
                      })
                    }
                  >
                    Crear acción correctiva
                  </button>
                )}
              </div>
            ))
          )}
        </article>
      ))}
    </details>
  );
}
