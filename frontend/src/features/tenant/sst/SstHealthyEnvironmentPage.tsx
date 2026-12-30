import { currentYear } from '../../../lib/year';
import { Link, useSearchParams } from 'react-router-dom';
import { StandardWorkspace } from './StandardWorkspacePage';

type HealthyStandardCode = '3.1.8' | '3.1.9' | '3.1.7';

interface HealthyStandardOption {
  code: HealthyStandardCode;
  icon: string;
  label: string;
  title: string;
}

const HEALTHY_STANDARDS: HealthyStandardOption[] = [
  {
    code: '3.1.8',
    icon: '🚰',
    label: 'Agua y saneamiento',
    title: 'Agua potable, servicios sanitarios y disposición de basuras',
  },
  {
    code: '3.1.9',
    icon: '♻️',
    label: 'Residuos',
    title: 'Eliminación de residuos sólidos, líquidos o gaseosos',
  },
  {
    code: '3.1.7',
    icon: '🌿',
    label: 'Estilos de vida',
    title: 'Estilos de vida y entornos saludables',
  },
];

const DEFAULT_STANDARD: HealthyStandardCode = '3.1.8';
const CURRENT_YEAR = currentYear;

/**
 * Entorno saludable dentro de Medicina laboral.
 *
 * Carga en línea los estándares 3.1.8 (agua y saneamiento), 3.1.9 (residuos)
 * y 3.1.7 (estilos de vida) sobre el mismo registro de los estándares, sin
 * duplicar capturas ni redirigir al mapa PHVA.
 */
export function SstHealthyEnvironmentPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawYear = Number(searchParams.get('year') ?? CURRENT_YEAR);
  const year =
    Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100
      ? rawYear
      : CURRENT_YEAR;
  const requested = searchParams.get('estandar');
  const selected: HealthyStandardCode = HEALTHY_STANDARDS.some(
    (item) => item.code === requested,
  )
    ? (requested as HealthyStandardCode)
    : DEFAULT_STANDARD;
  const active =
    HEALTHY_STANDARDS.find((item) => item.code === selected) ??
    HEALTHY_STANDARDS[0]!;

  function selectStandard(code: HealthyStandardCode) {
    const next = new URLSearchParams(searchParams);
    next.delete('tab');
    if (code === DEFAULT_STANDARD) next.delete('estandar');
    else next.set('estandar', code);
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="panel panel--module healthy-env-page">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Entorno saludable</span>
          <h2>Entorno saludable</h2>
          <p>
            Agua segura, saneamiento, gestión integral de residuos y estilos de
            vida saludables. Cada registro se guarda en su estándar sin duplicar
            información.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to={`/app/sst?seccion=ciclo&year=${year}`}
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          <Link
            to={`/app/sst?seccion=estandares&estandar=${selected}&year=${year}&tab=registro`}
            className="button button--ghost button--small"
            title="Abrir el estándar en el mapa PHVA"
          >
            Abrir en PHVA
          </Link>
        </div>
      </div>

      <div className="healthy-env-body">
        <div
          className="healthy-env-tabs"
          role="tablist"
          aria-label="Estándares de entorno saludable"
        >
          {HEALTHY_STANDARDS.map((item) => {
            const isActive = item.code === selected;
            return (
              <button
                key={item.code}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`healthy-env-tab${isActive ? ' is-active' : ''}`}
                onClick={() => selectStandard(item.code)}
              >
                <span className="healthy-env-tab__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="healthy-env-tab__copy">
                  <small>Estándar {item.code}</small>
                  <strong>{item.label}</strong>
                  <span>{item.title}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="healthy-env-workspace"
          role="tabpanel"
          aria-label={`Estándar ${active.code} · ${active.title}`}
        >
          <StandardWorkspace
            key={`healthy-${selected}-${year}`}
            code={selected}
            year={year}
            embedded
          />
        </div>
      </div>
    </section>
  );
}
