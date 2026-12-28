import { Link } from 'react-router-dom';
import { useGetProfesiogramsQuery } from '../../api/tenantApi';
import { api } from './SurveillanceCoverage';

export function DestinationReview({
  tenant,
  site,
  area,
  position,
  date,
}: {
  tenant: string;
  site: string;
  area: string;
  position: string;
  date: string;
}) {
  const year = Number(date.slice(0, 4));
  const coverage = api.useSurveillanceCoverageQuery(
    { tenant, year },
    { skip: !date || !tenant, refetchOnMountOrArgChange: true },
  );
  const profiles = useGetProfesiogramsQuery(
    { position_id: position },
    { skip: !date || !tenant, refetchOnMountOrArgChange: true },
  );
  if (!date || !tenant)
    return <p>Indica la fecha efectiva para consultar el destino.</p>;
  const tasks =
    coverage.currentData?.items.filter(
      (t) =>
        t.site_id === site && t.area_id === area && t.position_id === position,
    ) ?? [];
  const active =
    profiles.currentData?.profesiograms.filter(
      (p) =>
        p.position_id === position &&
        p.status === 'active' &&
        p.effective_from <= date &&
        (!p.effective_to || p.effective_to >= date),
    ) ?? [];
  return (
    <section aria-label="Revisión del cargo destino">
      <h4>Peligros y tareas del destino · {year}</h4>
      {coverage.isError ? (
        <p role="alert">No se pudo consultar la matriz GTC 45.</p>
      ) : coverage.isFetching ? (
        <p>Consultando tareas…</p>
      ) : tasks.length ? (
        <ul>
          {tasks.map((t) => (
            <li key={t.id}>
              <Link
                target="_blank"
                rel="noopener noreferrer"
                to={
                  '/app/sst/riesgos?seccion=gtc45&anteriores=1&year=' +
                  year +
                  '&revisionRiesgo=' +
                  t.id
                }
              >
                {t.hazard} · {t.task}
              </Link>
              {Object.keys(t.environmental_alerts ?? {}).map((code) => (
                <span key={code}>
                  {' '}
                  · Alerta del área en{' '}
                  {coverage.currentData?.labels[code] ?? code}
                </span>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Sin tareas GTC 45 registradas para esta combinación de sede, área,
          cargo y año.
        </p>
      )}
      <h4>Profesiograma del cargo · {date}</h4>
      {profiles.isError ? (
        <p role="alert">No se pudo consultar el profesiograma.</p>
      ) : profiles.isFetching ? (
        <p>Consultando requisitos…</p>
      ) : !active.length ? (
        <p>Sin profesiograma activo para la fecha efectiva.</p>
      ) : (
        active.map((p) => (
          <div key={p.id}>
            Versión {p.version}
            {!p.exams.length && <p>Sin exámenes configurados.</p>}
            <ul>
              {p.exams.map((e) => (
                <li key={e.id}>
                  {{
                    reubicacion: 'Reubicación',
                    post_incapacidad: 'Postincapacidad',
                    periodica: 'Periódico',
                    ingreso: 'Ingreso',
                    egreso: 'Egreso',
                  }[e.exam_type] ?? e.exam_type}{' '}
                  · {e.is_required ? 'Obligatorio' : 'Opcional'}
                  {e.frequency_months
                    ? ' · Cada ' + e.frequency_months + ' meses'
                    : ''}
                  {e.paraclinicals.map((x) => (
                    <div key={x.id}>
                      {x.name} · {x.is_required ? 'Obligatorio' : 'Opcional'}
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      <p>
        Contrasta las tareas y los requisitos del cargo con las restricciones
        actuales. La clase de riesgo por sí sola no determina la compatibilidad.
        Revisa de nuevo las condiciones al aplicar el traslado.
      </p>
    </section>
  );
}
