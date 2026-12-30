import { evidenceStatus } from '../evidenceStatus';
import { useMemo } from 'react';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstSelfAssessmentQuery,
  useGetSstStandardEvidenceQuery,
} from '../../../api/tenantApi';
import { RETENTION_20_YEARS } from '../documentaryRequirements';
import { buildDocumentaryDocumentRows } from '../documentaryDocumentRows';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import {
  SstDocumentaryDocumentGrid,
  SstDocumentarySummary,
} from '../SstDocumentaryDocumentCards';
import type { StandardComponentProps } from '../standardComponentTypes';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';

const template = getStandardMatrixTemplate('2.5.1');

function Standard251SourcePanel({ year }: { year: number }) {
  const assessmentQuery = useGetSstSelfAssessmentQuery({ year });
  const evidenceQuery = useGetSstStandardEvidenceQuery({});
  const items = useMemo(
    () => assessmentQuery.data?.items ?? [],
    [assessmentQuery.data?.items],
  );
  const evidenceItems = useMemo(
    () =>
      (evidenceQuery.data?.items ?? []).filter((item) =>
        item.year === year && Boolean(item.file_path?.trim()) && evidenceStatus(item).eligible,
      ),
    [evidenceQuery.data?.items, year],
  );
  const rows = useMemo(
    () => buildDocumentaryDocumentRows(items, evidenceItems),
    [evidenceItems, items],
  );
  const loading = assessmentQuery.isLoading && !assessmentQuery.data;
  const hasError =
    (assessmentQuery.isError || evidenceQuery.isError) && !loading;

  return (
    <div className="standard-source-panel">
      <Alert tone="info" title="Documentación y conservación del SG-SST">
        Mantén disponibles los documentos del artículo 2.2.4.6.12 y conserva
        los registros clínicos, ambientales, de capacitación y EPP durante al
        menos 20 años desde el cese de la relación laboral (artículo 2.2.4.6.13).
      </Alert>
      <details
        className="legal-catalog__glossary standard-251-documents"
        open
      >
        <summary>
          <span>
            <strong>Documentos mínimos del SG-SST · soportes vigentes de {year}</strong>
            <span className="table-secondary">
              Artículo 2.2.4.6.12 · {rows.length} documentos
            </span>
          </span>
          <span className="badge badge--none">
            {rows.length} documentos
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <p className="table-secondary standard-251-documents__hint">
            Cada documento muestra su estado en la autoevaluación {year}, los
            estándares donde se soporta y los PDF firmados cargados. Abre un
            estándar fuente para completar o actualizar su evidencia.
          </p>
          {loading ? (
            <p className="table-secondary">Cargando documentos del SG-SST…</p>
          ) : (
            <>
              {hasError && (
                <p className="sst-indicator-comparison__error" role="alert">
                  Algunos soportes no pudieron cargarse. Revisa la conexión o
                  tus permisos.
                </p>
              )}
              <SstDocumentarySummary rows={rows} />
              <SstDocumentaryDocumentGrid
                rows={rows}
                year={year}
                idPrefix="standard-251-"
              />
            </>
          )}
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
      headerContent={
        <Standard251SourcePanel year={props.workspace.year} />
      }
    />
  );
}
