import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstYearHoursQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { IndicatorMeasurementPanel } from '../IndicatorMeasurementPanel';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('3.3.6');

function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, (value ?? 1) - 1, 1));
}

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

export function Standard336(props: StandardComponentProps) {
  const { data: yearHours, isLoading } = useGetSstYearHoursQuery({
    year: props.workspace.year,
  });

  const months = useMemo(
    () =>
      [...(yearHours?.months ?? [])]
        .filter(
          (item) =>
            item.scheduled_days > 0 ||
            item.common_incapacity_days > 0 ||
            item.work_incapacity_days > 0,
        )
        .sort((a, b) => a.month.localeCompare(b.month)),
    [yearHours?.months],
  );

  const totals = useMemo(
    () => ({
      scheduledDays: months.reduce(
        (total, item) => total + item.scheduled_days,
        0,
      ),
      commonIncapacity: months.reduce(
        (total, item) => total + item.common_incapacity_days,
        0,
      ),
      workIncapacity: months.reduce(
        (total, item) => total + item.work_incapacity_days,
        0,
      ),
      absences: months.reduce((total, item) => total + item.absences, 0),
    }),
    [months],
  );

  const seedRows = useMemo<SstMatrixRow[]>(
    () =>
      months.map((item) => {
        const rate = percent(
          item.common_incapacity_days,
          item.scheduled_days,
        );
        return {
          id: newMatrixRowId(),
          source_ref: `shifts:${item.month}`,
          cells: {
            period: monthLabel(item.month),
            lost_days: item.common_incapacity_days,
            scheduled_days: item.scheduled_days,
            goal: 1,
            analysis: `Incapacidades de origen común (EPS): ${item.common_incapacity_days} día(s); origen laboral (ARL), solo referencia: ${item.work_incapacity_days} día(s); días programados: ${item.scheduled_days}; ausentismo: ${rate.toFixed(2)} %.`,
          },
        };
      }),
    [months],
  );

  if (!template) return null;

  const commonRate = percent(
    totals.commonIncapacity,
    totals.scheduledDays,
  );

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.6"
      periodLabel={`del año ${props.workspace.year}`}
      formula="A = (días de incapacidad común / días programados) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. Los días de incapacidad de origen común (EPS) y los días programados se toman del cuadro de turnos. Las incapacidades de origen laboral (ARL) no se suman al ausentismo común."
      numeratorLabel="Incapacidad común (EPS)"
      numeratorValue={totals.commonIncapacity}
      numeratorDetail="Días de incapacidad de origen común reportados en el cuadro de turnos."
      denominatorLabel="Días programados"
      denominatorValue={totals.scheduledDays}
      denominatorDetail="Días programados en el cuadro de turnos del año."
      resultLabel="Ausentismo por causa médica"
      result={commonRate}
      goal={1}
      sourceNote={
        <>
          Datos tomados del <Link to="/app/turnos">cuadro de turnos</Link> y de
          las novedades aprobadas. Las incapacidades de origen laboral (ARL) se
          muestran aparte.
        </>
      }
      warnings={
        <>
          <Alert
            tone="info"
            title="Ausentismo alimentado por el cuadro de turnos"
          >
            Los días de incapacidad de origen común (EPS) y los días programados
            se toman del cuadro de turnos. Las incapacidades de origen laboral
            (ARL) se muestran aparte y no se suman al ausentismo por causa médica
            común. Si un mes no tiene turnos cargados, el SST puede registrar la
            fila manualmente en la matriz.{' '}
            <Link to="/app/turnos">Abrir cuadro de turnos</Link>.
          </Alert>
          {isLoading && (
            <p className="table-secondary">Cargando datos del cuadro de turnos…</p>
          )}
          {!isLoading && months.length === 0 && (
            <Alert tone="warning">
              No hay turnos ni incapacidades reportadas para el año. Registra las
              filas manualmente en la matriz o carga el cuadro de turnos.
            </Alert>
          )}
        </>
      }
    >
      <div className="stats-grid">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Días programados</span>
          <strong className="stat-value">{totals.scheduledDays}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Incapacidad común (EPS)</span>
          <strong className="stat-value">{totals.commonIncapacity}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Incapacidad laboral (ARL)</span>
          <strong className="stat-value">{totals.workIncapacity}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Ausentismo común</span>
          <strong className="stat-value">{commonRate.toFixed(2)} %</strong>
        </article>
      </div>

      {months.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Mes</th>
                <th>Trabajadores</th>
                <th>Días programados</th>
                <th>Incapacidad común</th>
                <th>Incapacidad laboral</th>
                <th>Ausentismo común</th>
              </tr>
            </thead>
            <tbody>
              {months.map((item) => (
                <tr key={item.month}>
                  <td>{monthLabel(item.month)}</td>
                  <td>{item.workers}</td>
                  <td>{item.scheduled_days}</td>
                  <td>{item.common_incapacity_days}</td>
                  <td>{item.work_incapacity_days}</td>
                  <td>
                    {percent(
                      item.common_incapacity_days,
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
    </IndicatorMeasurementPanel>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="las incapacidades de origen común del cuadro de turnos"
    />
  );
}
