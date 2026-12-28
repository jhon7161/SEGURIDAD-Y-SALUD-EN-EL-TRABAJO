import { Link } from 'react-router-dom';
import { tenantApi } from '../../api/tenantApi';
import { useAppSelector } from '../../../app/hooks';
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    returnReview: b.query<
      {
        workers: number;
        exams: number;
        moves: number;
        pending_moves: number;
        open_sve: number;
        pending_sve: number;
      },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/indicators/return-review/' + year,
      providesTags: [
        'EmployeeRequests',
        'EmoExams',
        'Relocations',
        'SstManagement',
      ],
      keepUnusedDataFor: 0,
    }),
  }),
});
export function ReturnReview({ year }: { year: number }) {
  const ctx = useAppSelector((s) => s.auth.context);
  const tenant = ctx?.tenant_id ?? '';
  const allowed = !!tenant && ctx?.permissions.includes('employee.read');
  const q = api.useReturnReviewQuery(
    { tenant, year },
    { skip: !allowed, refetchOnMountOrArgChange: true },
  );
  const d = q.currentData;
  if (!allowed) return null;
  return (
    <section aria-label="Revisión posterior a incapacidades">
      <h3>Después de la incapacidad · {year}</h3>
      {q.isError ? (
        <p role="alert">
          No se pudo consultar el seguimiento.{' '}
          <button onClick={() => void q.refetch()}>Reintentar</button>
        </p>
      ) : q.isFetching || !d ? (
        <p>Consultando seguimiento…</p>
      ) : !d.workers ? (
        <p>
          Sin incapacidades aprobadas con fecha de fin ya transcurrida en esta
          vigencia.
        </p>
      ) : (
        <>
          <p>
            {d.workers} trabajadores · Se toma la última incapacidad aprobada
            con fecha de fin ya transcurrida en {year}. Los exámenes y traslados
            posteriores se cuentan hasta el cierre del año o hasta hoy. La
            coincidencia de fechas no confirma el reintegro ni la obligación de
            realizar un examen.
          </p>
          <div className="measure-cards">
            <article>
              <small>EMO postincapacidad</small>
              <strong>
                {d.exams} de {d.workers}
              </strong>
              <span>{d.workers - d.exams} sin examen posterior registrado</span>
              <Link to="/app/sst/salud?seccion=emo">Consultar exámenes</Link>
            </article>
            <article>
              <small>Con traslado aplicado</small>
              <strong>{d.moves}</strong>
              <span>{d.pending_moves} con verificación pendiente hoy</span>
              <Link to="/app/sst/salud?seccion=reubicaciones">
                Revisar traslados
              </Link>
            </article>
            <article>
              <small>Con seguimiento SVE abierto hoy</small>
              <strong>{d.open_sve}</strong>
              <span>{d.pending_sve} con revisión vencida o sin fecha</span>
              <Link
                to={'/app/sst/salud?seccion=sve&vista=seguimiento&year=' + year}
              >
                Revisar seguimientos
              </Link>
            </article>
          </div>
        </>
      )}
    </section>
  );
}
