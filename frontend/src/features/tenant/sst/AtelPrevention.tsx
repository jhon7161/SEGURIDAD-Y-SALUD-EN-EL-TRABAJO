import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetAllRiskControlsQuery,
  useGetSstManagementRecordsQuery,
  type SstManagementRecord,
  type SstEcosystemDesign,
} from '../../api/tenantApi';
import { atelPlanUrl, linksOf, dateOf } from './eventIndex';
import { groupControls } from './followUp';
import { cancelledActivityText, reactivateActivity } from './planOrigin';

export function AtelPrevention({
  record,
  manage,
  focused = false,
}: {
  record: SstManagementRecord;
  manage: boolean;
  focused?: boolean;
}) {
  const [open, toggle] = useState(focused);
  const links = linksOf(record.metadata);
  const q = useGetAllRiskControlsQuery(undefined, {
    skip: !open || !links.some((l) => l.key.startsWith('risk:')),
  });
  const groups = groupControls(q.currentData?.items ?? []);
  const year = dateOf(record).slice(0, 4);
  const target = (step: string) =>
    '/app/sst?' +
    new URLSearchParams({
      seccion: 'diseno',
      paso: step,
      year,
      eventoAtel: record.id,
    });
  return (
    <details
      open={open}
      onToggle={(e) => toggle(e.currentTarget.open)}
      style={{
        maxWidth: '34rem',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
      }}
    >
      <summary>Prevención · {links.length} asociaciones</summary>
      {open && (
        <>
          <p>
            <strong>Causas registradas</strong> ·{' '}
            {String(record.metadata.causes || 'Pendientes de investigación')}
          </p>
          {!links.length && (
            <p>
              Vincula el peligro, la valoración o la amenaza al editar el
              evento.
            </p>
          )}
          {links.map((l) => {
            const risk = l.key.startsWith('risk:') ? l.key.slice(5) : '';
            const controls = groups.get(risk) ?? [];
            return (
              <div key={l.key}>
                <strong>{l.label}</strong> ·{' '}
                {'association' in l && l.association === 'Confirmada'
                  ? 'Confirmada'
                  : 'Presunta'}
                {risk && (
                  <>
                    <p>
                      <Link
                        to={
                          '/app/sst/riesgos?' +
                          new URLSearchParams({
                            seccion: 'gtc45',
                            year,
                            anteriores: '1',
                            revisionRiesgo: risk,
                            investigacionAtel: record.id,
                          })
                        }
                      >
                        Revisar valoración GTC 45
                      </Link>
                    </p>
                    {q.isError ? (
                      <button type="button" onClick={() => void q.refetch()}>
                        Reintentar controles
                      </button>
                    ) : q.isFetching ? (
                      'Consultando controles…'
                    ) : controls.length ? (
                      <ul>
                        {controls.map((c) => (
                          <li key={c.id}>
                            {c.description} · {c.status} ·{' '}
                            {c.responsible || 'Sin responsable'} ·{' '}
                            {c.due_date || 'Sin plazo'}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>Sin controles visibles para esta valoración.</p>
                    )}
                  </>
                )}
              </div>
            );
          })}
          <p>
            <strong>Acción propuesta</strong> ·{' '}
            {String(record.metadata.actions || 'Pendiente')}
          </p>
          {manage &&
            record.status !== 'cancelled' &&
            String(record.metadata.actions ?? '').trim() && (
              <div className="row-actions">
                <Link to={atelPlanUrl(record.id,year)}>Acciones correctivas · 7.1.3</Link>
                <Link to={target('plan')}>Programar acción preventiva</Link>
                <Link to={target('capacitacion')}>Preparar capacitación</Link>
              </div>
            )}
        </>
      )}
    </details>
  );
}

type Props = {
  eventId: string;
  year: number;
  training: boolean;
  design: SstEcosystemDesign;
  mutate: (f: (d: SstEcosystemDesign) => SstEcosystemDesign) => void;
  clear: () => void;
};
export function AtelPlan({
  eventId,
  year,
  training,
  design,
  mutate,
  clear,
}: Props) {
  const q = useGetSstManagementRecordsQuery(
    { record_type: 'atel' },
    { refetchOnMountOrArgChange: true },
  );
  const event = q.currentData?.items.find(
    (e) =>
      e.record_type === 'atel' &&
      e.id === eventId &&
      e.status !== 'cancelled' &&
      dateOf(e).startsWith(year + '-'),
  );
  const id = (training ? 'training-' : 'plan-') + 'atel-' + eventId;
  const existing = (training ? design.training : design.plan).find(
    (x) => x.id === id,
  );
  const [edit, setEdit] = useState<string>();
  const proposal = String(event?.metadata.actions ?? '').trim();
  const value = edit ?? proposal.slice(0, 260);
  const due = event?.due_date;
  const months = due?.startsWith(year + '-') ? [Number(due.slice(5, 7))] : [];
  return (
    <section className="panel" aria-label="Prevención desde investigación">
      <div className="row-actions">
        <h3>Investigación AT/EL · {year}</h3>
        <button className="button button--ghost" type="button" onClick={clear}>
          Ver otras fuentes
        </button>
      </div>
      {q.isError ? (
        <button type="button" onClick={() => void q.refetch()}>
          Reintentar consulta
        </button>
      ) : q.isFetching ? (
        <p>Consultando investigación…</p>
      ) : !event || !proposal ? (
        <p>No hay una acción disponible para esta investigación y vigencia.</p>
      ) : (
        <>
          <Link
            to={'/app/sst/eventos?eventoAtel=' + encodeURIComponent(eventId)}
          >
            Ver investigación de origen
          </Link>
          {existing ? (
            existing.status === 'cancelled' ? (
              <div role="status">
                <p>{cancelledActivityText(existing)}.</p>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    mutate((d) =>
                      reactivateActivity(d, training ? 'training' : 'plan', id),
                    )
                  }
                >
                  Reactivar en el borrador
                </button>
              </div>
            ) : (
              <p role="status">
                Ya incluida ·{' '}
                {'topic' in existing ? existing.topic : existing.activity}.
                Guarda el plan para conservar los cambios.
              </p>
            )
          ) : (
            <>
              <p>
                Usa una descripción preventiva sin datos personales ni clínicos.{' '}
                {months.length
                  ? 'Se propone el mes del plazo registrado.'
                  : 'Selecciona el mes en el borrador.'}
              </p>
              <label className="field">
                {training ? 'Tema preventivo' : 'Actividad preventiva'}
                <textarea
                  maxLength={260}
                  value={value}
                  onChange={(e) => setEdit(e.target.value)}
                />
              </label>
              {proposal.length > 260 && (
                <p>
                  La propuesta supera los 260 caracteres. Revisa el texto antes
                  de agregarlo.
                </p>
              )}
              <button
                type="button"
                className="button button--primary"
                disabled={!value.trim()}
                onClick={() =>
                  mutate((d) => {
                    if (
                      (training ? d.training : d.plan).some((x) => x.id === id)
                    )
                      return d;
                    const base = {
                      id,
                      months,
                      standards: [],
                      status: 'planned' as const,
                      source: 'atel',
                      source_ref: eventId,
                    };
                    return training
                      ? {
                          ...d,
                          training: [
                            ...d.training,
                            {
                              ...base,
                              topic: value.trim(),
                              population: (event.site_name ?? '').slice(0, 200),
                              facilitator: '',
                            },
                          ],
                        }
                      : {
                          ...d,
                          plan: [
                            ...d.plan,
                            {
                              ...base,
                              activity: value.trim(),
                              resource: '',
                              responsible: '',
                              progress: 0,
                            },
                          ],
                        };
                  })
                }
              >
                {training
                  ? 'Agregar tema al borrador'
                  : 'Agregar acción al borrador'}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
