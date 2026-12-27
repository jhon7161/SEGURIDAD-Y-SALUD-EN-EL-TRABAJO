import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { queryErrorMessage } from '../../../lib/api';
import { tenantApi } from '../../api/tenantApi';
import { RecordViews } from '../RecordViews';
import {
  EmployeeSearchPicker,
  type EmployeeOption,
} from '../sst/EmployeeSearchPicker';
import { readYear, years } from '../sst/prevention';
import type { Task } from './areaData';
import './areaProfile.css';
type Scope = { tenant: string; employeeId: string; year: number };
type Source = {
  id: string;
  site: string;
  area: string;
  position: string;
  hazard: string;
  factor: string;
  activity: string | null;
  task: string;
  task_id: string | null;
  routine: boolean | null;
  process: string | null;
  exposure_route: string | null;
  existing_controls: string | null;
  level: string | null;
  nr: string | null;
  controls: { type: string; description: string; status: string }[];
};
const labels = {
  pending: 'Por validar',
  confirmed: 'Exposición confirmada',
  excluded: 'No aplica',
  changed: 'Reevaluar',
  outdated: 'Revisar tarea en el área',
};
type Candidate = {
  source: Source;
  version: string;
  revision: number;
  match: boolean;
  status: keyof typeof labels;
};
type Decision = {
  assessment: string;
  revision: number;
  version: string;
  decision: 'confirmed' | 'excluded';
  frequency?: string;
  minutes?: number;
  rationale: string;
};
type Review = Omit<Decision, 'assessment' | 'version'> & {
  source: Source;
  assessment_id: string;
  recorded_at: string;
};
type Profile = {
  cycle: string | null;
  activeYear?: number;
  editable: boolean;
  employee: {
    site: string;
    area: string | null;
    position: string | null;
    area_id: string;
    position_id: string;
    employment_status: string;
    eligible: boolean;
  };
  tasks: Task[];
  candidates: Candidate[];
  history: Review[];
};
const url = (s: Scope) =>
  '/v1/tenant/sst/exposure/' + s.employeeId + '/' + s.year;
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    workerExposure: b.query<Profile, Scope>({
      query: url,
      keepUnusedDataFor: 0,
      providesTags: ['RiskMatrix', 'HygieneAreas', 'Employees'],
    }),
    reviewExposure: b.mutation<
      { revision: number },
      { scope: Scope; body: Decision }
    >({
      query: ({ scope, body }) => ({ url: url(scope), method: 'POST', body }),
      invalidatesTags: ['RiskMatrix'],
    }),
  }),
});
export function EmployeeExposure({ employeeId }: { employeeId?: string }) {
  const context = useAppSelector((s) => s.auth.context);
  const [worker, select] = useState<EmployeeOption | null>(null);
  const [params, setParams] = useSearchParams();
  const year = readYear(params.toString());
  const employee = employeeId ?? worker?.id;
  if (
    !context?.tenant_id ||
    !context.permissions.includes('employee.read') ||
    !context.permissions.includes('sst.read')
  )
    return null;
  function changeYear(value: number) {
    const next = new URLSearchParams(params);
    next.set('year', String(value));
    setParams(next, { replace: true });
  }
  return (
    <section className="panel panel--module area-profile exposure-panel">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Trabajador</span>
          <h2>Perfil de exposición</h2>
        </div>
        <label>
          Vigencia
          <select
            className="input"
            value={year}
            onChange={(e) => changeYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
      </div>
      {!employeeId && (
        <EmployeeSearchPicker
          selected={worker}
          onSelect={select}
          includeOnLeave
        />
      )}
      {employee ? (
        <ExposureBody
          key={[context.tenant_id, employee, year].join(':')}
          scope={{ tenant: context.tenant_id, employeeId: employee, year }}
          changeYear={changeYear}
          manage={
            context.permissions.includes('sst.manage') && !context.read_only
          }
        />
      ) : (
        <p>
          Busca un colaborador para consultar sus tareas y revisar las posibles
          exposiciones de su puesto.
        </p>
      )}
    </section>
  );
}
function ExposureBody({
  scope,
  manage,
  changeYear,
}: {
  scope: Scope;
  manage: boolean;
  changeYear: (year: number) => void;
}) {
  const query = api.useWorkerExposureQuery(scope, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const [save, saving] = api.useReviewExposureMutation();
  const [filter, choose] = useState('all');
  const [target, setTarget] = useState<Candidate>();
  const [confirmed, confirm] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, notify] = useState('');
  const [error, fail] = useState('');
  const data = query.currentData;
  if (query.isError)
    return (
      <p role="alert">
        No se pudo consultar este perfil. Verifica el acceso a la sede.{' '}
        <button
          className="button button--ghost"
          type="button"
          onClick={() => query.refetch()}
        >
          Reintentar
        </button>
      </p>
    );
  if (!data) return <p role="status">Consultando tareas y valoraciones…</p>;
  const { employee, candidates, history, tasks, cycle } = data;
  const unlinked = tasks.filter(
    (t) => !candidates.some((c) => c.match && c.source.task_id === t.id),
  );
  const groups = [
    ['all', 'Posibles exposiciones'],
    ['pending', 'Por revisar'],
    ['confirmed', 'Confirmadas'],
    ['excluded', 'No aplican'],
  ];
  const visible = (key: string) =>
    candidates.filter(
      (c) =>
        key === 'all' ||
        (key === 'pending'
          ? !['confirmed', 'excluded'].includes(c.status)
          : c.status === key),
    );
  const link =
    '/app/sst/riesgos?seccion=gtc45&year=' +
    scope.year +
    '&area=' +
    employee.area_id +
    '&cargo=' +
    employee.position_id;
  function open(item: Candidate) {
    setTarget(item);
    confirm(false);
    fail('');
    notify('');
    dialog.current?.showModal();
  }
  return (
    <>
      <div className="area-kpi">
        <strong>Puesto actual</strong>
        {employee.site} · {employee.area || 'Sin área'} ·{' '}
        {employee.position || 'Sin cargo'}
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          Actualizar
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {!data.editable ? (
        <div className="area-kpi">
          {!cycle
            ? 'Vigencia sin crear.'
            : cycle === 'closed'
              ? 'Vigencia cerrada.'
              : !employee.eligible
                ? 'La vigencia es anterior al ingreso.'
                : employee.employment_status !== 'active'
                  ? 'Vinculación inactiva.'
                  : 'Revisa el área y el cargo en Talento Humano.'}{' '}
          Solo consulta del historial.
          {(!employee.area || !employee.position) && (
            <Link to={'/app/colaboradores?colaborador=' + scope.employeeId}>
              Consultar asignación en Talento Humano
            </Link>
          )}
          {data.activeYear && years.includes(data.activeYear) && (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => changeYear(data.activeYear!)}
            >
              Ir a la vigencia activa · {data.activeYear}
            </button>
          )}
        </div>
      ) : (
        <>
          <p>
            Las coincidencias de sede, área y cargo requieren validación de SST.
            El NR corresponde a la tarea evaluada en la matriz.
          </p>
          <div className="area-stats">
            {groups.map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={filter === key}
                onClick={() => choose(key)}
              >
                <strong>{visible(key).length}</strong>
                {label}
              </button>
            ))}
          </div>
          <div className="row-actions">
            <Link to={link}>Matriz del puesto</Link>
            <Link
              to={
                '/app/sst/riesgos?seccion=areas&year=' +
                scope.year +
                '&ficha=' +
                employee.area_id
              }
            >
              Ficha del área
            </Link>
          </div>
          {!tasks.length ? (
            <p>
              Abre la ficha del área y asigna al cargo sus actividades en
              «Procesos y tareas».
            </p>
          ) : (
            !!unlinked.length && (
              <details>
                <summary>
                  Tareas sin valoración vinculada · {unlinked.length}
                </summary>
                {unlinked.map((t) => (
                  <p key={t.id}>
                    {t.process} · {t.activity} · {t.task}
                  </p>
                ))}
              </details>
            )
          )}
          {!candidates.length ? (
            <p role="status">
              No hay valoraciones activas en {scope.year} que coincidan con la
              sede, el área y el cargo. En la ficha del área, selecciona una
              tarea y pulsa «Valorar en GTC 45».
            </p>
          ) : !visible(filter).length ? (
            <p>Sin registros para esta selección.</p>
          ) : (
            <RecordViews
              title="Exposición por tarea"
              columns={[
                'Peligro',
                'Proceso y actividad',
                'Tarea',
                'Evento o vía',
                'GTC 45',
                'Controles',
                'Validación SST',
              ]}
              grid="area-cards"
            >
              {(table) =>
                visible(filter).map((c) => {
                  const s = c.source;
                  const work =
                    [s.process, s.activity].filter(Boolean).join(' · ') ||
                    'Sin actividad registrada';
                  const task =
                    s.task +
                    (s.task_id
                      ? s.routine
                        ? ' · Rutinaria'
                        : ' · No rutinaria'
                      : ' · Sin vínculo a ficha');
                  const score = s.level
                    ? 'NR ' + (s.nr ?? '—') + ' · Nivel ' + s.level
                    : 'Pendiente de valorar';
                  const controls = (
                    <details>
                      <summary>Controles · {s.controls.length}</summary>
                      {s.existing_controls && (
                        <p>Existentes · {s.existing_controls}</p>
                      )}
                      {s.controls.map((v, i) => (
                        <p key={i}>
                          {v.type} · {v.description} · {v.status}
                        </p>
                      ))}
                      {!s.controls.length && !s.existing_controls && (
                        <p>Sin controles registrados.</p>
                      )}
                    </details>
                  );
                  const decision = (
                    <div>
                      <strong>{labels[c.status]}</strong>
                      {manage && c.match && (
                        <div>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            disabled={query.isFetching}
                            onClick={() => open(c)}
                          >
                            {c.revision
                              ? 'Revisar decisión'
                              : 'Validar exposición'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                  return table ? (
                    <tr key={s.id}>
                      <th scope="row">{s.hazard}</th>
                      <td>{work}</td>
                      <td>{task}</td>
                      <td>{s.exposure_route || '—'}</td>
                      <td>{score}</td>
                      <td>{controls}</td>
                      <td>{decision}</td>
                    </tr>
                  ) : (
                    <article key={s.id}>
                      <small>{work}</small>
                      <h3>{s.hazard}</h3>
                      <p>{task}</p>
                      <p>{s.exposure_route || '—'}</p>
                      <p>{score}</p>
                      {controls}
                      {decision}
                    </article>
                  );
                })
              }
            </RecordViews>
          )}
        </>
      )}
      {history.length > 0 ? (
        <RecordViews
          title={'Historial de decisiones · ' + scope.year}
          columns={[
            'Fecha y versión',
            'Puesto al registrar',
            'Peligro y tarea',
            'Decisión',
            'Justificación',
          ]}
          grid="area-cards"
        >
          {(table) =>
            history.map((h) => {
              const s = h.source,
                key = h.assessment_id + '-' + h.revision;
              const at =
                new Date(h.recorded_at).toLocaleString('es-CO', {
                  timeZone: 'America/Bogota',
                }) +
                ' · v' +
                h.revision;
              const job = [s.site, s.area, s.position].join(' · ');
              const result =
                labels[h.decision] +
                (h.minutes
                  ? ' · ' + h.frequency + ' · ' + h.minutes + ' min/jornada'
                  : '');
              const description = [
                s.hazard,
                s.activity,
                s.task,
                s.level ? 'NR ' + (s.nr ?? '—') + ' · Nivel ' + s.level : null,
              ]
                .filter(Boolean)
                .join(' · ');
              return table ? (
                <tr key={key}>
                  <th scope="row">{at}</th>
                  <td>{job}</td>
                  <td>{description}</td>
                  <td>{result}</td>
                  <td>{h.rationale}</td>
                </tr>
              ) : (
                <article key={key}>
                  <small>{at}</small>
                  <p>{job}</p>
                  <strong>{description}</strong>
                  <p>{result}</p>
                  <p>{h.rationale}</p>
                </article>
              );
            })
          }
        </RecordViews>
      ) : (
        <p>Sin decisiones registradas en {scope.year}.</p>
      )}
      <dialog
        ref={dialog}
        className="exposure-dialog"
        aria-label="Validación de exposición"
        onClose={() => setTarget(undefined)}
        onCancel={(e) => {
          if (saving.isLoading) e.preventDefault();
        }}
      >
        {target && (
          <form
            className="area-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const body: Decision = {
                assessment: target.source.id,
                version: target.version,
                revision: target.revision,
                rationale: String(fields.get('reason')).trim(),
                decision: confirmed ? 'confirmed' : 'excluded',
                ...(confirmed
                  ? {
                      frequency: String(fields.get('frequency')),
                      minutes: Number(fields.get('minutes')),
                    }
                  : {}),
              };
              try {
                await save({ scope, body }).unwrap();
                dialog.current?.close();
                choose('all');
                notify(
                  'Decisión registrada en el historial de ' + scope.year + '.',
                );
              } catch (err) {
                fail(
                  queryErrorMessage(
                    err,
                    'No se pudo registrar la decisión. Actualiza y revisa el perfil.',
                  ),
                );
              }
            }}
          >
            <h3 className="area-wide">
              {target.source.hazard} · {target.source.task}
            </h3>
            <label>
              Decisión SST
              <select
                name="decision"
                required
                className="input"
                defaultValue=""
                onChange={(e) => confirm(e.target.value === 'confirmed')}
              >
                <option disabled value="">
                  Selecciona
                </option>
                <option value="confirmed">Confirmar exposición</option>
                <option value="excluded">No aplica al trabajador</option>
              </select>
            </label>
            {confirmed && (
              <>
                <label>
                  Frecuencia
                  <select
                    required
                    name="frequency"
                    className="input"
                    defaultValue=""
                  >
                    <option disabled value="">
                      Selecciona
                    </option>
                    <option value="continua">Continua</option>
                    <option value="frecuente">Frecuente</option>
                    <option value="ocasional">Ocasional</option>
                    <option value="esporadica">Esporádica</option>
                  </select>
                </label>
                <label>
                  Minutos de exposición por jornada
                  <input
                    className="input"
                    type="number"
                    name="minutes"
                    required
                    min={1}
                    max={1440}
                  />
                </label>
              </>
            )}
            <label className="area-wide">
              Justificación operativa
              <textarea
                name="reason"
                className="input"
                rows={4}
                minLength={5}
                maxLength={600}
                required
                placeholder="Describe la tarea observada. Omite datos médicos."
              />
            </label>
            {error && (
              <p className="area-wide" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              className="button button--ghost"
              disabled={saving.isLoading}
              onClick={() => dialog.current?.close()}
            >
              Cancelar
            </button>
            <button
              className="button button--primary"
              disabled={saving.isLoading || query.isFetching}
            >
              Guardar decisión
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
