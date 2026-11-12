import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { SstMatrixRow } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useSstIndicatorData } from '../useSstIndicatorData';
import { formatIndicator, percentage } from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.4');

export function Standard334(props: StandardComponentProps) {
  const data = useSstIndicatorData(props.workspace.year);

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (data.workers <= 0) return [];
    return [
      {
        id: newMatrixRowId(),
        source_ref: `el:${data.year}`,
        cells: {
          period: `Año ${data.year}`,
          cases: data.prevalentElEvents.length,
          workers: data.workers,
          goal: 2,
          analysis: `${data.prevalentElEvents.length} caso(s) existente(s) de enfermedad laboral; prevalencia ${formatIndicator(data.prevalence)} con ${data.workers} trabajadores. Incluye casos diagnosticados en años anteriores que siguen activos.`,
        },
      },
    ];
  }, [
    data.prevalentElEvents.length,
    data.prevalence,
    data.workers,
    data.year,
  ]);

  const breakdown = useMemo(() => {
    const byYear = new Map<string, number>();
    for (const event of data.prevalentElEvents) {
      byYear.set(String(event.year), (byYear.get(String(event.year)) ?? 0) + 1);
    }
    return {
      title: 'Casos existentes por año de diagnóstico',
      numeratorLabel: 'Casos existentes',
      denominatorLabel: 'Trabajadores',
      resultLabel: 'Prevalencia',
      rows: [...byYear.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([year, cases]) => ({
          key: year,
          label: `Año ${year}`,
          numerator: cases,
          denominator: data.workers,
          result: percentage(cases, data.workers),
          detail:
            cases === 1
              ? 'Un caso de enfermedad laboral activo.'
              : `${cases} casos de enfermedad laboral activos.`,
        })),
    };
  }, [data.prevalentElEvents, data.workers]);

  if (!template) return null;

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.4"
      periodLabel={`del año ${data.year}`}
      formula="PE = (número de casos existentes de EL / número de trabajadores) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. La prevalencia cuenta todos los casos de enfermedad laboral que existen durante el periodo, incluidos los diagnosticados en años anteriores que continúan activos. Los casos se toman de las investigaciones EL de 3.2.2 y del seguimiento con la ARL."
      numeratorLabel="Casos existentes de EL"
      numeratorValue={data.prevalentElEvents.length}
      numeratorDetail={
        data.prevalentElEvents.length === 0
          ? 'No hay casos de enfermedad laboral activos en el periodo.'
          : 'Casos diagnosticados en el periodo o en años anteriores que siguen activos.'
      }
      denominatorLabel="Número de trabajadores"
      denominatorValue={data.workers}
      denominatorDetail={data.workerSourceLabel}
      resultLabel="Prevalencia de enfermedad laboral"
      result={data.prevalence}
      goal={2}
      sourceNote={
        <>
          Datos tomados de las investigaciones EL de{' '}
          <Link to="/app/sst/cumplimiento/estandares/3.2.2?tab=registro">
            3.2.2
          </Link>{' '}
          y del seguimiento con la ARL. Si falta el número de trabajadores, se
          completa en la{' '}
          <Link to="/app/sst/cumplimiento/autoevaluacion">autoevaluación</Link>.
        </>
      }
      warnings={
        <>
          {!data.isLoading && data.workers <= 0 && (
            <Alert tone="warning">
              No hay número de trabajadores registrado. Completa la
              autoevaluación o carga el cuadro de turnos para calcular la
              prevalencia.
            </Alert>
          )}
          {data.isError && (
            <Alert tone="error">
              No se pudieron cargar los datos de EL o de trabajadores.
            </Alert>
          )}
          {!data.isLoading && data.prevalentElEvents.length === 0 && (
            <Alert tone="info">
              No hay casos existentes de enfermedad laboral registrados. La
              prevalencia es 0,00 %.
            </Alert>
          )}
        </>
      }
      breakdown={data.workers > 0 ? breakdown : undefined}
    >
      <IndicatorEventTable
        events={data.prevalentElEvents}
        title="Casos existentes de enfermedad laboral"
        emptyMessage={`No hay casos de EL activos en ${data.year}.`}
      />
    </IndicatorMeasurementPanel>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="los casos existentes de enfermedad laboral"
    />
  );
}
