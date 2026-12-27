import { useGuides, type Kind, type Relation } from './guideApi';
import { readYear } from './prevention';
export function GuideSuggestions({
  kind,
  accept,
  choose,
  year = readYear(location.search),
}: {
  kind: Kind;
  accept: (id: string, l: Relation) => boolean;
  choose?: (id: string, l: Relation) => void;
  year?: number;
}) {
  const { board, active, q } = useGuides(year);
  const filter = new URLSearchParams(location.search).get('guia');
  const rows = active
    .filter((x) => !filter || x.item.id === filter)
    .flatMap(({ item, data, links }) =>
      links.flatMap((l) =>
        data[kind].flatMap((id) => {
          const opt = board?.options[kind].find((o) => o.id === id);
          return opt && accept(id, l)
            ? [
                <p key={l.id + id}>
                  <strong>{opt.name}</strong> · {item.label} · {l.area} /{' '}
                  {l.position} · {l.task}{' '}
                  {choose && board?.editable && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => choose(id, l)}
                    >
                      Usar propuesta
                    </button>
                  )}
                </p>,
              ]
            : [];
        }),
      ),
    );
  if (!rows.length && !filter) return null;
  return (
    <details
      open={!!filter}
      style={{
        borderLeft: '3px solid #14b8a6',
        padding: '10px 16px',
        marginBlock: 12,
      }}
    >
      <summary>
        Tablero maestro · GTC 45 · {year} ({rows.length})
      </summary>
      {rows.length
        ? rows
        : q.isFetching
          ? 'Consultando…'
          : q.isError
            ? 'Error al consultar propuestas.'
            : 'Sin propuestas aplicables pendientes para esta selección.'}
      {kind === 'medical' && (
        <small>
          Requiere revisión por medicina laboral. Esta selección no genera
          órdenes.
        </small>
      )}
    </details>
  );
}
