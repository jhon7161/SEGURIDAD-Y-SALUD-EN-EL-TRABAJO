import { currentYear } from '../../../../lib/year';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentItemStatus,
} from '../../../api/tenantApi';
import {
  SST_LEGAL_GLOSSARY,
  SST_LEGAL_GLOSSARY_GROUPS,
  SST_LEGAL_GLOSSARY_GROUP_LABELS,
  SST_LEGAL_OBLIGATIONS,
} from '../sstLegalCatalog';

const CURRENT_YEAR = currentYear;

function normalize(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const ASSESSMENT_STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

function obligationBadge(
  codes: string[],
  statuses: Map<string, SstSelfAssessmentItemStatus>,
): { label: string; className: string } {
  if (codes.length === 0) {
    return { label: 'Referencia', className: 'badge badge--none' };
  }
  const values = codes
    .map((code) => statuses.get(code))
    .filter((value): value is SstSelfAssessmentItemStatus => Boolean(value));
  if (values.length === 0) {
    return { label: 'Sin evaluar', className: 'badge badge--pending' };
  }
  if (values.some((value) => value === 'non_compliant')) {
    return {
      label: ASSESSMENT_STATUS_LABELS.non_compliant,
      className: 'badge badge--self-non-compliant',
    };
  }
  if (values.some((value) => value === 'partial')) {
    return {
      label: ASSESSMENT_STATUS_LABELS.partial,
      className: 'badge badge--self-partial',
    };
  }
  if (values.some((value) => value === 'pending')) {
    return {
      label: ASSESSMENT_STATUS_LABELS.pending,
      className: 'badge badge--self-pending',
    };
  }
  return { label: 'Cumple', className: 'badge badge--self-compliant' };
}

export function SstLegalReferencePanels() {
  const [searchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || CURRENT_YEAR;
  const assessmentQuery = useGetSstSelfAssessmentQuery({ year });
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const standardStatus = useMemo(() => {
    const map = new Map<string, SstSelfAssessmentItemStatus>();
    for (const item of assessmentQuery.data?.items ?? []) {
      map.set(item.code, item.status);
    }
    return map;
  }, [assessmentQuery.data?.items]);

  const filteredGlossary = useMemo(() => {
    const term = normalize(glossaryQuery);
    if (!term) return SST_LEGAL_GLOSSARY;
    return SST_LEGAL_GLOSSARY.filter((entry) =>
      normalize(
        [
          entry.term,
          entry.definition,
          entry.article,
          entry.relatedStandards?.join(' ') ?? '',
        ].join(' '),
      ).includes(term),
    );
  }, [glossaryQuery]);

  const glossaryGroups = useMemo(
    () =>
      SST_LEGAL_GLOSSARY_GROUPS.map((group) => ({
        group,
        label: SST_LEGAL_GLOSSARY_GROUP_LABELS[group],
        items: filteredGlossary.filter((entry) => entry.group === group),
      })).filter((group) => group.items.length > 0),
    [filteredGlossary],
  );

  return (
    <div
      className="legal-reference-panels"
      aria-label="Referencias normativas de la matriz legal"
    >
      <details className="legal-catalog__map">
        <summary>
          <span>
            <strong>Mapa de obligaciones del Capítulo 6</strong>
            <span className="table-secondary">
              Decreto 1072 de 2015 · artículo, estándar y estado
            </span>
          </span>
          <span className="badge badge--none">
            {SST_LEGAL_OBLIGATIONS.length} obligaciones
          </span>
        </summary>
        <div className="legal-catalog__map-body">
          <p className="table-secondary">
            Relación entre los artículos del Capítulo 6 y los estándares donde
            se gestiona cada requisito. El estado se toma de la autoevaluación
            del año {year}.
          </p>
          <div className="legal-catalog__map-list">
            {SST_LEGAL_OBLIGATIONS.map((obligation) => {
              const badge = obligationBadge(
                obligation.standardCodes,
                standardStatus,
              );
              const firstStandard = obligation.standardCodes[0];
              return (
                <article
                  key={obligation.id}
                  className="legal-catalog__map-row"
                >
                  <div>
                    <strong>
                      Artículo {obligation.article} · {obligation.title}
                    </strong>
                    <p>{obligation.requirement}</p>
                    {obligation.standardCodes.length > 0 && (
                      <span className="table-secondary">
                        Estándares: {obligation.standardCodes.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="legal-catalog__map-actions">
                    <span className={badge.className}>{badge.label}</span>
                    {firstStandard && (
                      <Link
                        to={`/app/sst?seccion=estandares&estandar=${firstStandard}&year=${year}&tab=registro&from=ruta`}
                        className="button button--ghost button--small"
                      >
                        Abrir estándar
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </details>

      <details className="legal-catalog__glossary">
        <summary>
          <span>
            <strong>Definiciones del Decreto 1072</strong>
            <span className="table-secondary">
              Artículos 2.2.4.6.2 y 2.2.4.6.4 · glosario oficial
            </span>
          </span>
          <span className="badge badge--none">
            {SST_LEGAL_GLOSSARY.length} términos
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <label className="legal-catalog__field legal-catalog__field--search">
            <span>Buscar definición</span>
            <input
              type="search"
              value={glossaryQuery}
              onChange={(event) => setGlossaryQuery(event.target.value)}
              placeholder="Acción correctiva, matriz legal, vigilancia…"
            />
          </label>
          {glossaryGroups.length === 0 && (
            <p className="table-secondary">
              No hay definiciones que coincidan con la búsqueda.
            </p>
          )}
          {glossaryGroups.map((group) => (
            <section
              key={group.group}
              className="legal-catalog__glossary-group"
            >
              <h5>{group.label}</h5>
              <div className="legal-catalog__glossary-list">
                {group.items.map((entry) => (
                  <article
                    key={entry.id}
                    className="legal-catalog__glossary-item"
                  >
                    <strong>{entry.term}</strong>
                    <p>{entry.definition}</p>
                    <div className="legal-catalog__item-links">
                      <span className="table-secondary">{entry.article}</span>
                      {entry.relatedStandards &&
                        entry.relatedStandards.length > 0 && (
                          <span className="table-secondary">
                            Estándares: {entry.relatedStandards.join(', ')}
                          </span>
                        )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </details>
    </div>
  );
}
