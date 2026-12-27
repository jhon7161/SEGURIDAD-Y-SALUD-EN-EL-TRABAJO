import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { tenantApi } from '../../api/tenantApi';

type Counts = {
  month: number;
  eligible: number;
  linked: number;
  actions: number;
  effective: number;
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    emergencyIndicators: b.query<
      { sites: number; covered: number; months: Counts[] },
      { year: number; tenant: string }
    >({
      query: ({ year }) => '/v1/tenant/sst/emergency-indicators/' + year,
      providesTags: [
        'EmergencyPlan',
        'TenantSites',
        'SstManagement',
        'RiskMatrix',
      ],
      keepUnusedDataFor: 0,
    }),
  }),
});
const pct = (n: number, d: number) =>
  d
    ? (n / d).toLocaleString('es-CO', {
        style: 'percent',
        maximumFractionDigits: 2,
      })
    : 'Sin base de cálculo';
const metrics = {
  estructura: [
    'Sedes con amenazas registradas',
    'Sedes con al menos una amenaza en la vigencia sobre las sedes actuales a las que tienes acceso. Es una medida anual de registro.',
  ],
  proceso: [
    'Simulacros con seguimiento',
    'Simulacros con una acción vinculada sobre los ejecutados con hallazgos o propuestas.',
  ],
  resultado: [
    'Acciones verificadas como eficaces',
    'Acciones verificadas y eficaces sobre las acciones vinculadas a esos simulacros, incluidas las pendientes.',
  ],
};
type Props = {
  group: string;
  year: number;
  month?: string | null;
  annual?: boolean;
};
export function EmergencyIndicators({ group, year, month, annual }: Props) {
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id ?? '');
  const {
    currentData: data,
    isError,
    refetch,
  } = api.useEmergencyIndicatorsQuery(
    { year, tenant },
    { skip: !tenant || group === 'resultado-decreto' },
  );
  if (
    !tenant ||
    (group !== 'estructura' && group !== 'proceso' && group !== 'resultado')
  )
    return null;
  if (isError)
    return (
      <p role="alert">
        No se pudieron consultar los indicadores de emergencias.{' '}
        <button type="button" onClick={() => void refetch()}>
          Reintentar
        </button>
      </p>
    );
  if (!data) return <p role="status">Consultando emergencias…</p>;
  const [title, formula] = metrics[group];
  const structure = group === 'estructura';
  const selected =
    structure || annual || !month ? null : Number(month.slice(-2));
  function values(row?: Counts): [number, number] {
    return group === 'proceso'
      ? [row?.linked ?? 0, row?.eligible ?? 0]
      : [row?.effective ?? 0, row?.actions ?? 0];
  }
  let n = structure ? data.covered : 0,
    d = structure ? data.sites : 0;
  if (!structure)
    for (const row of data.months) {
      if (selected && selected !== row.month) continue;
      const [a, b] = values(row);
      n += a;
      d += b;
    }
  return (
    <section
      className="panel"
      aria-label="Indicador de emergencias"
      style={{
        minWidth: 0,
        marginBlock: 10,
        padding: '12px 16px',
        borderInlineStart: '4px solid #087d86',
      }}
    >
      <div className="measure-tools">
        <div>
          <small>Emergencias · {selected ? month : year}</small>
          <h3>{title}</h3>
        </div>
        <strong>
          {pct(n, d)}
          {d > 0 ? ' · ' + n + ' de ' + d : ''}
        </strong>
        <Link to={'/app/sst/emergencias?seccion=readiness&year=' + year}>
          Ver por sede
        </Link>
      </div>
      <details
        key={group + year + String(annual)}
        open={!!annual && !structure}
      >
        <summary>
          {annual && !structure ? 'Desglose mensual y cálculo' : 'Ver cálculo'}
        </summary>
        <p>
          {formula}{' '}
          {!structure &&
            'Se agrupa por mes de ejecución en Colombia y se muestra el seguimiento actual. Se excluyen acciones canceladas.'}
        </p>
        {annual && !structure && (
          <div className="measure-scroll">
            <table aria-label={title}>
              <thead>
                <tr>
                  {Array.from({ length: 12 }, (_, i) => (
                    <th scope="col" key={i}>
                      {new Date(year, i, 1).toLocaleString('es-CO', {
                        month: 'short',
                      })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {Array.from({ length: 12 }, (_, i) => {
                    const [a, b] = values(
                      data.months.find((r) => r.month === i + 1),
                    );
                    return (
                      <td key={i}>
                        {b ? (
                          <>
                            {pct(a, b)}
                            <br />
                            <small>
                              {a} de {b}
                            </small>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </details>
    </section>
  );
}
