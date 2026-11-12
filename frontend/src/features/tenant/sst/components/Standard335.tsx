import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { SstMatrixRow } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useSstIndicatorData } from '../useSstIndicatorData';
import { formatIndicator } from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.5');

export function Standard335(props: StandardComponentProps) {
  const data = useSstIndicatorData(props.workspace.year);

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (data.workers <= 0) return [];
    return [
      {
        id: newMatrixRowId(),
        source_ref: `el:${data.year}`,
        cells: {
          period: `Año ${data.year}`,
          new_cases: data.newElEvents.length,
          workers: data.workers,
          goal: 1,
          analysis: `${data.newElEvents.length} caso(s) nuevo(s) de enfermedad laboral diagnosticado(s) en ${data.year}; incidencia ${formatIndicator(data.incidence)} con ${data.workers} trabajadores.`,
        },
      },
    ];
  }, [data.incidence, data.newElEvents.length, data.workers, data.year]);

  if (!template) return null;

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.5"
      periodLabel={`del año ${data.year}`}
      formula="IE = (número de casos nuevos de EL / número de trabajadores) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. La incidencia cuenta solo los casos nuevos de enfermedad laboral diagnosticados en el periodo. Los casos de años anteriores no se suman aquí; se reflejan en la prevalencia de 3.3.4."
      numeratorLabel="Casos nuevos de EL"
      numeratorValue={data.newElEvents.length}
      numeratorDetail={
        data.newElEvents.length === 0
          ? 'No se diagnosticaron casos nuevos de enfermedad laboral en el periodo.'
          : 'Casos diagnosticados y reportados durante el periodo.'
      }
      denominatorLabel="Número de trabajadores"
      denominatorValue={data.workers}
      denominatorDetail={data.workerSourceLabel}
      resultLabel="Incidencia de enfermedad laboral"
      result={data.incidence}
      goal={1}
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
              incidencia es 0,00 %.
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
      seedRows={seedRows}
      seedLabel="los casos nuevos de enfermedad laboral"
    />
  );
}
