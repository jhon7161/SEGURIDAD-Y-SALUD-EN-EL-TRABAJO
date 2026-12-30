import { currentYear } from '../../../lib/year';
import { useMemo, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGetSstManagementRecordsQuery } from '../../api/tenantApi';
import {
  linksOf,
  buildIndex,
  dateOf,
  dimensions,
  matches,
  type Filters,
} from './eventIndex';
export function useEventIndex(year: string, skip = false, filters?: Filters) {
  const q = useGetSstManagementRecordsQuery({ record_type: 'atel' }, { skip });
  const data = q.currentData?.items;
  const index = useMemo(
    () => buildIndex(data ?? [], year, filters),
    [data, year, filters],
  );
  return {
    ...index,
    year,
    status: q.isError
      ? 'Eventos no disponibles'
      : !data
        ? 'Consultando eventos…'
        : '',
  };
}
type Index = ReturnType<typeof useEventIndex>;
const metrics = [
  ['AT', 'Accidentes de trabajo', '#ffd88a', '#44310f'],
  ['EL', 'Enfermedades laborales', '#9fe0ff', '#12395c'],
  ['Incidente', 'Incidentes', '#d9ccff', '#2c1f5c'],
  ['Mortal', 'Eventos mortales', '#ffb4c4', '#43192a'],
];
export function EventCounts({ events, id }: { events: Index; id: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [metric, select] = useState('');
  const group = events.groups.get(id);
  if (events.status) return <small>{events.status}</small>;
  const rows = group?.records ?? [];
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBlock: 6 }}>
      {metrics.map(([key, name, color, background]) => {
        const n = rows.filter((e) => matches(e, key)).length;
        const title = name + ' vinculados · ' + (events.year || 'Histórico');
        return (
          <button
            type="button"
            key={key}
            disabled={!n}
            title={title}
            aria-label={title + ' · ' + n}
            style={{
              background,
              color,
              border: 0,
              padding: '4px 7px',
              borderRadius: 7,
              fontSize: 12,
              cursor: n ? 'pointer' : 'default',
              whiteSpace: 'nowrap',
            }}
            onClick={() => {
              select(key);
              dialog.current?.showModal();
            }}
          >
            {key === 'Incidente' ? 'Inc.' : key} <b>{n}</b>
          </button>
        );
      })}
      {!!rows.length && (
        <small>
          {rows.reduce((n, e) => n + (Number(e.metadata.lost_days) || 0), 0)}{' '}
          días perdidos reportados
        </small>
      )}
      <dialog
        ref={dialog}
        aria-label="Historial de eventos"
        className="event-counts-dialog"
        style={{
          width: 'min(450px,90vw)',
          maxHeight: '75vh',
          border: 0,
          borderRadius: 16,
          margin: 'auto',
          padding: 22,
          boxShadow: '0 16px 80px #00132c40',
          whiteSpace: 'normal',
        }}
      >
        <button
          type="button"
          className="btn"
          style={{ float: 'right' }}
          onClick={() => dialog.current?.close()}
        >
          Cerrar
        </button>
        <h3>{metrics.find((m) => m[0] === metric)?.[1]}</h3>
        <p>
          {group?.label} · {events.year || 'Histórico'}
        </p>
        {metric &&
          rows
            .filter((e) => matches(e, metric))
            .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))
            .map((e) => (
              <p key={e.id}>
                <strong>
                  {dateOf(e)} · {String(e.metadata.event_type)}
                </strong>{' '}
                · {e.site_name || 'Sin sede'} ·{' '}
                {String(e.metadata.severity || 'Sin clasificar')} · #
                {e.id.slice(0, 8)} ·{' '}
                {String(
                  (
                    linksOf(e.metadata).find(
                      (l) => l.key === id || 'hazard:' + l.hazardId === id,
                    ) as { association?: string } | undefined
                  )?.association ?? 'Sin confirmar',
                )}
              </p>
            ))}
      </dialog>
    </div>
  );
}
export function EventNote({ events }: { events: Index }) {
  return (
    <p className="table-secondary">
      {events.status || (
        <>
          Eventos vinculados · {events.year || 'Histórico'} · {events.pending}{' '}
          sin asociar en la empresa durante el periodo. Mortal incluye casos de
          AT o EL ya contabilizados. Un evento puede tener varias causas.
        </>
      )}
    </p>
  );
}
export function EventSummary() {
  const [params] = useSearchParams();
  const [baseYear] = useState(() => String(currentYear));
  const [year, setYear] = useState(params.get('year') || String(currentYear));
  const [filters, setFilters] = useState<Filters>({});
  const [kind, setKind] = useState('hazard');
  const events = useEventIndex(year, false, filters);
  const rows = [...events.groups]
    .filter(([id]) => id.startsWith(kind + ':'))
    .sort((a, b) => b[1].records.length - a[1].records.length);
  return (
    <section className="card" style={{ padding: 20 }}>
      <h2>Siniestralidad por causa registrada</h2>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <label className="field">
          Agrupar por
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="hazard">Peligros</option>
            <option value="risk">Riesgos</option>
            <option value="threat">Amenazas</option>
          </select>
        </label>
        <label className="field">
          Periodo
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Histórico</option>
            {[...new Set([...events.years, year, baseYear])]
              .filter(Boolean)
              .sort()
              .reverse()
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </label>
        {(Object.keys(dimensions) as (keyof Filters)[]).map((k) => (
          <label key={k} className="field" style={{ maxWidth: '100%' }}>
            {dimensions[k]}
            <select
              value={filters[k] || ''}
              onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
            >
              <option value="">Todas las opciones</option>
              {[...events.options[k]].sort().map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <EventNote events={events} />
      {!events.status &&
        (!rows.length ? (
          <p>Sin eventos vinculados para esta selección.</p>
        ) : (
          rows.map(([id, g]) => (
            <article
              key={id}
              style={{
                borderTop: '1px solid #94a3b844',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                paddingBlock: 10,
              }}
            >
              <strong>{g.label}</strong>
              <EventCounts events={events} id={id} />
            </article>
          ))
        ))}
    </section>
  );
}
