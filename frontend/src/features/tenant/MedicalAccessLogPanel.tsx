import { formatDateTime } from '../../lib/format';
import { useGetMedicalAccessLogQuery } from '../api/tenantApi';

const ACCESS_LABELS: Record<string, string> = {
  list: 'Consulta de lista',
  exam_detail: 'Consulta de detalle',
  document: 'Descarga de PDF',
};

const DOCUMENT_LABELS: Record<string, string> = {
  ips: 'Informe IPS',
  recommendations: 'PDF SST',
};

/**
 * Bitácora visible solo para quien tiene sst.medical.read. Muestra quién
 * consultó el detalle clínico y quién descargó un PDF, sin exponer el
 * contenido clínico.
 */
export function MedicalAccessLogPanel() {
  const { data, isLoading, isError } = useGetMedicalAccessLogQuery({
    limit: 25,
  });
  const items = data?.items ?? [];

  return (
    <details className="medical-access-log">
      <summary>
        <span>Auditoría de acceso al detalle clínico</span>
        <span className="badge badge--none">{items.length} registro(s)</span>
      </summary>
      <div className="medical-access-log__body">
        <p className="table-secondary">
          Cada consulta al detalle clínico o descarga de un PDF de EMO queda
          registrada con usuario, fecha y trabajador. El contenido médico no se
          guarda en la bitácora.
        </p>
        {isLoading && (
          <p className="table-secondary">Cargando accesos recientes…</p>
        )}
        {isError && (
          <p className="alert alert--error" role="alert">
            No se pudo cargar la auditoría de accesos.
          </p>
        )}
        {!isLoading && !isError && items.length === 0 && (
          <p className="table-secondary">
            Aún no hay consultas registradas.
          </p>
        )}
        {!isLoading && !isError && items.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Usuario</th>
                  <th>Acceso</th>
                  <th>Trabajador</th>
                  <th>Examen</th>
                  <th>Documento</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(item.occurred_at)}
                    </td>
                    <td>
                      <div className="table-primary">
                        {item.actor_name ?? item.actor_email ?? 'Usuario'}
                      </div>
                      {item.actor_email && (
                        <div className="table-secondary">{item.actor_email}</div>
                      )}
                    </td>
                    <td>{ACCESS_LABELS[item.access_kind] ?? item.access_kind}</td>
                    <td>
                      <div className="table-primary">
                        {item.employee_name ?? '—'}
                      </div>
                      {item.employee_document && (
                        <div className="table-secondary">
                          {item.employee_document}
                        </div>
                      )}
                    </td>
                    <td>{item.exam_type ?? '—'}</td>
                    <td>
                      {item.document_kind
                        ? DOCUMENT_LABELS[item.document_kind] ??
                          item.document_kind
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </details>
  );
}
