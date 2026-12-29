import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { tenantApi } from '../../api/tenantApi';

type Performance = {
  drills: number;
  objectives: number;
  averageResponseSeconds: number | null;
  averageEvacuationSeconds: number | null;
  participationRate: number | null;
  expectedParticipants: number;
  participants: number;
};

type Counts = {
  month: number;
  eligible: number;
  linked: number;
  actions: number;
  effective: number;
  simulated?: number;
  interventionsPlanned?: number;
  interventionsExecuted?: number;
  trainingPlanned?: number;
  trainingExecuted?: number;
  performance?: Performance;
};

type Data = {
  sites: number;
  covered: number;
  brigadeSites?: number;
  threats?: number;
  simulatedThreats?: number;
  interventions?: { planned: number; executed: number };
  training?: { planned: number; executed: number };
  performance?: Performance;
  months: Counts[];
};

const emptyPerformance: Performance = {
  drills: 0,
  objectives: 0,
  averageResponseSeconds: null,
  averageEvacuationSeconds: null,
  participationRate: null,
  expectedParticipants: 0,
  participants: 0,
};

const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    emergencyIndicators: b.query<
      Data,
      { year: number; tenant: string }
    >({
      query: ({ year }) => '/v1/tenant/sst/emergency-indicators/' + year,
      providesTags: [
        'EmergencyPlan',
        'TenantSites',
        'SstManagement',
        'SstEcosystem',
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

const ratio = (n: number, d: number) =>
  d ? pct(n, d) + ' · ' + n + ' de ' + d : 'Sin base de cálculo';

const number = (value: number | undefined | null) => Number(value ?? 0);

const seconds = (value: number | null | undefined) =>
  value == null ? 'Sin dato' : value.toLocaleString('es-CO') + ' s';

function participationText(performance: Performance) {
  if (!performance.expectedParticipants) return 'Sin base de cálculo';
  return (
    performance.participants +
    ' de ' +
    performance.expectedParticipants +
    ' · ' +
    (100 *
      performance.participants /
      performance.expectedParticipants
    ).toLocaleString('es-CO', { maximumFractionDigits: 1 }) +
    ' %'
  );
}

type Card = {
  key: string;
  title: string;
  n: number;
  d: number;
  formula: string;
  link?: { to: string; label: string };
  note?: string;
};

function IndicatorCard({ card }: { card: Card }) {
  return (
    <article className="emergency-indicator-card" data-indicator={card.key}>
      <small>{card.title}</small>
      <strong>{ratio(card.n, card.d)}</strong>
      <p>{card.formula}</p>
      {card.note && <p>{card.note}</p>}
      {card.link && <Link to={card.link.to}>{card.link.label}</Link>}
    </article>
  );
}

function PerformanceCard({
  year,
  performance,
  month,
}: {
  year: number;
  performance: Performance;
  month?: string | null;
}) {
  return (
    <article className="emergency-indicator-card" data-indicator="performance">
      <small>Desempeño de simulacros · {month || year}</small>
      <strong>
        {performance.drills
          ? performance.drills +
            ' simulacro' +
            (performance.drills === 1 ? '' : 's') +
            ' ejecutado' +
            (performance.drills === 1 ? '' : 's')
          : 'Sin simulacros ejecutados'}
      </strong>
      <p>
        Objetivo documentado en {performance.objectives} de{' '}
        {performance.drills}.
      </p>
      <p>
        Respuesta promedio · {seconds(performance.averageResponseSeconds)} ·
        Evacuación promedio · {seconds(performance.averageEvacuationSeconds)}
      </p>
      <p>Participación · {participationText(performance)}</p>
      <Link to={'/app/sst/emergencias?seccion=readiness&year=' + year}>
        Ver simulacros por sede
      </Link>
    </article>
  );
}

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

  const monthRows = data.months ?? [];
  const selectedMonth =
    month && !annual && group !== 'estructura'
      ? Number(month.slice(-2))
      : null;
  const selectedRow =
    selectedMonth != null
      ? monthRows.find((row) => Number(row.month) === selectedMonth)
      : undefined;
  const total = (field: keyof Counts) =>
    monthRows.reduce((sum, row) => sum + number(row[field] as number), 0);
  const followUp = {
    linked: selectedRow ? number(selectedRow.linked) : total('linked'),
    eligible: selectedRow ? number(selectedRow.eligible) : total('eligible'),
  };
  const efficacy = {
    effective: selectedRow ? number(selectedRow.effective) : total('effective'),
    actions: selectedRow ? number(selectedRow.actions) : total('actions'),
  };
  const interventions = selectedRow
    ? {
        planned: number(selectedRow.interventionsPlanned),
        executed: number(selectedRow.interventionsExecuted),
      }
    : (data.interventions ?? {
        planned: total('interventionsPlanned'),
        executed: total('interventionsExecuted'),
      });
  const training = selectedRow
    ? {
        planned: number(selectedRow.trainingPlanned),
        executed: number(selectedRow.trainingExecuted),
      }
    : (data.training ?? {
        planned: total('trainingPlanned'),
        executed: total('trainingExecuted'),
      });
  const performance = selectedMonth
    ? (selectedRow?.performance ?? emptyPerformance)
    : (data.performance ?? emptyPerformance);
  const readinessLink = {
    to: '/app/sst/emergencias?seccion=readiness&year=' + year,
    label: 'Ver preparación por sede',
  };
  const threatsLink = {
    to: '/app/sst/emergencias?seccion=threat&year=' + year,
    label: 'Gestionar amenazas',
  };
  const planLink = {
    to: '/app/sst?seccion=diseno&paso=plan&year=' + year,
    label: 'Abrir plan anual',
  };
  const trainingLink = {
    to: '/app/sst?seccion=diseno&paso=capacitacion&year=' + year,
    label: 'Abrir plan de capacitación',
  };

  const cards: Card[] = [];
  if (group === 'estructura') {
    cards.push(
      {
        key: 'brigades',
        title: 'Cobertura de brigadas',
        n: number(data.brigadeSites),
        d: number(data.sites),
        formula:
          'Sedes con brigada activa y al menos un brigadista activo (estado actual) sobre sedes accesibles. Medida anual.',
        link: readinessLink,
      },
      {
        key: 'threats',
        title: 'Cobertura de amenazas',
        n: number(data.covered),
        d: number(data.sites),
        formula:
          'Sedes con al menos una amenaza registrada en la vigencia sobre sedes accesibles. Medida anual.',
        link: threatsLink,
      },
    );
  } else if (group === 'proceso') {
    cards.push(
      {
        key: 'simulated',
        title: 'Amenazas simuladas',
        n: number(data.simulatedThreats),
        d: number(data.threats),
        formula:
          'Amenazas con un simulacro ejecutado vinculado sobre amenazas identificadas en la vigencia. Cada amenaza cuenta una sola vez.',
        note:
          'El vínculo se registra al revisar la amenaza. Es un indicador anual.',
        link: threatsLink,
      },
      {
        key: 'interventions',
        title: 'Intervenciones ejecutadas',
        n: interventions.executed,
        d: interventions.planned,
        formula: selectedRow
          ? 'Intervenciones de emergencia ejecutadas sobre programadas en el mes.'
          : 'Intervenciones de emergencia ejecutadas sobre programadas en el plan anual.',
        link: planLink,
      },
      {
        key: 'training',
        title: 'Capacitación ejecutada',
        n: training.executed,
        d: training.planned,
        formula: selectedRow
          ? 'Capacitaciones de emergencia ejecutadas sobre programadas en el mes.'
          : 'Capacitaciones de emergencia ejecutadas sobre programadas en el plan de capacitación.',
        link: trainingLink,
      },
      {
        key: 'followup',
        title: 'Simulacros con seguimiento',
        n: followUp.linked,
        d: followUp.eligible,
        formula: selectedRow
          ? 'Simulacros con una acción vinculada sobre los ejecutados con hallazgos o propuestas en el mes.'
          : 'Simulacros con una acción vinculada sobre los ejecutados con hallazgos o propuestas.',
        link: readinessLink,
      },
    );
  } else {
    cards.push({
      key: 'efficacy',
      title: 'Acciones verificadas como eficaces',
      n: efficacy.effective,
      d: efficacy.actions,
      formula: selectedRow
        ? 'Acciones verificadas y eficaces sobre las acciones vinculadas a los simulacros del mes.'
        : 'Acciones verificadas y eficaces sobre las acciones vinculadas a los simulacros, incluidas las pendientes.',
      link: readinessLink,
    });
  }

  const matrixRows =
    annual && group === 'proceso'
      ? [
          {
            key: 'interventions',
            label: 'Intervenciones',
            value: (row?: Counts) => ({
              n: number(row?.interventionsExecuted),
              d: number(row?.interventionsPlanned),
            }),
            annual: {
              n: interventions.executed,
              d: interventions.planned,
            },
          },
          {
            key: 'training',
            label: 'Capacitación',
            value: (row?: Counts) => ({
              n: number(row?.trainingExecuted),
              d: number(row?.trainingPlanned),
            }),
            annual: { n: training.executed, d: training.planned },
          },
          {
            key: 'followup',
            label: 'Seguimiento',
            value: (row?: Counts) => ({
              n: number(row?.linked),
              d: number(row?.eligible),
            }),
            annual: { n: followUp.linked, d: followUp.eligible },
          },
        ]
      : annual && group === 'resultado'
        ? [
            {
              key: 'efficacy',
              label: 'Eficacia',
              value: (row?: Counts) => ({
                n: number(row?.effective),
                d: number(row?.actions),
              }),
              annual: { n: efficacy.effective, d: efficacy.actions },
            },
            {
              key: 'participation',
              label: 'Participación',
              value: (row?: Counts) => {
                const perf = row?.performance;
                return {
                  n: number(perf?.participants),
                  d: number(perf?.expectedParticipants),
                };
              },
              annual: {
                n: performance.participants,
                d: performance.expectedParticipants,
              },
            },
          ]
        : [];

  return (
    <section
      className="panel emergency-indicators"
      aria-label="Indicadores de emergencias"
      style={{
        minWidth: 0,
        marginBlock: 10,
        padding: '12px 16px',
        borderInlineStart: '4px solid #087d86',
      }}
    >
      <div className="measure-tools">
        <div>
          <small>
            Emergencias · {selectedMonth ? month : year}
          </small>
          <h3>
            {group === 'estructura'
              ? 'Cobertura estructural'
              : group === 'proceso'
                ? 'Proceso de preparación'
                : 'Resultados de la preparación'}
          </h3>
        </div>
        <Link to={readinessLink.to}>{readinessLink.label}</Link>
      </div>
      <div className="emergency-indicator-grid">
        {cards.map((card) => (
          <IndicatorCard key={card.key} card={card} />
        ))}
        {group === 'resultado' && (
          <PerformanceCard
            year={year}
            performance={performance}
            month={selectedMonth ? month : null}
          />
        )}
      </div>
      {group === 'proceso' && selectedMonth && (
        <p className="emergency-indicators__note">
          Las amenazas simuladas se miden para la vigencia anual; los demás
          indicadores muestran el mes seleccionado.
        </p>
      )}
      {!!matrixRows.length && (
        <div className="measure-scroll emergency-indicator-matrix">
          <table aria-label="Matriz anual de indicadores de emergencias">
            <thead>
              <tr>
                <th scope="col">Indicador</th>
                {Array.from({ length: 12 }, (_, i) => (
                  <th scope="col" key={i}>
                    {new Date(year, i, 1).toLocaleString('es-CO', {
                      month: 'short',
                    })}
                  </th>
                ))}
                <th scope="col">Anual</th>
              </tr>
            </thead>
            <tbody>
              {matrixRows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  {Array.from({ length: 12 }, (_, i) => {
                    const counts = row.value(
                      monthRows.find((entry) => entry.month === i + 1),
                    );
                    return (
                      <td key={i}>
                        {counts.d ? (
                          <>
                            {pct(counts.n, counts.d)}
                            <br />
                            <small>
                              {counts.n} de {counts.d}
                            </small>
                          </>
                        ) : (
                          'Sin base de cálculo'
                        )}
                      </td>
                    );
                  })}
                  <td>
                    {row.annual.d ? (
                      <>
                        {pct(row.annual.n, row.annual.d)}
                        <br />
                        <small>
                          {row.annual.n} de {row.annual.d}
                        </small>
                      </>
                    ) : (
                      'Sin base de cálculo'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
