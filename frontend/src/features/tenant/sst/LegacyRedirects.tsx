import { Navigate, useLocation, useParams } from 'react-router-dom';

export function LegacyStandardRedirect() {
  const { code = '' } = useParams();
  const location = useLocation();
  return (
    <Navigate
      to={`/app/sst/cumplimiento/estandares/${code}${location.search}`}
      replace
    />
  );
}

export function LegacyMatrixRedirect() {
  const { id = '' } = useParams();
  const location = useLocation();
  return (
    <Navigate
      to={`/app/sst/riesgos/matrices/${id}${location.search}`}
      replace
    />
  );
}
