import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { SstEpidemiologicalNav } from './SstEpidemiologicalNav';
import {
  SstPinnedStandardsList,
  SstPinnedStandardsProvider,
} from './SstPinnedStandards';

export function TenantSstLayout() {
  const context = useAppSelector((state) => state.auth.context);
  const location = useLocation();
  const canReadSst = context?.permissions.includes('sst.read') ?? false;

  useEffect(() => {
    if (!location.hash) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash]);

  const layoutParams = new URLSearchParams(location.search);
  const hubSection =
    location.pathname === '/app/sst' ? layoutParams.get('seccion') : null;
  const focusedDelivery =
    location.pathname === '/app/sst/operacion/epp' &&
    layoutParams.get('tab') === 'deliver';
  const hidePinnedStandards =
    hubSection !== 'mapa' && hubSection !== 'estandares';

  return (
    <SstPinnedStandardsProvider>
      <div
        className={`sst-workspace${
          focusedDelivery ? ' sst-workspace--focused' : ''
        }`}
      >
        {canReadSst && !hidePinnedStandards && <SstPinnedStandardsList />}
        <div className="sst-workspace__content">
          <SstEpidemiologicalNav />
          <Outlet />
        </div>
      </div>
    </SstPinnedStandardsProvider>
  );
}
