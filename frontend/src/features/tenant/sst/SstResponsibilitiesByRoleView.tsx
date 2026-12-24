import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { FullScreenView } from '../../../components/FullScreenView';
import { SST_ROLE_PROFILES } from './sstRoleResponsibilities';

function roleStandardHref(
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

export function SstResponsibilitiesByRoleView({
  open,
  year,
  onClose,
}: {
  open: boolean;
  year: number;
  onClose: () => void;
}) {
  const [activeId, setActiveId] = useState(SST_ROLE_PROFILES[0]!.id);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const active =
    SST_ROLE_PROFILES.find((profile) => profile.id === activeId) ??
    SST_ROLE_PROFILES[0]!;

  const linkedStandardCount = useMemo(() => {
    const codes = new Set<string>();
    for (const item of active.responsibilities) {
      for (const code of item.standardCodes) codes.add(code);
    }
    return codes.size;
  }, [active]);

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % SST_ROLE_PROFILES.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        (index - 1 + SST_ROLE_PROFILES.length) % SST_ROLE_PROFILES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = SST_ROLE_PROFILES.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextProfile = SST_ROLE_PROFILES[nextIndex]!;
    setActiveId(nextProfile.id);
    tabRefs.current[nextProfile.id]?.focus();
  }

  return (
    <FullScreenView
      open={open}
      title="Responsabilidades por perfil · SG-SST"
      eyebrow="Decreto 1072 de 2015 · Capítulo 6"
      onClose={onClose}
    >
      <div className="sst-roles-view">
        <div className="sst-roles-toolbar">
          <p className="table-secondary">
            Responsabilidades y obligaciones de los actores del Sistema de
            Gestión de la Seguridad y Salud en el Trabajo conforme al Capítulo
            6 del Decreto 1072 de 2015. Selecciona un perfil para consultar sus
            obligaciones, la base legal y los estándares relacionados del año{' '}
            {year}.
          </p>
          <Link
            to={`/app/sst?seccion=diseno&year=${year}`}
            className="button button--primary button--small"
            onClick={onClose}
          >
            Volver al Diseño SG-SST
          </Link>
        </div>

        <div
          className="sst-roles-tabs"
          role="tablist"
          aria-label="Perfiles de responsabilidad SST"
        >
          {SST_ROLE_PROFILES.map((profile, index) => {
            const selected = profile.id === active.id;
            return (
              <button
                key={profile.id}
                ref={(node) => {
                  tabRefs.current[profile.id] = node;
                }}
                type="button"
                role="tab"
                id={`sst-role-tab-${profile.id}`}
                aria-selected={selected}
                aria-controls="sst-role-panel"
                tabIndex={selected ? 0 : -1}
                className={`sst-role-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveId(profile.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {profile.shortTitle}
              </button>
            );
          })}
        </div>

        <section
          id="sst-role-panel"
          role="tabpanel"
          aria-labelledby={`sst-role-tab-${active.id}`}
          className="sst-role-panel"
        >
          <div className="sst-role-panel__head">
            <div>
              <span className="eyebrow">Perfil seleccionado</span>
              <h3>{active.title}</h3>
              <p>{active.description}</p>
            </div>
            <div className="sst-role-panel__badges">
              <span className="badge badge--sst">
                {active.responsibilities.length} responsabilidades
              </span>
              <span className="badge badge--none">
                {linkedStandardCount} estándares enlazados
              </span>
            </div>
          </div>
          <p className="sst-role-panel__basis">
            <strong>Base legal:</strong> {active.legalBasis}
          </p>
          <ol className="sst-role-list">
            {active.responsibilities.map((item, index) => (
              <li key={`${active.id}-${index}`}>
                <div className="sst-role-item">
                  <div className="sst-role-item__head">
                    <span className="badge badge--none">{item.article}</span>
                  </div>
                  <p>{item.text}</p>
                  {item.standardCodes.length > 0 && (
                    <div className="sst-role-item__standards">
                      <span className="sst-doc-meta-label">
                        Estándares relacionados
                      </span>
                      <div className="sst-doc-links">
                        {item.standardCodes.map((code) => (
                          <Link
                            key={code}
                            to={roleStandardHref(
                              code,
                              year,
                              `perfil-${active.id}-${index}`,
                            )}
                            className="sst-doc-standard-link"
                            title={`Abrir estándar ${code}: ${active.shortTitle}`}
                          >
                            {code}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </FullScreenView>
  );
}
