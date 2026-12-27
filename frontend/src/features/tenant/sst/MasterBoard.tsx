import { proposalOf } from './catalogLink';
import exposures from './exposures.json';
import { GuideEditor } from './GuideEditor';
import { EventCounts, useEventIndex } from './EventCounts';
import type { OccupationalDraft } from './OccupationPicker';
import { ControlCell } from './ControlCell';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { sectorReferences } from './sectorLibrary';
import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import {
  useGetRiskMatrixQuery,
  useGetSgsstCatalogItemsQuery,
  useCreateSgsstCatalogItemMutation,
  useUpdateSgsstCatalogItemMutation,
} from '../../api/tenantApi';
import {
  library,
  relevant,
  sectors,
  hazardCode,
  type Blueprint,
} from './masterData';
import './masterBoard.css';
const tabs = ['Peligros', 'Riesgos', 'Amenazas'];
type Props = {
  onRisk?: (item: OccupationalDraft, year?: number) => void;
  table?: boolean;
  changeTable?: (value: boolean) => void;
  mode?: 'plan' | 'matrix' | 'area' | 'threat' | 'control';
  base?: string;
  apply?: (item: Blueprint) => string;
};
const normalize = (x: string) =>
  x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function MasterPicker(props: Props) {
  const [open, toggle] = useState(false);
  return (
    <div style={{ gridColumn: '1 / -1', minWidth: 0 }}>
      <button
        type="button"
        className="button button--primary button--small"
        onClick={() => toggle(!open)}
        aria-expanded={open}
      >
        {open
          ? 'Cerrar tablero'
          : props.mode === 'plan' || props.mode === 'threat'
            ? 'Seleccionar amenazas del tablero maestro'
            : 'Abrir tablero maestro'}
      </button>
      {open && <MasterBoard {...props} />}
    </div>
  );
}
export function MasterBoard({
  onRisk,
  mode,
  apply,
  base,
  table,
  changeTable,
}: Props) {
  const context = useAppSelector((s) => s.auth.context);
  const [guide, setGuide] = useState<string | null>(null);
  const manage =
    context &&
    !context.read_only &&
    context.permissions.some((p) => ['sst.manage', 'sgsst.manage'].includes(p));
  const [tab, change] = useState(mode === 'plan' || mode === 'threat' ? 2 : 0);
  const [localTable, setLocalTable] = useState(false);
  const matrix = table ?? localTable;
  const setMatrix = changeTable ?? setLocalTable;
  const fullscreen = useMatrixFullscreen();
  const columns =
    tab === 2
      ? ['Antes', 'Durante', 'Después']
      : ['Eliminación', 'Sustitución', 'Ingeniería', 'Administrativo', 'EPP'];
  const [search, filter] = useState('');
  const [sector, pick] = useState('');
  const [mine, toggle] = useState(false);
  const [message, notify] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftKey = (code: string) => context?.tenant_id + '|' + code;
  const [limit, show] = useState(12);
  const code = tab === 2 ? 'CAT-020' : 'CAT-004';
  const refs = sectorReferences(sector);
  const query = useGetSgsstCatalogItemsQuery(code);
  const matrixData = useGetRiskMatrixQuery({}, { skip: tab === 2 });

  const [create, adding] = useCreateSgsstCatalogItemMutation();
  const [update, editing] = useUpdateSgsstCatalogItemMutation();
  const waiting = query.isFetching || adding.isLoading || editing.isLoading;
  const company = new Map(
    (query.currentData?.items ?? [])
      .filter(
        (row) =>
          row.tenant_id === context?.tenant_id &&
          row.item_code.startsWith('PREV-'),
      )
      .map((row) => [row.item_code.slice(5), row]),
  );
  function prepareAssessment(id: string) {
    const entry = query.currentData?.items.find(row =>
      row.id === id && row.is_active && row.tenant_id === context?.tenant_id);
    if (!entry || !onRisk || !context?.permissions.includes('sst.manage')) return;
    const cuoc = entry.item_code.startsWith('CUOC-')
      ? exposures.find(x => entry.item_code.endsWith('-' + x.id)) : undefined;
    const code = entry.item_code.slice(5);
    const baseCode = entry.metadata?.base || cuoc?.base || code.split(':')[0];
    const hazard = matrixData.currentData?.hazards.find(h => h.code === baseCode);
    const proposal = proposalOf(entry);
    if (!hazard || !proposal || query.isError || matrixData.isError) return;
    const risk = cuoc?.event || String(entry.metadata?.risk ?? '');
    return (year: number) => onRisk({
      hazard_id: hazard.id,
      task: cuoc?.task ?? '',
      exposure_route: risk,
      notes: ['[' + entry.item_code + '] ' + entry.label, 'Propuestas por evaluar', proposal].join('\n'),
      catalog_link: { id: entry.id, proposal, revision: 0, expected_notes: null },
    }, year);
  }
  const events = useEventIndex(
    new URLSearchParams(window.location.search).get('year') ?? '',
    !onRisk || tab === 2,
  );
  const own: Blueprint[] = (matrixData.currentData?.hazards ?? [])
    .filter(
      (h) => h.code.startsWith('LOCAL-') && h.factor !== 'fenomenos_naturales',
    )
    .map((h) => {
      const lines = (h.description ?? '').split('\n');
      const risk = lines[0]?.startsWith('Riesgo: ')
        ? lines.shift()!.slice(8)
        : 'Por precisar';
      return {
        code: h.code,
        title: h.name,
        risk,
        steps: lines.join('\n'),
        threat: false,
        origin: 'Propio',
      };
    });
  const shared = [...own, ...library].filter(
    (x) =>
      (x.origin === 'Propio' || relevant(x, sector)) &&
      (!base || base === hazardCode(x)) &&
      normalize(
        [
          x.title,
          x.risk,
          x.sector,
          x.code,
          x.steps,
          x.sector
            ? sectorReferences(x.sector)
                .map((r) => r.label)
                .join(' ')
            : '',
        ].join(' '),
      ).includes(normalize(search.trim())),
  );
  const matches = shared
    .slice()
    .sort((a, b) =>
      sector ? Number(b.sector === sector) - Number(a.sector === sector) : 0,
    )
    .filter(
      (x) =>
        x.threat === (tab === 2) && (!mine || company.get(x.code)?.is_active),
    );
  async function save(x: Blueprint, active: boolean) {
    const old = company.get(x.code);
    const body = {
      item_code: 'PREV-' + x.code,
      label: [x.title, x.risk].filter(Boolean).join(' · '),
      is_active: active,
      metadata: {
        ...old?.metadata,
        version: 1,
        steps: x.steps,
        risk: x.risk,
        base: hazardCode(x),
      },
    };
    try {
      if (old) await update({ id: old.id, body }).unwrap();
      else await create({ code, body }).unwrap();
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[draftKey(x.code)];
        return next;
      });
      notify(
        x.title +
          (active
            ? ' · Guardado para la empresa'
            : ' · Retirado de la selección de la empresa'),
      );
    } catch {
      notify('No se pudo guardar la selección. Verifica permisos y conexión.');
    }
  }
  const rows = matches.slice(0, matrix ? matches.length : limit).map((x) => {
    const old = company.get(x.code);
    const saved =
      typeof old?.metadata?.steps === 'string' ? old.metadata.steps : x.steps;
    const steps = drafts[draftKey(x.code)] ?? saved;
    const active = old?.is_active;
    const item = { ...x, steps: steps.trim() };
    const dirty = steps !== saved;
    const tooLong = steps.length > (mode === 'threat' ? 500 : 1500);
    const sources = x.sector && !sector && (
      <details>
        <summary>Fuentes del sector</summary>
        {sectorReferences(x.sector).map((r) => (
          <p key={r.url}>
            <a target="_blank" rel="noreferrer" href={r.url}>
              {r.label} ↗
            </a>{' '}
            · {r.scope}
          </p>
        ))}
      </details>
    );
    const edit = (
      <details>
        <summary>
          {x.threat
            ? 'Preparación, respuesta y recuperación'
            : 'Medidas propuestas'}{' '}
          · Editar
        </summary>
        <textarea
          className="input"
          aria-label={'Medidas de ' + x.title}
          rows={7}
          maxLength={mode === 'threat' ? 500 : 1500}
          value={steps}
          onChange={(e) =>
            setDrafts({ ...drafts, [draftKey(x.code)]: e.target.value })
          }
        />
        <button
          type="button"
          onClick={() => setDrafts({ ...drafts, [draftKey(x.code)]: x.steps })}
        >
          Recuperar propuesta base
        </button>
      </details>
    );
    const hazard = matrixData.currentData?.hazards.find(
      (h) => h.code === hazardCode(x),
    );
    const counters =
      onRisk && hazard && !x.threat ? (
        <div>
          <small>Eventos del peligro base · {hazard.name}</small>
          <EventCounts id={'hazard:' + hazard.id} events={events} />
        </div>
      ) : null;
    const matched =
      onRisk && !x.threat && active
        ? matrixData.currentData?.hazards.find((h) => h.code === hazardCode(x))
        : undefined;
    const saveActions = (
      <>
        {!mode && active && old && !x.threat && <button type="button" disabled={dirty} onClick={() => setGuide(old.id)}>Conectar prevención</button>}
        {dirty && (
          <small className="prev-draft">
            {tooLong ? 'Supera el límite de caracteres' : 'Cambios sin guardar'}{' '}
            · {steps.length}/{mode === 'threat' ? 500 : 1500}
          </small>
        )}
        {manage && (
          <>
            <button
              type="button"
              className="prev-save"
              disabled={
                tooLong ||
                waiting ||
                !query.currentData ||
                query.isError ||
                !item.steps
              }
              onClick={() => void save(item, !active || steps !== saved)}
            >
              {!active
                ? 'Aplica a mi empresa'
                : steps !== saved
                  ? 'Guardar ajustes'
                  : 'Quitar de mi empresa'}
            </button>
            {onRisk &&
              active &&
              !x.threat &&
              context?.permissions.includes('sst.manage') && (
                <button
                  className="prev-save"
                  type="button"
                  disabled={dirty || waiting || !matched || query.isError}
                  onClick={() => {
                    if (!matched || !old) return;
                    onRisk({
                      hazard_id: matched.id,
                      task: '',
                      exposure_route: x.risk,
                      notes: [
                        '[' +
                          x.code +
                          '] ' +
                          x.risk +
                          ' · Propuestas por evaluar',
                        saved,
                      ].join('\n'),
                      catalog_link: {
                        id: old.id,
                        proposal: saved.trim(),
                        revision: 0,
                        expected_notes: null,
                      },
                    });
                  }}
                >
                  {dirty
                    ? 'Guarda antes de vincular'
                    : !matched
                      ? 'Consultando peligro…'
                      : 'Agregar a GTC 45'}
                </button>
              )}
            {dirty && (
              <button
                type="button"
                disabled={waiting}
                onClick={() =>
                  setDrafts({ ...drafts, [draftKey(x.code)]: saved })
                }
              >
                Deshacer cambios
              </button>
            )}
          </>
        )}
      </>
    );
    const actions = (
      <footer>
        {(!matrix || x.threat) && saveActions}
        {apply &&
          mode === 'control' &&
          item.steps
            .split('\n')
            .filter(Boolean)
            .map((line, index) => (
              <button
                type="button"
                key={index}
                disabled={waiting}
                title={line}
                onClick={() => notify(apply({ ...item, steps: line }))}
              >
                Cargar {index + 1} · {line.split(':')[0].slice(0, 20)}
              </button>
            ))}
        {apply && mode !== 'control' && (
          <button
            type="button"
            disabled={tooLong || !item.steps || waiting}
            onClick={() => notify(apply(item))}
          >
            {x.threat ? 'Cargar acciones' : 'Cargar en formulario'}
          </button>
        )}
      </footer>
    );
    if (matrix) {
      const cells = columns.map(() => [] as string[]);
      const other: string[] = [];
      for (const line of steps
        .split('\n')
        .map((v) => v.trimStart())
        .filter(Boolean)) {
        const separator = line.indexOf(':');
        const index =
          separator < 0
            ? -1
            : columns.findIndex(
                (label) =>
                  normalize(label) ===
                  normalize(line.slice(0, separator).trim()).replace(
                    /^administrativos$/,
                    'administrativo',
                  ),
              );
        if (index < 0) other.push(line);
        else cells[index].push(line.slice(separator + 1).replace(/^ /, ''));
      }
      function updateCell(index: number, value: string) {
        const next = cells.flatMap((group, i) =>
          (i === index ? (value ? value.split('\n') : []) : group).map(
            (line) => columns[i] + ': ' + line,
          ),
        );
        setDrafts({
          ...drafts,
          [draftKey(x.code)]: [...next, ...other].join('\n'),
        });
      }
      return (
        <tr key={x.code} data-active={!!active} data-dirty={dirty}>
          <th scope="row">
            <small>
              {x.origin === 'Propio' ? 'Propio de la empresa' : x.code}
            </small>
            {counters}
            <br />
            {tab === 1 ? x.risk : x.title}
            {active && <div>✓ Aplica</div>}
            {!x.threat && saveActions}
          </th>
          {!x.threat && <td>{tab === 1 ? x.title : x.risk}</td>}
          <td>
            {x.sector || 'General'}
            {sources}
          </td>
          {cells.map((lines, i) => (
            <td key={columns[i]}>
              {!x.threat && manage ? (
                <ControlCell
                  label={columns[i]}
                  code={x.code}
                  value={lines.join('\n')}
                  disabled={waiting}
                  change={(value) => updateCell(i, value)}
                />
              ) : lines.length ? (
                lines.join('\n')
              ) : (
                '—'
              )}
            </td>
          ))}
          <td>
            {other.length > 0 && <p>{other.join('\n')}</p>}
            {edit}
            {actions}
          </td>
        </tr>
      );
    }
    return (
      <article key={x.code} data-active={active || false}>
        <small>
          {x.origin === 'Propio' ? 'Propio de la empresa' : x.sector || x.code}{' '}
          {active ? ' · ✓ Aplica' : ''}
        </small>
        {counters}
        <h3>{tab === 1 ? x.risk : x.title}</h3>
        {!x.threat && (
          <p>{tab === 1 ? 'Peligro · ' + x.title : 'Riesgo · ' + x.risk}</p>
        )}
        {sources}
        {edit}
        {actions}
      </article>
    );
  });
  return (
    <section
      data-expanded={fullscreen.expanded}
      className={'prev-board' + (mode ? ' compact' : '')}
    >
      {guide !== null && <GuideEditor prepareAssessment={prepareAssessment} initial={guide} manage={!!manage} close={() => setGuide(null)} />}
      <header>
        <small>SG-SST · BIBLIOTECA MULTISECTORIAL</small>
        <h2>
          {tab === 2 ? 'Amenazas y respuesta' : 'Tablero maestro de prevención'}
        </h2>
        <p>
          Selecciona lo que aplica a la empresa. Adapta cada propuesta a la
          sede, el área y la tarea. Las fichas guardadas se reutilizan en nuevos
          formularios.
        </p>
      </header>
      <div className="prev-tools" role="group" aria-label="Vista del tablero">
        {!mode && tab !== 2 && <button type="button" onClick={() => setGuide('')}>Prevención por peligro</button>}
        <button
          type="button"
          aria-pressed={!matrix}
          onClick={() => setMatrix(false)}
        >
          Tarjetas
        </button>
        <button
          type="button"
          aria-pressed={matrix}
          onClick={() => setMatrix(true)}
        >
          Matriz
        </button>
        {(matrix || fullscreen.expanded) && fullscreen.button}
        {matrix && (
          <small>
            {manage && tab !== 2
              ? 'Edita los controles y guarda en la primera columna. '
              : ''}
            Desplaza la tabla para ver todas las columnas.
          </small>
        )}
      </div>
      <div className="prev-tools">
        {tabs.map(
          (label, i) =>
            (mode === 'plan' || mode === 'threat'
              ? i === 2
              : mode === 'matrix' || mode === 'control'
                ? i !== 2
                : true) && (
              <button
                key={label}
                type="button"
                aria-pressed={tab === i}
                onClick={() => {
                  change(i);
                  show(12);
                  notify('');
                }}
              >
                {label}
              </button>
            ),
        )}
        <select
          aria-label="Sector de actividad"
          value={sector}
          onChange={(e) => {
            pick(e.target.value);
            show(12);
          }}
        >
          <option value="">Todos los sectores</option>
          {Object.keys(sectors).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          aria-label="Buscar en tablero maestro"
          type="search"
          placeholder="Buscar tarea, peligro, daño…"
          value={search}
          onChange={(e) => {
            filter(e.target.value);
            show(12);
          }}
        />
        <button type="button" aria-pressed={mine} onClick={() => toggle(!mine)}>
          ✓ Mi empresa
        </button>
      </div>
      <small>
        Decreto 1072 de 2015 ·{' '}
        <a
          href="https://www1.funcionpublica.gov.co/documents/34645357/34703621/Decreto_1072_de_2015.pdf/ba60c71c-ebb0-d606-b91a-3d43037aecd4#page=105"
          target="_blank"
          rel="noreferrer"
        >
          2.2.4.6.15, 23 a 25 ↗
        </a>{' '}
        ·{' '}
        {tab === 2
          ? 'Valida vulnerabilidad, recursos y responsables por sede y turno.'
          : 'Evalúa eliminación, sustitución, ingeniería, medidas administrativas y EPP complementario, según pertinencia.'}{' '}
        Las propuestas requieren validación técnica y sectorial.
      </small>
      {refs.length > 0 && (
        <details key={sector} className="prev-sources">
          <summary>
            Fuentes y alcance · {sector} ({refs.length})
          </summary>
          <p>
            Referencias para revisar según actividad, instalación y población
            expuesta. Confirma vigencia y aplicabilidad antes de aprobar el
            plan.
          </p>
          <ul>
            {refs.map((r) => (
              <li key={r.url}>
                <a target="_blank" rel="noreferrer" href={r.url}>
                  {r.label} ↗
                </a>{' '}
                · {r.scope}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p role="status">
        {query.isError
          ? 'No se pudo cargar la selección de la empresa. Se muestra la base general.'
          : query.isFetching
            ? 'Actualizando selección…'
            : message ||
              matches.length + ' fichas · ' + (sector || 'Todos los sectores')}
      </p>
      {!matches.length && (
        <p>
          Sin coincidencias. Revisa el sector, la búsqueda o el filtro Mi
          empresa.
        </p>
      )}
      {matrix ? (
        <div
          className="prev-matrix"
          role="region"
          aria-label="Matriz de prevención"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">{tabs[tab]}</th>
                {tab !== 2 && (
                  <th scope="col">{tab === 1 ? 'Peligro' : 'Riesgo'}</th>
                )}
                <th scope="col">Sector</th>
                {columns.map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
                <th scope="col">Otras medidas y acciones</th>
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
      ) : (
        <div className="prev-grid">{rows}</div>
      )}
      {!matrix && limit < matches.length && (
        <button type="button" onClick={() => show(limit + 12)}>
          Ver más fichas
        </button>
      )}
    </section>
  );
}
