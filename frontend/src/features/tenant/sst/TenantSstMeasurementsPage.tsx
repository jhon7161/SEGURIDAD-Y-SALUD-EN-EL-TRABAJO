import { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import { useGetSstYearHoursQuery } from '../../api/tenantApi';
import {
  formatIndicator,
  formatRatePer100k,
  monthLabel,
} from './indicatorData';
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
import { useSstIndicatorFamilies } from './useSstIndicatorFamilies';
import { DOMAIN_STATUS_META } from './sstDomains';
import './measurements.css';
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
      'Fórmula: (días de incapacidad laboral o común / días programados) × 100. Suma las incapacidades de origen laboral (ARL) y común (EPS) del cuadro de turnos.',
  },
];

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

const CURRENT_YEAR = new Date().getFullYear();

export function TenantSstMeasurementsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2000 &&
    requestedYear <= 2100
      ? requestedYear
      : CURRENT_YEAR;
  const previousYear = year - 1;
  const monthKey = resolveIndicatorMonth(searchParams, year);
  const selectedMonthLabel = monthKey ? monthLabel(monthKey) : null;
  const [compareOpen, setCompareOpen] = useState(false);
  const { hash } = useLocation();
  const indicators = useSstIndicatorData(year);
  const { data } = useGetSstYearHoursQuery({ year });
  const { structureRows, structureSummary, processRows, additionalResultRows } =
    useSstIndicatorFamilies(year, { month: monthKey });
  const yearOptions = useMemo(() => {
    const values = new Set<number>([year]);
    for (let offset = 0; offset < 4; offset += 1) {
      values.add(CURRENT_YEAR - offset);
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
          total + item.common_incapacity_days + item.work_incapacity_days,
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
      display.frequency == null
        ? 'Sin datos'
        : formatIndicator(display.frequency),
    '3.3.2':
      display.severity == null
        ? 'Sin datos'
        : formatIndicator(display.severity),
    '3.3.3': formatIndicator(indicators.mortality),
    '3.3.4': formatRatePer100k(indicators.prevalence),
    '3.3.5': formatRatePer100k(indicators.incidence),
    '3.3.6':
      display.absenteeism == null
        ? 'Sin datos'
        : formatIndicator(display.absenteeism),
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
      display.absenteeism == null
        ? `Sin cuadro de turnos${
            selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
          }`
        : `${display.totalIncapacityDays} días de incapacidad (${display.commonIncapacityDays} EPS + ${display.workIncapacityDays} ARL) / ${display.scheduledDays} días programados`,
  };

  function changeYear(nextYear: number) {
    setOffset(0);
    setCompareOpen(false);
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  }

  function changeMonth(value: string) {
    setOffset(0);
    const next = new URLSearchParams(searchParams);
    next.set('year', String(year));
    next.set(
      'mes',
      normalizeIndicatorMonthParam(value) ?? INDICATOR_ALL_YEAR_VALUE,
    );
    setSearchParams(next, { replace: true });
  }

  const groups = [
    ['resultado', 'Resultados 3.3'],
    ['resultado-decreto', 'Otros resultados'],
    ['proceso', 'Proceso'],
    ['estructura', 'Estructura'],
  ] as const;
  const requested = searchParams.get('grupo') ?? hash.slice(1);
  const group = groups.find(([key]) => key === requested)?.[0] ?? 'resultado';
  const [offset, setOffset] = useState(0);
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
  return (
    <section className="panel measure-board" aria-label="Indicadores SG-SST">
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
        <h2>Indicadores SG-SST</h2>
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
        <IndicatorMonthSelect
          variant="field"
          year={year}
          month={monthKey}
          onChange={changeMonth}
          label="Periodo mensual"
          ariaLabel="Periodo mensual"
        />
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => setCompareOpen(true)}
        >
          Comparar con {previousYear}
        </button>
      </header>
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
      {group === 'estructura' && (
        <div className="measure-tools">
          <div className="row-actions">
            <span className="badge badge--none">
              {structureCompliant} de {structureApplicable} cumplen ·{' '}
              {structurePct.toFixed(0)} %
            </span>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={exportStructureCsv}
            >
              Exportar estructura CSV
            </button>
          </div>
        </div>
      )}
      <div className="measure-cards" key={group + year + monthKey + start}>
        {group === 'resultado'
          ? INDICATORS.map((item) => (
              <article key={item.code}>
                <small>
                  {item.code} ·{' '}
                  {item.monthly ? selectedMonthLabel || 'Acumulado' : 'Anual'} ·{' '}
                  {year}
                </small>
                <h3>{item.title}</h3>
                <strong>{resultByCode[item.code]}</strong>
                <details>
                  <summary>Ver cálculo</summary>
                  <p>{detailByCode[item.code]}</p>
                  <p>{item.description}</p>
                  <p>Fuente · {item.source}</p>
                  <Link
                    to={`/app/sst?seccion=estandares&estandar=${item.code}&year=${year}&tab=registro`}
                  >
                    Ver estándar
                  </Link>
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
                    <h3>{row.indicator}</h3>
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
                      <Link
                        to={`/app/sst?seccion=estandares&estandar=${row.code}&year=${year}&tab=registro`}
                      >
                        Ver estándar
                      </Link>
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
                    {selectedMonthLabel && isMonthlyIndicatorPeriod(row.period)
                      ? selectedMonthLabel
                      : year}
                  </small>
                  <h3>{row.indicator}</h3>
                  <strong>
                    {row.periodUnavailable
                      ? 'Sin apertura mensual'
                      : row.result != null
                        ? formatIndicator(row.result)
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
                    <Link
                      to={`/app/sst?seccion=estandares&estandar=${!row.isCustom && /^\d+\.\d+\.\d+$/.test(row.code) ? row.code : '6.1.1'}&year=${year}&tab=registro`}
                    >
                      Ver estándar
                    </Link>
                  </details>
                </article>
              ))}
        {!total && <p>Sin indicadores disponibles para esta vigencia.</p>}
      </div>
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
    </section>
  );
}
