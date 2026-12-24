import { useState } from 'react';
import { Alert } from '../../components/Alert';
import {
  useGetMyAffiliationsQuery,
  type MyAffiliation,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';

const EMPTY_LIST: MyAffiliation[] = [];

const ENTITY_LABELS: Record<string, string> = {
  eps: 'EPS',
  arl: 'ARL',
  pension: 'Pensión',
  compensation_fund: 'Caja de compensación',
};

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  active: 'Activa',
  pending_disaffiliation: 'Desafiliación pendiente',
  terminated: 'Terminada',
  rejected: 'Rechazada',
};

/**
 * Vista de autoservicio del colaborador para consultar sus afiliaciones de
 * seguridad social. Vive como pestaña dentro de /app/afiliaciones.
 */
export function MyAffiliationsPanel() {
  const [error, setError] = useState<string | null>(null);
  const { data, isError, refetch, isLoading } = useGetMyAffiliationsQuery(
    undefined,
    { refetchOnMountOrArgChange: true },
  );
  const items = data?.items ?? EMPTY_LIST;

  return (
    <section
      className="panel panel--module"
      aria-labelledby="my-affiliations-title"
    >
      <div className="panel-header">
        <div>
          <span className="module-chip">Mi espacio · Seguridad social</span>
          <h2 id="my-affiliations-title">Mis afiliaciones</h2>
          <p>
            Consulta tus afiliaciones de EPS, ARL, pensión y caja de
            compensación. La empresa gestiona estos registros; aquí solo
            puedes consultar y descargar el certificado cuando esté cargado.
          </p>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudieron cargar tus afiliaciones.
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </Alert>
        </div>
      )}

      {isLoading ? (
        <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
          Cargando tus afiliaciones…
        </p>
      ) : items.length === 0 ? (
        <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
          Sin afiliaciones registradas.
        </p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Entidad</th>
                <th>Número</th>
                <th>Inicio</th>
                <th>Estado</th>
                <th>Certificado</th>
              </tr>
            </thead>
            <tbody>
              {items.map((affiliation) => (
                <tr key={affiliation.id}>
                  <td>
                    <div className="table-primary">
                      {ENTITY_LABELS[affiliation.entity_type] ??
                        affiliation.entity_type}
                    </div>
                    <div className="table-secondary">
                      {affiliation.entity_name ?? 'Sin entidad'}
                    </div>
                  </td>
                  <td>{affiliation.affiliation_number ?? '—'}</td>
                  <td>{affiliation.start_date ?? '—'}</td>
                  <td>
                    {STATUS_LABELS[affiliation.status] ?? affiliation.status}
                  </td>
                  <td>
                    {affiliation.document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={affiliation.document_path}
                        label="Ver certificado"
                        onError={setError}
                      />
                    ) : (
                      <span className="table-secondary">Sin certificado</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
