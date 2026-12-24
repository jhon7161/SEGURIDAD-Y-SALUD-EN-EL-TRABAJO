import { Navigate, useLocation, useParams } from 'react-router-dom';

export function LegacyStandardRedirect() {
  const { code = '' } = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.delete('seccion');
  params.delete('estandar');
  const query = params.toString();
  return (
    <Navigate
      to={`/app/sst?seccion=estandares&estandar=${code}${
        query ? `&${query}` : ''
      }${location.hash}`}
      replace
    />
  );
}

export function LegacySstCaseRedirect() {
  const { id = '' } = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('caso', id);
  return (
    <Navigate to={`/app/sst/comunicacion?${params.toString()}`} replace />
  );
}

export function LegacyMatrixRedirect() {
  const { id = '' } = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('seccion', 'matrices');
  params.set('matriz', id);
  return (
    <Navigate to={`/app/sst/riesgos?${params.toString()}`} replace />
  );
}
