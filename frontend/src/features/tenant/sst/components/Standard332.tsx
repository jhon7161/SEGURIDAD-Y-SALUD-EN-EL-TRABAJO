import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { SstMatrixRow } from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useSstIndicatorData } from '../useSstIndicatorData';
import {
  formatIndicator,
  monthLabel,
  percentage,
} from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.2');

export function Standard332(props: StandardComponentProps) {
  const data = useSstIndicatorData(props.workspace.year);

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (data.workers <= 0) return [];
    return [
      {
        id: newMatrixRowId(),
        source_ref: `atel:${data.year}`,
        cells: {
          period: `Año ${data.year}`,
          lost_days: data.lostDays,
          workers: data.workers,
          goal: 50,
          analysis: `${data.atEvents.length} AT reportado(s); ${data.lostDays} día(s) perdido(s); índice de severidad ${formatIndicator(data.severity)} con ${data.workers} trabajadores.`,
        },
      },
    ];
  }, [data.atEvents.length, data.lostDays, data.severity, data.workers, data.year]);

  const breakdown = useMemo(() => {
    const months = data.months.filter(
      (month) => month.accidents > 0 || month.lostDays > 0,
    );
    return {
      title: 'Días perdidos por mes',
      numeratorLabel: 'Días perdidos',
      denominatorLabel: 'Trabajadores del mes',
      resultLabel: 'Severidad del mes',
      rows: months.map((month) => {
        const workers = month.workers > 0 ? month.workers : data.workers;
        return {
          key: month.month,
          label: monthLabel(month.month),
          numerator: month.lostDays,
          denominator: workers,
          result: percentage(month.lostDays, workers),
          detail: `${month.accidents} AT en el mes. El resultado anual es ${formatIndicator(data.severity)}.`,
        };
      }),
    };
  }, [data.months, data.severity, data.workers]);

  if (!template) return null;

  const headerContent = (
    <>
      <IndicatorMeasurementPanel
        code="3.3.2"
        periodLabel={`del año ${data.year}`}
        formula="IS = (número de días perdidos por AT / número de trabajadores) × 100"
        legalBasis="Artículo 30 de la Resolución 0312 de 2019. Los días perdidos se toman de las investigaciones AT cargadas en 3.2.1 y 3.2.2; los trabajadores, de la autoevaluación vigente o, si falta el dato, del cuadro de turnos."
        numeratorLabel="Días perdidos por AT"
        numeratorValue={data.lostDays}
        numeratorDetail={`${data.atEvents.length} AT reportado(s) en ${data.year}.`}
        denominatorLabel="Número de trabajadores"
        denominatorValue={data.workers}
        denominatorDetail={data.workerSourceLabel}
        resultLabel="Índice de severidad"
        result={data.severity}
        goal={50}
        sourceNote={
          <>
            Datos tomados de las investigaciones AT/EL de{' '}
            <Link to="/app/sst/cumplimiento/estandares/3.2.1?tab=registro">
              3.2.1
            </Link>{' '}
            y{' '}
            <Link to="/app/sst/cumplimiento/estandares/3.2.2?tab=registro">
              3.2.2
            </Link>
            . Si falta el número de trabajadores, se completa en la{' '}
            <Link to="/app/sst/cumplimiento/autoevaluacion">autoevaluación</Link>.
          </>
        }
        warnings={
          <>
            {!data.isLoading && data.workers <= 0 && (
              <Alert tone="warning">
                No hay número de trabajadores registrado. Completa la
                autoevaluación o carga el cuadro de turnos para calcular el
                índice.
              </Alert>
            )}
            {!data.isLoading && data.workers > 0 && data.atEvents.length === 0 && (
              <Alert tone="info">
                No hay accidentes de trabajo reportados en {data.year}. El
                índice es 0,00 % hasta que se registre un AT en 3.2.1.
              </Alert>
            )}
            {data.isError && (
              <Alert tone="error">
                No se pudieron cargar los datos de AT/EL o de trabajadores.
              </Alert>
            )}
          </>
        }
        breakdown={data.workers > 0 ? breakdown : undefined}
      >
        <IndicatorEventTable
          events={data.atEvents}
          title="Accidentes de trabajo del periodo"
          emptyMessage={`No hay AT reportados en ${data.year}.`}
          showLostDays
        />
      </IndicatorMeasurementPanel>
    </>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="los días perdidos de las investigaciones AT"
    />
  );
}
