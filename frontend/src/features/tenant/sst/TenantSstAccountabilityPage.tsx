import { Navigate, useSearchParams } from 'react-router-dom';

/**
 * La rendición de cuentas es el estándar 2.6.1: no tiene un tablero paralelo.
 * La ruta antigua redirige conservando el año y la sede.
 */
export function TenantSstAccountabilityPage() {
  const [searchParams] = useSearchParams();
  const params = new URLSearchParams({
    year: searchParams.get('year') ?? String(new Date().getFullYear()),
    tab: 'registro',
    from: searchParams.get('from') ?? 'consolidado',
    section: searchParams.get('section') ?? 'direccion',
  });
  const site = searchParams.get('site');
  if (site) params.set('site', site);

  return (
    <Navigate
      to={`/app/sst?seccion=estandares&estandar=2.6.1&${params.toString()}`}
      replace
    />
  );
}
