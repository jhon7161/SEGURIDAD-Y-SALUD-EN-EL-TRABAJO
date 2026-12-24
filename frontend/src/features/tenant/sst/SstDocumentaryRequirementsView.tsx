import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FullScreenView } from '../../../components/FullScreenView';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import {
  useGetCommitteesQuery,
  useGetSstStandardEvidenceQuery,
  type SstSelfAssessmentItem,
  type SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import {
  CONSERVATION_LEGAL_NOTES,
  REQUIRED_DOCUMENTS,
  REQUIRED_DOCUMENTS_PARAGRAPHS,
  RETENTION_20_YEARS,
} from './documentaryRequirements';
import { aggregateAssessmentStatus } from './indicatorSync';
import { DOMAIN_STATUS_META } from './sstDomains';

const ACT_TYPE_LABELS: Record<string, string> = {
  conformacion: 'Conformación',
  votacion: 'Escrutinio / votación',
  reunion: 'Reunión',
};

function documentStandardHref(
  code: string,
  year: number,
  section: string,
): string {
  const params = new URLSearchParams({
    year: String(year),
    tab: 'registro',
    section,
  });
  return `/app/sst?seccion=estandares&estandar=${code}&${params.toString()}`;
}

interface DocumentRow {
  requirement: (typeof REQUIRED_DOCUMENTS)[number];
  status: SstSelfAssessmentItemStatus;
  sources: Array<{
    code: string;
    title: string;
    support: string;
  }>;
  signedPdfCount: number;
}

export function SstDocumentaryRequirementsView({
  open,
  year,
  items,
  onClose,
}: {
  open: boolean;
  year: number;
  items: SstSelfAssessmentItem[];
  onClose: () => void;
}) {
  const evidenceQuery = useGetSstStandardEvidenceQuery(
    {},
    { skip: !open },
  );
  const committeesQuery = useGetCommitteesQuery(
    { year },
    { skip: !open },
  );
  const evidenceItems = useMemo(
    () =>
      (evidenceQuery.data?.items ?? []).filter((item) =>
        Boolean(item.file_path),
      ),
    [evidenceQuery.data?.items],
  );
  const rows = useMemo<DocumentRow[]>(() => {
    const byCode = new Map(items.map((item) => [item.code, item]));
    return REQUIRED_DOCUMENTS.map((requirement) => {
      const sourceItems = requirement.standardCodes
        .map((code) => byCode.get(code))
        .filter((item): item is SstSelfAssessmentItem => Boolean(item));
      const status =
        sourceItems.length > 0
          ? aggregateAssessmentStatus(
              sourceItems.map((item) => item.status),
            )
          : 'pending';
      return {
        requirement,
        status,
        sources: requirement.standardCodes.map((code) => {
          const item = byCode.get(code);
          const support = item
            ? item.evidence?.trim() ||
              item.auto_detail?.summary?.trim() ||
              ''
            : '';
          return {
            code,
            title: item?.title ?? code,
            support,
          };
        }),
        signedPdfCount: evidenceItems.filter((evidence) =>
          requirement.standardCodes.includes(evidence.standard_code),
        ).length,
      };
    });
  }, [evidenceItems, items]);

  const committeeActs = useMemo(
    () =>
      (committeesQuery.data?.items ?? [])
        .flatMap((committee) =>
          (committee.acts ?? []).map((act) => ({
            ...act,
            committeeType: committee.type_label,
            committeeYear: committee.year,
          })),
        )
        .sort((a, b) => {
          if (Boolean(a.file_url) !== Boolean(b.file_url)) {
            return a.file_url ? -1 : 1;
          }
          return String(b.act_date).localeCompare(String(a.act_date));
        }),
    [committeesQuery.data?.items],
  );

  const counts = useMemo(() => {
    const result: Record<SstSelfAssessmentItemStatus, number> = {
      compliant: 0,
      partial: 0,
      non_compliant: 0,
      pending: 0,
      not_applicable: 0,
    };
    for (const row of rows) result[row.status] += 1;
    return result;
  }, [rows]);

  return (
    <FullScreenView
      open={open}
      title="Documentos del SG-SST · Artículo 2.2.4.6.12"
      eyebrow="Decreto 1072 de 2015 · Documentación e información"
      onClose={onClose}
    >
      <div className="sst-documentary-view">
        <div className="sst-documentary-view__toolbar">
          <p className="table-secondary">
            El empleador debe mantener disponibles y debidamente actualizados
            los 16 documentos del artículo 2.2.4.6.12. El estado se calcula con
            la autoevaluación del año {year}; abre cada estándar para revisar o
            cargar sus soportes.
          </p>
          <div className="row-actions">
            <Link
              to={`/app/sst?seccion=mapa&year=${year}`}
              className="button button--primary button--small"
              onClick={onClose}
            >
              Volver al Mapa PHVA
            </Link>
          </div>
        </div>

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

        <section
          className="sst-doc-list"
          aria-labelledby="sst-doc-evidence-title"
        >
          <div className="sst-doc-section-head">
            <div>
              <h3 id="sst-doc-evidence-title">PDF firmados cargados</h3>
              <p className="table-secondary">
                Documentos firmados que ya fueron cargados en los estándares
                del SG-SST. Abre cada PDF para revisar su contenido y firma.
              </p>
            </div>
            <span className="badge badge--sst">
              {evidenceQuery.isLoading
                ? 'Cargando…'
                : `${evidenceItems.length} PDF`}
            </span>
          </div>

          {evidenceQuery.isLoading && (
            <p className="table-secondary">Cargando PDF firmados…</p>
          )}
          {!evidenceQuery.isLoading && evidenceQuery.isError && (
            <p className="sst-indicator-comparison__error" role="alert">
              No se pudieron cargar los PDF firmados. Revisa la conexión o tus
              permisos.
            </p>
          )}
          {!evidenceQuery.isLoading &&
            !evidenceQuery.isError &&
            evidenceItems.length === 0 && (
              <p className="table-secondary">
                Aún no hay PDF firmados cargados en los estándares del SG-SST.
              </p>
            )}
          {!evidenceQuery.isLoading &&
            !evidenceQuery.isError &&
            evidenceItems.length > 0 && (
              <div className="table-wrap" tabIndex={0}>
                <table
                  className="data-table data-table--wide sst-doc-evidence-table"
                  aria-label="PDF firmados cargados"
                >
                  <thead>
                    <tr>
                      <th>Documento</th>
                      <th>Estándar</th>
                      <th>Entidad o firmante</th>
                      <th>Fecha de firma</th>
                      <th>Cargado</th>
                      <th>PDF</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evidenceItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="table-primary">{item.title}</div>
                          {item.notes && (
                            <div className="table-secondary">
                              {item.notes}
                            </div>
                          )}
                          <div className="table-secondary">
                            {item.file_name ?? 'PDF firmado'}
                          </div>
                        </td>
                        <td>{item.standard_code}</td>
                        <td>{item.entity_name ?? '—'}</td>
                        <td>{formatDateOnly(item.signed_date)}</td>
                        <td>
                          <div>{item.uploaded_by_name ?? '—'}</div>
                          <div className="table-secondary">
                            {formatDateTime(item.created_at)}
                          </div>
                        </td>
                        <td>
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={item.file_path}
                            label="Abrir PDF firmado"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>

        <section
          className="sst-doc-list"
          aria-labelledby="sst-doc-acts-title"
        >
          <div className="sst-doc-section-head">
            <div>
              <h3 id="sst-doc-acts-title">Actas de comités</h3>
              <p className="table-secondary">
                Actas de conformación, escrutinio y reuniones del COPASST y del
                Comité de Convivencia Laboral del año {year}. Si el acta tiene
                PDF firmado cargado se puede abrir directamente.
              </p>
            </div>
            <span className="badge badge--sst">
              {committeesQuery.isLoading
                ? 'Cargando…'
                : `${committeeActs.length} actas`}
            </span>
          </div>

          {committeesQuery.isLoading && (
            <p className="table-secondary">Cargando actas…</p>
          )}
          {!committeesQuery.isLoading && committeesQuery.isError && (
            <p className="sst-indicator-comparison__error" role="alert">
              No se pudieron cargar las actas de los comités. Revisa la
              conexión o tus permisos.
            </p>
          )}
          {!committeesQuery.isLoading &&
            !committeesQuery.isError &&
            committeeActs.length === 0 && (
              <p className="table-secondary">
                No hay actas registradas para el año {year}.
              </p>
            )}
          {!committeesQuery.isLoading &&
            !committeesQuery.isError &&
            committeeActs.length > 0 && (
              <div className="table-wrap" tabIndex={0}>
                <table
                  className="data-table data-table--wide sst-doc-acts-table"
                  aria-label="Actas de comités"
                >
                  <thead>
                    <tr>
                      <th>Comité</th>
                      <th>Acta</th>
                      <th>Fecha</th>
                      <th>Tipo</th>
                      <th>PDF firmado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {committeeActs.map((act) => (
                      <tr key={act.id}>
                        <td>
                          <div className="table-primary">
                            {act.committeeType}
                          </div>
                          <div className="table-secondary">
                            {act.committeeYear}
                          </div>
                        </td>
                        <td>
                          <div className="table-primary">
                            {act.act_number}
                          </div>
                          <div className="table-secondary">{act.title}</div>
                        </td>
                        <td>{formatDateOnly(act.act_date)}</td>
                        <td>
                          {ACT_TYPE_LABELS[act.act_type] ?? act.act_type}
                        </td>
                        <td>
                          {act.file_url ? (
                            <a
                              href={act.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="button button--ghost button--small"
                            >
                              Abrir PDF firmado
                            </a>
                          ) : act.file_path ? (
                            <OpenFileButton
                              bucket="sst-evidence"
                              path={act.file_path}
                              label="Abrir PDF firmado"
                            />
                          ) : (
                            <span className="badge badge--none">
                              Acta generada · sin PDF firmado
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>

        <section
          className="sst-doc-list"
          aria-labelledby="sst-doc-list-title"
        >
          <div className="sst-doc-section-head">
            <h3 id="sst-doc-list-title">
              Documentos que deben estar disponibles
            </h3>
            <span className="table-secondary">
              Artículo 2.2.4.6.12 · 16 documentos
            </span>
          </div>

          <div className="sst-doc-grid">
            {rows.map(({ requirement, status, sources, signedPdfCount }) => {
              const meta = DOMAIN_STATUS_META[status];
              const supportSources = sources.filter(
                (source) => source.support,
              );
              return (
                <article
                  key={requirement.id}
                  id={requirement.id}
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
                    <span className="sst-doc-meta-label">
                      Estándares fuente
                    </span>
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
                      {signedPdfCount > 0
                        ? `${signedPdfCount} PDF firmado(s) cargado(s)`
                        : 'Sin PDF firmado cargado'}
                    </span>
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
                        Sin soporte descrito en la autoevaluación; revisa el
                        estándar fuente para cargar o actualizar la evidencia.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section
          className="sst-doc-legal"
          aria-labelledby="sst-doc-legal-title"
        >
          <div className="sst-doc-section-head">
            <h3 id="sst-doc-legal-title">
              Notas legales del artículo 2.2.4.6.12
            </h3>
          </div>
          <div className="sst-doc-legal-grid">
            {REQUIRED_DOCUMENTS_PARAGRAPHS.map((note) => (
              <article key={note.title} className="sst-doc-legal-card">
                <h4>{note.title}</h4>
                <p>{note.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="sst-doc-legal"
          aria-labelledby="sst-doc-retention-title"
        >
          <div className="sst-doc-section-head">
            <div>
              <h3 id="sst-doc-retention-title">
                Conservación de los documentos · Artículo 2.2.4.6.13
              </h3>
              <p className="table-secondary">
                Conservación mínima de veinte (20) años contados desde el cese
                de la relación laboral para los siguientes registros:
              </p>
            </div>
            <Link
              to={documentStandardHref(
                '2.5.1',
                year,
                'documento-retencion',
              )}
              className="button button--ghost button--small"
            >
              Abrir archivo y retención 2.5.1
            </Link>
          </div>
          <ol className="sst-doc-retention-list">
            {RETENTION_20_YEARS.map((item) => (
              <li key={item.number}>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
              </li>
            ))}
          </ol>
          <div className="sst-doc-legal-grid">
            {CONSERVATION_LEGAL_NOTES.map((note) => (
              <article key={note.title} className="sst-doc-legal-card">
                <h4>{note.title}</h4>
                <p>{note.text}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </FullScreenView>
  );
}
