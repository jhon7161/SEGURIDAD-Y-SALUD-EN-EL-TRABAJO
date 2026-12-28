import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { api } from '../sst/SurveillanceCoverage';
import {
  type HygieneMeasurement,
  useGetAllRiskControlsQuery,
  useGetSstManagementRecordsQuery,
  useCreateSstManagementRecordMutation,
} from '../../api/tenantApi';
import { FACTOR_LABELS, RESULT_LABELS, formatNumber } from './utils';

export function MeasurementReview({
  m,
  site,
  canManage,
  close,
}: {
  m: HygieneMeasurement;
  site?: string | null;
  canManage: boolean;
  close: () => void;
}) {
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id) ?? '';
  const date = m.measured_at.slice(0, 10),
    year = Number(date.slice(0, 4));
  const coverage = api.useSurveillanceCoverageQuery(
    { tenant, year },
    { skip: !tenant },
  );
  const tasks =
    coverage.currentData?.items.filter(
      (t) =>
        t.area_id === m.area_id &&
        (!site || site === t.site_id) &&
        Object.hasOwn(t.factors, m.factor),
    ) ?? [];
  const [taskId, setTask] = useState(''),
    [controlId, setControl] = useState('');
  const task = tasks.find((t) => t.id === taskId);
  const controls = useGetAllRiskControlsQuery(undefined, { skip: !task });
  const options =
    controls.data?.items.filter((c) => c.risk_assessment_id === task?.id) ?? [];
  const control = options.find((c) => c.id === controlId);
  const records = useGetSstManagementRecordsQuery(
    { record_type: 'mejora' },
    { skip: !tenant, refetchOnMountOrArgChange: true },
  );
  const [create, save] = useCreateSstManagementRecordMutation();
  const action =
    save.data?.id ??
    records.data?.items.find(
      (r) =>
        r.metadata?.source === 'environmental_measurement' &&
        r.metadata.measurement_id === m.id,
    )?.id;
  const [title, setTitle] = useState(''),
    [owner, setOwner] = useState(''),
    [due, setDue] = useState('');
  const summary = [
    date,
    m.area_name,
    FACTOR_LABELS[m.factor] ?? m.factor,
    m.agent,
    m.measurement_point,
    formatNumber(m.value, m.unit),
    RESULT_LABELS[m.result] ?? m.result,
    m.limit_value != null
      ? 'Límite ' + formatNumber(m.limit_value, m.unit)
      : null,
    m.limit_reference,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <section className="card" aria-label="Seguimiento ambiental">
      <button type="button" className="button button--ghost" onClick={close}>
        Cerrar revisión
      </button>
      <h3>{summary}</h3>
      <p>
        Posibles coincidencias por área, factor y año. Confirma la tarea antes
        de vincularla. La valoración se actualiza en GTC 45.
      </p>
      {coverage.isError || !tenant ? (
        <p role="alert">No se pudo consultar GTC 45.</p>
      ) : coverage.isFetching ? (
        <p>Consultando tareas…</p>
      ) : tasks.length ? (
        <label>
          Tarea GTC 45
          <select
            value={taskId}
            onChange={(e) => {
              setTask(e.target.value);
              setControl('');
            }}
          >
            <option value="">Sin vínculo</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.hazard} · {t.task} · {t.position}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>Sin coincidencias para esta medición.</p>
      )}
      {task && (
        <>
          <Link
            to={
              '/app/sst/riesgos?seccion=gtc45&anteriores=1&year=' +
              year +
              '&revisionRiesgo=' +
              task.id
            }
          >
            Abrir valoración GTC 45
          </Link>
          {controls.isError ? (
            <p role="alert">No se pudieron consultar los controles.</p>
          ) : controls.isFetching ? (
            <p>Consultando controles…</p>
          ) : options.length ? (
            <label>
              Control asociado
              <select
                value={controlId}
                onChange={(e) => setControl(e.target.value)}
              >
                <option value="">Sin control seleccionado</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.description} · {c.status}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>Sin controles registrados.</p>
          )}
          {control && (
            <p>
              {control.description} · {control.responsible || 'Sin responsable'}{' '}
              · {control.due_date || 'Sin fecha'}
            </p>
          )}
        </>
      )}
      {action ? (
        <Link
          to={
            '/app/sst?seccion=estandares&estandar=7.1.1&tab=registro&year=' +
            year +
            '&accionMedicion=' +
            action
          }
        >
          Ver acción de mejora
        </Link>
      ) : records.isError ? (
        <p role="alert">No se pudo comprobar el plan de mejoramiento.</p>
      ) : (
        canManage &&
        records.data &&
        !records.isFetching && (
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                save.isLoading ||
                !title.trim() ||
                !owner.trim() ||
                due < date
              )
                return;
              void create({
                record_type: 'mejora',
                standard_codes: ['7.1.1', '7.1.4'],
                title: title.trim(),
                description: [
                  summary,
                  task?.hazard,
                  task?.task,
                  control?.description,
                ]
                  .filter(Boolean)
                  .join(' · '),
                site_id: site ?? task?.site_id,
                start_date: date,
                due_date: due,
                status: 'planned',
                progress: 0,
                metadata: {
                  source: 'environmental_measurement',
                  measurement_id: m.id,
                  area_id: m.area_id,
                  factor: m.factor,
                  responsible: owner.trim(),
                  effectiveness: 'Pendiente',
                  risk_assessment_id: task?.id,
                  risk_control_id: control?.id,
                  control_description: control?.description,
                  hazard_name: task?.hazard,
                  risk_year: year,
                },
              });
            }}
          >
            <label>
              Acción de mejora
              <input
                required
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Responsable
              <input
                required
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              />
            </label>
            <label>
              Fecha límite
              <input
                required
                type="date"
                min={date}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
            <button
              className="button button--primary"
              disabled={
                save.isLoading ||
                !title.trim() ||
                !owner.trim() ||
                (!!taskId && !task) ||
                (!!controlId && !control)
              }
            >
              Crear acción de mejora
            </button>
            {save.isError && (
              <p role="alert">
                No se confirmó el guardado. Verifica el plan antes de
                reintentar.
              </p>
            )}
          </form>
        )
      )}
    </section>
  );
}
