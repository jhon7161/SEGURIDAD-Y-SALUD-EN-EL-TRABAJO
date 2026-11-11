import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { SstMatrixRow } from '../../../api/tenantApi';
import { INDICATOR_CATALOG } from '../indicatorCatalog';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('6.1.1');

export function Standard611(props: StandardComponentProps) {
  const seedRows = useMemo<SstMatrixRow[]>(
    () =>
      INDICATOR_CATALOG.map((item) => ({
        id: newMatrixRowId(),
        source_ref: `indicator-catalog:${item.indicator}`,
        cells: {
          indicator: item.indicator,
          type: item.type,
          formula: item.formula,
          goal: item.goal,
          period: item.period,
          result: item.result,
          analysis: item.analysis,
          responsible: item.responsible,
        },
      })),
    [],
  );

  if (!template) return null;

  const normCount = INDICATOR_CATALOG.filter(
    (item) => item.type === 'Norma',
  ).length;
  const processCount = INDICATOR_CATALOG.filter(
    (item) => item.type === 'Proceso',
  ).length;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Indicadores de la norma precargados">
        La matriz incluye los {normCount} indicadores de accidentalidad y salud
        exigidos por la Resolución 0312 (estándares 3.3.1 a 3.3.6) y{' '}
        {processCount} indicadores de proceso. Puedes editar cualquier fila o
        usar <strong>+ Fila</strong> para agregar un indicador propio.{' '}
        <Link to="/app/sst/cumplimiento/estandares/3.3.1?tab=registro">
          Ver frecuencia de accidentalidad
        </Link>
        .
      </Alert>
      <div className="emergency-standard-kpis">
        <span className="badge badge--sst">{normCount} de norma</span>
        <span className="badge badge--none">
          {processCount} de proceso
        </span>
        <span className="badge badge--none">
          {INDICATOR_CATALOG.length} indicadores base editables
        </span>
      </div>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      seedRows={seedRows}
      seedLabel="los indicadores de la norma"
    />
  );
}
