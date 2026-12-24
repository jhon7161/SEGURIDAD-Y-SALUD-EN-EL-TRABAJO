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
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  mergeLiveMatrixRows,
  savedRowsFromWorkspace,
} from '../indicatorSync';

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
            item.work_incapacity_days > 0 ||
            item.soat_cases > 0 ||
            item.license_cases > 0 ||
            item.calamity_cases > 0,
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

  const derivedRows = useMemo<SstMatrixRow[]>(
    () =>
      months.map((item) => {
        const totalIncapacity =
          item.common_incapacity_days + item.work_incapacity_days;
        const rate = percent(totalIncapacity, item.scheduled_days);
        return {
          id: `live-shifts:${item.month}`,
          source_ref: `shifts:${item.month}`,
          cells: {
            period: monthLabel(item.month),
            lost_days: totalIncapacity,
            scheduled_days: item.scheduled_days,
            goal: 1,
            analysis: `Incapacidades: ${item.common_incapacity_days} día(s) de origen común (EPS) + ${item.work_incapacity_days} día(s) de origen laboral (ARL) = ${totalIncapacity} día(s); casos SOAT: ${item.soat_cases}; licencias: ${item.license_cases}; calamidad: ${item.calamity_cases}; días programados: ${item.scheduled_days}; ausentismo: ${rate.toFixed(2)} %.`,
          },
        };
      }),
    [months],
  );

  const liveRows = useMemo(
    () =>
      mergeLiveMatrixRows(savedRowsFromWorkspace(props.workspace), derivedRows, {
        prefixes: ['shifts:'],
        lockedKeys: ['period', 'lost_days', 'scheduled_days', 'result'],
      }),
    [derivedRows, props.workspace],
  );

  if (!template) return null;

  const absenceRate = percent(
    totals.totalIncapacity,
    totals.scheduledDays,
  );

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.6"
      periodLabel={`del año ${props.workspace.year}`}
      formula="A = (días de ausencia por incapacidad laboral o común / días programados) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. El ausentismo por causa médica suma los días de ausencia por incapacidad de origen laboral (ARL) y común (EPS) del cuadro de turnos y los divide entre los días programados del mes o del periodo."
      numeratorLabel="Días de incapacidad laboral o común (ARL + EPS)"
      numeratorValue={totals.totalIncapacity}
      numeratorDetail={`${totals.commonIncapacity} día(s) de origen común (EPS) + ${totals.workIncapacity} día(s) de origen laboral (ARL).`}
      denominatorLabel="Días programados"
      denominatorValue={totals.scheduledDays}
      denominatorDetail="Días programados en el cuadro de turnos del año."
      resultLabel="Ausentismo por causa médica"
      result={absenceRate}
      goal={1}
      sourceNote={
        <>
          Datos tomados del <Link to="/app/turnos">cuadro de turnos</Link> y de
          las novedades aprobadas. El ausentismo suma las incapacidades de
          origen laboral (ARL) y común (EPS), conforme al artículo 30.
        </>
      }
      warnings={
        <>
          <Alert
            tone="info"
            title="Ausentismo alimentado por el cuadro de turnos"
          >
            Los días de incapacidad de origen común (EPS) y de origen laboral
            (ARL) se suman para calcular el ausentismo por causa médica. La
            matriz se sincroniza automáticamente con el cuadro de turnos: no hay
            filas que cargar manualmente.
          </Alert>
          {isLoading && (
            <p className="table-secondary">Cargando datos del cuadro de turnos…</p>
          )}
          {!isLoading && months.length === 0 && (
            <Alert tone="warning">
              No hay turnos ni incapacidades reportadas para el año. Registra la
              información en el cuadro de turnos para que aparezca en la matriz.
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
          <span className="stat-label">Total días de incapacidad</span>
          <strong className="stat-value">{totals.totalIncapacity}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Ausentismo por causa médica (ARL + EPS)</span>
          <strong className="stat-value">{absenceRate.toFixed(2)} %</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Casos SOAT</span>
          <strong className="stat-value">{totals.soatCases}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Licencias</span>
          <strong className="stat-value">{totals.licenseCases}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Calamidad</span>
          <strong className="stat-value">{totals.calamityCases}</strong>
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
                <th>Casos SOAT</th>
                <th>Licencias</th>
                <th>Calamidad</th>
                <th>Ausentismo (ARL + común)</th>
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
    </IndicatorMeasurementPanel>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      liveRows={liveRows}
      showExamples={false}
    />
  );
}
