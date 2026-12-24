import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstMonthlyHoursQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useSstIndicatorData } from '../useSstIndicatorData';
import {
  formatIndicator,
  monthLabel,
  percentage,
} from '../indicatorData';
import {
  mergeLiveMatrixRows,
  savedRowsFromWorkspace,
} from '../indicatorSync';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.1');

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function initialMonth(year: number): string {
  const current = currentMonth();
  return current.startsWith(`${year}-`) ? current : `${year}-01`;
}

export function Standard331Frequency({
  workspace,
  ...props
}: StandardComponentProps) {
  const indicator = useSstIndicatorData(workspace.year);
  const [month, setMonth] = useState(() => initialMonth(workspace.year));
  const { data: monthlyHours } = useGetSstMonthlyHoursQuery({ month });
  const accidentsByMonth = indicator.accidentsByMonth;

  const derivedRows = useMemo<SstMatrixRow[]>(() => {
    const rows: SstMatrixRow[] = [];
    for (const item of indicator.yearHours ?? []) {
      const accidents = accidentsByMonth[item.month] ?? 0;
      if (!(item.workers > 0 || item.total_hours > 0 || accidents > 0)) {
        continue;
      }
      rows.push({
        id: `live-shifts:${item.month}`,
        source_ref: `shifts:${item.month}`,
        cells: {
          period: monthLabel(item.month),
          workers: item.workers,
          accidents,
          goal: 5,
          analysis: `Trabajadores del cuadro de turnos: ${item.workers}; turnos: ${item.shifts}; AT reportados en 3.2.1: ${accidents}.`,
        },
      });
    }
    if (indicator.workers > 0) {
      rows.push({
        id: `live-annual:${workspace.year}`,
        source_ref: `annual:${workspace.year}`,
        cells: {
          period: `Año ${workspace.year}`,
          workers: indicator.workers,
          accidents: indicator.atEvents.length,
          goal: 5,
          analysis: `Resultado anual del artículo 30: ${indicator.atEvents.length} AT / ${indicator.workers} trabajadores = ${formatIndicator(indicator.frequency)}. Datos de 3.2.1 y de la autoevaluación.`,
        },
      });
    }
    return rows;
  }, [
    accidentsByMonth,
    indicator.atEvents.length,
    indicator.frequency,
    indicator.workers,
    indicator.yearHours,
    workspace.year,
  ]);

  const liveRows = useMemo(
    () =>
      mergeLiveMatrixRows(
        savedRowsFromWorkspace(workspace),
        derivedRows,
        {
          prefixes: ['shifts:', 'annual:'],
          lockedKeys: ['period', 'workers', 'accidents', 'result'],
        },
      ),
    [derivedRows, workspace],
  );

  const breakdown = useMemo(() => {
    const months = indicator.months.filter((item) => item.accidents > 0);
    return {
      title: 'Accidentes de trabajo por mes',
      numeratorLabel: 'AT del mes',
      denominatorLabel: 'Trabajadores del mes',
      resultLabel: 'Frecuencia del mes',
      rows: months.map((item) => {
        const workers = item.workers > 0 ? item.workers : indicator.workers;
        return {
          key: item.month,
          label: monthLabel(item.month),
          numerator: item.accidents,
          denominator: workers,
          result: percentage(item.accidents, workers),
          detail: `Resultado anual: ${formatIndicator(indicator.frequency)}.`,
        };
      }),
    };
  }, [indicator.frequency, indicator.months, indicator.workers]);

  if (!template) return null;

  const selectedAnnual = indicator.yearHours?.find(
    (item) => item.month === month,
  );
  const selectedHours =
    monthlyHours?.total_hours ?? selectedAnnual?.total_hours ?? 0;
  const selectedWorkers =
    monthlyHours?.workers ?? selectedAnnual?.workers ?? 0;
  const selectedShifts = monthlyHours?.shifts ?? selectedAnnual?.shifts ?? 0;
  const selectedAccidents = accidentsByMonth[month] ?? 0;

  const annualPanel = (
    <IndicatorMeasurementPanel
      code="3.3.1"
      year={workspace.year}
      periodLabel={`del año ${workspace.year}`}
      formula="IF = (número de AT / número de trabajadores) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. Los AT se toman de las investigaciones de 3.2.1 y 3.2.2; el número de trabajadores, de la autoevaluación vigente. Si la autoevaluación no tiene el dato, se usa el máximo de trabajadores del cuadro de turnos."
      numeratorLabel="Accidentes de trabajo"
      numeratorValue={indicator.atEvents.length}
      numeratorDetail={`AT reportados en ${workspace.year}; los incidentes no suman.`}
      denominatorLabel="Número de trabajadores"
      denominatorValue={indicator.workers}
      denominatorDetail={indicator.workerSourceLabel}
      resultLabel="Índice de frecuencia"
      result={indicator.frequency}
      goal={5}
      sourceNote={
        <>
          Datos tomados de las investigaciones AT/EL de{' '}
          <Link to="/app/sst?seccion=estandares&estandar=3.2.1&tab=registro">
            3.2.1
          </Link>{' '}
          y de la{' '}
          <Link to="/app/sst?seccion=mapa">autoevaluación</Link>.
          El cuadro de turnos se usa como respaldo del número de trabajadores.
        </>
      }
      warnings={
        <>
          {!indicator.isLoading && indicator.workers <= 0 && (
            <Alert tone="warning">
              No hay número de trabajadores registrado. Completa la
              autoevaluación o registra el cuadro de turnos para calcular el
              índice.
            </Alert>
          )}
          {indicator.isError && (
            <Alert tone="error">
              No se pudieron cargar los datos de AT/EL o de trabajadores.
            </Alert>
          )}
          {!indicator.isLoading && indicator.atEvents.length === 0 && (
            <Alert tone="info">
              No hay accidentes de trabajo reportados en {workspace.year}. El
              índice es 0,00 % hasta que se registre un AT en 3.2.1.
            </Alert>
          )}
        </>
      }
      breakdown={indicator.workers > 0 ? breakdown : undefined}
    >
      <IndicatorEventTable
        events={indicator.atEvents}
        title="Accidentes de trabajo del periodo"
        emptyMessage={`No hay AT reportados en ${workspace.year}.`}
        showLostDays
      />
    </IndicatorMeasurementPanel>
  );

  const shiftPanel = (
    <div className="indicator-source-panel">
      <div className="form-section-heading">
        <h4>Trabajadores y accidentes reportados</h4>
        <p>
          El número de trabajadores se toma del cuadro de turnos y los
          accidentes de trabajo del reporte 3.2.1. La matriz se sincroniza
          automáticamente con esos datos: no hay que cargar meses ni resultados
          manualmente.
        </p>
      </div>
      <div className="indicator-formula">
        <div>
          <span className="stat-label">Fórmula del índice de frecuencia</span>
          <strong>
            IF = (número de AT / número de trabajadores) × 100
          </strong>
        </div>
        <p className="table-secondary">
          Fórmula del artículo 30 de la Resolución 0312 de 2019. El resultado se
          calcula automáticamente en la columna «Índice de frecuencia» de la
          matriz. Los AT se cuentan desde 3.2.1 y los trabajadores desde el
          cuadro de turnos.
        </p>
      </div>
      <div className="form-grid form-grid--three">
        <label className="field">
          <span>Mes</span>
          <input
            className="input"
            type="month"
            value={month}
            min={`${workspace.year}-01`}
            max={`${workspace.year}-12`}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
        <div className="indicator-source-panel__stats">
          <div>
            <span className="stat-label">Trabajadores del mes</span>
            <strong>{selectedWorkers}</strong>
          </div>
          <div>
            <span className="stat-label">Horas programadas (referencia)</span>
            <strong>{selectedHours.toLocaleString('es-CO')}</strong>
          </div>
          <div>
            <span className="stat-label">Turnos</span>
            <strong>{selectedShifts}</strong>
          </div>
          <div>
            <span className="stat-label">AT reportados en 3.2.1</span>
            <strong>{selectedAccidents}</strong>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      workspace={workspace}
      template={template}
      headerContent={
        <>
          {annualPanel}
          {shiftPanel}
          <Alert tone="info" title="Sincronización automática">
            Las filas mensuales y el resultado anual se actualizan desde el
            cuadro de turnos y las investigaciones AT/EL. Puedes ajustar la meta
            o el análisis en la matriz; los valores calculados siempre se
            mantienen sincronizados con la fuente.
          </Alert>
        </>
      }
      liveRows={liveRows}
      showExamples={false}
    />
  );
}
