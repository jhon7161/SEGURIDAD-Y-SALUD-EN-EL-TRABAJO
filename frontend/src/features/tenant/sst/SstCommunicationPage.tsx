import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useAppSelector } from '../../../app/hooks';
import type { SstCaseArea } from '../../api/tenantApi';
import { SstCasesPanel } from './SstCasesPanel';
import { SstCommunicationPanel } from './SstCommunicationPanel';
import { TenantSstCaseCreatePage } from './TenantSstCaseCreatePage';
import { TenantSstCaseDetailPage } from './TenantSstCaseDetailPage';

const AREAS: SstCaseArea[] = [
  'sst',
  'tic',
  'mantenimiento',
  'activos_fijos',
  'compras',
];

export function SstCommunicationPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const canManage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  const isCasesView =
    searchParams.get('vista') === 'casos' || location.hash === '#casos';

  useEffect(() => {
    if (location.hash !== '#casos' || searchParams.get('vista') === 'casos') {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set('vista', 'casos');
    setSearchParams(next, { replace: true });
  }, [location.hash, searchParams, setSearchParams]);

  const requestedArea = searchParams.get('area');
  const initialArea = AREAS.includes(requestedArea as SstCaseArea)
    ? (requestedArea as SstCaseArea)
    : undefined;
  const initialSiteId = searchParams.get('site') ?? undefined;
  const requestedCase = searchParams.get('caso');

  if (requestedCase === 'nuevo') {
    return <TenantSstCaseCreatePage />;
  }
  if (requestedCase) {
    return <TenantSstCaseDetailPage caseId={requestedCase} />;
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Comunicación y casos</span>
          <h2>Canales de comunicación y casos</h2>
          <p>
            Publica canales, recibe reportes de los colaboradores y gestiona los
            casos por áreas desde un solo lugar, sin accesos duplicados.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
        </div>
      </div>

      {isCasesView ? (
        <div id="casos" className="sst-communication-cases">
          <SstCasesPanel
            title="Casos por áreas"
            initialArea={initialArea}
            initialSiteId={initialSiteId}
          />
        </div>
      ) : (
        <SstCommunicationPanel canManage={canManage} />
      )}
    </section>
  );
}
