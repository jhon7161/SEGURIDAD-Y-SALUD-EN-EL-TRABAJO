import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('6.1.3');

const REVIEW_ASPECTS = [
  'Revisar estrategias, objetivos, metas y resultados esperados del SG-SST.',
  'Revisar el cumplimiento del Plan Anual de Trabajo y su cronograma.',
  'Analizar la suficiencia de recursos y la capacidad del SG-SST.',
  'Evaluar la eficacia de las medidas de seguimiento y auditorías anteriores.',
  'Analizar indicadores, accidentalidad, enfermedad laboral y ausentismo.',
  'Recolectar información sobre aplicación y eficacia de controles.',
  'Determinar si se promueve la participación de los trabajadores.',
  'Evidenciar el cumplimiento de la normatividad y los estándares mínimos.',
  'Establecer acciones de mejora continua y compromisos con responsables.',
  'Documentar y divulgar los resultados al COPASST y al responsable SST.',
];

function headerContent() {
  return (
    <div className="standard-source-panel">
      <details className="legal-catalog__glossary" style={{ margin: 0 }}>
        <summary>
          <span>
            <strong>Entradas mínimas de la revisión por alta dirección</strong>
            <span className="table-secondary">
              Artículo 2.2.4.6.31 · revisión proactiva y reactiva
            </span>
          </span>
          <span className="badge badge--none">
            {REVIEW_ASPECTS.length} aspectos
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <ul className="standard-doc-checklist">
            {REVIEW_ASPECTS.map((aspect) => (
              <li key={aspect}>{aspect}</li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}

export function Standard613(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
    />
  );
}
