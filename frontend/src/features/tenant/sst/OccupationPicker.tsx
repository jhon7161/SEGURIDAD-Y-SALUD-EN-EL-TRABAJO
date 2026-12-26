import { proposalOf, type CatalogLink } from './catalogLink';
import { ControlCell } from './ControlCell';
import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import {
  useGetSgsstCatalogItemsQuery,
  useCreateSgsstCatalogItemMutation,
  useUpdateSgsstCatalogItemMutation,
  useGetRiskMatrixQuery,
  type SstRiskAssessmentInput,
} from '../../api/tenantApi';
import jobs from './occupations.json';
import exposures from './exposures.json';
import './masterBoard.css';
const labels = [
  'Eliminación',
  'Sustitución',
  'Ingeniería',
  'Administrativos',
  'EPP',
];
const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
export type OccupationalDraft = Pick<
  SstRiskAssessmentInput,
  'task' | 'hazard_id' | 'notes' | 'exposure_route'
> & { catalog_link?: CatalogLink };
export function OccupationPicker({
  onPick,
  embedded = false,
}: {
  onPick: (data: OccupationalDraft) => void;
  embedded?: boolean;
}) {
  const [q, search] = useState('');
  const [selected, select] = useState('');
  const [all, expand] = useState(false);
  const context = useAppSelector((s) => s.auth.context);
  const manage =
    context?.permissions.includes('sst.manage') && !context.read_only;
  const job = jobs.find((x) => x.code === selected);
  const terms = normalize(q.trim()).split(/\s+/);
  const options = jobs.filter((j) =>
    terms.every((t) =>
      normalize(j.code + ' ' + j.title + ' ' + j.group).includes(t),
    ),
  );
  const { currentData, isError } = useGetRiskMatrixQuery(
    {},
    { skip: !job || !manage },
  );
  const catalog = useGetSgsstCatalogItemsQuery('CAT-004', { skip: !job });
  const [create, adding] = useCreateSgsstCatalogItemMutation();
  const [update, editing] = useUpdateSgsstCatalogItemMutation();
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [feedback, report] = useState('');
  const busy = catalog.isFetching || adding.isLoading || editing.isLoading;
  const company = new Map(
    (catalog.currentData?.items ?? [])
      .filter((row) => row.tenant_id === context?.tenant_id)
      .map((row) => [row.item_code, row]),
  );
  async function save(
    key: string,
    code: string,
    title: string,
    values: string[],
    active: boolean,
  ) {
    const old = company.get(code);
    const body = {
      item_code: code,
      label: title.slice(0, 200),
      is_active: active,
      metadata: {
        ...old?.metadata,
        base: exposures.find((x) => code.endsWith('-' + x.id))?.base,
        version: 1,
        controls: values.map((v) => v.trim()),
      },
    };
    try {
      if (old) await update({ id: old.id, body }).unwrap();
      else await create({ code: 'CAT-004', body }).unwrap();
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      report(
        title + (active ? ' · Medidas guardadas' : ' · Retirada de la empresa'),
      );
    } catch {
      report('No se pudo guardar. Los cambios siguen en el borrador.');
    }
  }
  const list = exposures.filter((x) => all || job?.ids.includes(x.id));
  return (
    <section
      className="prev-board"
      style={{ minWidth: 0, gridColumn: '1 / -1' }}
      aria-label="Catálogo CUOC"
    >
      <header>
        <small>CUOC 2025 · {jobs.length} OCUPACIONES</small>
        <h2>Peligros por ocupación</h2>
        <p>
          Elige una ocupación y confirma la tarea. Cada fila propone una
          exposición para valorar en el puesto.
        </p>
      </header>
      <div className="prev-tools">
        <input
          type="search"
          aria-label="Buscar ocupación CUOC"
          placeholder="Ej. enfermería, INPEC, 53291"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            select('');
            expand(false);
          }}
        />
        <select
          aria-label="Ocupación CUOC"
          style={{ flex: '2 1 280px' }}
          value={selected}
          onChange={(e) => {
            select(e.target.value);
            expand(false);
          }}
        >
          <option value="">
            Selecciona ocupación · {options.length} coincidencias
          </option>
          {options.map((j) => (
            <option key={j.code} value={j.code}>
              {j.code} · {j.title}
            </option>
          ))}
        </select>
        {job && (
          <button type="button" aria-pressed={all} onClick={() => expand(!all)}>
            {all ? 'Ver solo sugeridas' : 'Explorar las 40 fichas'}
          </button>
        )}
      </div>
      {!options.length && (
        <p>Busca otra palabra o el código de cinco dígitos.</p>
      )}
      {job && (
        <>
          <p>
            <b>
              {job.code} · {job.title}
            </b>{' '}
            · {list.length} fichas. Las medidas son propuestas. Confirma su
            pertinencia y registra por separado los controles existentes.
          </p>
          {isError && (
            <p role="alert">
              No se pudieron consultar los peligros de la empresa.
            </p>
          )}
          {catalog.isError && (
            <p role="alert">
              No se pudieron recuperar las medidas de la empresa. Se muestra la
              base.
            </p>
          )}
          {feedback && <p role="status">{feedback}</p>}
          <div
            className="prev-matrix"
            role="region"
            tabIndex={0}
            aria-label="Exposiciones por ocupación"
          >
            <table>
              <thead>
                <tr>
                  {[
                    'Ficha y tarea',
                    'Peligro identificado',
                    'Evento o exposición',
                    'Daño posible',
                    ...labels,
                    'Valoración',
                  ].map((h) => (
                    <th scope="col" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((x) => {
                  const hazard = currentData?.hazards.find(
                    (h) => h.code === x.base,
                  );
                  const code = 'CUOC-' + job.code + '-' + x.id;
                  const key = context?.tenant_id + '|' + code;
                  const previous = company.get(code);
                  const raw = previous?.metadata?.controls;
                  const saved: string[] =
                    Array.isArray(raw) &&
                    raw.length === 5 &&
                    raw.every((v) => typeof v === 'string')
                      ? raw
                      : x.controls;
                  const values = drafts[key] ?? saved;
                  const dirty = values.some((v, i) => v !== saved[i]);
                  const active = previous?.is_active;
                  const invalid =
                    values.some((v) => !v.trim()) ||
                    values.join('').length > 2400;
                  function load() {
                    if (!hazard || !job || !manage) return;
                    const notes = [
                      '[CUOC ' + job.code + ' · ' + x.id + '] ' + job.title,
                      'Peligro: ' + x.source,
                      'Evento: ' + x.event,
                      'Daño posible: ' + x.harm,
                      'Medidas propuestas por validar',
                      ...labels.map(
                        (l, i) =>
                          l + ': ' + values[i].trim().replace(/\n+/g, ' · '),
                      ),
                    ].join('\n');
                    onPick({
                      ...(active && !dirty && previous && proposalOf(previous)
                        ? {
                            catalog_link: {
                              id: previous.id,
                              proposal: proposalOf(previous),
                              revision: 0,
                              expected_notes: null,
                            },
                          }
                        : {}),
                      hazard_id: hazard.id,
                      task: x.task,
                      exposure_route: x.event,
                      notes,
                    });
                  }
                  return (
                    <tr key={key} data-active={!!active} data-dirty={dirty}>
                      <th scope="row">
                        {x.id} · {x.task}
                        <br />
                        {active && <div>✓ Aplica</div>}
                        {manage && (
                          <>
                            {dirty && (
                              <small className="prev-draft">
                                {invalid
                                  ? 'Completa los cinco controles o justifica si no aplican. Máximo 2400 caracteres en total.'
                                  : 'Cambios sin guardar'}
                              </small>
                            )}
                            <button
                              type="button"
                              className="prev-save"
                              disabled={
                                busy ||
                                invalid ||
                                !catalog.currentData ||
                                catalog.isError
                              }
                              onClick={() =>
                                void save(
                                  key,
                                  code,
                                  job.code + ' · ' + x.task,
                                  values,
                                  !active || dirty,
                                )
                              }
                            >
                              {!active
                                ? 'Aplica a mi empresa'
                                : dirty
                                  ? 'Guardar ajustes'
                                  : 'Quitar de mi empresa'}
                            </button>
                            {dirty && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setDrafts({ ...drafts, [key]: saved })
                                }
                              >
                                Deshacer cambios
                              </button>
                            )}
                          </>
                        )}
                        {manage && (
                          <button
                            type="button"
                            className="button button--primary"
                            style={{
                              background: '#4035a5',
                              color: 'white',
                              marginTop: 10,
                            }}
                            disabled={
                              !hazard ||
                              busy ||
                              invalid ||
                              catalog.isError ||
                              (active && dirty)
                            }
                            onClick={load}
                          >
                            {embedded ? 'Cargar ficha' : 'Llevar a GTC 45'}
                          </button>
                        )}
                      </th>
                      <td>
                        <b>{x.category}</b>
                        <br />
                        {x.source}
                      </td>
                      <td>{x.event}</td>
                      <td>{x.harm}</td>
                      {values.map((v, i) => (
                        <td key={labels[i]}>
                          {manage ? (
                            <ControlCell
                              value={v}
                              label={labels[i]}
                              code={code}
                              disabled={busy}
                              change={(value) =>
                                setDrafts({
                                  ...drafts,
                                  [key]: values.map((old, j) =>
                                    i === j ? value : old,
                                  ),
                                })
                              }
                            />
                          ) : (
                            v
                          )}
                        </td>
                      ))}
                      <td>
                        {!manage ? (
                          'Solo consulta'
                        ) : !currentData ? (
                          'Consultando catálogo…'
                        ) : !hazard ? (
                          'Sin correspondencia para ' + x.base
                        ) : (
                          <>
                            {hazard.code} · {hazard.name}
                            <p>Completa la valoración en la matriz.</p>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
