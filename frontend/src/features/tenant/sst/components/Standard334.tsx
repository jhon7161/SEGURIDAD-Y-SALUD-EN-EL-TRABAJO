import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { SstMatrixRow } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useSstIndicatorData } from '../useSstIndicatorData';
import {
  mergeLiveMatrixRows,
  savedRowsFromWorkspace,
} from '../indicatorSync';
import { formatRatePer100k, ratePer100k } from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.4');

export function Standard334(props: StandardComponentProps) {
  const data = useSstIndicatorData(props.workspace.year);

  const derivedRows = useMemo<SstMatrixRow[]>(() => {
    if (data.averageWorkers <= 0) return [];
    return [
      {
        id: `live-el:${data.year}`,
        source_ref: `el:${data.year}`,
        cells: {
          period: `Año ${data.year}`,
          cases: data.prevalentElEvents.length,
          workers: data.averageWorkers,
          goal: 2000,
          analysis: `${data.prevalentElEvents.length} caso(s) existente(s) de enfermedad laboral; prevalencia ${formatRatePer100k(data.prevalence)} trabajadores con promedio de ${data.averageWorkers} trabajadores. Incluye casos diagnosticados en años anteriores que siguen activos.`,
        },
      },
    ];
  }, [
    data.averageWorkers,
    data.prevalentElEvents.length,
    data.prevalence,
    data.year,
  ]);

  const liveRows = useMemo(
    () =>
      mergeLiveMatrixRows(savedRowsFromWorkspace(props.workspace), derivedRows, {
        prefixes: ['el:'],
        lockedKeys: ['period', 'cases', 'workers', 'result'],
      }),
    [derivedRows, props.workspace],
  );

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
          denominator: data.averageWorkers,
          result: ratePer100k(cases, data.averageWorkers),
          detail:
            cases === 1
              ? 'Un caso de enfermedad laboral activo.'
              : `${cases} casos de enfermedad laboral activos.`,
        })),
    };
  }, [data.averageWorkers, data.prevalentElEvents]);

  if (!template) return null;

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.4"
      year={data.year}
      periodLabel={`del año ${data.year}`}
      formula="PE = (casos existentes de EL / promedio de trabajadores del periodo) × 100.000"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. La prevalencia se expresa por cada 100.000 trabajadores y cuenta todos los casos de enfermedad laboral que existen durante el periodo, incluidos los diagnosticados en años anteriores que continúan activos. El denominador es el promedio de trabajadores del periodo; si no hay cuadro de turnos se usa el dato de la autoevaluación. Los casos se toman de las investigaciones EL de 3.2.2 y del seguimiento con la ARL."
      numeratorLabel="Casos existentes de EL"
      numeratorValue={data.prevalentElEvents.length}
      numeratorDetail={
        data.prevalentElEvents.length === 0
          ? 'No hay casos de enfermedad laboral activos en el periodo.'
          : 'Casos diagnosticados en el periodo o en años anteriores que siguen activos.'
      }
      denominatorLabel="Promedio de trabajadores del periodo"
      denominatorValue={data.averageWorkers}
      denominatorDetail={data.averageWorkersSourceLabel}
      resultLabel="Prevalencia de enfermedad laboral"
      result={data.prevalence}
      goal={2000}
      isLoading={data.isLoading}
      sourceNote={
        <>
          Datos tomados de las investigaciones EL de{' '}
          <Link to="/app/sst?seccion=estandares&estandar=3.2.2&tab=registro">
            3.2.2
          </Link>{' '}
          y del seguimiento con la ARL. Si falta el número de trabajadores, se
          completa en la{' '}
          <Link to="/app/sst?seccion=mapa">autoevaluación</Link>.
        </>
      }
      warnings={
        <>
          {!data.isLoading && data.averageWorkers <= 0 && (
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
              prevalencia es 0,00 por cada 100.000 trabajadores.
            </Alert>
          )}
        </>
      }
      breakdown={data.isLoading || data.averageWorkers <= 0 ? undefined : breakdown}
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
      liveRows={liveRows}
      showExamples={false}
    />
  );
}
