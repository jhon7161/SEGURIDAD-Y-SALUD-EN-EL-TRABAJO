import { currentYear } from '../../../../lib/year';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstManagementRecordsQuery,
  useGetSstStandardEvidenceQuery,
  type SstStandardEvidence,
} from '../../../api/tenantApi';
import {
  getAtelEvents,
  sumLostDays,
  type AtelEvent,
  type AtelEventType,
} from '../indicatorData';

const MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const MONTH_FULL_LABELS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const TYPE_LABELS: Record<AtelEventType, string> = {
  AT: 'Accidentes de trabajo',
  EL: 'Enfermedades laborales',
  Incidente: 'Incidentes',
};

const TYPE_COLORS: Record<AtelEventType, string> = {
  AT: '#fb7185',
  EL: '#fbbf24',
  Incidente: '#60a5fa',
};

const SEVERITY_ORDER = [
  'Leve',
  'Moderada',
  'Grave',
  'Muy grave',
  'Mortal',
  'Sin dato',
];

type Granularity = 'month' | 'quarter' | 'semester';

interface ChartSeries {
  key: string;
  label: string;
  color: string;
}

interface ChartDatum {
  key: string;
  label: string;
  title: string;
  values: Record<string, number | null>;
}

const numberFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 0,
});

const CURRENT_YEAR = currentYear;

function evidenceType(item: SstStandardEvidence): AtelEventType | null {
  const text = `${item.title} ${item.notes ?? ''} ${item.file_name ?? ''}`.toLowerCase();
  if (text.includes('furat')) return 'AT';
  if (text.includes('furel')) return 'EL';
  return null;
}

function evidenceEvent(item: SstStandardEvidence): AtelEvent | null {
  const type = evidenceType(item);
  if (!type) return null;
  const date = item.signed_date ?? item.created_at.slice(0, 10);
  const year = Number(date.slice(0, 4));
  if (!Number.isFinite(year)) return null;
  return {
    id: `evidence-${item.id}`,
    title: item.title,
    date,
    year,
    month: date.slice(0, 7),
    type,
    worker: item.entity_name ?? 'Trabajador sin asignar',
    diagnosis: '',
    severity: '',
    lostDays: 0,
    chargedDays: 0,
    fatal: false,
    caseStatus: '',
    closedDate: null,
    status: 'evidence',
  };
}

function eventKey(event: AtelEvent): string {
  return `${event.date}|${event.type}|${event.worker.trim().toLowerCase()}`;
}

function monthOf(event: AtelEvent): number {
  return Number(event.date.slice(5, 7));
}

function quarterOf(event: AtelEvent): number {
  return Math.floor((monthOf(event) - 1) / 3);
}

function semesterOf(event: AtelEvent): number {
  return Math.floor((monthOf(event) - 1) / 6);
}

function periodLabel(granularity: Granularity, index: number): string {
  if (granularity === 'month') return MONTH_LABELS[index] ?? '';
  if (granularity === 'quarter') return `T${index + 1}`;
  return `S${index + 1}`;
}

function periodTitle(granularity: Granularity, index: number): string {
  if (granularity === 'month') return MONTH_FULL_LABELS[index] ?? '';
  if (granularity === 'quarter') return `Trimestre ${index + 1}`;
  return `Semestre ${index + 1}`;
}

function periodCount(granularity: Granularity): number {
  if (granularity === 'month') return 12;
  if (granularity === 'quarter') return 4;
  return 2;
}

function periodIndex(
  event: AtelEvent,
  granularity: Granularity,
): number {
  if (granularity === 'month') return monthOf(event) - 1;
  if (granularity === 'quarter') return quarterOf(event);
  return semesterOf(event);
}

