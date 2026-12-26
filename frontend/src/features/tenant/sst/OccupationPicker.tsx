import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import {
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
>;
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
                  function load() {
                    if (!hazard || !job || !manage) return;
                    const notes = [
                      '[CUOC ' + job.code + ' · ' + x.id + '] ' + job.title,
                      'Peligro: ' + x.source,
                      'Evento: ' + x.event,
                      'Daño posible: ' + x.harm,
                      'Medidas propuestas por validar',
                      ...labels.map((l, i) => l + ': ' + x.controls[i]),
                    ].join('\n');
                    onPick({
                      hazard_id: hazard.id,
                      task: x.task,
                      exposure_route: x.event,
                      notes,
                    });
                  }
                  return (
                    <tr key={x.id}>
                      <th scope="row">
                        {x.id} · {x.task}
                        <br />
                        {manage && (
                          <button
                            type="button"
                            className="button button--primary"
                            style={{
                              background: '#4035a5',
                              color: 'white',
                              marginTop: 10,
                            }}
                            disabled={!hazard}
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
                      {x.controls.map((v, i) => (
                        <td key={labels[i]}>{v}</td>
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
