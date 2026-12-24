import { Navigate, useSearchParams } from 'react-router-dom';

/**
 * La captura de agua, residuos y bienestar vive en los estándares 3.1.7,
 * 3.1.8 y 3.1.9. Esta ruta antigua redirige al estándar de agua y saneamiento
 * para no duplicar registros.
 */
export function SstHealthyEnvironmentPage() {
  const [searchParams] = useSearchParams();
  const params = new URLSearchParams({
    year: searchParams.get('year') ?? String(new Date().getFullYear()),
    tab: 'registro',
    from: searchParams.get('from') ?? 'consolidado',
    section: searchParams.get('section') ?? 'salud',
  });
  const site = searchParams.get('site');
  if (site) params.set('site', site);

  return (
    <Navigate
      to={`/app/sst?seccion=estandares&estandar=3.1.8&${params.toString()}`}
      replace
    />
  );
}
