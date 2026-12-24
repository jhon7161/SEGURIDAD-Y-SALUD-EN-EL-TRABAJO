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
import { formatRatePer100k } from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.5');

export function Standard335(props: StandardComponentProps) {
  const data = useSstIndicatorData(props.workspace.year);

  const derivedRows = useMemo<SstMatrixRow[]>(() => {
    if (data.averageWorkers <= 0) return [];
    return [
      {
        id: `live-el:${data.year}`,
        source_ref: `el:${data.year}`,
        cells: {
          period: `Año ${data.year}`,
          new_cases: data.newElEvents.length,
          workers: data.averageWorkers,
          goal: 1000,
          analysis: `${data.newElEvents.length} caso(s) nuevo(s) de enfermedad laboral diagnosticado(s) en ${data.year}; incidencia ${formatRatePer100k(data.incidence)} trabajadores con promedio de ${data.averageWorkers} trabajadores.`,
        },
      },
    ];
  }, [
    data.averageWorkers,
    data.incidence,
    data.newElEvents.length,
    data.year,
  ]);

  const liveRows = useMemo(
    () =>
      mergeLiveMatrixRows(savedRowsFromWorkspace(props.workspace), derivedRows, {
        prefixes: ['el:'],
        lockedKeys: ['period', 'new_cases', 'workers', 'result'],
      }),
    [derivedRows, props.workspace],
  );

  if (!template) return null;

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.5"
      year={data.year}
      periodLabel={`del año ${data.year}`}
      formula="IE = (casos nuevos de EL / promedio de trabajadores del periodo) × 100.000"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. La incidencia se expresa por cada 100.000 trabajadores, cuenta solo los casos nuevos de enfermedad laboral diagnosticados en el periodo y usa como denominador el promedio de trabajadores del periodo; si no hay cuadro de turnos se usa el dato de la autoevaluación. Los casos de años anteriores no se suman aquí; se reflejan en la prevalencia de 3.3.4."
      numeratorLabel="Casos nuevos de EL"
      numeratorValue={data.newElEvents.length}
      numeratorDetail={
        data.newElEvents.length === 0
          ? 'No se diagnosticaron casos nuevos de enfermedad laboral en el periodo.'
          : 'Casos diagnosticados y reportados durante el periodo.'
      }
      denominatorLabel="Promedio de trabajadores del periodo"
      denominatorValue={data.averageWorkers}
      denominatorDetail={data.averageWorkersSourceLabel}
      resultLabel="Incidencia de enfermedad laboral"
      result={data.incidence}
      goal={1000}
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
              incidencia.
            </Alert>
          )}
          {data.isError && (
            <Alert tone="error">
              No se pudieron cargar los datos de EL o de trabajadores.
            </Alert>
          )}
          {!data.isLoading && data.newElEvents.length === 0 && (
            <Alert tone="info">
              No hay casos nuevos de enfermedad laboral en {data.year}. La
              incidencia es 0,00 por cada 100.000 trabajadores.
            </Alert>
          )}
        </>
      }
    >
      <IndicatorEventTable
        events={data.newElEvents}
        title="Casos nuevos de enfermedad laboral"
        emptyMessage={`No hay casos nuevos de EL en ${data.year}.`}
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
