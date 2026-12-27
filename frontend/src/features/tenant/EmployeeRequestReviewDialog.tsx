import { useEffect, useState } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly, formatDateTime } from '../../lib/format';
import {
  useReviewEmployeeRequestMutation,
  type TenantEmployeeRequest,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';
import {
  badgeClass,
  documentTypeLabels,
  employeeRequestStatusLabels,
  employeeRequestTypeLabels,
} from './labels';

interface EmployeeRequestReviewDialogProps {
  open: boolean;
  request: TenantEmployeeRequest | null;
  onClose: () => void;
  onReviewed: () => void;
}

export function EmployeeRequestReviewDialog({
  open,
  request,
  onClose,
  onReviewed,
}: EmployeeRequestReviewDialogProps) {
  const [reviewEmployeeRequest, { isLoading: reviewing }] =
    useReviewEmployeeRequestMutation();
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [notes, setNotes] = useState('');
  const [paymentRule, setPaymentRule] = useState<
    'eps_66' | 'eps_50' | 'arl_100' | 'license_100' | 'license_unpaid'
  >('eps_66');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDecision('approved');
    setNotes('');
    setPaymentRule(
      request?.request_type === 'incapacidad' ? 'eps_66' : 'license_100',
    );
    setError(null);
  }, [open, request?.id, request?.request_type]);

  if (!request) return null;

  const pending = request.status === 'pending';
  const employeeName =
    request.employee_name ||
    `${request.employee_document_type} ${request.employee_document_number}`;

  async function handleReview(event: React.FormEvent) {
    event.preventDefault();
    if (!request || reviewing || !pending) return;

    setError(null);
    const manualPayment =
      request.request_type === 'soat' ||
      request.request_type === 'calamidad';
    try {
      await reviewEmployeeRequest({
        id: request.id,
        body: {
          decision,
          review_notes: notes.trim() || undefined,
          ...(decision === 'approved' && !manualPayment
            ? {
                payment_rule:
                  request.request_type === 'incapacidad'
                    ? paymentRule === 'license_unpaid'
                      ? 'eps_66'
                      : paymentRule
                    : request.request_type === 'licencia' ||
                        request.request_type === 'permiso'
                      ? paymentRule === 'license_unpaid'
                        ? 'license_unpaid'
                        : 'license_100'
                      : 'license_100',
                ...(request.request_type === 'incapacidad'
                  ? {
                      incapacity_origin:
                        paymentRule === 'arl_100'
                          ? ('arl' as const)
                          : ('eps' as const),
                    }
                  : {}),
              }
            : {}),
        },
      }).unwrap();
      onReviewed();
      onClose();
    } catch (reviewError) {
      setError(
        queryErrorMessage(
          reviewError,
          'No se pudo guardar la revisión de la novedad.',
        ),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title={employeeRequestTypeLabels[request.request_type] ?? 'Novedad'}
      eyebrow="Revisión de novedad"
      wide
      onClose={onClose}
    >
      <div className="request-detail">
        <dl className="detail-grid">
          <div>
            <dt>Colaborador</dt>
            <dd>{employeeName}</dd>
          </div>
          <div>
            <dt>Documento</dt>
            <dd>
              {documentTypeLabels[request.employee_document_type] ??
                request.employee_document_type}{' '}
              {request.employee_document_number}
            </dd>
          </div>
          <div>
            <dt>Sede</dt>
            <dd>{request.site_name ?? '—'}</dd>
          </div>
          <div>
            <dt>Perfil de cargo</dt>
            <dd>{request.job_profile_name ?? 'Sin perfil'}</dd>
          </div>
          <div>
            <dt>Fecha de la novedad</dt>
            <dd>
              {formatDateOnly(request.start_date)}
              {request.end_date && request.end_date !== request.start_date
                ? ` al ${formatDateOnly(request.end_date)}`
                : ''}
            </dd>
          </div>
          <div>
            <dt>Radicada</dt>
            <dd>{formatDateTime(request.created_at)}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>
              <span className={badgeClass(request.status)}>
                {employeeRequestStatusLabels[request.status] ?? request.status}
              </span>
            </dd>
          </div>
          <div>
            <dt>Documento de soporte</dt>
            <dd>
              {request.document_path && request.document_name ? (
                <OpenFileButton
                  bucket="employee-documents"
                  path={request.document_path}
                  label={request.document_name}
                  onError={setError}
                />
              ) : (
                <span className="table-secondary">Sin documento adjunto</span>
              )}
            </dd>
          </div>
          {request.payment_rule && (
            <div>
              <dt>Regla de pago</dt>
              <dd>
                {
                  {
                    eps_66: 'EPS 66%',
                    eps_50: 'EPS 50%',
                    arl_100: 'ARL 100%',
                    license_100: 'Licencia 100%',
                    license_unpaid: 'Licencia no remunerada',
                  }[request.payment_rule]
                }
                {request.payment_percentage !== null
                  ? ` · ${request.payment_percentage}%`
                  : ''}
              </dd>
            </div>
          )}
        </dl>

        {request.subject && (
          <div>
            <span className="copy-label">Asunto</span>
            <p className="request-subject">{request.subject}</p>
          </div>
        )}

        {request.description && (
          <div>
            <span className="copy-label">Descripción</span>
            <p className="request-description">{request.description}</p>
          </div>
        )}

        {!pending && (
          <div className="request-review-result">
            <span className="copy-label">Respuesta del coordinador</span>
            <p className="request-subject">
              {employeeRequestStatusLabels[request.status] ?? request.status}
              {request.reviewed_at
                ? ` · ${formatDateTime(request.reviewed_at)}`
                : ''}
            </p>
            <p className="request-description">
              {request.review_notes ?? 'Sin observaciones adicionales.'}
            </p>
          </div>
        )}

        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}

        {pending ? (
          <form className="form" onSubmit={handleReview}>
            <fieldset className="form-section" disabled={reviewing}>
              <div className="form-section-heading">
                <h3>Decisión</h3>
                <p>
                  El colaborador verá el estado y tus observaciones en Mis
                  novedades.
                </p>
              </div>

              <div className="decision-row">
                <label
                  className={`decision-card${
                    decision === 'approved' ? ' decision-card--selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="decision"
                    value="approved"
                    checked={decision === 'approved'}
                    onChange={() => setDecision('approved')}
                  />
                  <span>
                    <strong>Aprobar</strong>
                    <small>La novedad queda aceptada y el colaborador lo verá.</small>
                  </span>
                </label>
                <label
                  className={`decision-card decision-card--danger${
                    decision === 'rejected' ? ' decision-card--selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="decision"
                    value="rejected"
                    checked={decision === 'rejected'}
                    onChange={() => setDecision('rejected')}
                  />
                  <span>
                    <strong>Rechazar</strong>
                    <small>
                      Explica el motivo para que el colaborador pueda corregir.
                    </small>
                  </span>
                </label>
              </div>

              {decision === 'approved' &&
                ['incapacidad', 'licencia', 'permiso', 'vacaciones'].includes(
                  request.request_type,
                ) && (
                  <div className="form-section">
                    <div className="form-section-heading">
                      <h3>Regla de pago</h3>
                      <p>
                        Se aplicará al cuadro de turnos y a la liquidación
                        estimada del periodo. Los días de novedad no generan
                        auxilio de transporte porque no hay desplazamiento.
                      </p>
                    </div>
                    {request.request_type === 'incapacidad' ? (
                      <label className="field">
                        <span>Origen y porcentaje</span>
                        <select
                          className="input"
                          value={paymentRule}
                          onChange={(event) =>
                            setPaymentRule(
                              event.target.value as
                                | 'eps_66'
                                | 'eps_50'
                                | 'arl_100',
                            )
                          }
                        >
                          <option value="eps_66">
                            EPS · según periodos (66,67% / 50%)
                          </option>
                          <option value="arl_100">
                            ARL · 100% (accidente o enfermedad laboral)
                          </option>
                        </select>
                        <span className="field-hint">
                          Los primeros días a cargo del empleador se calculan
                          según los parámetros de turnos. El porcentaje de EPS
                          no modifica el SMMLV de referencia.
                        </span>
                      </label>
                    ) : request.request_type === 'licencia' ||
                      request.request_type === 'permiso' ? (
                      <label className="field">
                        <span>Remuneración de la novedad</span>
                        <select
                          className="input"
                          value={
                            paymentRule === 'license_unpaid'
                              ? 'license_unpaid'
                              : 'license_100'
                          }
                          onChange={(event) =>
                            setPaymentRule(
                              event.target.value as
                                | 'license_100'
                                | 'license_unpaid',
                            )
                          }
                        >
                          <option value="license_100">
                            Remunerada · 100% del salario
                          </option>
                          <option value="license_unpaid">
                            No remunerada · 0%
                          </option>
                        </select>
                        <span className="field-hint">
                          En ambos casos el día no genera auxilio de transporte.
                        </span>
                      </label>
                    ) : (
                      <p className="alert alert--info" role="status">
                        Las vacaciones se liquidan al 100% y no generan auxilio
                        de transporte durante los días aprobados.
                      </p>
                    )}
                  </div>
                )}

              {decision === 'approved' &&
                (request.request_type === 'soat' ||
                  request.request_type === 'calamidad') && (
                  <p className="alert alert--info" role="status">
                    La novedad queda registrada para el cuadro de turnos y los
                    indicadores. Nómina define el pago del caso.
                  </p>
                )}

              <label className="field">
                <span>Observaciones</span>
                <textarea
                  className="input textarea"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Opcional. Se mostrarán al colaborador."
                  maxLength={1500}
                />
              </label>
            </fieldset>

            <div className="form-actions">
              <button
                type="submit"
                className="button button--primary"
                disabled={reviewing}
              >
                {reviewing ? 'Guardando…' : 'Guardar revisión'}
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={onClose}
                disabled={reviewing}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={onClose}
            >
              Cerrar
            </button>
          </div>
        )}
      </div>
    </FullScreenView>
  );
}
