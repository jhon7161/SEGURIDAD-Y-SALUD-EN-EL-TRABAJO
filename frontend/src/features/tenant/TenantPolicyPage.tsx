import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { formatDate, formatDateTime } from '../../lib/format';
import { queryErrorMessage } from '../../lib/api';
import {
  useAcknowledgeSstPolicyMutation,
  useGetSstPolicyStateQuery,
} from '../api/tenantApi';

export function TenantPolicyPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError, refetch } = useGetSstPolicyStateQuery();
  const [acknowledge, acknowledgeState] = useAcknowledgeSstPolicyMutation();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;

  const policy = data?.policy;
  const recentlyPublished = Boolean(
    policy?.published_at &&
      Date.now() - new Date(policy.published_at).getTime() <=
        7 * 24 * 60 * 60 * 1000,
  );

  async function handleAcknowledge() {
    setError(null);
    setNotice(null);
    try {
      await acknowledge().unwrap();
      await refetch();
      setNotice('Acuse registrado. Gracias por leer la política del SG-SST.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar el acuse.'));
    }
  }

  return (
    <section className="panel panel--module policy-page">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Política</span>
          <h2>Política del SG-SST</h2>
          <p>
            Lee la política de seguridad y salud en el trabajo de tu empresa y
            registra tu acuse de recibo.
          </p>
        </div>
        <div className="row-actions">
          {canManage && (
            <Link
              to="/app/sst?seccion=estandares&estandar=2.1.1&tab=registro"
              className="button button--primary button--small"
            >
              Volver a la vista del administrador
            </Link>
          )}
          <Link
            to="/app/sst"
            className="button button--ghost button--small"
          >
            Volver al mapa PHVA
          </Link>
        </div>
      </div>

      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudo cargar la política.</Alert>
        </div>
      )}

      {!isLoading &&
        policy?.summary &&
        recentlyPublished &&
        !data?.my_acknowledged_at && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="warning" title="Nueva política SST publicada">
              La empresa publicó una nueva versión el{' '}
              {formatDateTime(policy.published_at)}. Léela y registra tu acuse.
              Este aviso estará visible durante los primeros 7 días.
            </Alert>
          </div>
        )}

      {isLoading && (
        <p className="table-secondary" style={{ padding: 16 }}>
          Cargando política…
        </p>
      )}

      {!isLoading && (!policy?.exists || !policy.summary) && (
        <div style={{ padding: 16 }}>
          <Alert tone="info">
            La empresa aún no ha publicado la política del SG-SST.
          </Alert>
        </div>
      )}

      {!isLoading && policy?.summary && (
        <div className="policy-document">
          <div className="policy-document__meta">
            <span className="badge">
              Versión {policy.version ?? 'actual'}
            </span>
            {policy.policy_date && (
              <span className="table-secondary">
                Fecha de la política: {formatDate(policy.policy_date)}
              </span>
            )}
            {policy.published_at && (
              <span className="table-secondary">
                Publicada: {formatDateTime(policy.published_at)}
              </span>
            )}
          </div>
          <h3>{policy.title}</h3>
          <p className="policy-document__summary">{policy.summary}</p>
          {policy.signed_by && (
            <p className="table-secondary">
              Firmada por: {policy.signed_by}
            </p>
          )}

          {(policy.objectives ?? []).length > 0 && (
            <div className="policy-objectives-panel policy-objectives-panel--public">
              <h4>Objetivos de esta política</h4>
              <p className="table-secondary">
                La política se desarrolla con los siguientes objetivos del
                SG-SST.
              </p>
              <div className="policy-objectives-panel__grid">
                {(policy.objectives ?? []).map((objective, index) => (
                  <article
                    key={`${objective.code ?? 'objective'}-${index}`}
                    className="policy-objective-card"
                  >
                    <strong>{objective.objective}</strong>
                    <span className="table-secondary">
                      {objective.indicator
                        ? `Indicador: ${objective.indicator} · `
                        : ''}
                      {objective.target ? `Meta: ${objective.target} · ` : ''}
                      {objective.responsible
                        ? `Responsable: ${objective.responsible}`
                        : ''}
                    </span>
                  </article>
                ))}
              </div>
            </div>
          )}

          {data?.my_acknowledged_at ? (
            <Alert tone="success">
              Ya registraste tu acuse el{' '}
              {formatDateTime(data.my_acknowledged_at)}.
            </Alert>
          ) : (
            <div className="policy-document__ack">
              <p>
                Al aceptar, confirmas que leíste y comprendiste la política del
                SG-SST de la empresa.
              </p>
              <button
                type="button"
                className="button button--primary"
                disabled={acknowledgeState.isLoading}
                onClick={() => void handleAcknowledge()}
              >
                {acknowledgeState.isLoading
                  ? 'Registrando…'
                  : 'He leído y acepto la política'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
