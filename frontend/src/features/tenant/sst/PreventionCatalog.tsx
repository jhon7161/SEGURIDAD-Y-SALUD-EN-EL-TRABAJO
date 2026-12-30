import { currentYear } from '../../../lib/year';
import { useEffect, useRef, useState } from 'react';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import './masterBoard.css';
import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import {
  useGetRiskMatrixQuery,
  useGetAllRiskControlsQuery,
  type SstRiskAssessment,
} from '../../api/tenantApi';
import { useAnnualThreats } from './AnnualReviews';
import { EventCounts, EventNote, useEventIndex } from './EventCounts';

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const entries = groups.get(id) ?? [];
    entries.push(row);
    groups.set(id, entries);
  }
  return groups;
}
const categories = { hazard: 'Peligros', risk: 'Riesgos', threat: 'Amenazas' };
const hierarchy = {
  eliminacion: 'Eliminación',
  sustitucion: 'Sustitución',
  ingenieria: 'Ingeniería',
  administrativo: 'Administrativos',
  epp: 'EPP',
};
const origins: Record<string, string> = {
  natural: 'Natural',
  technical: 'Tecnológica',
  social: 'Social',
  health: 'Sanitaria',
  other: 'Otra',
};
type Item = {
  id: string;
  kind: keyof typeof categories;
  name: string;
  detail: string;
  hazard?: string;
  risks: SstRiskAssessment[];
  response?: string;
  action?: string;
};
type Props = {
  table?: boolean;
  changeTable?: (value: boolean) => void;
  onUse?: (text: string, hazard?: string, risk?: SstRiskAssessment) => void;
  site?: string | null;
  area?: string | null;
  matrix?: boolean;
};
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function CatalogPicker(props: Props) {
  const [open, toggle] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const returnToForm = useRef(false);

  useEffect(() => {
    if (open || !returnToForm.current) return;
    returnToForm.current = false;
    rootRef.current
      ?.querySelector<HTMLButtonElement>('[data-catalog-trigger]')
      ?.focus({ preventScroll: true });
    const section = rootRef.current?.closest('.form-section');
    (section ?? rootRef.current)?.scrollIntoView({
      block: 'start',
      inline: 'nearest',
    });
  }, [open]);

  function handleUse(
    text: string,
    hazard?: string,
    risk?: SstRiskAssessment,
  ) {
    props.onUse?.(text, hazard, risk);
    if (props.matrix && hazard) {
      returnToForm.current = true;
      toggle(false);
    }
  }

  return (
    <div
      ref={rootRef}
      style={{ gridColumn: '1 / -1', minWidth: 0 }}
    >
      <button
        type="button"
        className="button button--ghost"
        aria-expanded={open}
        data-catalog-trigger
        onClick={() => toggle(!open)}
      >
        {open
          ? 'Cerrar catálogo'
          : 'Abrir catálogo de peligros, riesgos y amenazas'}
      </button>
      {open && <PreventionCatalog {...props} onUse={handleUse} />}
    </div>
  );
}
export function PreventionCatalog({
  onUse,
  site,
  area,
  matrix,
  table,
  changeTable,
}: Props) {
  const fullscreen = useMatrixFullscreen();
  const [params] = useSearchParams();
  const [year, setYear] = useState(() =>
    /^[0-9]{4}$/.test(params.get('year') || '')
      ? params.get('year')!
      : String(currentYear),
  );
  const [kind, setKind] = useState<keyof typeof categories>('hazard');
  const [search, filter] = useState('');
  const [limit, show] = useState(18);
  const [message, notify] = useState('');
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id || '');
  const data = useGetRiskMatrixQuery({});
  const controls = useGetAllRiskControlsQuery();
  const threats = useAnnualThreats(
    { tenant, year: Number(year) },
    { skip: !tenant },
  );
  const events = useEventIndex(year);
  const risks = (data.currentData?.assessments ?? []).filter(
    (r) =>
      (!area || !r.area_id || area === r.area_id) &&
      (!site || !r.site_id || site === r.site_id),
  );
  const byHazard = groupBy(risks, (r) => r.hazard_id);
  const byRisk = groupBy(
    controls.currentData?.items ?? [],
    (c) => c.risk_assessment_id,
  );
  const items: Item[] =
    kind === 'hazard'
      ? (data.currentData?.hazards ?? []).map((h) => ({
          id: h.id,
          kind,
          name: h.name,
          detail: [h.code, h.factor, h.description].filter(Boolean).join(' · '),
          hazard: h.id,
          risks: byHazard.get(h.id) || [],
        }))
      : kind === 'risk'
        ? risks.map((r) => ({
            id: r.id,
            kind,
            name: r.hazard_name + ' · ' + r.task,
            detail: [r.site_name, r.area_name, r.position_name, r.process]
              .filter(Boolean)
              .join(' · '),
            hazard: r.hazard_id,
            risks: [r],
          }))
        : (threats.currentData?.history ?? [])
            .filter(
              (t) =>
                t.data.kind === 'threat' &&
                (!site || !t.data.site || site === t.data.site),
            )
            .map(({ id, data: d }) => ({
              id,
              kind,
              name: d.title,
              detail: [
                d.siteName,
                origins[String(d.origin)],
                'P × C = ' + d.score,
                d.level,
                d.people,
                d.resources,
                d.processes,
              ]
                .filter(Boolean)
                .join(' · '),
              risks: [],
              response: String(d.response || ''),
              action: [d.action, d.responsible, d.due]
                .filter(Boolean)
                .join(' · '),
            }));
  const results = items.filter((x) =>
    normalize(
      [
        x.name,
        x.detail,
        ...x.risks.map((r) => r.task),
        x.response,
        x.action,
      ].join(' '),
    ).includes(normalize(search.trim())),
  );
  const source = kind === 'threat' ? threats : data;
  function addReference(value: string) {
    onUse?.(value);
    notify(
      'Referencia añadida a ' +
        (matrix ? 'Notas' : 'Factores de riesgo') +
        '. Guarda el formulario para conservarla.',
    );
  }
  return (
    <section
      aria-label="Catálogo de prevención"
      className={changeTable ? 'card prev-board' : 'card'}
      data-expanded={fullscreen.expanded}
      style={{ padding: 16, minWidth: 0, overflowWrap: 'anywhere' }}
    >
      <h2>Catálogo de prevención</h2>
      {changeTable && (
        <div
          className="prev-tools"
          role="group"
          aria-label="Vista de registros de la empresa"
        >
          <button
            type="button"
            aria-pressed={!table}
            onClick={() => changeTable(false)}
          >
            Tarjetas
          </button>
          <button
            type="button"
            aria-pressed={table}
            onClick={() => changeTable(true)}
          >
            Matriz
          </button>
          {(table || fullscreen.expanded) && fullscreen.button}
        </div>
      )}
      <p>
        Peligros y valoraciones de la matriz · Amenazas y eventos de {year}
        {area ? ' · Riesgos del área y amenazas de la sede' : ''}
      </p>
      <div
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        {(Object.keys(categories) as (keyof typeof categories)[]).map((k) => (
          <button
            key={k}
            type="button"
            className={
              'button ' + (kind === k ? 'button--primary' : 'button--ghost')
            }
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k);
              filter('');
              show(18);
              notify('');
            }}
          >
            {categories[k]}
          </button>
        ))}
        <input
          className="input"
          style={{ flex: '1 1 190px', minWidth: 0 }}
          type="search"
          aria-label="Buscar en prevención"
          placeholder="Buscar por nombre, código o tarea"
          value={search}
          onChange={(e) => {
            filter(e.target.value);
            show(18);
          }}
        />
        <select
          className="input"
          style={{ width: 'auto' }}
          aria-label="Vigencia de amenazas y eventos"
          value={year}
          onChange={(e) => setYear(e.target.value)}
        >
          {Array.from({ length: 16 }, (_, i) => Number(year) + 5 - i).map(
            (y) => (
              <option key={y}>{y}</option>
            ),
          )}
        </select>
      </div>
      <EventNote events={events} />
      {message && <p role="status">{message}</p>}
      {source.isError ? (
        <p role="alert">
          No se pudo consultar el catálogo.{' '}
          <button type="button" onClick={() => void source.refetch()}>
            Reintentar
          </button>
        </p>
      ) : !source.currentData ? (
        <p>Consultando registros…</p>
      ) : (
        <>
          <p>
            {results.length} registros ·{' '}
            {kind === 'threat'
              ? 'Respuesta y acciones registradas'
              : 'Eliminación · Sustitución · Ingeniería · Administrativos · EPP'}
          </p>
          {table ? (
            <div
              className="prev-matrix"
              tabIndex={0}
              role="region"
              aria-label="Matriz de registros de la empresa"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">{categories[kind]}</th>
                    <th scope="col">Detalle</th>
                    {kind === 'threat' ? (
                      <>
                        <th scope="col">Respuesta</th>
                        <th scope="col">Acción, responsable y plazo</th>
                      </>
                    ) : (
                      <>
                        <th scope="col">Tarea y exposición</th>
                        <th scope="col">Valoración</th>
                        <th scope="col">Controles existentes</th>
                        {Object.values(hierarchy).map((label) => (
                          <th key={label} scope="col">
                            {label}
                          </th>
                        ))}
                      </>
                    )}
                    <th scope="col">Eventos · {year}</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((x) => (
                    <tr key={kind + x.id}>
                      <th scope="row">{x.name}</th>
                      <td>{x.detail}</td>
                      {kind === 'threat' ? (
                        <>
                          <td>{x.response || 'Sin registrar'}</td>
                          <td>{x.action || 'Sin registrar'}</td>
                        </>
                      ) : (
                        <>
                          <td>
                            {x.risks.length
                              ? x.risks.map((r) => (
                                  <p key={r.id}>
                                    {[
                                      r.task,
                                      r.site_name,
                                      r.area_name,
                                      r.position_name,
                                      r.process,
                                      r.exposure_route,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}{' '}
                                    · {r.workers_exposed} expuestos
                                  </p>
                                ))
                              : 'Sin valoración'}
                          </td>
                          <td>
                            {x.risks.map((r) => (
                              <p key={r.id}>
                                {r.task} · {r.evaluation_date} · P{' '}
                                {r.probability} × C {r.consequence} ={' '}
                                {r.risk_score} · {r.risk_level}
                              </p>
                            ))}
                          </td>
                          <td>
                            {x.risks.map((r) => (
                              <p key={r.id}>
                                {r.task} ·{' '}
                                {r.existing_controls || 'Sin registrar'}
                              </p>
                            ))}
                          </td>
                          {Object.keys(hierarchy).map((type) => {
                            const list = x.risks.flatMap((r) =>
                              (byRisk.get(r.id) || []).filter(
                                (c) => c.control_type === type,
                              ),
                            );
                            return (
                              <td key={type}>
                                {controls.isError
                                  ? 'No disponible'
                                  : !controls.currentData
                                    ? 'Consultando…'
                                    : list.length
                                      ? list.map((c) => (
                                          <p key={c.id}>
                                            {[
                                              c.task,
                                              c.description,
                                              c.status,
                                              c.responsible,
                                              c.due_date,
                                            ]
                                              .filter(Boolean)
                                              .join(' · ')}
                                          </p>
                                        ))
                                      : '—'}
                              </td>
                            );
                          })}
                        </>
                      )}
                      <td>
                        <EventCounts events={events} id={kind + ':' + x.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit,minmax(min(100%,320px),1fr))',
                gap: 12,
                alignItems: 'start',
                maxHeight: onUse ? '45vh' : undefined,
                overflowY: onUse ? 'auto' : undefined,
              }}
            >
              {results.slice(0, limit).map((x) => (
                <article
                  key={kind + x.id}
                  style={{
                    border: '1px solid #94a3b855',
                    borderTop:
                      '4px solid ' +
                      { hazard: '#f59e0b', risk: '#6366f1', threat: '#0d9488' }[
                        kind
                      ],
                    borderRadius: 14,
                    padding: 15,
                    minWidth: 0,
                  }}
                >
                  <strong>{x.name}</strong>
                  <p className="table-secondary">{x.detail}</p>
                  <EventCounts events={events} id={kind + ':' + x.id} />
                  {onUse && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => {
                        if (matrix && x.hazard) {
                          onUse(
                            x.name,
                            x.hazard,
                            kind === 'risk' ? x.risks[0] : undefined,
                          );
                          notify(
                            'Peligro seleccionado. Revisa la tarea, el proceso y la valoración antes de guardar.',
                          );
                        } else addReference(categories[kind] + ' · ' + x.name);
                      }}
                    >
                      {matrix && x.hazard
                        ? 'Usar peligro'
                        : 'Añadir referencia'}
                    </button>
                  )}
                  {kind === 'threat' ? (
                    <>
                      <p>
                        <b>Respuesta</b> · {x.response || 'Sin registrar'}
                      </p>
                      <p>
                        <b>Acción</b> · {x.action || 'Sin registrar'}
                      </p>
                      {onUse && x.response && (
                        <button
                          type="button"
                          className="button button--ghost"
                          onClick={() =>
                            addReference(
                              x.name +
                                ' · Respuesta de referencia · ' +
                                x.response,
                            )
                          }
                        >
                          Usar respuesta
                        </button>
                      )}
                    </>
                  ) : !x.risks.length ? (
                    <p>Sin valoraciones asociadas en esta selección.</p>
                  ) : (
                    x.risks.map((r) => (
                      <details
                        key={r.id}
                        open={kind === 'risk'}
                        style={{ marginTop: 10 }}
                      >
                        <summary style={{ cursor: 'pointer' }}>
                          {r.task} · {r.risk_level} · {r.evaluation_date}
                        </summary>
                        <p>
                          {[r.area_name, r.position_name, r.exposure_route]
                            .filter(Boolean)
                            .join(' · ')}{' '}
                          · {r.workers_exposed} expuestos · P {r.probability} ×
                          C {r.consequence} = {r.risk_score}
                        </p>
                        {r.existing_controls && (
                          <p>Controles existentes · {r.existing_controls}</p>
                        )}
                        {controls.isError
                          ? 'Controles no disponibles'
                          : !controls.currentData
                            ? 'Consultando controles…'
                            : Object.entries(hierarchy).map(([type, label]) => {
                                const list = (byRisk.get(r.id) || []).filter(
                                  (c) => c.control_type === type,
                                );
                                return (
                                  <div
                                    style={{
                                      paddingBlock: 6,
                                      borderTop: '1px solid #94a3b833',
                                    }}
                                    key={type}
                                  >
                                    <b>{label}</b>
                                    {!list.length
                                      ? ' · Sin registro'
                                      : list.map((c) => (
                                          <div key={c.id}>
                                            {c.description}
                                            <div className="table-secondary">
                                              {[
                                                c.status,
                                                c.responsible,
                                                c.due_date,
                                              ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                            </div>
                                            {onUse && (
                                              <button
                                                type="button"
                                                className="button button--ghost button--small"
                                                onClick={() =>
                                                  addReference(
                                                    r.hazard_name +
                                                      ' · Control de referencia · ' +
                                                      label +
                                                      ' · ' +
                                                      c.description,
                                                  )
                                                }
                                              >
                                                Usar referencia
                                              </button>
                                            )}
                                          </div>
                                        ))}
                                  </div>
                                );
                              })}
                      </details>
                    ))
                  )}
                </article>
              ))}
            </div>
          )}
          {!table && results.length > limit && (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => show(limit + 18)}
            >
              Ver más
            </button>
          )}
        </>
      )}
    </section>
  );
}
