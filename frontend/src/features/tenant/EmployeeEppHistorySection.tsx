import { useEffect } from 'react';
import { Alert } from '../../components/Alert';
import { formatDate } from '../../lib/format';
import { useGetEppDeliveriesQuery } from '../api/tenantApi';
import { eppDeliveryReasonLabel } from './eppDeliveryReasons';

const ACCEPTANCE_LABELS: Record<string, string> = {
  password: 'Contraseña',
  biometric: 'Huella',
  profile: 'Aceptada en perfil',
  sst_assisted: 'Asistida por SST',
};

const STATUS_LABELS: Record<string, string> = {
  completada: 'Completada',
  pendiente_aceptacion: 'Pendiente de aceptación',
  anulada: 'Anulada',
};

/**
 * Historial de entregas de EPP de un colaborador. Se usa dentro del perfil
 * administrativo y se ancla con #epp-history para que el enlace desde la tabla
 * de entregas abra directamente esta sección.
 */
export function EmployeeEppHistorySection({
  employeeId,
}: {
  employeeId: string;
}) {
  const { data, isLoading, isError } = useGetEppDeliveriesQuery({
    employee_id: employeeId,
  });
  const deliveries = data?.items ?? [];

  useEffect(() => {
    if (window.location.hash !== '#epp-history' || isLoading) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById('epp-history')
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [deliveries.length, isLoading]);

  return (
    <section
      className="panel employee-epp-history"
      id="epp-history"
      aria-labelledby="epp-history-title"
    >
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · EPP</span>
          <h2 id="epp-history-title">Historial de EPP</h2>
          <p>
            Entregas registradas para este colaborador, con los EPP entregados,
            su comprobante, motivo y estado de aceptación.
          </p>
        </div>
      </div>

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudo cargar el historial de EPP del colaborador.
          </Alert>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Comprobante</th>
              <th>Fecha</th>
              <th>Motivo</th>
              <th>EPP entregado</th>
              <th>Aceptación</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6}>
                  <span className="table-secondary">
                    Cargando historial de EPP…
                  </span>
                </td>
              </tr>
            )}
            {!isLoading && !isError && deliveries.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <span className="table-secondary">
                    Este colaborador no tiene entregas de EPP registradas.
                  </span>
                </td>
              </tr>
            )}
            {deliveries.map((delivery) => {
              const status = delivery.status ?? '';
              return (
                <tr key={delivery.id}>
                  <td>{delivery.receipt_number ?? '—'}</td>
                  <td>
                    <div>{formatDate(delivery.delivered_at)}</div>
                    <div className="table-secondary">
                      {delivery.delivered_at.slice(11, 16)}
                    </div>
                  </td>
                  <td>{eppDeliveryReasonLabel(delivery.delivery_reason)}</td>
                  <td className="epp-history-items">
                    {delivery.items && delivery.items.length > 0 ? (
                      <ul>
                        {delivery.items.map((item, index) => (
                          <li
                            key={`${item.epp_id ?? item.epp_name}-${
                              item.serial_number ?? index
                            }`}
                          >
                            <span className="epp-history-item__name">
                              {item.epp_name}
                              {item.quantity > 1 && (
                                <span className="epp-history-item__qty">
                                  ×{item.quantity}
                                </span>
                              )}
                            </span>
                            {item.serial_number && (
                              <span className="table-secondary">
                                Serial {item.serial_number}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="table-secondary">
                        {delivery.item_count > 0
                          ? `${delivery.item_count} ítem${
                              delivery.item_count === 1 ? '' : 's'
                            } sin detalle`
                          : 'Sin ítems'}
                      </span>
                    )}
                  </td>
                  <td>
                    {delivery.worker_acceptance_method
                      ? (ACCEPTANCE_LABELS[delivery.worker_acceptance_method] ??
                        delivery.worker_acceptance_method)
                      : 'Sin registrar'}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        status === 'completada'
                          ? 'badge--approved'
                          : status === 'anulada'
                            ? 'badge--rejected'
                            : 'badge--pending'
                      }`}
                    >
                      {STATUS_LABELS[status] ?? status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
