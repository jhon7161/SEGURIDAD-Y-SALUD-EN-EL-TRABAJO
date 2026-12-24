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
import {
  formatIndicator,
  monthLabel,
  percentage,
} from '../indicatorData';
import {
  IndicatorEventTable,
  IndicatorMeasurementPanel,
} from '../IndicatorMeasurementPanel';

const template = getStandardMatrixTemplate('3.3.3');

export function Standard333(props: StandardComponentProps) {
  const data = useSstIndicatorData(props.workspace.year);

  const derivedRows = useMemo<SstMatrixRow[]>(() => {
    if (data.workers <= 0 && data.atEvents.length === 0) return [];
    return [
      {
        id: `live-atel:${data.year}`,
        source_ref: `atel:${data.year}`,
        cells: {
          period: `Año ${data.year}`,
          deaths: data.fatalAtEvents.length,
          total_accidents: data.atEvents.length,
          goal: 0,
          analysis: `${data.fatalAtEvents.length} AT mortal(es) de ${data.atEvents.length} AT del año; proporción ${formatIndicator(data.mortality)}.`,
        },
      },
    ];
  }, [
    data.atEvents.length,
    data.fatalAtEvents.length,
    data.mortality,
    data.workers,
    data.year,
  ]);

  const liveRows = useMemo(
    () =>
      mergeLiveMatrixRows(savedRowsFromWorkspace(props.workspace), derivedRows, {
        prefixes: ['atel:'],
        lockedKeys: ['period', 'deaths', 'total_accidents', 'result'],
      }),
    [derivedRows, props.workspace],
  );

  const breakdown = useMemo(() => {
    const months = data.months.filter((month) => month.accidents > 0);
    return {
      title: 'Accidentes de trabajo por mes',
      numeratorLabel: 'AT mortales',
      denominatorLabel: 'Total de AT',
      resultLabel: 'Proporción de AT mortales',
      rows: months.map((month) => {
        const fatal = data.fatalAtEvents.filter(
          (event) => event.month === month.month,
        ).length;
        return {
          key: month.month,
          label: monthLabel(month.month),
          numerator: fatal,
          denominator: month.accidents,
          result: percentage(fatal, month.accidents),
          detail: `${month.accidents} AT en el mes.`,
        };
      }),
    };
  }, [data.fatalAtEvents, data.months]);

  if (!template) return null;

  const headerContent = (
    <IndicatorMeasurementPanel
      code="3.3.3"
      year={data.year}
      periodLabel={`del año ${data.year}`}
      formula="PM = (número de AT mortales / total de AT) × 100"
      legalBasis="Artículo 30 de la Resolución 0312 de 2019. Un AT se considera mortal cuando la investigación de 3.2.1 registra esa condición. La proporción siempre se calcula sobre el total de accidentes de trabajo del periodo, no sobre los trabajadores."
      numeratorLabel="AT mortales"
      numeratorValue={data.fatalAtEvents.length}
      numeratorDetail={
        data.fatalAtEvents.length === 0
          ? `Ninguno de los ${data.atEvents.length} AT del año terminó en muerte.`
          : data.fatalAtEvents
              .map((event) => event.title)
              .join(' · ')
      }
      denominatorLabel="Total de AT del periodo"
      denominatorValue={data.atEvents.length}
      denominatorDetail="Accidentes de trabajo registrados en las investigaciones AT/EL."
      resultLabel="Proporción de AT mortales"
      result={data.mortality}
      goal={0}
      sourceNote={
        <>
          Datos tomados de las investigaciones AT/EL de{' '}
          <Link to="/app/sst?seccion=estandares&estandar=3.2.1&tab=registro">
            3.2.1
          </Link>{' '}
          y{' '}
          <Link to="/app/sst?seccion=estandares&estandar=3.2.2&tab=registro">
            3.2.2
          </Link>
          . La condición de mortalidad se registra en la severidad del evento.
        </>
      }
      warnings={
        <>
          {data.isError && (
            <Alert tone="error">
              No se pudieron cargar los datos de AT/EL del periodo.
            </Alert>
          )}
          {!data.isLoading && data.atEvents.length === 0 && (
            <Alert tone="info">
              No hay accidentes de trabajo en {data.year}. La proporción es
              0,00 %, pero debe mantenerse la vigilancia y el reporte de eventos.
            </Alert>
          )}
        </>
      }
      breakdown={breakdown}
    >
      <IndicatorEventTable
        events={data.atEvents}
        title="Accidentes de trabajo del periodo"
        emptyMessage={`No hay AT reportados en ${data.year}.`}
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
