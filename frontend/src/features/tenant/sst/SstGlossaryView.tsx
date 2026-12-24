import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FullScreenView } from '../../../components/FullScreenView';
import {
  SST_LEGAL_GLOSSARY,
  SST_LEGAL_GLOSSARY_GROUP_LABELS,
  SST_LEGAL_GLOSSARY_GROUPS,
  type SstLegalGlossaryGroup,
  type SstLegalGlossaryTerm,
} from './sstLegalCatalog';

const GLOSSARY_NOTES = [
  'Parágrafo 1. En aplicación del artículo 10 de la Ley 1562 de 2012, para todos los efectos se entiende como seguridad y salud en el trabajo todo lo que antes de la entrada en vigencia de dicha ley hacía referencia al término salud ocupacional.',
  'Parágrafo 2. Conforme al parágrafo anterior, se entiende el Comité Paritario de Salud Ocupacional como Comité Paritario en Seguridad y Salud en el Trabajo, y el Vigía en Salud Ocupacional como Vigía en Seguridad y Salud en el Trabajo, quienes tendrán las funciones establecidas en la normatividad vigente.',
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function glossaryStandardHref(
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

function glossaryTermNumber(entry: SstLegalGlossaryTerm): string {
  const match = entry.article.match(/numeral\s+(\d+)/i);
  return match ? match[1]! : 'SST';
}

export function SstGlossaryView({
  open,
  year,
  onClose,
}: {
  open: boolean;
  year: number;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [letter, setLetter] = useState<string>('all');
  const [group, setGroup] = useState<SstLegalGlossaryGroup | 'all'>('all');

  const letters = useMemo(() => {
    const values = new Set<string>();
    for (const entry of SST_LEGAL_GLOSSARY) {
      const first = entry.term.trim().charAt(0).toUpperCase();
      if (first) values.add(first);
    }
    return [...values].sort((a, b) => a.localeCompare(b, 'es'));
  }, []);

  const groupCounts = useMemo(() => {
    const counts: Record<SstLegalGlossaryGroup, number> = {
      gestion: 0,
      riesgos: 0,
      salud: 0,
      organizacion: 0,
    };
    for (const entry of SST_LEGAL_GLOSSARY) counts[entry.group] += 1;
    return counts;
  }, []);

  const articleTermCount = useMemo(
    () =>
      SST_LEGAL_GLOSSARY.filter((entry) =>
        entry.article.includes('2.2.4.6.2'),
      ).length,
    [],
  );

  const filtered = useMemo(() => {
    const query = normalizeText(search.trim());
    return SST_LEGAL_GLOSSARY.filter((entry) => {
      if (group !== 'all' && entry.group !== group) return false;
      if (
        letter !== 'all' &&
        entry.term.trim().charAt(0).toUpperCase() !== letter
      ) {
        return false;
      }
      if (!query) return true;
      return normalizeText(
        [
          entry.term,
          entry.definition,
          entry.article,
          entry.relatedStandards?.join(' ') ?? '',
        ].join(' '),
      ).includes(query);
    });
  }, [group, letter, search]);

  const hasFilters =
    Boolean(search.trim()) || letter !== 'all' || group !== 'all';

  function clearFilters() {
    setSearch('');
    setLetter('all');
    setGroup('all');
  }

  return (
    <FullScreenView
      open={open}
      title="Glosario SST"
      eyebrow="Decreto 1072 de 2015 · Artículo 2.2.4.6.2"
      onClose={onClose}
    >
      <div className="sst-glossary-view">
        <div className="sst-glossary-toolbar">
          <label className="field">
            <span>Buscar definición</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej.: peligro, riesgo, PHVA, acción correctiva..."
            />
          </label>
          <div className="sst-glossary-toolbar__actions">
            {hasFilters && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={clearFilters}
              >
                Limpiar filtros
              </button>
            )}
            <Link
              to={`/app/sst?seccion=mapa&year=${year}`}
              className="button button--primary button--small"
              onClick={onClose}
            >
              Volver al Mapa PHVA
            </Link>
          </div>
        </div>

        <p className="sst-glossary-toolbar__note table-secondary">
          Glosario oficial del SG-SST: {articleTermCount} definiciones del
          artículo 2.2.4.6.2 del Decreto 1072 de 2015 y la definición de SG-SST
          del artículo 2.2.4.6.4, con enlaces a los estándares relacionados.
          Usa el buscador, los grupos o las letras para navegar por los{' '}
          {SST_LEGAL_GLOSSARY.length} términos.
        </p>

        <div className="sst-glossary-filters">
          <div className="sst-glossary-filter-row">
            <span className="sst-glossary-filter-label">Grupo temático</span>
            <nav
              className="sst-glossary-letters"
              aria-label="Filtrar definiciones por grupo temático"
            >
              <button
                type="button"
                className={`sst-glossary-letter${
                  group === 'all' ? ' is-active' : ''
                }`}
                aria-pressed={group === 'all'}
                onClick={() => setGroup('all')}
              >
                Todos ({SST_LEGAL_GLOSSARY.length})
              </button>
              {SST_LEGAL_GLOSSARY_GROUPS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`sst-glossary-letter${
                    group === item ? ' is-active' : ''
                  }`}
                  aria-pressed={group === item}
                  onClick={() => setGroup(item)}
                >
                  {SST_LEGAL_GLOSSARY_GROUP_LABELS[item]} (
                  {groupCounts[item]})
                </button>
              ))}
            </nav>
          </div>

          <div className="sst-glossary-filter-row">
            <span className="sst-glossary-filter-label">Letra inicial</span>
            <nav
              className="sst-glossary-letters"
              aria-label="Filtrar definiciones por letra inicial"
            >
              <button
                type="button"
                className={`sst-glossary-letter${
                  letter === 'all' ? ' is-active' : ''
                }`}
                aria-pressed={letter === 'all'}
                onClick={() => setLetter('all')}
              >
                Todas
              </button>
              {letters.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`sst-glossary-letter${
                    letter === item ? ' is-active' : ''
                  }`}
                  aria-pressed={letter === item}
                  onClick={() => setLetter(item)}
                >
                  {item}
                </button>
              ))}
            </nav>
          </div>
        </div>

        <p
          className="table-secondary sst-glossary-count"
          role="status"
          aria-live="polite"
        >
          {filtered.length} de {SST_LEGAL_GLOSSARY.length} definiciones
          {group !== 'all'
            ? ` · ${SST_LEGAL_GLOSSARY_GROUP_LABELS[group]}`
            : ''}
          {letter !== 'all' ? ` · letra ${letter}` : ''}
          {search.trim() ? ` · búsqueda “${search.trim()}”` : ''}
        </p>

        {filtered.length === 0 ? (
          <div className="sst-glossary-empty">
            <p className="table-secondary">
              No hay definiciones que coincidan con los filtros aplicados.
            </p>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={clearFilters}
            >
              Limpiar búsqueda y filtros
            </button>
          </div>
        ) : (
          <div className="sst-glossary-grid">
            {filtered.map((entry) => {
              const termNumber = glossaryTermNumber(entry);
              return (
                <article
                  key={entry.id}
                  id={entry.id}
                  className="sst-glossary-card"
                >
                  <span
                    className="sst-glossary-number"
                    aria-hidden="true"
                    title={entry.article}
                  >
                    {termNumber}
                  </span>
                  <div className="sst-glossary-card__body">
                    <h3>{entry.term}</h3>
                    <p>{entry.definition}</p>
                    {entry.relatedStandards &&
                      entry.relatedStandards.length > 0 && (
                        <div className="sst-glossary-card__standards">
                          <span className="sst-doc-meta-label">
                            Estándares relacionados
                          </span>
                          <div className="sst-doc-links">
                            {entry.relatedStandards.map((code) => (
                              <Link
                                key={code}
                                to={glossaryStandardHref(
                                  code,
                                  year,
                                  `glosario-${entry.id}`,
                                )}
                                className="sst-doc-standard-link"
                                title={`Abrir estándar ${code}: ${entry.term}`}
                              >
                                {code}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    <small>
                      {entry.article} · Decreto 1072 de 2015
                    </small>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section
          className="sst-glossary-notes"
          aria-labelledby="sst-glossary-notes-title"
        >
          <h3 id="sst-glossary-notes-title">
            Notas del artículo 2.2.4.6.2
          </h3>
          <ul>
            {GLOSSARY_NOTES.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      </div>
    </FullScreenView>
  );
}
