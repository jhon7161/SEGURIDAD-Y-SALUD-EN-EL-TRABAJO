import { currentYear } from '../../../lib/year';
import { useAppSelector } from '../../../app/hooks';
import { CommitteeIndicators } from './CommitteeIndicators';
import { EmergencyIndicators } from './EmergencyIndicators';
import { Subnav } from '../../../components/Subnav';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import { useGetSstYearHoursQuery } from '../../api/tenantApi';
import { absenceDays, formatRatePer100k, monthLabel } from './indicatorData';
import { buildIndicatorMonthSnapshot } from './indicatorMonthly';
import { IndicatorMonthSelect } from './IndicatorMonthSelect';
import {
  INDICATOR_ALL_YEAR_VALUE,
  isMonthlyIndicatorPeriod,
  normalizeIndicatorMonthParam,
  resolveIndicatorMonth,
} from './indicatorPeriods';
import { useSstIndicatorData } from './useSstIndicatorData';
import { SstIndicatorComparisonView } from './SstIndicatorComparisonView';
import { AtelStatisticsPanel } from './components/AtelStatisticsPanel';
import { SstIndicatorPopulationPanel } from './SstIndicatorPopulationPanel';
import { useSstIndicatorFamilies } from './useSstIndicatorFamilies';
import { DOMAIN_STATUS_META } from './sstDomains';
import './measurements.css';
function percentText(value: number | null | undefined) {
  return value == null
    ? '—'
    : value.toLocaleString('es-CO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + ' %';
}
function FamilyMonthRow({
  year,
  month,
  label,
  process,
  keys,
}: {
  year: number;
  month: string;
  label: string;
  process: boolean;
  keys: string[];
}) {
  const data = useSstIndicatorFamilies(year, { month });
  const entries = process ? data.processRows : data.additionalResultRows;
  return (
    <tr>
      <th scope="row">{label}</th>
      {keys.map((key) => {
        const row = entries.find((r) => r.key === key);
        return (
          <td key={key}>
            {data.isError
              ? 'Error'
              : data.isLoading
                ? '…'
                : !row ||
                    row.periodUnavailable ||
                    !isMonthlyIndicatorPeriod(row.period)
                  ? '—'
                  : row.status === 'not_applicable'
                    ? 'No aplica'
                    : percentText(row.result)}
          </td>
        );
      })}
    </tr>
  );
}
const INDICATORS = [
  {
    code: '3.3.1',
    title: 'Frecuencia de accidentalidad',
    source: 'Investigaciones AT + autoevaluación',
    kind: 'Automático',
    monthly: true,
    description:
      'Fórmula: (número de AT / número de trabajadores) × 100. Toma los AT de 3.2.1 y el número de trabajadores de la autoevaluación.',
  },
  {
    code: '3.3.2',
    title: 'Severidad de accidentalidad',
    source: 'Investigaciones AT + autoevaluación',
    kind: 'Automático',
    monthly: true,
    description:
      'Fórmula: (días de incapacidad por AT + días cargados / número de trabajadores) × 100. Los días de incapacidad y cargados se toman de las investigaciones de 3.2.1 y 3.2.2.',
  },
  {
    code: '3.3.3',
    title: 'Mortalidad por accidente de trabajo',
    source: 'Investigaciones AT + autoevaluación',
    kind: 'Automático',
    monthly: false,
    description:
      'Fórmula: (AT mortales / total de AT) × 100. La condición de mortalidad se registra en la severidad del evento.',
  },
  {
    code: '3.3.4',
    title: 'Prevalencia de enfermedad laboral',
    source: 'Investigaciones EL + autoevaluación',
    kind: 'Automático',
    monthly: false,
    description:
      'Fórmula: (casos existentes de EL / promedio de trabajadores del periodo) × 100.000. Incluye casos de años anteriores que siguen activos.',
  },
  {
    code: '3.3.5',
    title: 'Incidencia de enfermedad laboral',
    source: 'Investigaciones EL + autoevaluación',
    kind: 'Automático',
    monthly: false,
    description:
      'Fórmula: (casos nuevos de EL / promedio de trabajadores del periodo) × 100.000. Solo cuenta los diagnósticos del periodo.',
  },
  {
    code: '3.3.6',
    title: 'Ausentismo por causa médica',
    source: 'Cuadro de turnos · incapacidad ARL y común',
    kind: 'Automático',
    monthly: true,
    description:
      'Fórmula: (días de incapacidad laboral o común / días programados) × 100. Cuenta una vez cada día por trabajador con incapacidad EPS o ARL en el cuadro de turnos.',
  },
];

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

const CURRENT_YEAR = currentYear;

export function TenantSstMeasurementsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2020 &&
    requestedYear <= 2100
      ? requestedYear
      : CURRENT_YEAR;
  const canManageShifts = useAppSelector(s => s.auth.context?.permissions.includes('nm.shift.manage'));
  const medicalAccess = useAppSelector(s => s.auth.context?.permissions.includes('sst.medical.read'));
  const previousYear = year - 1;
  const full = useMatrixFullscreen();
  const [annual, setAnnual] = useState(false);
  const monthKey = annual ? null : resolveIndicatorMonth(searchParams, year);
  const selectedMonthLabel = monthKey ? monthLabel(monthKey) : null;
  const [compareOpen, setCompareOpen] = useState(false);
  const { hash } = useLocation();
  const indicators = useSstIndicatorData(year);
  const { currentData: data } = useGetSstYearHoursQuery({ year });
  const {
    structureRows, structureSummary, processRows, additionalResultRows,
    isLoading: familiesLoading, isError: familiesError,
  } = useSstIndicatorFamilies(year, { month: monthKey });
  const yearOptions = useMemo(() => {
    const values = new Set<number>([year, CURRENT_YEAR + 1]);
    for (let offset = 0; offset <= 4; offset += 1) {
      if (CURRENT_YEAR - offset >= 2020) values.add(CURRENT_YEAR - offset);
    }
    return [...values].sort((a, b) => b - a);
  }, [year]);
  const months = useMemo(
    () =>
      [...(data?.months ?? [])]
        .filter(
          (item) =>
            item.scheduled_days > 0 ||
            item.common_incapacity_days > 0 ||
            item.work_incapacity_days > 0 ||
            item.soat_cases > 0 ||
            item.license_cases > 0 ||
            item.calamity_cases > 0,
        )
        .sort((a, b) => a.month.localeCompare(b.month)),
    [data?.months],
  );

  const totals = useMemo(
    () => ({
      scheduledDays: months.reduce(
        (total, item) => total + item.scheduled_days,
        0,
      ),
      common: months.reduce(
        (total, item) => total + item.common_incapacity_days,
        0,
      ),
      work: months.reduce(
        (total, item) => total + item.work_incapacity_days,
        0,
      ),
      totalIncapacity: months.reduce(
        (total, item) =>
          total + absenceDays(item).counted,
        0,
      ),
      absences: months.reduce((total, item) => total + item.absences, 0),
      soatCases: months.reduce((total, item) => total + item.soat_cases, 0),
      licenseCases: months.reduce(
        (total, item) => total + item.license_cases,
        0,
      ),
      calamityCases: months.reduce(
        (total, item) => total + item.calamity_cases,
        0,
      ),
    }),
    [months],
  );

  const monthSnapshot = monthKey
    ? buildIndicatorMonthSnapshot(indicators, monthKey)
    : null;
  const display = {
    workers: monthSnapshot?.workers ?? indicators.workers,
    frequency: monthSnapshot ? monthSnapshot.frequency : indicators.frequency,
    severity: monthSnapshot ? monthSnapshot.severity : indicators.severity,
    absenteeism: monthSnapshot
      ? monthSnapshot.absenteeism
      : indicators.absenteeism,
    atEvents: monthSnapshot
      ? monthSnapshot.atEvents
      : indicators.atEvents.length,
    lostDays: monthSnapshot ? monthSnapshot.lostDays : indicators.lostDays,
    chargedDays: monthSnapshot
      ? monthSnapshot.chargedDays
      : indicators.chargedDays,
    severityDays: monthSnapshot
      ? monthSnapshot.severityDays
      : indicators.severityDays,
    scheduledDays: monthSnapshot
      ? monthSnapshot.scheduledDays
      : totals.scheduledDays,
    commonIncapacityDays: monthSnapshot
      ? monthSnapshot.commonIncapacityDays
      : totals.common,
    workIncapacityDays: monthSnapshot
      ? monthSnapshot.workIncapacityDays
      : totals.work,
    totalIncapacityDays: monthSnapshot
      ? monthSnapshot.totalIncapacityDays
      : totals.totalIncapacity,
    soatCases: monthSnapshot ? monthSnapshot.soatCases : totals.soatCases,
    licenseCases: monthSnapshot
      ? monthSnapshot.licenseCases
      : totals.licenseCases,
    calamityCases: monthSnapshot
      ? monthSnapshot.calamityCases
      : totals.calamityCases,
    periodLabel: selectedMonthLabel ?? String(year),
  };
  const {
    applicable: structureApplicable,
    compliant: structureCompliant,
    pct: structurePct,
  } = structureSummary;
  function exportStructureCsv() {
    const header = [
      'Indicador',
      'Código',
      'Estado',
      'Puntaje',
      'Responsable',
      'Fecha límite',
      'Última evaluación',
      'Evidencia',
    ];
    const lines = structureRows.map((row) => [
      row.title,
      row.sourceCodes.length > 0 ? row.sourceCodes.join(' ') : row.code,
      DOMAIN_STATUS_META[row.status].label,
      String(row.score),
      row.responsible ?? '',
      row.dueDate ?? '',
      row.evaluatedAt ?? '',
      row.evidence ?? '',
    ]);
    const csv = [header, ...lines]
      .map((line) =>
        line
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(','),
      )
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `indicadores-estructura-${year}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  const resultByCode: Record<string, string> = {
    '3.3.1':
      display.frequency == null ? 'Sin datos' : percentText(display.frequency),
    '3.3.2':
      display.severity == null ? 'Sin datos' : percentText(display.severity),
    '3.3.3': percentText(indicators.mortality),
    '3.3.4':
      indicators.averageWorkers > 0
        ? percentText(indicators.prevalence / 1000)
        : 'Sin datos',
    '3.3.5':
      indicators.averageWorkers > 0
        ? percentText(indicators.incidence / 1000)
        : 'Sin datos',
    '3.3.6':
      display.absenteeism == null || !display.scheduledDays
        ? 'Sin datos'
        : percentText(display.absenteeism),
  };

  const detailByCode: Record<string, string> = {
    '3.3.1':
      display.frequency == null
        ? `Sin datos de accidentalidad${
            selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
          }`
        : `${countLabel(display.atEvents, 'AT', 'AT')} / ${display.workers} trabajadores`,
    '3.3.2':
      display.severity == null
        ? `Sin datos de accidentalidad${
            selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
          }`
        : `${display.lostDays} de incapacidad + ${display.chargedDays} cargados / ${display.workers} trabajadores`,
    '3.3.3': `${countLabel(indicators.fatalAtEvents.length, 'AT mortal', 'AT mortales')} / ${countLabel(indicators.atEvents.length, 'AT', 'AT')}${
      selectedMonthLabel ? ' · anual' : ''
    }`,
    '3.3.4': `${countLabel(indicators.prevalentElEvents.length, 'caso existente', 'casos existentes')} · promedio de ${indicators.averageWorkers} trabajadores${
      selectedMonthLabel ? ' · anual' : ''
    }`,
    '3.3.5': `${countLabel(indicators.newElEvents.length, 'caso nuevo', 'casos nuevos')} · promedio de ${indicators.averageWorkers} trabajadores${
      selectedMonthLabel ? ' · anual' : ''
    }`,
    '3.3.6':
      display.absenteeism == null || !display.scheduledDays
        ? `Sin cuadro de turnos${
            selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
          }`
        : `${display.totalIncapacityDays} días de incapacidad (${display.commonIncapacityDays} EPS · ${display.workIncapacityDays} ARL) / ${display.scheduledDays} días programados`,
  };

  function changeYear(nextYear: number) {
    setOffset(0);
    setCompareOpen(false);
    const next = new URLSearchParams(searchParams);
    if (hash && !next.has('grupo')) next.set('grupo', group);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  }

  function changeMonth(value: string) {
    setOffset(0);
    const next = new URLSearchParams(searchParams);
    if (hash && !next.has('grupo')) next.set('grupo', group);
    next.set('year', String(year));
    next.set(
      'mes',
      normalizeIndicatorMonthParam(value) ?? INDICATOR_ALL_YEAR_VALUE,
    );
    setSearchParams(next, { replace: true });
  }

  const series = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => {
        const key = year + '-' + String(index + 1).padStart(2, '0');
        const value = buildIndicatorMonthSnapshot(indicators, key).absenteeism;
        return {
          key,
          value,
          label: new Date(year, index, 1)
            .toLocaleString('es-CO', { month: 'short' })
            .slice(0, 3),
        };
      }),
    [indicators, year],
  );
  const ceiling = Math.max(
    1,
    ...series.map((point) => Math.ceil(point.value ?? 0)),
  );
  const groups = [
    ['estructura', 'Estructura'],
    ['proceso', 'Proceso'],
    ['resultado', 'Resultado'],
    ['resultado-decreto', 'Otros'],
    ['analisis-atel', 'Análisis AT/EL'],
  ] as const;
  const requested = searchParams.get('grupo') ?? hash.slice(1);
  const group = groups.find(([key]) => key === requested)?.[0] ?? 'resultado';
  const [offset, setOffset] = useState(0);
  const useResults = group === 'resultado';
  const pending = useResults ? indicators.isLoading : familiesLoading;
  const unavailable = useResults ? indicators.isError : familiesError;
  const hasShiftData = monthSnapshot ? monthSnapshot.hasHours : months.length > 0;
  const rows = group === 'proceso' ? processRows : additionalResultRows;
  const total =
    group === 'resultado'
      ? INDICATORS.length
      : group === 'estructura'
        ? structureRows.length
        : rows.length;
  const size = 6;
  const start = Math.min(
    offset,
    Math.max(0, Math.floor((total - 1) / size) * size),
  );
  function switchGroup(key: string) {
    const next = new URLSearchParams(searchParams);
    next.set('grupo', key);
    setOffset(0);
    setSearchParams(next, { replace: true });
  }
  useEffect(() => {
    if (!hash || hash.slice(1) !== group) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(group)?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [group, hash]);
  return (
    <section
      id={group}
      className="panel measure-board"
      aria-label="Indicadores SG-SST"
    >
      {compareOpen && (
        <SstIndicatorComparisonView
          open
          year={year}
          initialFamily={
            group === 'estructura' || group === 'proceso' ? group : 'resultado'
          }
          onClose={() => setCompareOpen(false)}
        />
      )}

      <header className="measure-tools">
        <div>
          <span className="module-chip">SST · Indicadores 3.3</span>
          <h2>{group === 'estructura' ? 'Indicadores de estructura'
            : group === 'proceso' ? 'Indicadores de proceso'
            : group === 'analisis-atel' ? 'Análisis AT/EL'
            : group === 'resultado-decreto' ? 'Otros indicadores de resultado'
            : 'Indicadores 3.3: accidentalidad y ausentismo'}</h2>
        </div>
        <label className="field">
          <span>Vigencia</span>
          <select
            className="input"
            value={year}
            onChange={(event) => changeYear(Number(event.target.value))}
          >
            {yearOptions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        {!annual && group !== 'analisis-atel' && group !== 'estructura' && (
          <IndicatorMonthSelect
            variant="field"
            year={year}
            month={monthKey}
            onChange={changeMonth}
            label="Periodo mensual"
            ariaLabel="Periodo mensual"
          />
        )}
        {group !== 'analisis-atel' && (
          <>
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => setAnnual(!annual)}
            >
              {annual ? 'Ver tarjetas' : 'Matriz anual'}
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setCompareOpen(true)}
            >
              Comparar con {previousYear}
            </button>
          </>
        )}
      </header>
      <Subnav>
        <nav className="measure-groups" aria-label="Grupos de indicadores">
          {groups.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={group === key}
              onClick={() => switchGroup(key)}
            >
              {label}
            </button>
          ))}
        </nav>
      </Subnav>
      {group !== 'analisis-atel' && pending && (
        <p role="status">Actualizando indicadores de {year}…</p>
      )}
      {group !== 'analisis-atel' && unavailable && !pending && (
        <p role="alert">Faltan datos de {year}. Revisa la conexión o los permisos antes de usar los resultados.</p>
      )}
      {group === 'estructura' && !pending && (
        <div className="measure-tools">
          <div className="row-actions">
            <span className="badge badge--none">
              Cumplen {structureCompliant} de {structureApplicable} ·{' '}
              {structurePct.toFixed(0)} %
            </span>
            <button
              type="button"
              className="button button--ghost button--small"
              disabled={unavailable}
              onClick={exportStructureCsv}
            >
              Exportar estructura CSV
            </button>
            <progress aria-label="Cumplimiento de estructura" max={100} value={structurePct} />
          </div>
        </div>
      )}
      {group === 'analisis-atel' ? (
        <div className="measure-atel-analysis">
          <AtelStatisticsPanel
            initialYear={year}
            initialCompareYear={year - 1}
          />
        </div>
      ) : pending || (useResults && unavailable) ? null : annual ? (
        <div className="panel measure-year" data-expanded={full.expanded}>
          <div className="measure-tools">
            <h3>Matriz anual · {year}</h3>
            {full.button}
          </div>
          <CommitteeIndicators year={year} group={group} />
          <EmergencyIndicators year={year} group={group} annual />
          {group === 'estructura' ? (
            <>
              <p>Evaluación anual sin historial mensual.</p>
              <div
                className="measure-scroll"
                style={
                  full.expanded
                    ? { maxHeight: 'calc(100dvh - 180px)' }
                    : undefined
                }
                tabIndex={0}
              >
                <table aria-label="Estructura anual">
                  <thead>
                    <tr>
                      {[
                        'Indicador',
                        'Estado',
                        'Puntaje',
                        'Responsable',
                        'Vencimiento',
                        'Última evaluación',
                      ].map((title) => (
                        <th scope="col" key={title}>
                          {title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {structureRows.map((row) => (
                      <tr key={row.key}>
                        <th scope="row">
                          {row.code} · {row.indicator}
                        </th>
                        <td>
                          <span
                            className={`badge ${DOMAIN_STATUS_META[row.status].className}`}
                          >
                            {DOMAIN_STATUS_META[row.status].label}
                          </span>
                        </td>
                        <td>{row.score}</td>
                        <td>{row.responsible || '—'}</td>
                        <td>{formatDateOnly(row.dueDate)}</td>
                        <td>
                          {row.evaluatedAt
                            ? formatDateTime(row.evaluatedAt)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <p>
                — Sin dato mensual. Los indicadores anuales solo aparecen en el
                consolidado.
              </p>
              <div
                className="measure-scroll"
                style={
                  full.expanded
                    ? { maxHeight: 'calc(100dvh - 180px)' }
                    : undefined
                }
                tabIndex={0}
              >
                <table aria-label={`Indicadores de ${year}`}>
                  <thead>
                    <tr>
                      <th scope="col">Mes</th>
                      {group === 'resultado'
                        ? INDICATORS.map((item) => (
                            <th scope="col" key={item.code}>
                              {item.title}
                            </th>
                          ))
                        : rows.map((row) => (
                            <th scope="col" key={row.key}>
                              <Link className="sst-standard-link"
                                to={`/app/sst?seccion=estandares&estandar=${row.code}&year=${year}`}
                                title={`Abrir estándar ${row.code} de ${year}`}>
                                {row.indicator}
                              </Link>
                            </th>
                          ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 12 }, (_, i) => {
                      const month = year + '-' + String(i + 1).padStart(2, '0');
                      const label = new Date(year, i, 1).toLocaleString(
                        'es-CO',
                        { month: 'long' },
                      );
                      if (group !== 'resultado')
                        return (
                          <FamilyMonthRow
                            key={month}
                            year={year}
                            month={month}
                            label={label}
                            process={group === 'proceso'}
                            keys={rows.map((row) => row.key)}
                          />
                        );
                      const snapshot = buildIndicatorMonthSnapshot(
                        indicators,
                        month,
                      );
                      const values: Record<string, number | null | undefined> =
                        {
                          '3.3.1': snapshot.frequency,
                          '3.3.2': snapshot.severity,
                          '3.3.6': snapshot.absenteeism,
                        };
                      return (
                        <tr key={month}>
                          <th scope="row">{label}</th>
                          {INDICATORS.map((item) => (
                            <td key={item.code}>
                              {percentText(values[item.code])}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">Anual</th>
                      {group === 'resultado'
                        ? INDICATORS.map((item) => (
                            <td key={item.code}>{resultByCode[item.code]}</td>
                          ))
                        : rows.map((row) => (
                            <td key={row.key}>
                              {row.status === 'not_applicable'
                                ? 'No aplica'
                                : percentText(row.result)}
                            </td>
                          ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          <CommitteeIndicators year={year} group={group} month={monthKey} />
          <EmergencyIndicators year={year} group={group} month={monthKey} />
          <div className="measure-cards" key={group + year + monthKey + start}>
            {group === 'resultado'
              ? INDICATORS.map((item) => (
                  <article key={item.code} data-indicator={item.code}>
                    <small>
                      {item.code} ·{' '}
                      {item.monthly
                        ? selectedMonthLabel ? `Mensual · ${selectedMonthLabel}` : `Acumulado ${year}`
                        : `Anual · ${year}`}
                    </small>
                    <h3>{item.title}</h3>
                    <strong>{resultByCode[item.code]}</strong>
                    <details>
                      <summary>Ver cálculo</summary>
                      <p>{detailByCode[item.code]}</p>
                      {(item.code === '3.3.4' || item.code === '3.3.5') &&
                        indicators.averageWorkers > 0 && (
                          <p>
                            Porcentaje = casos{' '}
                            {item.code === '3.3.5' ? 'nuevos' : 'existentes'} ÷
                            promedio de trabajadores × 100. Tasa equivalente de{' '}
                            {formatRatePer100k(
                              item.code === '3.3.5'
                                ? indicators.incidence
                                : indicators.prevalence,
                            )}
                            .
                          </p>
                        )}
                      <p>{item.description}</p>
                      <p>Fuente · {item.source}</p>
                    </details>
                  </article>
                ))
              : group === 'estructura'
                ? structureRows.slice(start, start + size).map((row) => {
                    const meta = DOMAIN_STATUS_META[row.status];
                    return (
                      <article key={row.key}>
                        <small>
                          {row.sourceCodes.join(', ') || row.code} · {year}
                        </small>
                        <h3><Link className="sst-standard-link" to={`/app/sst?seccion=estandares&estandar=${row.code}&year=${year}`}>{row.indicator}</Link></h3>
                        <div>
                          <span className={`badge ${meta.className}`}>
                            {meta.label}
                          </span>{' '}
                          · Puntaje {row.score}
                        </div>
                        <details>
                          <summary>Ver evidencia</summary>
                          <p>
                            {row.responsible ?? 'Sin responsable'} · Vence{' '}
                            {formatDateOnly(row.dueDate)}
                          </p>
                          <p>{row.evidence || 'Sin evidencia'}</p>
                          {row.evaluatedAt && (
                            <p>Evaluado el {formatDateTime(row.evaluatedAt)}</p>
                          )}

                          {row.actionPath && (
                            <p>
                              <Link to={row.actionPath}>
                                {row.actionLabel || 'Abrir acción'}
                              </Link>
                            </p>
                          )}
                        </details>
                      </article>
                    );
                  })
                : rows.slice(start, start + size).map((row) => (
                    <article key={row.key}>
                      <small>
                        {row.isCustom ? 'Propio' : row.code} · {row.period} ·{' '}
                        {selectedMonthLabel &&
                        isMonthlyIndicatorPeriod(row.period)
                          ? selectedMonthLabel
                          : year}
                      </small>
                      <h3><Link className="sst-standard-link" to={`/app/sst?seccion=estandares&estandar=${row.code}&year=${year}`}>{row.indicator}</Link></h3>
                      <strong>
                        {row.periodUnavailable
                          ? 'Sin apertura mensual'
                          : row.result != null
                            ? percentText(row.result)
                            : row.status === 'not_applicable'
                              ? 'No aplica'
                              : monthKey && isMonthlyIndicatorPeriod(row.period)
                                ? 'Sin datos del mes'
                                : 'Por consolidar'}
                      </strong>
                      <span>Meta {row.goal} %</span>
                      <details>
                        <summary>Ver fórmula</summary>
                        <p>{row.formula}</p>
                        <p>{row.responsible}</p>
                      </details>
                    </article>
                  ))}
            {!total && <p>Sin indicadores disponibles para esta vigencia.</p>}
          </div>
          {group === 'resultado' && (
            <section aria-label="Datos del cuadro de turnos">
              <h3>Cuadro de turnos · incapacidad ARL y común</h3>
              <p>Trabajadores (denominador) · {display.workers || 'Sin dato'}</p>
              <div className="measure-scroll" tabIndex={0}>
                <table aria-label="Novedades del periodo">
                  <thead>
                    <tr>
                      <th scope="col">Periodo</th>
                      <th scope="col">Días programados</th>
                      <th scope="col">Días EPS</th>
                      <th scope="col">Días ARL</th>
                      <th scope="col">Casos SOAT</th>
                      <th scope="col">Licencias</th>
                      <th scope="col">Calamidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">{display.periodLabel}</th>
                      {[
                        display.scheduledDays, display.commonIncapacityDays, display.workIncapacityDays,
                        display.soatCases, display.licenseCases, display.calamityCases,
                      ].map((value, index) => <td key={index}>{hasShiftData ? value : '—'}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
              {canManageShifts && (
                <Link to="/app/turnos" className="button button--ghost button--small">
                  Abrir cuadro de turnos
                </Link>
              )}
              {!hasShiftData && <p>Sin datos de turnos para este periodo.</p>}
            </section>
          )}
          {group === 'resultado' && (
            <div className="metric-overview">
              <section className="metric-history">
                <h3>Ausentismo médico · {year}</h3>
                {medicalAccess && <Link to={'/app/sst/salud?seccion=sve&vista=ausentismo&year=' + year}>Revisar incapacidades y enfermedad laboral en SVE</Link>}
                {series.some((point) => point.value != null) ? (
                  <>
                    <svg
                      viewBox="0 0 600 130"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {[10, 65, 120].map((y) => (
                        <path key={y} d={'M0 ' + y + 'h600'} stroke="#384970" />
                      ))}
                      {series.map(({ value, key }, index) => {
                        if (value == null) return null;
                        const x = 25 + 50 * index,
                          y = 120 - (110 * value) / ceiling;
                        const previous = series[index - 1]?.value;
                        return (
                          <g key={key}>
                            {previous != null && (
                              <line
                                x1={x - 50}
                                y1={120 - (110 * previous) / ceiling}
                                x2={x}
                                y2={y}
                                stroke="currentColor"
                                strokeWidth={3}
                              />
                            )}
                            <circle
                              cx={x}
                              cy={y}
                              r={key === monthKey ? 7 : 4}
                              fill="currentColor"
                              stroke="white"
                            />
                          </g>
                        );
                      })}
                    </svg>
                    <div className="metric-months">
                      {series.map((point) => (
                        <button
                          type="button"
                          key={point.key}
                          onClick={() => changeMonth(point.key)}
                          aria-pressed={monthKey === point.key}
                          title={monthLabel(point.key)}
                        >
                          {point.label}
                          <span>{percentText(point.value)}</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>
                    Sin registros mensuales de ausentismo para esta vigencia.
                  </p>
                )}
              </section>
            </div>
          )}
          {total > size && (
            <footer className="measure-tools">
              <button
                type="button"
                className="button button--ghost"
                disabled={!start}
                onClick={() => setOffset(start - size)}
              >
                Anterior
              </button>
              <span role="status">
                {start + 1}–{Math.min(start + size, total)} de {total}
              </span>
              <button
                type="button"
                className="button button--ghost"
                disabled={start + size >= total}
                onClick={() => setOffset(start + size)}
              >
                Siguiente
              </button>
            </footer>
          )}
        </>
      )}
      <div style={{ marginTop: 16 }}>
        <SstIndicatorPopulationPanel key={year} year={year} />
      </div>
    </section>
  );
}
