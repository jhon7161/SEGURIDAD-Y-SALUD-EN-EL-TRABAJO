import { ControlProof } from './ControlEvidence';
import { useEffect, useRef, useState } from 'react';
import {
  useGetAllRiskControlsQuery,
  useGetSstEcosystemOverviewQuery,
  type SstRiskAssessment,
} from '../../api/tenantApi';
import { timeline } from './GtcEvaluation';
import { useEventIndex } from './EventCounts';
import { dateOf, matches } from './eventIndex';
import { years } from './prevention';
import './riskTrace.css';

export function RiskTrace({
  row,
  initialYear,
  close,
  today,
}: {
  row: SstRiskAssessment;
  initialYear: number;
  close: () => void;
  today: string;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = modal.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const [year, setYear] = useState(initialYear);
  const events = useEventIndex(String(year));
  const records = events.groups.get('risk:' + row.id)?.records ?? [];
  const all = useGetAllRiskControlsQuery();
  const controls = (all.currentData?.items ?? []).filter(
    (c) => c.risk_assessment_id === row.id,
  );
  const overview = useGetSstEcosystemOverviewQuery(
    { year },
    { refetchOnMountOrArgChange: true },
  );
  const plan =
    overview.currentData?.year === year
      ? overview.currentData.design?.plan
      : undefined;
  const history = timeline(row)
    .filter((x) => x.year === year)
    .sort((a, b) => a.revision - b.revision);
  const first = history[0],
    last = history.at(-1);
  const ids = new Set(last?.controls?.map((c) => c.id));
  function action(id: string) {
    if (!plan) return null;
    const task = plan.find((t) => t.id === 'plan-' + id);
    return task ? (
      <div className="rt-action">
        Plan · {task.activity} · {task.responsible || 'Por asignar'} ·{' '}
        {task.status === 'executed' ? 'Ejecutada' : task.progress + ' %'}
      </div>
    ) : (
      <small>Sin vínculo al plan de {year}</small>
    );
  }
  return (
    <dialog
      className="risk-trace"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label="Trazabilidad del riesgo"
    >
      <header>
        <strong>Trazabilidad del riesgo</strong>
        <button type="button" onClick={close}>
          Cerrar ×
        </button>
      </header>
      <section>
        <h2>{row.hazard_name}</h2>
        <p>
          {[row.site_name, row.area_name, row.position_name, row.task]
            .filter(Boolean)
            .join(' / ')}
        </p>
        <label>
          Vigencia{' '}
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <h3>Valoración GTC 45 · {year}</h3>
        <div className="rt-grid">
          {[first, history.length > 1 ? last : undefined].map((v, i) => (
            <article key={i}>
              <small>{i ? 'Último residual' : 'Inicial'}</small>
              <strong>
                {v ? 'NR ' + (v.nr ?? '—') + ' · ' + v.level : 'Sin valorar'}
              </strong>
              {v && (
                <small>
                  {v.at.slice(0, 10)} · Versión {v.revision}
                </small>
              )}
            </article>
          ))}
        </div>
        {history.length > 1 && (
          <details>
            <summary>Ver {history.length} valoraciones y sus controles</summary>
            {history.map((v) => (
              <p key={v.revision}>
                {v.at.slice(0, 10)} · NR {v.nr ?? '—'} · {v.reason}
                <br />
                {v.controls.length
                  ? v.controls.map((c) => (
                      <span key={c.id}>
                        {c.description} · {c.status}
                        <ControlProof control={c} />
                      </span>
                    ))
                  : v.existing || 'Sin controles registrados en esta versión'}
              </p>
            ))}
          </details>
        )}
        <h3>Eventos vinculados · {year}</h3>
        {events.status ? (
          <p>{events.status}</p>
        ) : (
          <>
            <div className="rt-grid">
              {['AT', 'EL', 'Incidente', 'Mortal'].map((type) => (
                <article key={type}>
                  <small>{type}</small>
                  <strong>
                    {records.filter((e) => matches(e, type)).length}
                  </strong>
                </article>
              ))}
            </div>
            <small>
              Los casos mortales ya están incluidos en AT o EL. Solo se cuentan
              vínculos directos con esta valoración.
            </small>
            {records.map((e) => (
              <div className="rt-line" key={e.id}>
                <strong>
                  {dateOf(e)} · {String(e.metadata.event_type)}
                </strong>{' '}
                ·{' '}
                {String(e.metadata.actions ?? '').trim()
                  ? 'Con acción de investigación'
                  : 'Sin acción registrada'}
                {action('atel-' + e.id)}
              </div>
            ))}
          </>
        )}
        <h3>Controles actuales de la tarea</h3>
        <small>
          Estado actual de todas las vigencias. La marca de valoración
          corresponde a la última versión de {year}.
        </small>
        {all.isError ? (
          <p role="alert">Controles no disponibles.</p>
        ) : !all.currentData ? (
          <p>Consultando controles…</p>
        ) : !controls.length ? (
          <p>Sin controles registrados.</p>
        ) : (
          controls.map((c) => (
            <div className="rt-line" key={c.id}>
              <strong>{c.description}</strong> · {c.status}{' '}
              {ids.has(c.id) && <b> · Incluido en la valoración</b>}
              <div>
                {c.responsible || 'Por asignar'} · {c.due_date || 'Sin fecha'}{' '}
                {c.due_date &&
                  c.due_date < today &&
                  !['verificado', 'cerrado'].includes(c.status) && (
                    <b> · Vencido</b>
                  )}
              </div>
              <ControlProof control={c} />
              {action('control-' + c.id)}
            </div>
          ))
        )}
        {overview.isError ? (
          <p role="alert">No se pudo comprobar el plan de trabajo.</p>
        ) : !plan ? (
          <p>Consultando plan…</p>
        ) : null}
        <a
          className="button button--primary"
          target="_blank"
          rel="noreferrer"
          href={
            '/app/sst?seccion=diseno&paso=plan&year=' +
            year +
            '&valoracion=' +
            encodeURIComponent(row.id)
          }
        >
          Abrir plan de trabajo · {year} ↗
        </a>
      </section>
    </dialog>
  );
}
