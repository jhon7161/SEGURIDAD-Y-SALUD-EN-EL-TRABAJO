import { Link, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';

type EpidemiologicalSectionKey =
  | 'vigilancia'
  | 'perfil'
  | 'alto-riesgo'
  | 'bateria'
  | 'emo';

interface EpidemiologicalSection {
  key: EpidemiologicalSectionKey;
  label: string;
  hint: string;
  to: string;
  requiresMedical: boolean;
}

const SECTIONS: EpidemiologicalSection[] = [
  {
    key: 'vigilancia',
    label: 'Vigilancia',
    hint: 'SVE y programas',
    to: '/app/sst/salud?seccion=sve',
    requiresMedical: true,
  },
  {
    key: 'perfil',
    label: 'Perfil sociodemográfico',
    hint: 'Caracterización 3.1.1',
    to: '/app/sst/salud?seccion=sociodemografico',
    requiresMedical: true,
  },
  {
    key: 'alto-riesgo',
    label: 'Alto riesgo',
    hint: 'Personal expuesto 1.1.5',
    to: '/app/sst?seccion=estandares&estandar=1.1.5&tab=registro',
    requiresMedical: false,
  },
  {
    key: 'bateria',
    label: 'Batería psicosocial',
    hint: 'Resolución 2764 de 2022',
    to: '/app/sst/salud?seccion=sve&program=psicosocial',
    requiresMedical: true,
  },
  {
    key: 'emo',
    label: 'EMO',
    hint: 'Exámenes y recomendaciones',
    to: '/app/sst/salud?seccion=emo',
    requiresMedical: false,
  },
];

function activeSectionKey(
  pathname: string,
  search: string,
): EpidemiologicalSectionKey | null {
  const params = new URLSearchParams(search);
  if (pathname === '/app/sst/salud') {
    const seccion = params.get('seccion') ?? 'emo';
    if (seccion === 'sve') {
      return params.get('program') === 'psicosocial'
        ? 'bateria'
        : 'vigilancia';
    }
    if (seccion === 'sociodemografico') return 'perfil';
    if (seccion === 'emo') return 'emo';
    return null;
  }
  if (
    pathname === '/app/sst' &&
    params.get('seccion') === 'estandares' &&
    params.get('estandar') === '1.1.5'
  ) {
    return 'alto-riesgo';
  }
  return null;
}

export function SstEpidemiologicalNav() {
  const context = useAppSelector((state) => state.auth.context);
  const location = useLocation();
  const activeKey = activeSectionKey(location.pathname, location.search);
  if (!activeKey) return null;

  const permissions = context?.permissions ?? [];
  const canReadSst = permissions.includes('sst.read');
  const canReadMedical = permissions.includes('sst.medical.read');
  if (!canReadSst) return null;

  const activeSection = SECTIONS.find((section) => section.key === activeKey);
  const visibleSections = SECTIONS.filter(
    (section) => !section.requiresMedical || canReadMedical,
  );

  // Conservar solo la vigencia, sin propagar filtros clínicos ni identificadores.
  const year = new URLSearchParams(location.search).get('year');
  const yearQuery = year && /^(20[2-9]\d|2100)$/.test(year) ? `&year=${year}` : '';
  const isCompact = location.pathname === '/app/sst/salud';
  return (
    <section
      className={`sst-epi-nav${isCompact ? ' sst-epi-nav--compact' : ''}`}
      aria-labelledby="sst-epi-nav-title"
    >
      <div className="sst-epi-nav__intro">
        <div className="sst-epi-nav__identity">
          <span className="sst-epi-nav__mark" aria-hidden="true">
            VE
          </span>
          <div>
            <span className="eyebrow">Salud ocupacional</span>
            <strong id="sst-epi-nav-title">Vigilancia epidemiológica</strong>
          </div>
        </div>
        <span className="sst-epi-nav__current">
          Estás en <b>{activeSection?.label ?? 'Vigilancia'}</b>
        </span>
      </div>

      <nav
        className="sst-epi-nav__tabs"
        aria-label="Secciones de vigilancia epidemiológica"
      >
        {visibleSections.map((section) => {
          const isActive = section.key === activeKey;
          return (
            <Link
              key={section.key}
              to={section.to + yearQuery}
              className={`sst-epi-nav__tab${
                isActive ? ' sst-epi-nav__tab--active' : ''
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <strong>{section.label}</strong>
              <small>{section.hint}</small>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
