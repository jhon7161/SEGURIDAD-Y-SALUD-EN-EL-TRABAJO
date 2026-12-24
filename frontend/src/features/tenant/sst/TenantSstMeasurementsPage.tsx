import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import {
  useGetSstYearHoursQuery,
} from '../../api/tenantApi';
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
import { SstIndicatorFamilyCards } from './SstIndicatorFamilyCards';
import { SstIndicatorPopulationPanel } from './SstIndicatorPopulationPanel';
import { SstIndicatorComparisonView } from './SstIndicatorComparisonView';
import { useSstIndicatorFamilies } from './useSstIndicatorFamilies';
import { DOMAIN_STATUS_META } from './sstDomains';
import { AtelStatisticsPanel } from './components/AtelStatisticsPanel';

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

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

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
  const { data, isLoading } = useGetSstYearHoursQuery({ year });
  const {
    structureRows,
    structureSummary,
    processRows,
    additionalResultRows,
  } = useSstIndicatorFamilies(year, { month: monthKey });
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

  const visibleMonths = monthKey
    ? months.filter((item) => item.month === monthKey)
    : months;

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
  const hasMonthHours = Boolean(selectedMonthLabel && monthSnapshot?.hasHours);

  const {
    applicable: structureApplicable,
    compliant: structureCompliant,
    partial: structurePartial,
    nonCompliant: structureNonCompliant,
    pending: structurePending,
    notApplicable: structureNotApplicable,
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

  useEffect(() => {
    if (!hash) return;
    const id = hash.slice(1);
    let frameId: number;
    let attempts = 0;
    let timeout: number | undefined;
    const scroll = () => {
      const target = document.getElementById(id);
      if (!target) {
        if (attempts++ < 60) frameId = requestAnimationFrame(scroll);
        return;
      }
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Reintenta tras la carga de datos para compensar cambios de altura.
      timeout = window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ block: 'start' });
      }, 600);
    };
    frameId = requestAnimationFrame(scroll);
    return () => {
      cancelAnimationFrame(frameId);
      if (timeout) window.clearTimeout(timeout);
    };
  }, [hash]);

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
    setCompareOpen(false);
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  }

  function changeMonth(value: string) {
    const next = new URLSearchParams(searchParams);
    next.set('year', String(year));
    next.set(
      'mes',
      normalizeIndicatorMonthParam(value) ?? INDICATOR_ALL_YEAR_VALUE,
    );
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="panel panel--module">
      {compareOpen && (
        <SstIndicatorComparisonView
          open
          year={year}
          initialFamily="resultado"
          onClose={() => setCompareOpen(false)}
        />
      )}
      <div className="module-heading">
        <div>
          <span className="module-chip">SST · Indicadores 3.3</span>
          <h2>Indicadores 3.3: accidentalidad y ausentismo</h2>
          <p>
            {selectedMonthLabel
              ? `Resultados de ${selectedMonthLabel} en los indicadores mensuales (3.3.1, 3.3.2, 3.3.6 y el proceso mensual); los anuales conservan su acumulado de ${year}.`
              : `Resultados de todo el año ${year} calculados con las fórmulas del artículo 30 de la Resolución 0312 de 2019.`}{' '}
            Los eventos se toman de las investigaciones AT/EL y el número de
            trabajadores de la autoevaluación vigente. Activa la comparación
            para contrastar con el año anterior.
          </p>
        </div>
        <div className="row-actions">
          <label className="field">
            <span>Año de los indicadores</span>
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
          <Link to="/app/turnos" className="button button--ghost button--small">
            Abrir cuadro de turnos
          </Link>
          <Link
            to="/app/sst?seccion=mapa"
            className="button button--ghost button--small"
          >
            Ver autoevaluación
          </Link>
          <Link
            to="/app/sst?seccion=estandares&estandar=6.1.1&tab=registro"
            className="button button--primary button--small"
          >
            Abrir indicadores 6.1.1
          </Link>
        </div>
      </div>

      <div style={{ padding: '0 16px 16px' }}>
        <SstIndicatorFamilyCards />
      </div>

      <div style={{ padding: '0 16px 16px' }}>
        <SstIndicatorPopulationPanel year={year} />
      </div>

      <div id="resultado" style={{ padding: '0 16px 6px' }}>
        <span className="eyebrow">
          Resultado · {display.periodLabel} · estándares 3.3.1 a 3.3.6
        </span>
      </div>

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Trabajadores (denominador)</span>
          <strong className="stat-value">{display.workers}</strong>
          <span className="table-secondary">
            {selectedMonthLabel
              ? monthSnapshot?.hasHours
                ? `Trabajadores del mes (${display.workers}) · cuadro de turnos`
                : `Sin cuadro de turnos del mes; se usa el total anual (${display.workers})`
              : indicators.workerSourceLabel}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Frecuencia de accidentalidad</span>
          <strong className="stat-value">
            {display.frequency == null
              ? 'Sin datos'
              : formatIndicator(display.frequency)}
          </strong>
          <span className="table-secondary">
            {display.frequency == null
              ? `Sin datos de accidentalidad${
                  selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
                }`
              : `${countLabel(display.atEvents, 'AT', 'AT')} en ${display.periodLabel}`}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Severidad de accidentalidad</span>
          <strong className="stat-value">
            {display.severity == null
              ? 'Sin datos'
              : formatIndicator(display.severity)}
          </strong>
          <span className="table-secondary">
            {display.severity == null
              ? `Sin datos de accidentalidad${
                  selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
                }`
              : `${display.lostDays} de incapacidad + ${display.chargedDays} cargados${
                  selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
                }`}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Mortalidad por AT</span>
          <strong className="stat-value">
            {formatIndicator(indicators.mortality)}
          </strong>
          <span className="table-secondary">
            {countLabel(
              indicators.fatalAtEvents.length,
              'AT mortal',
              'AT mortales',
            )}
            {selectedMonthLabel ? ' · anual' : ''}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Prevalencia de EL</span>
          <strong className="stat-value">
            {formatRatePer100k(indicators.prevalence)}
          </strong>
          <span className="table-secondary">
            {countLabel(
              indicators.prevalentElEvents.length,
              'caso existente',
              'casos existentes',
            )}{' '}
            · promedio de {indicators.averageWorkers} trabajadores
            {selectedMonthLabel ? ' · anual' : ''}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Incidencia de EL</span>
          <strong className="stat-value">
            {formatRatePer100k(indicators.incidence)}
          </strong>
          <span className="table-secondary">
            {countLabel(
              indicators.newElEvents.length,
              'caso nuevo',
              'casos nuevos',
            )}{' '}
            · promedio de {indicators.averageWorkers} trabajadores
            {selectedMonthLabel ? ' · anual' : ''}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Ausentismo por causa médica</span>
          <strong className="stat-value">
            {display.absenteeism == null
              ? 'Sin datos'
              : formatIndicator(display.absenteeism)}
          </strong>
          <span className="table-secondary">
            {display.absenteeism == null
              ? `Sin cuadro de turnos${
                  selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
                }`
              : `${display.totalIncapacityDays} de ${display.scheduledDays} días programados (${display.commonIncapacityDays} EPS + ${display.workIncapacityDays} ARL)${
                  selectedMonthLabel ? ` en ${selectedMonthLabel}` : ''
                }`}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Casos SOAT</span>
          <strong className="stat-value">{display.soatCases}</strong>
          <span className="table-secondary">
            {selectedMonthLabel && !hasMonthHours
              ? `Sin cuadro de turnos en ${selectedMonthLabel}`
              : `Casos registrados en ${display.periodLabel}`}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Licencias</span>
          <strong className="stat-value">{display.licenseCases}</strong>
          <span className="table-secondary">
            {selectedMonthLabel && !hasMonthHours
              ? `Sin cuadro de turnos en ${selectedMonthLabel}`
              : `Novedades de licencia en ${display.periodLabel}`}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Calamidad</span>
          <strong className="stat-value">{display.calamityCases}</strong>
          <span className="table-secondary">
            {selectedMonthLabel && !hasMonthHours
              ? `Sin cuadro de turnos en ${selectedMonthLabel}`
              : `Casos de calamidad en ${display.periodLabel}`}
          </span>
        </article>
      </div>

      <div className="form-section" style={{ margin: '0 16px 16px' }}>
        <Alert tone="info" title="Origen de los datos">
          Los seis indicadores de accidentalidad y enfermedad laboral se
          calculan automáticamente con las investigaciones de{' '}
          <strong>3.2.1</strong> y <strong>3.2.2</strong>. La frecuencia y la
          severidad usan el número de trabajadores de la autoevaluación o, si
          falta, del cuadro de turnos; la severidad suma días de incapacidad y
          días cargados. La prevalencia y la incidencia se expresan por cada
          100.000 trabajadores y usan el promedio mensual del cuadro de turnos.
          El <strong>ausentismo (3.3.6)</strong> suma las incapacidades de origen
          laboral (ARL) y común (EPS) frente a los días programados. El filtro
          mensual aplica a los indicadores con periodicidad mensual (3.3.1,
          3.3.2, 3.3.6 y proceso mensual); 3.3.3, 3.3.4 y 3.3.5 son anuales y
          conservan su acumulado del año. La periodicidad oficial se conserva
          en el estándar 6.1.1.
        </Alert>
      </div>

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Indicador</th>
              <th>Resultado {display.periodLabel}</th>
              <th>Datos usados</th>
              <th>Fuente principal</th>
              <th>Fórmula y modo</th>
              <th>Abrir</th>
            </tr>
          </thead>
          <tbody>
            {INDICATORS.map((indicator) => (
              <tr key={indicator.code}>
                <td>
                  <div className="table-primary">{indicator.title}</div>
                  <div className="table-secondary">{indicator.code}</div>
                </td>
                <td>
                  <strong className="sst-measurement-table__result">
                    {resultByCode[indicator.code]}
                  </strong>
                  <div className="table-secondary">
                    {indicator.monthly
                      ? selectedMonthLabel
                        ? `Mensual · ${selectedMonthLabel}`
                        : `Mensual · año ${year}`
                      : `Anual · ${year}`}
                  </div>
                </td>
                <td>{detailByCode[indicator.code]}</td>
                <td>{indicator.source}</td>
                <td>
                  <div>{indicator.description}</div>
                  <span className="badge badge--self-compliant">
                    {indicator.kind}
                  </span>
                </td>
                <td>
                  <Link
                    to={`/app/sst?seccion=estandares&estandar=${indicator.code}&tab=registro`}
                    className="button button--ghost button--small"
                  >
                    Ver estándar
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {additionalResultRows.length > 0 && (
        <div
          className="form-section"
          id="resultado-decreto"
          style={{ margin: '16px' }}
        >
          <div className="form-section-heading">
            <div>
              <span className="module-chip">Resultado · Decreto 1072</span>
              <h3>Otros indicadores de resultado</h3>
              <p>
                Aspectos del artículo 2.2.4.6.22 del Decreto 1072 que
                complementan los seis indicadores mínimos de la Resolución
                0312. Se sincronizan con las filas de resultado del estándar
                6.1.1, incluidos los indicadores propios.
              </p>
            </div>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Indicador</th>
                  <th>Estándar</th>
                  <th className="table-number">Meta</th>
                  <th>Periodo</th>
                  <th>Responsable</th>
                  <th className="table-number">Resultado</th>
                  <th>Fórmula</th>
                </tr>
              </thead>
              <tbody>
                {additionalResultRows.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <div className="table-primary">{row.indicator}</div>
                      <div className="table-secondary">
                        {row.isCustom ? 'Propio' : '6.1.1'}
                      </div>
                    </td>
                                        <td>
                      {!row.isCustom && /^\d+\.\d+\.\d+$/.test(row.code) ? (
                        <Link
                          to={`/app/sst?seccion=estandares&estandar=${row.code}&year=${year}&tab=registro&seccion=resultado-decreto`}
                          className="sst-standard-link"
                        >
                          {row.code}
                        </Link>
                      ) : (
                        <span className="table-secondary">
                          {row.isCustom ? '6.1.1' : row.code}
                        </span>
                      )}
                    </td>
                    <td className="table-number">{row.goal} %</td>
                    <td>{row.period}</td>
                    <td>{row.responsible}</td>
                    <td className="table-number">
                      {row.periodUnavailable ? (
                        <span
                          className="table-secondary"
                          title={row.detail ?? undefined}
                        >
                          Sin apertura mensual
                        </span>
                      ) : row.result == null ? (
                        <span className="table-secondary">
                          {row.status === 'not_applicable'
                            ? 'No aplica'
                            : monthKey && isMonthlyIndicatorPeriod(row.period)
                              ? 'Sin datos del mes'
                              : 'Por consolidar'}
                        </span>
                      ) : (
                        formatIndicator(row.result)
                      )}
                    </td>
                    <td className="table-secondary">{row.formula}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}


      <div className="form-section" id="proceso" style={{ margin: '16px' }}>
        <div className="form-section-heading">
          <div>
            <span className="module-chip">Proceso</span>
            <h3>Indicadores de proceso</h3>
            <p>
              Definiciones y resultados registrados en el estándar 6.1.1. Para
              cambiar una meta, el periodo o el resultado edita la matriz de
              6.1.1; esta vista lee la misma fuente y no duplica la información.
              Los indicadores propios agregados aparecen aquí automáticamente.
              {selectedMonthLabel
                ? ` Los indicadores con periodicidad mensual muestran ${selectedMonthLabel}; los demás conservan su resultado anual.`
                : ''}
            </p>
          </div>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Indicador</th>
                <th>Estándar</th>
                <th className="table-number">Meta</th>
                <th>Periodo</th>
                <th>Responsable</th>
                <th className="table-number">Resultado</th>
                <th>Fórmula</th>
              </tr>
            </thead>
            <tbody>
              {processRows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <div className="table-primary">{row.indicator}</div>
                    {row.isCustom && (
                      <div className="table-secondary">Propio</div>
                    )}
                  </td>
                                    <td>
                    {!row.isCustom && /^\d+\.\d+\.\d+$/.test(row.code) ? (
                      <Link
                        to={`/app/sst?seccion=estandares&estandar=${row.code}&year=${year}&tab=registro&seccion=proceso`}
                        className="sst-standard-link"
                      >
                        {row.code}
                      </Link>
                    ) : (
                      <span className="table-secondary">
                        {row.isCustom ? '6.1.1' : row.code}
                      </span>
                    )}
                  </td>
                  <td className="table-number">{row.goal} %</td>
                  <td>{row.period}</td>
                  <td>{row.responsible}</td>
                  <td className="table-number">
                    {row.periodUnavailable ? (
                      <span
                        className="table-secondary"
                        title={row.detail ?? undefined}
                      >
                        Sin apertura mensual
                      </span>
                    ) : row.result == null ? (
                      <span className="table-secondary">
                        {monthKey && isMonthlyIndicatorPeriod(row.period)
                          ? 'Sin datos del mes'
                          : 'Por consolidar'}
                      </span>
                    ) : (
                      formatIndicator(row.result)
                    )}
                  </td>
                  <td className="table-secondary">{row.formula}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div
        className="form-section"
        id="estructura"
        style={{ margin: '0 16px 16px' }}
      >
        <div className="form-section-heading">
          <div>
            <span className="module-chip">Estructura</span>
            <h3>Indicadores de estructura</h3>
            <p>
              Batería de los 11 aspectos del artículo 2.2.4.6.20 del Decreto
              1072: política, objetivos, plan anual, responsabilidades,
              recursos, método de identificación de peligros, COPASST o Vigía,
              documentos, diagnóstico de salud, plan de emergencias y plan de
              capacitación. Se calculan con el estado de la autoevaluación {year}
              y se sincronizan con el estándar 6.1.1.
            </p>
          </div>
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

        <div
          className="structure-progress"
          role="progressbar"
          aria-label="Avance de estructura"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(structurePct)}
        >
          <span style={{ width: `${structurePct}%` }} />
        </div>

        <div className="stats-grid structure-stats">
          <article className="stat-card stat-card--module">
            <span className="stat-label">Cumplen</span>
            <strong className="stat-value">{structureCompliant}</strong>
            <span className="stat-hint">Con evidencia completa</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Parciales</span>
            <strong className="stat-value">{structurePartial}</strong>
            <span className="stat-hint">Falta algún soporte</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">No cumplen</span>
            <strong className="stat-value">{structureNonCompliant}</strong>
            <span className="stat-hint">Requieren plan de acción</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Pendientes</span>
            <strong className="stat-value">{structurePending}</strong>
            <span className="stat-hint">Sin evaluar</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">No aplica</span>
            <strong className="stat-value">{structureNotApplicable}</strong>
            <span className="stat-hint">Excluidos del cálculo</span>
          </article>
        </div>

        <Alert tone="info" title="Cómo se calcula">
          El avance toma el estado de la autoevaluación de los estándares
          asociados a cada indicador de estructura. No hay una segunda matriz:
          si actualizas el estándar, este tablero y el Dashboard se actualizan
          solos. El responsable y la fecha límite vienen de la autoevaluación
          vigente.
        </Alert>

        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Indicador</th>
                <th>Estado</th>
                <th className="table-number">Puntaje</th>
                <th>Responsable</th>
                <th>Fecha límite</th>
                <th>Última evaluación</th>
                <th>Evidencia</th>
                <th>Abrir</th>
              </tr>
            </thead>
            <tbody>
              {structureRows.map((row) => {
                const meta = DOMAIN_STATUS_META[row.status];
                return (
                  <tr key={row.key}>
                    <td>
                      <div className="table-primary">{row.indicator}</div>
                      <div className="table-secondary">
                        {row.sourceCodes.length > 0
                          ? row.sourceCodes.join(', ')
                          : row.code}
                        {row.isCustom ? ' · Propio' : ''}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${meta.className}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="table-number">{row.score}</td>
                    <td>{row.responsible ?? 'Sin responsable'}</td>
                    <td>{formatDateOnly(row.dueDate)}</td>
                    <td>
                      {row.evaluatedAt
                        ? formatDateTime(row.evaluatedAt)
                        : '—'}
                    </td>
                    <td>
                      {row.evidence ? (
                        <span className="table-secondary">{row.evidence}</span>
                      ) : (
                        <span className="table-secondary">Sin evidencia</span>
                      )}
                    </td>
                    <td className="table-actions">
                      <div className="row-actions">
                        <Link
                          to={`/app/sst?seccion=estandares&estandar=${row.code}&tab=registro`}
                          className="button button--ghost button--small"
                        >
                          Ver estándar
                        </Link>
                        {row.actionPath &&
                          !row.actionPath.includes(
                            `/estandares/${row.code}`,
                          ) && (
                            <Link
                              to={row.actionPath}
                              className="button button--ghost button--small"
                            >
                              {row.actionLabel ?? 'Abrir acción'}
                            </Link>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div
        className="form-section"
        id="analisis-atel"
        style={{ margin: '16px' }}
      >
        <AtelStatisticsPanel initialYear={year} initialCompareYear={year - 1} />
      </div>

      <div className="form-section" style={{ margin: '16px' }}>
        <div className="form-section-heading">
          <div>
            <span className="module-chip">Cuadro de turnos</span>
            <h3>Incapacidades, licencias y casos por mes</h3>
            <p>
              Datos tomados de los turnos y de las novedades aprobadas. La
              columna de incapacidad total suma origen común (EPS) y laboral
              (ARL) y alimenta el ausentismo de 3.3.6; SOAT, licencias y
              calamidad se cuentan como casos del periodo.
            </p>
          </div>
        </div>
        {isLoading && <p className="table-secondary">Cargando turnos…</p>}
        {!isLoading && visibleMonths.length === 0 && (
          <Alert tone="warning">
            {selectedMonthLabel
              ? `No hay turnos ni novedades aprobadas para ${selectedMonthLabel}.`
              : `No hay turnos ni incapacidades cargadas para ${year}. Carga el cuadro de turnos o registra las filas manualmente en 3.3.6.`}
          </Alert>
        )}
        {visibleMonths.length > 0 && (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th>Trabajadores</th>
                  <th>Días programados</th>
                  <th>Incapacidad común (EPS)</th>
                  <th>Incapacidad laboral (ARL)</th>
                  <th>Total incapacidades</th>
                  <th>Casos SOAT</th>
                  <th>Licencias</th>
                  <th>Calamidad</th>
                  <th>Ausentismo (ARL + común)</th>
                </tr>
              </thead>
              <tbody>
                {visibleMonths.map((item) => (
                  <tr key={item.month}>
                    <td>{monthLabel(item.month)}</td>
                    <td>{item.workers}</td>
                    <td>{item.scheduled_days}</td>
                    <td>{item.common_incapacity_days}</td>
                    <td>{item.work_incapacity_days}</td>
                    <td>
                      {item.common_incapacity_days + item.work_incapacity_days}
                    </td>
                    <td>{item.soat_cases}</td>
                    <td>{item.license_cases}</td>
                    <td>{item.calamity_cases}</td>
                    <td>
                      {percent(
                        item.common_incapacity_days + item.work_incapacity_days,
                        item.scheduled_days,
                      ).toFixed(2)}{' '}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
