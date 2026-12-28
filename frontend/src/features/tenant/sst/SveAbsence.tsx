import { EpidemiologyBulletin } from './EpidemiologyBulletin';
import { ReturnReview } from './ReturnReview';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { readYear, years } from './prevention';
import { absenceDays } from './indicatorData';
import { buildIndicatorMonthSnapshot } from './indicatorMonthly';
import { useSstIndicatorData } from './useSstIndicatorData';
import './measurements.css';

function pct(value: number | null) {
  return value == null
    ? '—'
    : value.toLocaleString('es-CO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + ' %';
}
export function SveAbsence() {
  const [params, setParams] = useSearchParams();
  const bulletin = params.get('boletin') === '1';
  function toggleBulletin() {
    const next = new URLSearchParams(params);
    if (bulletin) next.delete('boletin');
    else next.set('boletin', '1');
    setParams(next);
  }
  const year = readYear(params.toString());
  const permissions = useAppSelector((s) => s.auth.context?.permissions ?? []);
  const allowed =
    permissions.includes('sst.read') &&
    permissions.includes('sst.medical.read');
  const data = useSstIndicatorData(year, allowed);
  const full = useMatrixFullscreen();
  if (!allowed)
    return <p>Esta consulta requiere acceso a SST y a salud ocupacional.</p>;
  const rows = Array.from({ length: 12 }, (_, index) => {
    const key = year + '-' + String(index + 1).padStart(2, '0');
    const h = data.yearHours?.find((m) => m.month === key);
    return {
      ...buildIndicatorMonthSnapshot(data, key),
      review: h ? absenceDays(h) : null,
    };
  });
  const unclassified = rows.reduce((n, r) => n + (r.review?.unknown ?? 0), 0);
  const overlap = rows.reduce((n, r) => n + (r.review?.overlap ?? 0), 0);
  const hasCounts =
    rows.some((r) => r.review) &&
    rows.every((r) => !r.review || r.review.overlap != null);
  return (
    <section
      className="panel measure-year"
      aria-label="Ausentismo y enfermedad laboral"
      style={
        full.expanded
          ? {
              position: 'fixed',
              inset: 'clamp(8px,2vw,24px)',
              background: 'var(--surface,white)',
              overflow: 'auto',
              padding: 16,
              zIndex: 1500,
            }
          : { minWidth: 0 }
      }
    >
      <div className="measure-tools">
        <h2>Ausentismo y enfermedad laboral</h2>
        <select
          aria-label="Año de ausentismo"
          value={year}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            next.set('year', e.target.value);
            setParams(next);
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        <button
          className="button button--ghost"
          type="button"
          onClick={toggleBulletin}
        >
          {bulletin ? 'Volver a la matriz' : 'Boletín epidemiológico'}
        </button>
        {full.button}
      </div>
      <div className="row-actions">
        <Link
          to={
            '/app/sst?seccion=mediciones&grupo=resultado&mes=all&year=' + year
          }
        >
          Indicadores de resultado
        </Link>
        <Link to={'/app/sst/eventos?year=' + year}>Investigaciones AT/EL</Link>
        <Link to={'/app/sst/salud?seccion=sve&vista=cobertura&year=' + year}>
          Cobertura SVE
        </Link>
      </div>
      {!bulletin && <ReturnReview year={year} />}
      {data.isError ? (
        <p role="alert">
          No se pudieron consultar todas las fuentes de la vigencia.
        </p>
      ) : data.isLoading ? (
        <p role="status">Consultando turnos e investigaciones…</p>
      ) : bulletin ? (
        <EpidemiologyBulletin key={year} data={data} rows={rows} />
      ) : (
        <>
          <div className="measure-cards">
            <article>
              <small>Ausentismo · {year}</small>
              <strong>
                {pct(data.scheduledDays ? data.absenteeism : null)}
              </strong>
              <span>
                {data.totalIncapacityDays} de {data.scheduledDays} días
                programados
              </span>
            </article>
            <article>
              <small>Incidencia de EL</small>
              <strong>
                {pct(data.averageWorkers ? data.incidence / 1000 : null)}
              </strong>
              <span>{data.newElEvents.length} casos nuevos</span>
            </article>
            <article>
              <small>Prevalencia de EL</small>
              <strong>
                {pct(data.averageWorkers ? data.prevalence / 1000 : null)}
              </strong>
              <span>
                {data.prevalentElEvents.length} casos existentes en el año
              </span>
            </article>
          </div>
          <p>
            Los días EPS y ARL provienen de los turnos. Cada trabajador cuenta
            una vez por fecha. Los casos de enfermedad laboral (EL) provienen de
            las investigaciones. Una incapacidad ARL por sí sola no genera un
            caso de EL.
          </p>
          {hasCounts && (unclassified > 0 || overlap > 0) && (
            <p role="status">
              <strong>Revisar en turnos</strong> · {overlap} días con EPS y ARL
              contados una sola vez · {unclassified} días sin origen
              identificado excluidos del porcentaje.
            </p>
          )}
          <div className="measure-scroll">
            <table aria-label="Matriz mensual de ausentismo">
              <thead>
                <tr>
                  {[
                    'Mes',
                    'Programados',
                    'EPS',
                    'ARL',
                    'Ambos orígenes',
                    'Sin origen',
                    'Días únicos EPS o ARL',
                    'Ausentismo',
                    'EL nuevas',
                    'EL existentes',
                  ].map((h) => (
                    <th scope="col" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month}>
                    <th scope="row">{r.label}</th>
                    <td>{r.hasHours ? r.scheduledDays : '—'}</td>
                    <td>{r.hasHours ? r.commonIncapacityDays : '—'}</td>
                    <td>{r.hasHours ? r.workIncapacityDays : '—'}</td>
                    <td>{r.review?.overlap ?? '—'}</td>
                    <td>{r.review?.unknown ?? '—'}</td>
                    <td>{r.hasHours ? r.totalIncapacityDays : '—'}</td>
                    <td>{pct(r.absenteeism)}</td>
                    <td>{r.newElEvents}</td>
                    <td>{r.prevalentElEvents}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Anual</th>
                  <td>{data.scheduledDays}</td>
                  <td>{data.commonIncapacityDays}</td>
                  <td>{data.workIncapacityDays}</td>
                  <td>{hasCounts ? overlap : '—'}</td>
                  <td>{hasCounts ? unclassified : '—'}</td>
                  <td>{data.totalIncapacityDays}</td>
                  <td>{pct(data.scheduledDays ? data.absenteeism : null)}</td>
                  <td>{data.newElEvents.length}</td>
                  <td>{data.prevalentElEvents.length}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p>
            El guion indica que falta información para calcular la cifra. Los
            porcentajes de EL usan el promedio anual de trabajadores (
            {data.averageWorkers}). Un caso existente puede aparecer en varios
            meses y se cuenta una sola vez en el año.
          </p>
        </>
      )}
    </section>
  );
}
