import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { confirmAction } from '../../lib/confirm';
import { queryErrorMessage } from '../../lib/api';
import {
  useAcceptEppDeliveryMutation,
  useGetMyEppDeliveriesQuery,
} from '../api/tenantApi';
import { eppDeliveryReasonLabel } from './eppDeliveryReasons';

function formatDate(value: string | null) {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function EmployeeEppAcceptanceSection() {
  const { data, isLoading, isError } = useGetMyEppDeliveriesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [acceptDelivery, { isLoading: accepting }] =
    useAcceptEppDeliveryMutation();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const deliveries = data?.items ?? [];
  const pending = deliveries.filter(
    (delivery) => delivery.status === 'pendiente_aceptacion',
  );
  const accepted = deliveries.filter(
    (delivery) => delivery.status !== 'pendiente_aceptacion',
  );

  async function handleAccept(id: string, label: string) {
    if (
      !(await confirmAction(
        `¿Confirmas que recibiste el EPP de la entrega ${label}? Esta aceptación genera el comprobante.`,
      ))
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    setAcceptingId(id);
    try {
      const result = await acceptDelivery(id).unwrap();
      setNotice(
        result.receipt_number
          ? `Entrega aceptada. Comprobante ${result.receipt_number}.`
          : 'Entrega aceptada.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo aceptar la entrega.'));
    } finally {
      setAcceptingId(null);
    }
  }

  return (
    <section
      className="form-section employee-epp-acceptance"
      aria-labelledby="employee-epp-acceptance-title"
    >
      <div className="form-section-heading">
        <div>
          <span className="eyebrow">SG-SST · EPP</span>
          <h3 id="employee-epp-acceptance-title">Mis entregas de EPP</h3>
          <p>
            Revisa los EPP que SST registró a tu nombre. Si ya los recibiste,
            acepta para generar tu comprobante.
          </p>
        </div>
      </div>

      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {isError && (
        <Alert tone="error">
          No se pudieron cargar tus entregas de EPP.
        </Alert>
      )}
      {isLoading && (
        <p className="table-secondary">Cargando entregas de EPP…</p>
      )}

      {!isLoading && pending.length === 0 && (
        <p className="table-secondary">
          No tienes entregas de EPP pendientes de aceptación.
        </p>
      )}

      {pending.map((delivery) => (
        <article key={delivery.id} className="epp-acceptance-card">
          <div className="epp-acceptance-card__head">
            <div>
              <span className="badge badge--pending">Pendiente de aceptación</span>
              <strong>
                Entrega del {formatDate(delivery.delivered_at)}
              </strong>
              <span className="table-secondary">{delivery.site_name}</span>
              <span className="table-secondary">
                Motivo: {eppDeliveryReasonLabel(delivery.delivery_reason)}
              </span>
            </div>
          </div>
          <ul className="epp-acceptance-items">
            {(delivery.items ?? []).map((item, index) => (
              <li key={`${delivery.id}-${index}`}>
                <strong>{item.epp_name}</strong>
                <span>
                  {item.quantity} unidad(es)
                  {item.serial_number ? ` · serial ${item.serial_number}` : ''}
                </span>
              </li>
            ))}
          </ul>
          <div className="row-actions">
            <button
              type="button"
              className="button button--primary"
              disabled={accepting && acceptingId === delivery.id}
              onClick={() =>
                void handleAccept(
                  delivery.id,
                  `del ${formatDate(delivery.delivered_at)}`,
                )
              }
            >
              {accepting && acceptingId === delivery.id
                ? 'Aceptando…'
                : 'Aceptar que recibí este EPP'}
            </button>
          </div>
        </article>
      ))}

      {accepted.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Estado</th>
                <th>Comprobante</th>
              </tr>
            </thead>
            <tbody>
              {accepted.slice(0, 6).map((delivery) => (
                <tr key={delivery.id}>
                  <td>
                    <div>{formatDate(delivery.delivered_at)}</div>
                    <div className="table-secondary">
                      {eppDeliveryReasonLabel(delivery.delivery_reason)}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge--approved">
                      {delivery.worker_acceptance_method === 'profile'
                        ? 'Aceptada en perfil'
                        : 'Aceptada'}
                    </span>
                  </td>
                  <td>{delivery.receipt_number ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
