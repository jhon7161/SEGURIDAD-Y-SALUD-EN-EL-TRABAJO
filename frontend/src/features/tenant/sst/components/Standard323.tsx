import { Link } from 'react-router-dom';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('3.2.3');

export function Standard323(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={
        <p className="table-secondary">
          El análisis estadístico de AT/EL (eventos por mes, trimestre o
          semestre y comparación entre años) está en{' '}
          <Link
            to={`/app/sst?seccion=mediciones&year=${props.workspace.year}#analisis-atel`}
            className="sst-standard-link"
          >
            Indicadores · Análisis estadístico de AT/EL
          </Link>
          .
        </p>
      }
    />
  );
}
