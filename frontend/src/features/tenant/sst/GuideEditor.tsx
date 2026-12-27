import { draftFor } from './guideDraft';
import { useEffect, useRef, useState } from 'react';
import {
  guides,
  useGuides,
  type Guide,
  type Kind,
  type Item,
} from './guideApi';
import { years, readYear } from './prevention';
import './guide.css';
const labels = {
  epp: 'Elementos de protección',
  medical: 'Paraclínicos para revisión médica',
  measurement: 'Mediciones ambientales',
  programs: 'Vigilancia epidemiológica',
};
const routes = {
  epp: '/operacion/epp?tab=matrix',
  medical: '/salud?seccion=profesiograma',
  measurement: '/riesgos?seccion=higiene&panel=measurements',
  programs: '/salud?seccion=sve',
};
export function GuideEditor({
  prepareAssessment,
  initial,
  close,
  manage,
}: {
  prepareAssessment: (id: string) => ((year: number) => void) | undefined;
  initial: string;
  close: () => void;
  manage: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const [year, setYear] = useState(readYear(location.search));
  const [id, setId] = useState(initial);
  const { board, q, tenant } = useGuides(year);
  const item =
    board?.items.find((x) => x.id === id) ??
    (!id ? board?.items[0] : undefined);
  const assess = item && prepareAssessment(item.id);
  const linked = board?.links.filter((l) => l.item_id === item?.id) ?? [];
  const [save, state] = guides.useSaveGuideMutation();
  const [msg, setMsg] = useState('');
  const [dirty, change] = useState(false);
  function leave() {
    return (
      !state.isLoading &&
      (!dirty || confirm('¿Descartar los cambios de esta ficha?'))
    );
  }
  return (
    <dialog
      ref={ref}
      className="risk-guide"
      aria-label="Prevención por peligro"
      onCancel={(e) => {
        e.preventDefault();
        if (leave()) close();
      }}
    >
      <header>
        <strong>Prevención por peligro</strong>
        <button type="button" onClick={() => leave() && close()}>
          Cerrar ×
        </button>
      </header>
      <section>
        <label>
          Vigencia
          <select
            value={year}
            onChange={(e) => {
              if (leave()) {
                setYear(+e.target.value);
                change(false);
                setMsg('');
              }
            }}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <label>
          Peligro aplicado a la empresa
          <select
            value={item?.id ?? ''}
            onChange={(e) => {
              if (leave()) {
                setId(e.target.value);
                change(false);
                setMsg('');
              }
            }}
          >
            <option disabled value="">
              Seleccionar peligro
            </option>
            {board?.items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label} · {i.item_code}
              </option>
            ))}
          </select>
        </label>
      </section>
      {q.isError ? (
        <p role="alert">
          No se pudo consultar el tablero.{' '}
          <button type="button" onClick={() => q.refetch()}>
            Reintentar
          </button>
        </p>
      ) : !board ? (
        <p>Consultando…</p>
      ) : !item ? (
        <p>Aplica un peligro a tu empresa para configurar sus propuestas.</p>
      ) : (
        <>
          {!board.editable && (
            <p>
              Vigencia de consulta.{' '}
              {board.activeYear && 'Ciclo activo ' + board.activeYear}
            </p>
          )}
          <p>
            {item.year === year
              ? 'Versión ' + item.revision
              : item.year
                ? 'Plantilla de ' +
                  item.year +
                  ' · Guarda para usarla en ' +
                  year
                : 'Nueva ficha'}{' '}
            · Las propuestas se revisan antes de aplicarlas.
          </p>
          <div className="guide-import">
            <strong>
              GTC 45 · {year} · Valoraciones vinculadas ({linked.length})
            </strong>
            {!linked.length && (
              <p>
                Vincula el peligro a una tarea para que las propuestas lleguen
                al área y al cargo.
              </p>
            )}
            {manage && board.editable && (
              <>
                <button
                  type="button"
                  className="primary"
                  disabled={!assess || dirty || state.isLoading || q.isFetching}
                  onClick={() => assess?.(year)}
                >
                  {linked.length
                    ? 'Valorar otra tarea en GTC 45'
                    : 'Vincular a GTC 45'}
                </button>
                {dirty ? (
                  <p>Guarda los cambios antes de continuar.</p>
                ) : (
                  !assess && (
                    <p>
                      Verifica que el peligro y sus controles estén activos en
                      la matriz.
                    </p>
                  )
                )}
              </>
            )}
          </div>
          <details>
            <summary>Controles de la ficha y vínculos GTC 45</summary>
            <p style={{ whiteSpace: 'pre-wrap' }}>
              {draftFor(item).source || 'Consulta los controles en el tablero.'}
            </p>
            {board.links
              .filter((l) => l.item_id === item.id)
              .map((l) => (
                <p key={l.id}>
                  {l.area} / {l.position} · {l.task}
                </p>
              ))}
          </details>
          <Fields
            key={[tenant, year, item.id].join()}
            {...{ item, year, change }}
            options={board.options}
            disabled={
              !manage || !board.editable || state.isLoading || q.isFetching
            }
            submit={async (data, revision) => {
              try {
                const v = await save({
                  tenant,
                  year,
                  item: item.id,
                  data,
                  revision,
                }).unwrap();
                change(false);
                setMsg('Versión ' + v.revision + ' guardada.');
                return v.revision;
              } catch {
                setMsg(
                  'No se guardó. Revisa las referencias y vuelve a abrir la ficha si cambió la versión.',
                );
                return revision;
              }
            }}
          />
        </>
      )}
      <p role="status">{msg}</p>
    </dialog>
  );
}
function Fields({
  item,
  year,
  change,
  options,
  disabled,
  submit,
}: {
  item: Item;
  year: number;
  change: (b: boolean) => void;
  options: Record<Kind, { id: string; name: string }[]>;
  disabled: boolean;
  submit: (d: Guide, r: number) => Promise<number>;
}) {
  const [revision, setRevision] = useState(
    item.year === year ? (item.revision ?? 0) : 0,
  );
  const [d, set] = useState<Guide>(
    item.data ?? {
      enabled: true,
      epp: [],
      medical: [],
      measurement: [],
      programs: [],
      training: '',
      inspection: [],
      notes: '',
    },
  );
  const update = (x: Partial<Guide>) => {
    change(true);
    set({ ...d, ...x });
  };
  const url = (route: string) =>
    '/app/sst' + route + '&year=' + year + '&guia=' + item.id;
  const lines = d.inspection.map((x) => x.trim()).filter(Boolean);
  const kinds = Object.keys(labels) as Kind[];
  const draft = draftFor(item);
  const factor = options.measurement.find((o) => o.id === draft.factor);
  const fillTopic = !d.training.trim();
  const fillChecks = !lines.length && draft.inspection.length > 0;
  const invalid =
    lines.length > 20 ||
    lines.some((x) => x.length < 3 || x.length > 240) ||
    new Set(lines).size !== lines.length;
  const empty =
    d.enabled &&
    !lines.length &&
    !d.training.trim() &&
    !kinds.some((k) => d[k].length);
  return (
    <>
      <fieldset disabled={disabled}>
        <label>
          <input
            type="checkbox"
            checked={d.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
          />{' '}
          Proponer en los módulos del año
        </label>
        <div className="guide-import">
          <strong>Propuestas de la ficha</strong>
          <p>
            Revisa la capacitación y los puntos de inspección antes de guardar.
            Se conservan los campos que ya tienen texto.
          </p>
          {(fillTopic || fillChecks) && (
            <button
              type="button"
              onClick={() =>
                update({
                  ...(fillTopic ? { training: draft.training } : {}),
                  ...(fillChecks ? { inspection: draft.inspection } : {}),
                })
              }
            >
              Completar campos vacíos
            </button>
          )}
          {draft.omitted > 0 && (
            <p role="alert">
              Controles que requieren resumen manual por extensión o cantidad ·{' '}
              {draft.omitted}
            </p>
          )}
          {!draft.inspection.length && (
            <p>
              Sin controles utilizables para la lista. Registra los puntos de
              inspección manualmente.
            </p>
          )}
          {factor && !d.measurement.includes(factor.id) && (
            <button
              type="button"
              onClick={() =>
                update({ measurement: [...d.measurement, factor.id] })
              }
            >
              Agregar medición · {factor.name}
            </button>
          )}
        </div>
        <section>
          {kinds.map((k) => (
            <div key={k}>
              <label>
                {labels[k]}
                <select
                  value=""
                  onChange={(e) => update({ [k]: [...d[k], e.target.value] })}
                >
                  <option disabled value="">
                    Agregar…
                  </option>
                  {options[k]
                    .filter((o) => !d[k].includes(o.id))
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                </select>
              </label>
              {k === 'epp' && draft.ppe && <small>{draft.ppe}</small>}
              {k === 'medical' && (
                <small>Selección sujeta a revisión de medicina laboral.</small>
              )}
              {d[k].map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ [k]: d[k].filter((i) => i !== id) })}
                >
                  {options[k].find((o) => o.id === id)?.name ??
                    'Referencia inactiva'}{' '}
                  ×
                </button>
              ))}
            </div>
          ))}
          <label>
            Capacitación
            <textarea
              maxLength={260}
              value={d.training}
              onChange={(e) => update({ training: e.target.value })}
            />
          </label>
          <label>
            Inspección · un punto por línea
            <textarea
              value={d.inspection.join('\n')}
              onChange={(e) =>
                update({ inspection: e.target.value.split('\n') })
              }
            />
          </label>
        </section>
        <label>
          Justificación y alcance · sin datos personales
          <textarea
            maxLength={600}
            value={d.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
        </label>
        <button
          className="primary"
          type="button"
          disabled={invalid || empty}
          onClick={async () =>
            setRevision(await submit({ ...d, inspection: lines }, revision))
          }
        >
          Guardar propuestas · {year}
        </button>
        {invalid
          ? ' Hasta 20 puntos únicos de 3 a 240 caracteres.'
          : empty
            ? ' Agrega al menos una propuesta.'
            : ''}
      </fieldset>
      {item.year === year && item.data?.enabled && (
        <nav>
          {item.data.programs.map((id) => (
            <a
              key={id}
              target="_blank"
              rel="noreferrer"
              href={url(routes.programs + '&program=' + encodeURIComponent(id))}
            >
              Vigilancia ·{' '}
              {options.programs.find((o) => o.id === id)?.name ?? id} ↗
            </a>
          ))}
          {kinds
            .filter((k) => k !== 'programs')
            .map(
              (k) =>
                item.data![k].length > 0 && (
                  <a
                    key={k}
                    target="_blank"
                    rel="noreferrer"
                    href={url(routes[k])}
                  >
                    {labels[k]} ↗
                  </a>
                ),
            )}
          {item.data.training && (
            <a
              target="_blank"
              rel="noreferrer"
              href={url('?seccion=diseno&paso=capacitacion')}
            >
              Capacitación ↗
            </a>
          )}
          {item.data.inspection.length > 0 && (
            <a
              target="_blank"
              rel="noreferrer"
              href={url('/inspecciones?type=areas')}
            >
              Inspecciones ↗
            </a>
          )}
        </nav>
      )}
    </>
  );
}
