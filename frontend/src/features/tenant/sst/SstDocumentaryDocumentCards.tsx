import { Link } from 'react-router-dom';
import { formatDateOnly } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import {
  documentaryStatusCounts,
  documentStandardHref,
  type DocumentaryDocumentRow,
} from './documentaryDocumentRows';
import { DOMAIN_STATUS_META } from './sstDomains';

export function SstDocumentarySummary({
  rows,
}: {
  rows: DocumentaryDocumentRow[];
}) {
  const counts = documentaryStatusCounts(rows);
  return (
    <div
      className="sst-doc-summary"
      aria-label="Resumen de disponibilidad de documentos"
    >
      <div className="sst-doc-summary__item">
        <strong>{rows.length}</strong>
        <span>Documentos exigidos</span>
      </div>
      <div className="sst-doc-summary__item sst-doc-summary__item--ok">
        <strong>{counts.compliant}</strong>
        <span>Cumplen</span>
      </div>
      <div className="sst-doc-summary__item sst-doc-summary__item--warn">
        <strong>{counts.partial}</strong>
        <span>Parciales</span>
      </div>
      <div className="sst-doc-summary__item">
        <strong>{counts.pending}</strong>
        <span>Pendientes</span>
      </div>
      <div className="sst-doc-summary__item sst-doc-summary__item--danger">
        <strong>{counts.non_compliant}</strong>
        <span>No cumplen</span>
      </div>
      <div className="sst-doc-summary__item">
        <strong>{counts.not_applicable}</strong>
        <span>No aplica</span>
      </div>
    </div>
  );
}

export function SstDocumentaryDocumentGrid({
  rows,
  year,
  idPrefix = '',
}: {
  rows: DocumentaryDocumentRow[];
  year: number;
  idPrefix?: string;
}) {
  return (
    <div className="sst-doc-grid">
      {rows.map(({ requirement, status, sources, evidence }) => {
        const meta = DOMAIN_STATUS_META[status];
        const supportSources = sources.filter((source) => source.support);
        return (
          <article
            key={requirement.id}
            id={`${idPrefix}${requirement.id}`}
            className="sst-doc-card"
          >
            <div className="sst-doc-card__head">
              <span className="sst-doc-number" aria-hidden="true">
                {requirement.number}
              </span>
              <div className="sst-doc-card__title">
                <h4>
                  <span className="sst-doc-number-inline">
                    {requirement.number}.
                  </span>{' '}
                  {requirement.title}
                </h4>
                <p>{requirement.legalText}</p>
              </div>
              <span className={`badge ${meta.className}`}>
                {meta.label}
              </span>
            </div>

            <div className="sst-doc-card__meta">
              <span className="sst-doc-meta-label">Estándares fuente</span>
              <div className="sst-doc-links">
                {sources.map((source) => (
                  <Link
                    key={source.code}
                    to={documentStandardHref(
                      source.code,
                      year,
                      requirement.id,
                    )}
                    className="sst-doc-standard-link"
                    title={`Abrir estándar ${source.code}: ${source.title}`}
                  >
                    {source.code}
                  </Link>
                ))}
              </div>
              <span className="sst-doc-pdf-count table-secondary">
                {evidence.length > 0
                  ? `${evidence.length} PDF firmado(s) cargado(s)`
                  : 'Sin PDF firmado cargado'}
              </span>
            </div>

            <div className="sst-doc-files">
              <span className="sst-doc-meta-label">
                Documentos cargados para este requisito
              </span>
              {evidence.length > 0 ? (
                <ul className="sst-doc-file-list">
                  {evidence.map((item) => (
                    <li key={item.id}>
                      <div className="sst-doc-file-info">
                        <strong>
                          {item.title || item.file_name || 'PDF firmado'}
                        </strong>
                        <span className="table-secondary">
                          {[
                            item.entity_name,
                            formatDateOnly(item.signed_date),
                            item.file_name,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'PDF firmado'}
                        </span>
                      </div>
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.file_path}
                        label="Abrir PDF"
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="table-secondary">
                  Sin PDF firmado cargado; abre el estándar fuente para
                  cargarlo o actualizar su evidencia.
                </p>
              )}
            </div>

            <div className="sst-doc-support">
              <span className="sst-doc-meta-label">
                Soporte en la autoevaluación {year}
              </span>
              {supportSources.length > 0 ? (
                <ul>
                  {supportSources.map((source) => (
                    <li key={source.code}>
                      <strong>{source.code}:</strong> {source.support}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="table-secondary">
                  Sin soporte descrito en la autoevaluación; revisa el estándar
                  fuente para cargar o actualizar la evidencia.
                </p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
