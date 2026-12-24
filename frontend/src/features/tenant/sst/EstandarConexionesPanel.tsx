import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetSstEcosystemStandardQuery,
  type SstEcosystemLinkedStandard,
  type SstEcosystemVerifiedStatus,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { formatDate } from './standardUi';

const DECLARED_LABELS: Record<string, string> = {
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
};

function verifiedTone(status: SstEcosystemVerifiedStatus): string {
  if (status === 'verified' || status === 'not_applicable') return 'success';
  if (status === 'declared_only') return 'warning';
  if (status === 'in_progress') return 'info';
  if (status === 'non_compliant') return 'error';
  return 'neutral';
}

function validityLabel(value?: string): string {
  if (value === 'expired') return 'Vencida';
  if (value === 'expiring') return 'Por vencer';
  return 'Vigente';
}

function LinkedStandardList({
  items,
  emptyText,
  year,
}: {
  items: SstEcosystemLinkedStandard[];
  emptyText: string;
  year: number;
}) {
  if (items.length === 0) {
    return <p className="table-secondary">{emptyText}</p>;
  }
  return (
    <ul className="eco-link-list">
      {items.map((linked) => (
        <li key={`${linked.direction}-${linked.code}`}>
          <div className="eco-link-list__copy">
            <div className="table-primary">
              <span className="eco-code">{linked.code}</span> {linked.title}
            </div>
            <div className="table-secondary">
              Peso {linked.weight} · {linked.evidenceValid} evidencia(s)
              vigente(s) · {linked.openActions} acción(es) abierta(s)
            </div>
          </div>
          <div className="row-actions">
            <span
              className={`badge eco-badge eco-badge--${verifiedTone(linked.verifiedStatus)}`}
            >
              {linked.verifiedLabel}
            </span>
            <Link
              to={`/app/sst?seccion=estandares&estandar=${linked.code}&year=${year}&tab=conexiones`}
              className="button button--ghost button--small"
            >
              Abrir
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EstandarConexionesPanel({
  code,
  year,
}: {
  code: string;
  year: number;
}) {
  const permissions = useAppSelector((s) => s.auth.context?.permissions);
  const { currentData: data, isFetching, isError, error, refetch } =
    useGetSstEcosystemStandardQuery({ code, year });

  if (isFetching && !data) {
    return (
      <section className="eco-section" aria-label="Conexiones del estándar">
        <div className="table-loading" role="status">
          Cargando conexiones del estándar…
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <Alert tone="error" title="No se pudieron cargar las conexiones">
        {queryErrorMessage(
          error,
          'El estándar no está disponible en este ciclo.',
        )}
        <div className="row-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void refetch()}
          >
            Reintentar
          </button>
        </div>
      </Alert>
    );
  }

  const { item, connections, evidence, actions, designMentions, sectorPackages, nextStep } =
    data;
  const registerLink = `${item.standardLink}&tab=registro`;
  const operation = data.operation;
  const moduleLink = operation && !operation.href.includes('tab=registro') && (!operation.permission || permissions?.includes(operation.permission))
    ? operation.href : null;

  return (
    <div className="eco-detail">
      <div className="eco-detail-grid">
        <article className="eco-detail-card eco-detail-card--status">
          <div className="eco-detail-card__head">
            <h3>Estado verificado del estándar</h3>
            <span
              className={`badge eco-badge eco-badge--${verifiedTone(item.verifiedStatus)}`}
            >
              {item.verifiedLabel}
            </span>
          </div>
          <dl className="eco-dl">
            <div>
              <dt>Estado declarado</dt>
              <dd>
                {DECLARED_LABELS[item.declaredStatus] ?? item.declaredStatus} (
                {item.declaredPct}% del peso {item.weight})
              </dd>
            </div>
            <div>
              <dt>Puntaje verificado</dt>
              <dd>
                {item.verifiedPct}% ({item.verifiedScore} de {item.weight})
              </dd>
            </div>
            <div>
              <dt>Evidencias</dt>
              <dd>
                {item.evidenceValid} vigente(s) · {item.evidenceExpiring} por
                vencer · {item.evidenceExpired} vencida(s)
              </dd>
            </div>
            <div>
              <dt>Origen automático</dt>
              <dd>
                {data.evidenceRestricted ? 'Consulta restringida a personal autorizado' : item.autoEvidence
                  ? `${item.autoEvidence.status === 'compliant' ? 'Cumple' : item.autoEvidence.status === 'partial' ? 'Parcial' : item.autoEvidence.status === 'not_applicable' ? 'No aplica' : 'No cumple'} · ${item.autoEvidence.summary}`
                  : 'Sin registro automático conectado'}
              </dd>
            </div>
            <div>
              <dt>Acciones abiertas</dt>
              <dd>
                {item.openActions} abierta(s) · {item.overdueActions} vencida(s)
              </dd>
            </div>
          </dl>
          <div className="row-actions">
            <Link to={registerLink} className="button button--primary button--small">
              {operation?.href.includes('tab=registro') ? operation.label : 'Abrir registro'}
            </Link>
            {moduleLink && (
              <Link to={moduleLink} className="button button--ghost button--small">
                {operation?.label} →
              </Link>
            )}
          </div>
        </article>

        <article className="eco-detail-card eco-detail-card--guide">
          <div className="eco-detail-card__head">
            <h3>Qué exige este estándar</h3>
            <span className="badge badge--none">
              {item.periodicityType || 'Sin periodicidad'}
            </span>
          </div>
          <p>{item.whatToDo || item.description}</p>
          <dl className="eco-dl eco-dl--two">
            <div>
              <dt>Cada cuánto</dt>
              <dd>{item.howOften || '—'}</dd>
            </div>
            <div>
              <dt>Cuándo / plazo</dt>
              <dd>{item.when || '—'}</dd>
            </div>
            <div>
              <dt>Responsable</dt>
              <dd>{item.responsible || '—'}</dd>
            </div>
            <div>
              <dt>Evidencia esperada</dt>
              <dd>{item.evidenceHint || '—'}</dd>
            </div>
            <div>
              <dt>Norma base</dt>
              <dd>{item.legalNorm || '—'}</dd>
            </div>
            <div>
              <dt>Retención documental</dt>
              <dd>{item.retention || '—'}</dd>
            </div>
          </dl>
          <div className="eco-inline-note">
            <strong>Siguiente paso:</strong> {nextStep.detail}{' '}
            <Link to={nextStep.link} className="compliance-inline-link">
              {nextStep.actionLabel}
            </Link>
          </div>
        </article>
      </div>

      {Boolean(data.reviews?.length) && (
        <section className="form-section eco-section" aria-labelledby="eco-review-title">
          <div className="form-section-heading">
            <div>
              <h2 id="eco-review-title">Normas y prevención · {year}</h2>
              <p>
                {code === '2.7.1' ? 'Todas las obligaciones de la vigencia.' : 'Obligaciones vinculadas a este estándar.'}
                {' '}Cada registro cuenta una vez y el vínculo no otorga puntos.
              </p>
            </div>
          </div>
          <ul className="eco-link-list">
            {data.reviews?.map((review) => (
              <li key={review.kind}>
                <div className="eco-link-list__copy">
                  <strong>{review.label}</strong>
                  <div className="table-secondary">
                    {review.total ? `${review.total} registros · ${review.total - review.pending} verificados` : 'Sin registros vinculados'}
                  </div>
                </div>
                <div className="row-actions">
                  {review.overdue > 0 && <span className="badge eco-badge eco-badge--error">{review.overdue} vencidos</span>}
                  {review.pending > 0 && (
                    <Link to={review.link + '&pendientes=1'} className="button button--ghost button--small">
                      {review.pending} por verificar
                    </Link>
                  )}
                  <Link className="button button--ghost button--small" to={review.link}>
                    Abrir {review.label.toLowerCase()} →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        className="form-section eco-section"
        aria-labelledby="eco-live-connections-title"
      >
        <div className="form-section-heading">
          <div>
            <h2 id="eco-live-connections-title">Conexiones vivas</h2>
            <p>
              Este estándar no se gestiona aislado: recibe información de otros
              estándares y alimenta a los siguientes. Abre cada conexión para
              ver su estado verificado y su registro.
            </p>
          </div>
          <Link
            to={`/app/sst?seccion=ciclo&year=${year}`}
            className="button button--ghost button--small"
          >
            Volver al ciclo {year}
          </Link>
        </div>
        <div className="eco-two-col">
          <div className="eco-connection-panel">
            <h3>Se alimenta de</h3>
            <LinkedStandardList
              items={connections.receivesFrom}
              emptyText="No tiene estándares previos configurados en la guía."
              year={year}
            />
          </div>
          <div className="eco-connection-panel">
            <h3>Alimenta a</h3>
            <LinkedStandardList
              items={connections.feedsTo}
              emptyText="No tiene estándares posteriores configurados en la guía."
              year={year}
            />
          </div>
        </div>
      </section>

      {connections.flows.length > 0 && (
        <section
          className="form-section eco-section"
          aria-labelledby="eco-flows-title"
        >
          <div className="form-section-heading">
            <div>
              <h2 id="eco-flows-title">Flujos del ecosistema donde participa</h2>
              <p>
                Cuando ocurre el disparador, el registro activa la cadena
                completa de estándares y las acciones convergen en una sola
                matriz.
              </p>
            </div>
          </div>
          <div className="eco-flow-grid">
            {connections.flows.map((flow) => (
              <article key={flow.id} className="eco-flow-card">
                <strong>{flow.name}</strong>
                <span className="table-secondary">Disparador: {flow.trigger}</span>
                <div className="eco-chain" aria-label="Cadena de estándares">
                  {flow.chain.map((chainCode) => (
                    <span
                      key={chainCode}
                      className={`eco-chain__code${
                        chainCode === code ? ' eco-chain__code--current' : ''
                      }`}
                    >
                      {chainCode}
                    </span>
                  ))}
                </div>
                <p className="table-secondary">{flow.logic}</p>
                <p className="table-secondary">
                  Resultado esperado: {flow.expectedResult}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="eco-two-col">
        <section
          className="form-section eco-section"
          aria-labelledby="eco-evidence-title"
        >
          <div className="form-section-heading">
            <div>
              <h2 id="eco-evidence-title">Evidencias del estándar</h2>
              <p>
                Solo las evidencias vigentes o por vencer y los registros
                automáticos de la operación cuentan para el puntaje verificado.
              </p>
            </div>
            <span className="badge badge--none">
              {data.evidence.length} evidencia(s)
            </span>
          </div>
          {data.evidenceRestricted ? (
            <Alert tone="info">
              La evidencia clínica de este estándar solo la consulta el
              responsable de SST con permiso sst.medical.read.
            </Alert>
          ) : evidence.length === 0 ? (
            <p className="table-secondary">
              No hay evidencias cargadas para este estándar en el ciclo {year}.{' '}
              <Link to={registerLink} className="compliance-inline-link">
                Cargar evidencia
              </Link>
            </p>
          ) : (
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table eco-small-table">
                <thead>
                  <tr>
                    <th>Evidencia</th>
                    <th>Firmada / vence</th>
                    <th>Estado</th>
                    <th>Archivo</th>
                  </tr>
                </thead>
                <tbody>
                  {evidence.map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        <div className="table-primary">{entry.title}</div>
                        <div className="table-secondary">
                          {entry.entity_name || 'Sin entidad'} · retención hasta{' '}
                          {entry.retention_until
                            ? formatDate(entry.retention_until)
                            : '—'}
                        </div>
                      </td>
                      <td>
                        <div className="table-primary">
                          {entry.signed_date ? formatDate(entry.signed_date) : '—'}
                        </div>
                        <div className="table-secondary">
                          {entry.expires_at
                            ? `Vence ${formatDate(entry.expires_at)}`
                            : 'Sin vencimiento'}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge eco-badge eco-badge--${
                            entry.validity === 'expired'
                              ? 'error'
                              : entry.validity === 'expiring'
                                ? 'warning'
                                : 'success'
                          }`}
                        >
                          {validityLabel(entry.validity)}
                        </span>
                      </td>
                      <td>
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={entry.file_path}
                          label="Abrir PDF"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          className="form-section eco-section"
          aria-labelledby="eco-actions-title"
        >
          <div className="form-section-heading">
            <div>
              <h2 id="eco-actions-title">Acciones conectadas</h2>
              <p>
                Acciones de mejora y AT/EL asociadas al estándar. Se cierran con
                evidencia y eficacia verificada.
              </p>
            </div>
            <span className="badge badge--none">{actions.length} acción(es)</span>
          </div>
          {actions.length === 0 ? (
            <p className="table-secondary">
              Sin acciones asociadas a este estándar en el ciclo {year}.
            </p>
          ) : (
            <ul className="eco-link-list">
              {actions.map((action) => (
                <li key={action.id}>
                  <div className="eco-link-list__copy">
                    <div className="table-primary">{action.title}</div>
                    <div className="table-secondary">
                      {String(action.metadata?.source_label ?? action.record_type)}{' '}
                      · avance {action.progress}% ·{' '}
                      {action.due_date
                        ? `límite ${formatDate(action.due_date)}`
                        : 'sin fecha límite'}
                    </div>
                  </div>
                  <span
                    className={`badge eco-badge eco-badge--${
                      action.overdue
                        ? 'error'
                        : action.is_open
                          ? 'warning'
                          : 'success'
                    }`}
                  >
                    {action.overdue
                      ? 'Vencida'
                      : action.is_open
                        ? 'Abierta'
                        : 'Cerrada'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="row-actions" style={{ marginTop: 10 }}>
            <Link
              to={`/app/sst?seccion=estandares&estandar=7.1.4&year=${year}&tab=registro`}
              className="button button--ghost button--small"
            >
              Abrir matriz única de acciones
            </Link>
          </div>
        </section>
      </div>

      {(designMentions.plan.length > 0 ||
        designMentions.training.length > 0 ||
        sectorPackages.length > 0) && (
        <section
          className="form-section eco-section"
          aria-labelledby="eco-design-links-title"
        >
          <div className="form-section-heading">
            <div>
              <h2 id="eco-design-links-title">Diseño del ciclo conectado</h2>
              <p>
                Actividades del plan y de capacitación que alimentan este
                estándar, y paquetes sectoriales que lo referencian.
              </p>
            </div>
          </div>
          <div className="eco-design-mentions">
            {designMentions.plan.length > 0 && (
              <div>
                <h3>Plan de trabajo</h3>
                <ul className="eco-mention-list">
                  {designMentions.plan.map((activity) => (
                    <li key={activity.id}>
                      <strong>{activity.activity}</strong>
                      <span className="table-secondary">
                        {activity.responsible || 'Sin responsable'} ·{' '}
                        {activity.status === 'executed'
                          ? 'Ejecutada'
                          : 'Programada'}
                        {activity.months.length > 0
                          ? ` · meses ${activity.months.join(', ')}`
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {designMentions.training.length > 0 && (
              <div>
                <h3>Plan de capacitación</h3>
                <ul className="eco-mention-list">
                  {designMentions.training.map((activity) => (
                    <li key={activity.id}>
                      <strong>{activity.topic}</strong>
                      <span className="table-secondary">
                        {activity.population || 'Sin población'} ·{' '}
                        {activity.status === 'executed'
                          ? 'Ejecutado'
                          : 'Programado'}
                        {activity.months.length > 0
                          ? ` · meses ${activity.months.join(', ')}`
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {sectorPackages.length > 0 && (
              <div>
                <h3>Paquetes sectoriales</h3>
                <ul className="eco-mention-list">
                  {sectorPackages.map((pkg) => (
                    <li key={pkg.id}>
                      <strong>
                        {pkg.name}{' '}
                        <span
                          className={`badge eco-badge eco-badge--${pkg.applied ? 'success' : 'neutral'}`}
                        >
                          {pkg.applied ? 'Aplicable en este ciclo' : 'No seleccionado'}
                        </span>
                      </strong>
                      <span className="table-secondary">
                        {pkg.triggeredWhen} · {pkg.norm}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
