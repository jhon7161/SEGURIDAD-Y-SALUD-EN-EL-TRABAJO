import { useState } from 'react';
import { Alert } from '../../../../components/Alert';
import {
  BASE_INDICATOR_COUNT,
  OFFICIAL_RESULT_INDICATORS,
  PROCESS_INDICATORS,
  RESULT_INDICATORS,
  STRUCTURE_INDICATORS,
} from '../indicatorFamilies';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { SstIndicatorComparisonView } from '../SstIndicatorComparisonView';
import { useSstIndicatorFamilies } from '../useSstIndicatorFamilies';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('6.1.1');

export function Standard611(props: StandardComponentProps) {
  const { matrixRows, isLoading } = useSstIndicatorFamilies(
    props.workspace.year,
  );
  const [compareOpen, setCompareOpen] = useState(false);
  const previousYear = props.workspace.year - 1;

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Indicadores sincronizados">
        Las filas base de estructura, proceso y resultado se sincronizan
        automáticamente con la autoevaluación, las investigaciones AT/EL, el
        cuadro de turnos y las fuentes de cada indicador. No hay botones de
        precarga: los cambios que hagas aquí (metas, análisis, fichas o filas
        propias) se reflejan en el Dashboard y en Mediciones.
        {isLoading ? ' Actualizando datos…' : ''}
      </Alert>
      <div className="emergency-standard-kpis">
        <span className="badge badge--sst">
          {STRUCTURE_INDICATORS.length} de estructura
        </span>
        <span className="badge badge--none">
          {PROCESS_INDICATORS.length} de proceso
        </span>
        <span className="badge badge--none">
          {RESULT_INDICATORS.length} de resultado
        </span>
        <span className="badge badge--none">
          {OFFICIAL_RESULT_INDICATORS.length} mínimos de la Resolución 0312
        </span>
        <span className="badge badge--none">
          {BASE_INDICATOR_COUNT} indicadores base sincronizados
        </span>
      </div>
      <section
        className="sst-indicator-comparison sst-indicator-comparison--matrix"
        aria-labelledby="sst-611-comparison-title"
      >
        <div className="sst-indicator-comparison__head">
          <div>
            <strong id="sst-611-comparison-title">
              Comparación con el año anterior
            </strong>
            <span className="table-secondary">
              Consulta los resultados de {previousYear} frente a{' '}
              {props.workspace.year} en pantalla completa (Decreto 1072 de
              2015, art. 2.2.4.6.16, numeral 8).
            </span>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setCompareOpen(true)}
            >
              Comparar con {previousYear}
            </button>
          </div>
        </div>
      </section>
      {compareOpen && (
        <SstIndicatorComparisonView
          open
          year={props.workspace.year}
          initialFamily="resultado"
          onClose={() => setCompareOpen(false)}
        />
      )}
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      liveRows={matrixRows}
      showExamples={false}
    />
  );
}
