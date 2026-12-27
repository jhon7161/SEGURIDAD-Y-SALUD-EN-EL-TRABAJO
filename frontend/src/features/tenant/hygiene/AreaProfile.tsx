import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetAreasQuery,
  useGetPlantNeedsQuery,
  useGetPositionsQuery,
  useGetRiskMatrixQuery,
  useGetAllRiskControlsQuery,
  type HygieneArea,
} from '../../api/tenantApi';
import { MasterPicker } from '../sst/MasterBoard';
import { EventCounts, useEventIndex } from '../sst/EventCounts';
import { timeline } from '../sst/GtcEvaluation';
import { years, readYear } from '../sst/prevention';
import { RecordViews } from '../RecordViews';
import { AreaStaff } from './AreaStaff';
import { areaApi, type Task, type Profile, type AreaDraft } from './areaData';
import './areaProfile.css';
const tabs = [
  'General',
  'Personal y cargos',
  'Procesos y tareas',
  'Peligros y riesgos',
  'Recursos',
  'Emergencias',
  'Prevención',
  'Indicadores',
  'Historial',
];
type Props = {
  area: HygieneArea;
  manage: boolean;
  onRisk?: (draft: AreaDraft) => void;
  children: ReactNode;
};
export function AreaProfile(props: Props) {
  const [params, setParams] = useSearchParams();
  const year = readYear(params.toString());
  function setYear(value: number) {
    const next = new URLSearchParams(params);
    next.set('year', String(value));
    setParams(next, { replace: true });
  }
  return (
    <section className="area-profile">
      <div className="area-kpi">
        <strong>
          {props.area.site_name} · {props.area.name}
        </strong>
        <label>
          Vigencia{' '}
          <select
            className="input"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <small>
          Personal y datos generales actuales · Actividades por vigencia
        </small>
      </div>
      <Workspace
        key={props.area.id + year}
        year={year}
        setYear={setYear}
        {...props}
      />
    </section>
  );
}
function Workspace({
  area,
  year,
  setYear,
  manage,
  onRisk,
  children,
}: Props & { year: number; setYear: (year: number) => void }) {
  const context = useAppSelector((s) => s.auth.context);
  const has = (p: string) => !!context?.permissions.includes(p);
  const scope = { tenant: context?.tenant_id ?? '', areaId: area.id, year };
  const q = areaApi.useAreaProfileQuery(scope, {
    refetchOnMountOrArgChange: true,
  });
  const [save, saving] = areaApi.useSaveAreaProfileMutation();
  const [tab, choose] = useState(0);
  const [edit, setEdit] = useState<Task>();
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [pick, setPick] = useState<{ task: Task; position: string }>();
  const [message, notify] = useState('');
  const org = useGetAreasQuery(undefined, { skip: !has('area.read') });
  const needs = useGetPlantNeedsQuery(undefined, { skip: !has('area.read') });
  const positions = useGetPositionsQuery(undefined, {
    skip: !has('position.read'),
  });
  const matrix = useGetRiskMatrixQuery({ area_id: area.id });
  const controls = useGetAllRiskControlsQuery(undefined, { skip: tab !== 6 });
  const events = useEventIndex(String(year), tab !== 7);
  const current = q.currentData?.history[0];
  const data: Profile = current?.data ?? {
    tasks: [],
    resources: '',
    threats: [],
  };
  const editable =
    manage &&
    q.currentData?.editable &&
    !q.isError &&
    !saving.isLoading &&
    !q.isFetching;
  const staffing = (needs.currentData?.items ?? []).filter(
    (n) => n.area_id === area.id && n.status !== 'inactive',
  );
  const details = org.currentData?.items.find((a) => a.id === area.id);
  const names = new Map(
    (current?.data.positions ?? []).map((p) => [p.id, p.name]),
  );
  for (const n of staffing) names.set(n.position_id, n.position_name);
  for (const p of positions.currentData?.items ?? []) names.set(p.id, p.name);
  const rows = (matrix.currentData?.assessments ?? []).filter(
    (r) =>
      r.area_id === area.id &&
      (r.evaluation_date.startsWith(String(year)) ||
        timeline(r).some((x) => x.year === year)),
  );
  const ids = new Set(rows.map((r) => r.id));
  const measures =
    controls.currentData?.items.filter((c) => ids.has(c.risk_assessment_id)) ??
    [];
  async function persist(next: Profile) {
    if (!editable) return;
    notify('');
    try {
      const result = await save({
        scope,
        body: { ...next, revision: current?.revision ?? 0 },
      }).unwrap();
      setEdit(undefined);
      setPick(undefined);
      setOnlyGaps(false);
      notify(
        'Ficha guardada · ' +
          year +
          ' · Versión ' +
          result.history[0]?.revision,
      );
    } catch (e) {
      notify(
        queryErrorMessage(
          e,
          'No se pudo actualizar la ficha. Revisa la vigencia y los datos.',
        ),
      );
    }
  }
  function start(t: Task, position: string) {
    setPick({ task: t, position });
    choose(3);
    notify('');
  }
  const activeYear = q.currentData?.activeYear;
  const links = new Map<string, number>();
  for (const r of rows) {
    if (r.status === 'cerrado') continue;
    const { area_task_id, area_profile_id } = r as typeof r & {
      area_task_id?: string;
      area_profile_id?: string;
    };
    const snapshot = q.currentData?.history
      .find((v) => v.id === area_profile_id)
      ?.data.tasks.find((t) => t.id === area_task_id);
    const task = data.tasks.find((t) => t.id === area_task_id);
    if (
      !snapshot ||
      !task ||
      !r.position_id ||
      task.activity !== snapshot.activity ||
      task.process !== snapshot.process ||
      task.routine !== snapshot.routine ||
      task.task !== snapshot.task
    )
      continue;
    const key = task.id + '/' + r.position_id;
    links.set(key, (links.get(key) ?? 0) + 1);
  }
  const pairs = data.tasks.flatMap((t) =>
    t.positions.map((p) => t.id + '/' + p),
  );
  const unlinked = pairs.filter((key) => !links.has(key)).length;
  const prior = q.currentData?.previous;
  return (
    <>
      <nav className="area-nav" aria-label="Ficha del área">
        {tabs.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-pressed={tab === i}
            className={
              'button button--small ' +
              (tab === i ? 'button--primary' : 'button--ghost')
            }
            onClick={() => {
              choose(i);
              notify('');
              setPick(undefined);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {message && <p role="status">{message}</p>}
      {q.isError ? (
        <p role="alert">
          Ficha anual no disponible.{' '}
          <button type="button" onClick={() => q.refetch()}>
            Reintentar
          </button>
        </p>
      ) : q.isLoading ? (
        <p>Cargando vigencia…</p>
      ) : !q.currentData?.editable ? (
        <div className="area-kpi" role="status">
          <strong>
            {q.currentData?.cycleStatus === 'closed'
              ? 'Vigencia cerrada'
              : q.currentData?.cycleStatus === null
                ? 'Vigencia sin crear'
                : 'Vigencia no editable'}{' '}
            · {year}
          </strong>
          <span>Ficha anual de solo consulta</span>
          {activeYear && years.includes(activeYear) ? (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => setYear(activeYear)}
            >
              Ir a la vigencia activa · {activeYear}
            </button>
          ) : (
            <Link to={'/app/sst?seccion=ciclo&year=' + year}>
              Consultar ciclo anual
            </Link>
          )}
        </div>
      ) : null}
      {tab === 0 && (
        <>
          <p>
            Responsable del área ·{' '}
            {details?.manager_name ?? 'Sin información disponible'}
          </p>
          <div className="area-stats">
            {[
              [2, 'Tareas', q.currentData ? data.tasks.length : '—'],
              [
                2,
                'Tareas por cargo sin vínculo GTC 45',
                q.currentData && matrix.currentData && !matrix.isError
                  ? unlinked
                  : '—',
              ],
              [
                3,
                'Valoraciones',
                matrix.currentData && !matrix.isError ? rows.length : '—',
              ],
              [5, 'Amenazas', q.currentData ? data.threats.length : '—'],
            ].map(([i, name, n]) => (
              <button
                type="button"
                key={name}
                onClick={() => {
                  setOnlyGaps(i === 2 && name !== 'Tareas');
                  choose(Number(i));
                }}
              >
                <strong>{n}</strong>
                {name}
              </button>
            ))}
          </div>
          {prior && editable && !current && (
            <button
              className="button button--ghost"
              type="button"
              onClick={() => persist(prior.data)}
            >
              Copiar tareas, recursos y amenazas de {prior.year} a {year}
            </button>
          )}
          {children}
        </>
      )}
      {tab === 1 &&
        (!has('area.read') ? (
          <p>Necesitas permiso de lectura de áreas para consultar la planta.</p>
        ) : needs.isError ? (
          <p role="alert">Planta no disponible.</p>
        ) : needs.isLoading ? (
          <p>Consultando Talento Humano…</p>
        ) : (
          <AreaStaff
            area={area}
            needs={staffing}
            canCreate={
              has('recruitment.create') &&
              has('recruitment.read') &&
              !context?.read_only
            }
          />
        ))}
      {tab === 2 && (
        <>
          {editable && (
            <button
              className="button button--primary"
              type="button"
              disabled={!!edit}
              onClick={() =>
                setEdit({
                  id: crypto.randomUUID(),
                  process: '',
                  activity: '',
                  task: '',
                  positions: [],
                  routine: true,
                })
              }
            >
              + Nueva tarea
            </button>
          )}
          {edit && (
            <form
              className="area-editor"
              onSubmit={(e) => {
                e.preventDefault();
                if (!edit.positions.length) {
                  notify('Selecciona al menos un cargo.');
                  return;
                }
                const updated = {
                  ...edit,
                  process: edit.process.trim(),
                  activity: edit.activity.trim(),
                  task: edit.task.trim(),
                };
                if (
                  data.tasks.some(
                    (t) =>
                      t.id !== edit.id &&
                      t.process.toLowerCase() ===
                        updated.process.toLowerCase() &&
                      t.activity.toLowerCase() ===
                        updated.activity.toLowerCase() &&
                      t.task.toLowerCase() === updated.task.toLowerCase() &&
                      t.routine === updated.routine &&
                      t.positions.some((p) => updated.positions.includes(p)),
                  )
                ) {
                  notify(
                    'Esta tarea ya está asociada a uno de los cargos. Edita la existente.',
                  );
                  return;
                }
                void persist({
                  ...data,
                  tasks: [
                    ...data.tasks.filter((t) => t.id !== edit.id),
                    updated,
                  ],
                });
              }}
            >
              {(['process', 'activity', 'task'] as const).map((k, i) => (
                <label key={k}>
                  {['Proceso', 'Actividad', 'Tarea'][i]}
                  <input
                    className="input"
                    required
                    minLength={2}
                    maxLength={250}
                    list={'area-' + k}
                    value={edit[k]}
                    onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                  />
                  <datalist id={'area-' + k}>
                    {Array.from(new Set(data.tasks.map((t) => t[k]))).map(
                      (v) => (
                        <option key={v}>{v}</option>
                      ),
                    )}
                  </datalist>
                </label>
              ))}
              <label>
                Frecuencia
                <select
                  className="input"
                  value={String(edit.routine)}
                  onChange={(e) =>
                    setEdit({ ...edit, routine: e.target.value === 'true' })
                  }
                >
                  <option value="true">Rutinaria</option>
                  <option value="false">No rutinaria</option>
                </select>
              </label>
              <fieldset className="area-wide">
                <legend>Cargos que ejecutan la tarea</legend>
                <div className="area-positions">
                  {!names.size && (
                    <p>
                      Consulta los cargos disponibles en Talento Humano y
                      verifica los permisos.
                    </p>
                  )}
                  {[...names].map(([id, name]) => (
                    <label key={id}>
                      <input
                        type="checkbox"
                        checked={edit.positions.includes(id)}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            positions: e.target.checked
                              ? [...edit.positions, id]
                              : edit.positions.filter((x) => x !== id),
                          })
                        }
                      />
                      {name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button className="button button--primary" disabled={!editable}>
                Guardar tarea
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setEdit(undefined)}
              >
                Cancelar
              </button>
            </form>
          )}
          {!data.tasks.length && <p>Sin tareas guardadas en {year}.</p>}
          {!!pairs.length && matrix.currentData && !matrix.isError && (
            <label>
              <input
                type="checkbox"
                checked={onlyGaps}
                onChange={(e) => setOnlyGaps(e.target.checked)}
              />{' '}
              Mostrar solo tareas y cargos sin vínculo GTC 45 ({unlinked})
            </label>
          )}
          {onlyGaps && !unlinked && (
            <p>Todas las tareas por cargo tienen una valoración vinculada.</p>
          )}
          <RecordViews
            title="Actividades por cargo"
            columns={[
              'Proceso',
              'Actividad',
              'Tarea',
              'Frecuencia',
              'Cargos y valoración',
              'Acciones',
            ]}
            grid="area-cards"
          >
            {(table) =>
              data.tasks.map((t) => {
                const visible = t.positions.filter(
                  (id) => !onlyGaps || !links.has(t.id + '/' + id),
                );
                if (!visible.length) return null;
                const roles = visible.map((id) => (
                  <p key={id}>
                    {names.get(id) ?? 'Cargo histórico'}{' '}
                    {matrix.currentData && !matrix.isError && (
                      <small>
                        {links.has(t.id + '/' + id)
                          ? links.get(t.id + '/' + id) + ' en GTC 45'
                          : 'Sin vínculo con GTC 45'}
                      </small>
                    )}{' '}
                    {editable && onRisk && area.site_id && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => start(t, id)}
                      >
                        Valorar en GTC 45
                      </button>
                    )}
                  </p>
                ));
                const actions = editable && (
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    disabled={!!edit}
                    onClick={() => setEdit(t)}
                  >
                    Editar
                  </button>
                );
                const freq = t.routine ? 'Rutinaria' : 'No rutinaria';
                return table ? (
                  <tr key={t.id}>
                    <td>{t.process}</td>
                    <td>{t.activity}</td>
                    <td>{t.task}</td>
                    <td>{freq}</td>
                    <td>{roles}</td>
                    <td>{actions}</td>
                  </tr>
                ) : (
                  <article key={t.id}>
                    <small>
                      {t.process} · {freq}
                    </small>
                    <h3>{t.activity}</h3>
                    <p>{t.task}</p>
                    {roles}
                    {actions}
                  </article>
                );
              })
            }
          </RecordViews>
        </>
      )}
      {tab === 3 && (
        <>
          {pick && current && onRisk && editable ? (
            <>
              <strong>
                {names.get(pick.position)} · {pick.task.activity} ·{' '}
                {pick.task.task}
              </strong>
              <p>
                Selecciona un peligro aplicado a tu empresa. Completa la
                valoración en la matriz para guardar el vínculo.
              </p>
              <MasterPicker
                mode="matrix"
                onRisk={(item) =>
                  onRisk({
                    ...item,
                    site_id: area.site_id!,
                    area_id: area.id,
                    position_id: pick.position,
                    process: pick.task.process,
                    task: pick.task.task,
                    activity: pick.task.activity,
                    evaluation_date:
                      year === readYear('')
                        ? new Intl.DateTimeFormat('sv-SE', {
                            timeZone: 'America/Bogota',
                          }).format(new Date())
                        : '',
                    area_link: { profile: current.id, task: pick.task.id },
                    profileYear: year,
                  })
                }
              />
            </>
          ) : (
            <button
              className="button button--ghost"
              type="button"
              onClick={() => choose(2)}
            >
              Seleccionar tarea y cargo
            </button>
          )}
          <Link
            to={
              '/app/sst/riesgos?seccion=gtc45&year=' + year + '&area=' + area.id
            }
          >
            Ver matriz del área
          </Link>
        </>
      )}
      {[3, 6, 7].includes(tab) &&
        (matrix.isError ? (
          <p role="alert">No se pudo consultar la matriz.</p>
        ) : matrix.isLoading ? (
          <p>Cargando riesgos…</p>
        ) : !rows.length ? (
          <p>Sin valoraciones del área en esta vigencia.</p>
        ) : tab === 6 ? (
          <>
            {controls.isError ? (
              <p role="alert">Controles no disponibles.</p>
            ) : (
              <RecordViews
                title="Controles del área"
                grid="area-cards"
                columns={[
                  'Peligro',
                  'Cargo y tarea',
                  'Tipo',
                  'Control',
                  'Responsable',
                  'Estado',
                  'Vencimiento',
                ]}
              >
                {(table) =>
                  measures.map((c) =>
                    table ? (
                      <tr key={c.id}>
                        <th scope="row">{c.hazard_name}</th>
                        <td>
                          {c.position_name} · {c.task}
                        </td>
                        <td>{c.control_type}</td>
                        <td>{c.description}</td>
                        <td>{c.responsible || 'Por asignar'}</td>
                        <td>{c.status}</td>
                        <td>{c.due_date || 'Sin fecha'}</td>
                      </tr>
                    ) : (
                      <article key={c.id}>
                        <strong>
                          {c.hazard_name} · {c.control_type}
                        </strong>
                        <p>
                          {c.position_name} · {c.task}
                        </p>
                        <p>{c.description}</p>
                        <p>
                          {c.responsible || 'Por asignar'} · {c.status} ·{' '}
                          {c.due_date || 'Sin fecha'}
                        </p>
                      </article>
                    ),
                  )
                }
              </RecordViews>
            )}
            {!controls.isFetching && !controls.isError && !measures.length && (
              <p>Sin controles registrados.</p>
            )}
            <Link
              to={
                '/app/sst/riesgos?seccion=intervencion&area=' +
                area.id +
                '&year=' +
                year
              }
            >
              Gestionar controles
            </Link>
          </>
        ) : (
          <RecordViews
            key={tab}
            title={tab === 7 ? 'Eventos por valoración' : 'Riesgos del área'}
            columns={[
              'Peligro',
              'Cargo',
              'Actividad y tarea',
              'Ficha de origen',
              'Valoración GTC 45',
              ...(tab === 7 ? ['Eventos vinculados'] : []),
            ]}
            grid="area-cards"
          >
            {(table) =>
              rows.map((r) => {
                const result = timeline(r).find((x) => x.year === year);
                const linked = r as typeof r & {
                  area_task_id?: string;
                  area_profile_id?: string;
                };
                const source = q.currentData?.history.find(
                  (v) => v.id === linked.area_profile_id,
                );
                const task = source?.data.tasks.find(
                  (t) => t.id === linked.area_task_id,
                );
                const origin = source
                  ? 'Ficha v' +
                    source.revision +
                    (task
                      ? task.routine
                        ? ' · Rutinaria'
                        : ' · No rutinaria'
                      : '')
                  : linked.area_profile_id
                    ? 'Otra vigencia'
                    : 'Sin ficha vinculada';
                const work = [task?.activity, r.task]
                  .filter(Boolean)
                  .join(' · ');
                const score = result
                  ? 'NR ' + (result.nr ?? '—') + ' · Nivel ' + result.level
                  : 'Pendiente de valoración detallada';
                const counts =
                  tab === 7 ? (
                    <EventCounts id={'risk:' + r.id} events={events} />
                  ) : null;
                return table ? (
                  <tr key={r.id}>
                    <th scope="row">{r.hazard_name}</th>
                    <td>{r.position_name ?? 'Sin cargo'}</td>
                    <td>{work}</td>
                    <td>{origin}</td>
                    <td>{score}</td>
                    {tab === 7 && <td>{counts}</td>}
                  </tr>
                ) : (
                  <article key={r.id}>
                    <strong>
                      {r.hazard_name} · {r.position_name ?? 'Sin cargo'}
                    </strong>
                    <p>{work}</p>
                    <small>{origin}</small>
                    <p>{score}</p>
                    {counts}
                  </article>
                );
              })
            }
          </RecordViews>
        ))}
      {tab === 4 && (
        <form
          className="area-editor"
          key={current?.id ?? 'empty'}
          onSubmit={(e) => {
            e.preventDefault();
            void persist({
              ...data,
              resources: String(new FormData(e.currentTarget).get('resources')),
            });
          }}
        >
          <label className="area-wide">
            Equipos, herramientas, maquinaria y sustancias
            <textarea
              className="input"
              name="resources"
              rows={6}
              maxLength={3000}
              readOnly={!editable}
              defaultValue={data.resources}
            />
          </label>
          {editable && (
            <button className="button button--primary">Guardar recursos</button>
          )}
        </form>
      )}
      {tab === 5 && (
        <>
          {editable && (
            <MasterPicker
              mode="plan"
              apply={(item) => {
                if (data.threats.some((t) => t.code === item.code))
                  return 'La amenaza ya está registrada.';
                void persist({
                  ...data,
                  threats: [
                    ...data.threats,
                    { code: item.code, title: item.title, steps: item.steps },
                  ],
                });
                return 'Consulta el resultado en la ficha del área.';
              }}
            />
          )}
          {data.threats.map((t) => (
            <form
              key={t.code}
              onSubmit={(e) => {
                e.preventDefault();
                const steps = String(
                  new FormData(e.currentTarget).get('steps'),
                );
                void persist({
                  ...data,
                  threats: data.threats.map((x) =>
                    x.code === t.code ? { ...t, steps } : x,
                  ),
                });
              }}
            >
              <label>
                {t.title}
                <textarea
                  className="input"
                  name="steps"
                  required
                  rows={5}
                  maxLength={2000}
                  defaultValue={t.steps}
                  readOnly={!editable}
                />
              </label>
              {editable && (
                <button className="button button--ghost">
                  Guardar medidas
                </button>
              )}
            </form>
          ))}
          <Link to={'/app/sst/emergencias?year=' + year}>
            Consultar plan de emergencias
          </Link>
        </>
      )}
      {tab === 8 && (
        <>
          {!current && <p>Sin versiones guardadas.</p>}
          <RecordViews
            title="Versiones de la ficha"
            columns={[
              'Versión',
              'Fecha en Colombia',
              'Tareas',
              'Amenazas',
              'Detalle guardado',
            ]}
            grid="area-cards"
          >
            {(table) =>
              q.currentData?.history.map((v) => {
                const detail = (
                  <details key={v.id}>
                    <summary>
                      Versión {v.revision} ·{' '}
                      {new Date(v.recorded_at).toLocaleString('es-CO', {
                        timeZone: 'America/Bogota',
                      })}
                    </summary>
                    {v.data.general && (
                      <p>
                        {v.data.general.process_description} ·{' '}
                        {v.data.general.work_schedule} · Expuestos{' '}
                        {v.data.general.worker_count ?? '—'} ·{' '}
                        {v.data.general.hazards}
                      </p>
                    )}
                    {v.data.tasks.map((t) => (
                      <p key={t.id}>
                        {t.process} · {t.activity} · {t.task} ·{' '}
                        {t.routine ? 'Rutinaria' : 'No rutinaria'} ·{' '}
                        {t.positions
                          .map(
                            (id) =>
                              v.data.positions.find((p) => p.id === id)?.name,
                          )
                          .join(', ')}
                      </p>
                    ))}
                    <p>{v.data.resources}</p>
                    {v.data.threats.map((t) => (
                      <p key={t.code}>
                        {t.title} · {t.steps}
                      </p>
                    ))}
                  </details>
                );
                return table ? (
                  <tr key={v.id}>
                    <th scope="row">v{v.revision}</th>
                    <td>
                      {new Date(v.recorded_at).toLocaleString('es-CO', {
                        timeZone: 'America/Bogota',
                      })}
                    </td>
                    <td>{v.data.tasks.length}</td>
                    <td>{v.data.threats.length}</td>
                    <td>{detail}</td>
                  </tr>
                ) : (
                  <article key={v.id}>
                    {detail}
                    <small>
                      {v.data.tasks.length} tareas · {v.data.threats.length}{' '}
                      amenazas
                    </small>
                  </article>
                );
              })
            }
          </RecordViews>
        </>
      )}
    </>
  );
}