function BarChart({
  title,
  subtitle,
  unit,
  series,
  data,
  emptyMessage,
  height = 220,
}: {
  title: string;
  subtitle: string;
  unit: string;
  series: ChartSeries[];
  data: ChartDatum[];
  emptyMessage: string;
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <figure className="screening-chart">
        <figcaption>
          <div>
            <strong>{title}</strong>
            <span>{subtitle}</span>
          </div>
          <span className="screening-chart__unit">{unit}</span>
        </figcaption>
        <p className="table-secondary">{emptyMessage}</p>
      </figure>
    );
  }

  const width = Math.max(420, data.length * 32 + 64);
  const padding = { top: 18, right: 14, bottom: 52, left: 44 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const groupWidth = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(
    24,
    Math.max(8, (groupWidth - 16) / Math.max(series.length, 1)),
  );
  const values = data.flatMap((datum) =>
    series
      .map((item) => datum.values[item.key])
      .filter(
        (value): value is number => value !== null && value !== undefined,
      ),
  );
  const scaleMax = Math.max(1, Math.ceil(Math.max(...values, 0) * 1.15));
  const y = (value: number) =>
    padding.top +
    plotHeight -
    (Math.max(0, Math.min(scaleMax, value)) / scaleMax) * plotHeight;
  const ticks = [...new Set([0, Math.round(scaleMax / 2), scaleMax])];

  const ariaLabel = `${title}. ${data
    .map(
      (datum) =>
        `${datum.label}: ${series
          .map((item) => {
            const value = datum.values[item.key];
            return `${item.label} ${
              value === null || value === undefined
                ? 'sin dato'
                : numberFormatter.format(value)
            }`;
          })
          .join(', ')}`,
    )
    .join('; ')}`;

  return (
    <figure className="screening-chart">
      <figcaption>
        <div>
          <strong>{title}</strong>
          <span>{subtitle}</span>
        </div>
        <span className="screening-chart__unit">{unit}</span>
      </figcaption>
      <div className="screening-chart__plot">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          style={{ minWidth: `${width}px` }}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="currentColor"
                strokeOpacity={0.12}
              />
              <text
                x={padding.left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                opacity={0.65}
              >
                {numberFormatter.format(tick)}
              </text>
            </g>
          ))}
          {data.map((datum, dataIndex) => {
            const groupCenter =
              padding.left + dataIndex * groupWidth + groupWidth / 2;
            const groupBarsWidth = series.length * barWidth;
            return (
              <g key={datum.key}>
                {series.map((item, seriesIndex) => {
                  const value = datum.values[item.key];
                  if (value === null || value === undefined) return null;
                  const barX =
                    groupCenter -
                    groupBarsWidth / 2 +
                    seriesIndex * barWidth;
                  const barY = y(value);
                  return (
                    <rect
                      key={item.key}
                      x={barX}
                      y={barY}
                      width={Math.max(4, barWidth - 2)}
                      height={Math.max(1, padding.top + plotHeight - barY)}
                      rx={3}
                      fill={item.color}
                    >
                      <title>
                        {`${datum.title}: ${item.label} ${numberFormatter.format(value)} ${unit}`}
                      </title>
                    </rect>
                  );
                })}
                <text
                  x={groupCenter}
                  y={height - padding.bottom + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity={0.75}
                >
                  {datum.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="screening-chart__legend">
        {series.map((item) => (
          <span key={item.key}>
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

function Breakdown({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: Array<{ label: string; value: number; color: string }>;
}) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return (
    <section className="atel-breakdown">
      <div className="atel-breakdown__head">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      {total === 0 ? (
        <p className="table-secondary">Sin datos para el periodo.</p>
      ) : (
        <div className="atel-breakdown__rows">
          {rows.map((row) => (
            <div key={row.label} className="atel-breakdown__row">
              <span>{row.label}</span>
              <div className="atel-breakdown__bar">
                <i
                  style={{
                    width: `${total > 0 ? (row.value / total) * 100 : 0}%`,
                    background: row.color,
                  }}
                />
              </div>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AtelStatisticsPanel({
  compact = false,
  initialYear,
  initialCompareYear,
}: {
  compact?: boolean;
  initialYear?: number;
  initialCompareYear?: number | '';
}) {
  const { data: recordData, isLoading } = useGetSstManagementRecordsQuery({
    record_type: 'atel',
  });
  const { data: evidenceData } = useGetSstStandardEvidenceQuery({
    standard_code: '3.2.1',
  });

  const events = useMemo(() => {
    const atelRecords = (recordData?.items ?? []).filter(
      (record) =>
        record.standard_codes.includes('3.2.1') ||
        record.standard_codes.includes('3.2.2'),
    );
    const investigations = getAtelEvents(atelRecords);
    const investigationIds = new Set(investigations.map((event) => event.id));
    const seen = new Set(investigations.map(eventKey));
    const seenSources = new Set<string>();
    const evidenceEvents: AtelEvent[] = [];
    for (const item of evidenceData?.items ?? []) {
      const event = evidenceEvent(item);
      if (!event) continue;
      const sourceId = item.source_id?.trim();
      if (sourceId) {
        if (investigationIds.has(sourceId) || seenSources.has(sourceId)) {
          continue;
        }
        seenSources.add(sourceId);
      }
      const key = eventKey(event);
      if (seen.has(key)) continue;
      seen.add(key);
      evidenceEvents.push(event);
    }
    return [...investigations, ...evidenceEvents].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }, [evidenceData?.items, recordData?.items]);

  const years = useMemo(
    () =>
      [
        ...new Set([
          ...events.map((event) => event.year),
          ...(initialYear != null ? [initialYear] : []),
          ...(typeof initialCompareYear === 'number'
            ? [initialCompareYear]
            : []),
        ]),
      ].sort((a, b) => b - a),
    [events, initialCompareYear, initialYear],
  );
  const [selectedYear, setSelectedYear] = useState(
    initialYear ?? CURRENT_YEAR,
  );
  const [compareYear, setCompareYear] = useState<number | ''>(
    initialCompareYear !== undefined
      ? initialCompareYear
      : initialYear != null
        ? initialYear - 1
        : '',
  );
  useEffect(() => {
    if (initialYear != null) setSelectedYear(initialYear);
  }, [initialYear]);
  useEffect(() => {
    if (initialCompareYear !== undefined) setCompareYear(initialCompareYear);
  }, [initialCompareYear]);
  const [granularity, setGranularity] =
    useState<Granularity>('month');
  const [selectedMonths, setSelectedMonths] = useState<number[]>(
    () => MONTH_LABELS.map((_, index) => index + 1),
  );

  const activeYear = years.includes(selectedYear)
    ? selectedYear
    : years[0] ?? selectedYear;
  const activeCompare =
    compareYear !== '' &&
    compareYear !== activeYear &&
    years.includes(compareYear)
      ? compareYear
      : null;

  const selectedEvents = useMemo(
    () =>
      events.filter(
        (event) =>
          event.year === activeYear &&
          selectedMonths.includes(monthOf(event)),
      ),
    [activeYear, events, selectedMonths],
  );

  const compareEvents = useMemo(
    () =>
      activeCompare === null
        ? []
        : events.filter(
            (event) =>
              event.year === activeCompare &&
              selectedMonths.includes(monthOf(event)),
          ),
    [activeCompare, events, selectedMonths],
  );

  const periodData = useMemo(() => {
    const totalPeriods = periodCount(granularity);
    return Array.from({ length: totalPeriods }, (_, index) => {
      const selectedCount = selectedEvents.filter(
        (event) => periodIndex(event, granularity) === index,
      ).length;
      const compareCount = compareEvents.filter(
        (event) => periodIndex(event, granularity) === index,
      ).length;
      const lostDays = sumLostDays(
        selectedEvents.filter(
          (event) => periodIndex(event, granularity) === index,
        ),
      );
      return {
        key: `${granularity}-${index}`,
        label: periodLabel(granularity, index),
        title: `${periodTitle(granularity, index)} ${activeYear}`,
        selectedCount,
        compareCount,
        lostDays,
      };
    });
  }, [
    activeYear,
    compareEvents,
    granularity,
    selectedEvents,
  ]);

  const typeCounts = useMemo(
    () =>
      (['AT', 'EL', 'Incidente'] as AtelEventType[]).map((type) => ({
        label: TYPE_LABELS[type],
        value: selectedEvents.filter((event) => event.type === type).length,
        color: TYPE_COLORS[type],
      })),
    [selectedEvents],
  );

  const severityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of selectedEvents) {
      const severity = event.severity || 'Sin dato';
      counts.set(severity, (counts.get(severity) ?? 0) + 1);
    }
    return SEVERITY_ORDER.map((severity) => ({
      label: severity,
      value: counts.get(severity) ?? 0,
      color: severity === 'Mortal' || severity === 'Muy grave'
        ? '#fb7185'
        : severity === 'Grave'
          ? '#fbbf24'
          : severity === 'Sin dato'
            ? '#94a3b8'
            : '#34d399',
    })).filter((row) => row.value > 0);
  }, [selectedEvents]);

  const totals = useMemo(() => {
    const at = selectedEvents.filter((event) => event.type === 'AT').length;
    const el = selectedEvents.filter((event) => event.type === 'EL').length;
    const incidents = selectedEvents.filter(
      (event) => event.type === 'Incidente',
    ).length;
    return {
      total: selectedEvents.length,
      at,
      el,
      incidents,
      lostDays: sumLostDays(selectedEvents),
      investigations: selectedEvents.filter(
        (event) => !event.id.startsWith('evidence-'),
      ).length,
      evidences: (evidenceData?.items ?? []).filter((item) => {
        if (!evidenceType(item)) return false;
        const date = item.signed_date ?? item.created_at.slice(0, 10);
        return (
          Number(date.slice(0, 4)) === activeYear &&
          selectedMonths.includes(Number(date.slice(5, 7)))
        );
      }).length,
    };
  }, [activeYear, evidenceData?.items, selectedEvents, selectedMonths]);

  const chartSeries: ChartSeries[] = [
    { key: 'selected', label: String(activeYear), color: '#2563eb' },
    ...(activeCompare === null
      ? []
      : [
          {
            key: 'compare',
            label: String(activeCompare),
            color: '#94a3b8',
          },
        ]),
  ];

  const chartData: ChartDatum[] = periodData.map((period) => ({
    key: period.key,
    label: period.label,
    title: period.title,
    values: {
      selected: period.selectedCount,
      compare: activeCompare === null ? null : period.compareCount,
    },
  }));

  const lostDaysData: ChartDatum[] = periodData.map((period) => ({
    key: `lost-${period.key}`,
    label: period.label,
    title: period.title,
    values: { lostDays: period.lostDays },
  }));

  function toggleMonth(month: number) {
    setSelectedMonths((current) =>
      current.includes(month)
        ? current.filter((item) => item !== month)
        : [...current, month].sort((a, b) => a - b),
    );
  }

  const periodRows = periodData.filter((period) => {
    if (granularity === 'month') {
      return selectedMonths.includes(
        periodData.findIndex((item) => item.key === period.key) + 1,
      );
    }
    return true;
  });

  if (isLoading && events.length === 0) {
    return (
      <section className="atel-statistics">
        <div className="atel-filters-heading">
          <div>
            <h3>Análisis estadístico de AT/EL</h3>
            <p className="table-secondary">
              Cargando eventos, investigaciones y soportes…
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (events.length === 0) {
    return (
      <section className="atel-statistics">
        <div className="atel-filters-heading">
          <div>
            <h3>Análisis estadístico de AT/EL</h3>
            <p className="table-secondary">
              Cuando registres accidentes, enfermedades laborales o incidentes,
              aquí se generará la estadística por mes, trimestre, semestre y
              año.
            </p>
          </div>
        </div>
        <Alert tone="info">
          Aún no hay eventos AT/EL para analizar. Crea una investigación o
          carga un soporte FURAT/FUREL desde{' '}
          <Link to="/app/sst/mejora?type=atel&standard=3.2.1&new=1">
            Planes y mejora
          </Link>
          . Los eventos aparecerán automáticamente en este tablero.
        </Alert>
      </section>
    );
  }

  return (
    <section className="atel-statistics">
      <div className="atel-filters-heading">
        <div>
          <h3>Análisis estadístico de AT/EL</h3>
          <p className="table-secondary">
            Toma los eventos registrados en 3.2.1 y los soportes FURAT/FUREL.
            Selecciona el año, los meses, el periodo y la comparación entre
            años. Los gráficos y la tabla se recalculan automáticamente.
          </p>
        </div>
        <span className="table-secondary">
          {events.length} evento(s) histórico(s)
        </span>
      </div>

      <div className="atel-filters">
        <label className="field">
          <span>Año de análisis</span>
          <select
            className="input"
            value={activeYear}
            onChange={(event) =>
              setSelectedYear(Number(event.target.value))
            }
          >
            {(years.length > 0 ? years : [CURRENT_YEAR]).map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Comparar con</span>
          <select
            className="input"
            value={activeCompare ?? ''}
            onChange={(event) =>
              setCompareYear(
                event.target.value ? Number(event.target.value) : '',
              )
            }
          >
            <option value="">Sin comparación</option>
            {years
              .filter((year) => year !== activeYear)
              .map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          <span>Periodo</span>
          <select
            className="input"
            value={granularity}
            onChange={(event) =>
              setGranularity(event.target.value as Granularity)
            }
          >
            <option value="month">Mensual</option>
            <option value="quarter">Trimestral</option>
            <option value="semester">Semestral</option>
          </select>
        </label>
        <div className="field atel-months-field">
          <span>Meses incluidos</span>
          <div className="atel-months">
            {MONTH_LABELS.map((label, index) => {
              const month = index + 1;
              const active = selectedMonths.includes(month);
              return (
                <button
                  key={label}
                  type="button"
                  className={`atel-month-chip${active ? ' atel-month-chip--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleMonth(month)}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                setSelectedMonths(MONTH_LABELS.map((_, index) => index + 1))
              }
            >
              Todos
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setSelectedMonths([])}
            >
              Limpiar
            </button>
          </div>
        </div>
      </div>

      <div className="atel-stats-grid">
        <article>
          <span className="stat-label">Eventos</span>
          <strong>{totals.total}</strong>
        </article>
        <article>
          <span className="stat-label">Accidentes de trabajo</span>
          <strong>{totals.at}</strong>
        </article>
        <article>
          <span className="stat-label">Enfermedades laborales</span>
          <strong>{totals.el}</strong>
        </article>
        <article>
          <span className="stat-label">Incidentes</span>
          <strong>{totals.incidents}</strong>
        </article>
        <article>
          <span className="stat-label">Días perdidos</span>
          <strong>{totals.lostDays}</strong>
        </article>
        <article>
          <span className="stat-label">Investigaciones</span>
          <strong>{totals.investigations}</strong>
        </article>
        <article>
          <span className="stat-label">Soportes FURAT/FUREL</span>
          <strong>{totals.evidences}</strong>
        </article>
      </div>

      {selectedMonths.length === 0 ? (
        <Alert tone="warning">
          Selecciona al menos un mes para calcular la estadística.
        </Alert>
      ) : (
        <>
          <div className={`atel-charts${compact ? ' atel-charts--compact' : ''}`}>
            <BarChart
              title="Evolución de eventos por periodo"
              subtitle={`${activeYear}${activeCompare === null ? '' : ` vs ${activeCompare}`} · ${granularity === 'month' ? 'mes' : granularity === 'quarter' ? 'trimestre' : 'semestre'}`}
              unit="eventos"
              series={chartSeries}
              data={chartData}
              emptyMessage="No hay eventos en los meses seleccionados."
            />
            <BarChart
              title="Días perdidos por periodo"
              subtitle={`${activeYear} · días de incapacidad o ausencia`}
              unit="días"
              series={[
                {
                  key: 'lostDays',
                  label: 'Días perdidos',
                  color: '#f97316',
                },
              ]}
              data={lostDaysData}
              emptyMessage="No hay días perdidos registrados en los meses seleccionados."
            />
            <Breakdown
              title="Distribución por tipo de evento"
              subtitle={`${activeYear} · meses seleccionados`}
              rows={typeCounts}
            />
            {severityCounts.length > 0 && (
              <Breakdown
                title="Distribución por severidad"
                subtitle={`${activeYear} · investigaciones AT/EL`}
                rows={severityCounts}
              />
            )}
          </div>

          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--compact atel-period-table">
              <thead>
                <tr>
                  <th>Periodo</th>
                  <th>AT</th>
                  <th>EL</th>
                  <th>Incidentes</th>
                  <th>Total</th>
                  <th>Días perdidos</th>
                  {activeCompare !== null && <th>{activeCompare}</th>}
                </tr>
              </thead>
              <tbody>
                {periodRows.map((period) => {
                  const index = periodData.findIndex(
                    (item) => item.key === period.key,
                  );
                  const month = index + 1;
                  const at = selectedEvents.filter(
                    (event) =>
                      periodIndex(event, granularity) === index &&
                      event.type === 'AT',
                  ).length;
                  const el = selectedEvents.filter(
                    (event) =>
                      periodIndex(event, granularity) === index &&
                      event.type === 'EL',
                  ).length;
                  const incidents = selectedEvents.filter(
                    (event) =>
                      periodIndex(event, granularity) === index &&
                      event.type === 'Incidente',
                  ).length;
                  return (
                    <tr key={period.key}>
                      <td>
                        {granularity === 'month'
                          ? `${MONTH_LABELS[month - 1]} ${activeYear}`
                          : `${periodTitle(granularity, index)} ${activeYear}`}
                      </td>
                      <td>{at}</td>
                      <td>{el}</td>
                      <td>{incidents}</td>
                      <td>
                        <strong>{period.selectedCount}</strong>
                      </td>
                      <td>{period.lostDays}</td>
                      {activeCompare !== null && (
                        <td>{period.compareCount}</td>
                      )}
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
