import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { STANDARD_DEFINITIONS } from './standardDefinitions.generated';

interface StandardNavigatorProps {
  currentCode: string;
  tab: string;
  year: number;
}

const PHASE_LABELS: Record<number, string> = {
  1: 'Fase 1 · Planear',
  2: 'Fase 2 · Hacer',
  3: 'Fase 3 · Verificar',
  4: 'Fase 4 · Actuar',
};

export function StandardNavigator({
  currentCode,
  tab,
  year,
}: StandardNavigatorProps) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();

  const groups = useMemo(() => {
    const filtered = STANDARD_DEFINITIONS.filter(
      (standard) =>
        !term ||
        standard.code.includes(term) ||
        standard.title.toLowerCase().includes(term),
    );
    const byPhase = new Map<number, typeof STANDARD_DEFINITIONS>();
    for (const standard of filtered) {
      const phase = standard.phase;
      const list = byPhase.get(phase) ?? [];
      list.push(standard);
      byPhase.set(phase, list);
    }
    return [...byPhase.entries()]
      .sort(([a], [b]) => a - b)
      .map(([phase, standards]) => ({
        phase,
        label: PHASE_LABELS[phase] ?? `Fase ${phase}`,
        standards,
      }));
  }, [term]);

  return (
    <aside className="standard-navigator" aria-label="Estándares SST">
      <div className="standard-navigator__head">
        <strong>Estándares</strong>
        <span className="table-secondary">
          {STANDARD_DEFINITIONS.length} componentes
        </span>
      </div>
      <input
        className="input standard-navigator__search"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Buscar por código o nombre…"
        aria-label="Buscar estándar"
      />
      <div className="standard-navigator__list">
        {groups.length === 0 && (
          <p className="table-secondary">No hay estándares con ese criterio.</p>
        )}
        {groups.map((group) => (
          <section key={group.phase}>
            <h4>{group.label}</h4>
            {group.standards.map((standard) => (
              <Link
                key={standard.code}
                to={`/app/sst/cumplimiento/estandares/${standard.code}?tab=${tab}&year=${year}`}
                className={`standard-navigator__item${
                  standard.code === currentCode
                    ? ' standard-navigator__item--active'
                    : ''
                }`}
                aria-current={
                  standard.code === currentCode ? 'page' : undefined
                }
              >
                <span>{standard.code}</span>
                <span>{standard.title}</span>
              </Link>
            ))}
          </section>
        ))}
      </div>
    </aside>
  );
}
