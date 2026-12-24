import { Alert } from '../../../../components/Alert';
import {
  REQUIRED_DOCUMENTS,
  RETENTION_20_YEARS,
} from '../documentaryRequirements';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('2.5.1');

function headerContent() {
  return (
    <div className="standard-source-panel">
      <Alert tone="info" title="Documentación y conservación del SG-SST">
        Mantén disponibles los documentos del artículo 2.2.4.6.12 y conserva
        los registros clínicos, ambientales, de capacitación y EPP durante al
        menos 20 años desde el cese de la relación laboral (artículo 2.2.4.6.13).
      </Alert>
      <details className="legal-catalog__glossary" style={{ margin: 0 }}>
        <summary>
          <span>
            <strong>Documentos mínimos del SG-SST</strong>
            <span className="table-secondary">
              Artículo 2.2.4.6.12 · 16 documentos
            </span>
          </span>
          <span className="badge badge--none">
            {REQUIRED_DOCUMENTS.length} documentos
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <ul className="standard-doc-checklist">
            {REQUIRED_DOCUMENTS.map((document) => (
              <li key={document.id}>{document.legalText}</li>
            ))}
          </ul>
        </div>
      </details>
      <details className="legal-catalog__glossary" style={{ margin: 0 }}>
        <summary>
          <span>
            <strong>Conservación mínima de 20 años</strong>
            <span className="table-secondary">
              Artículo 2.2.4.6.13 · desde el cese de la relación laboral
            </span>
          </span>
          <span className="badge badge--pending">
            {RETENTION_20_YEARS.length} tipos de registro
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <ul className="standard-doc-checklist">
            {RETENTION_20_YEARS.map((document) => (
              <li key={document.number}>
                <strong>{document.title}:</strong> {document.description}
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}

export function Standard251(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
    />
  );
}
