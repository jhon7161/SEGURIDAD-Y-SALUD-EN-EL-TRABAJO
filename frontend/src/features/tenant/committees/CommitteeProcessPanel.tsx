import { useId } from 'react';
import { Link } from 'react-router-dom';
import type {
  Committee,
  CommitteeSeatsInfo,
  CommitteeType,
} from '../../api/tenantApi';
import {
  committeeSeatSummary,
  committeeStatusDescription,
  committeeStatusLabel,
  committeeTypeShortLabel,
  committeeWorkerSelectionSummary,
  formatCommitteeDate,
  formatCommitteeDateRange,
  getCommitteeFacts,
  getCommitteeNextElection,
  getCommitteeTimeline,
} from './committeeProcess';

interface CommitteeProcessPanelProps {
  committee: Committee | null;
  type: CommitteeType;
  year: number;
  seats?: CommitteeSeatsInfo | null;
  showManageLink?: boolean;
}

const GUIDE_STEPS = [
  {
    title: 'Crear el comité',
    dateLabel: 'Paso 1',
    detail:
      'La empresa define el periodo y la composición según el número de trabajadores activos.',
  },
  {
    title: 'Abrir la postulación',
    dateLabel: 'Paso 2',
    detail:
      'Los trabajadores que quieran representarlos se postulan. La empresa revisa y aprueba las candidaturas.',
  },
  {
    title: 'Votar',
    dateLabel: 'Paso 3',
    detail:
      'Cada trabajador con cuenta vota una sola vez. El voto es secreto y el sistema cuenta automáticamente.',
  },
  {
    title: 'Hacer el escrutinio',
    dateLabel: 'Paso 4',
    detail:
      'Al cerrar la votación se genera el acta de escrutinio con los votos y la huella de integridad.',
  },
  {
    title: 'Conformar y firmar',
    dateLabel: 'Paso 5',
    detail:
      'La empresa designa a sus representantes, se eligen presidente y secretario, y se firma el acta de conformación.',
  },
  {
    title: 'Renovar el comité',
    dateLabel: 'Paso 6',
    detail:
      'Antes de que termine el periodo se repite el proceso para elegir a los representantes del siguiente periodo.',
  },
];

function EmptyCommitteePanel({
  type,
  year,
  seats,
  showManageLink,
  titleId,
}: {
  type: CommitteeType;
  year: number;
  seats: CommitteeSeatsInfo | null;
  showManageLink: boolean;
  titleId: string;
}) {
  const label = committeeTypeShortLabel(type);
  return (
    <section className="committee-process" aria-labelledby={titleId}>
      <div className="committee-process__head">
        <div>
          <span className="eyebrow">Conformación y elecciones</span>
          <h3 id={titleId}>Cómo se conforma el {label}</h3>
          <p>
            Guía para una empresa nueva, el Ministerio del Trabajo o un nuevo
            responsable SST. Explica el proceso completo y la evidencia que debe
            quedar guardada.
          </p>
        </div>
        <span className="badge badge--committee-draft">Sin conformar</span>
      </div>

      <div className="committee-process__empty">
        <strong>No hay un comité registrado para {year}.</strong>
        <p>
          Para conformarlo, crea el comité, abre la postulación, aprueba
          candidaturas, realiza la votación y firma el acta de conformación. La
          plataforma genera automáticamente el acta de escrutinio y deja el
          registro listo para el Ministerio.
        </p>
        {seats && (
          <>
            <p>
              <strong>Base legal:</strong> {seats.legalBasis}
            </p>
            <p>{committeeSeatSummary(seats)}</p>
          </>
        )}
      </div>

      <ol className="committee-process__timeline">
        {GUIDE_STEPS.map((step, index) => (
          <li
            key={step.title}
            className={`committee-process__step ${
              index === 0
                ? 'committee-process__step--current'
                : 'committee-process__step--pending'
            }`}
          >
            <span className="committee-process__marker" aria-hidden="true">
              {index + 1}
            </span>
            <div className="committee-process__step-body">
              <span className="committee-process__step-date">
                {step.dateLabel}
              </span>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className="committee-process__note">
        <strong>Quién hace qué.</strong> El empleador designa a sus
        representantes y firma el acta; los trabajadores se postulan y votan; el
        responsable SST abre las etapas, cierra el escrutinio y conserva las
        actas. El Ministerio o un auditor puede revisar esta ficha sin
        reconstruir el proceso.
      </div>

      {showManageLink && (
        <div className="row-actions">
          <Link
            className="button button--primary button--small"
            to={`/app/comites?year=${year}`}
          >
            Crear o gestionar comité →
          </Link>
        </div>
      )}
    </section>
  );
}

export function CommitteeProcessPanel({
  committee,
  type,
  year,
  seats = null,
  showManageLink = true,
}: CommitteeProcessPanelProps) {
  const titleId = useId();
  if (!committee) {
    return (
      <EmptyCommitteePanel
        type={type}
        year={year}
        seats={seats}
        showManageLink={showManageLink}
        titleId={titleId}
      />
    );
  }

  const next = getCommitteeNextElection(committee);
  const timeline = getCommitteeTimeline(committee);
  const facts = getCommitteeFacts(committee);
  const statusClass = `badge badge--committee-${committee.status}`;
  const participation =
    (committee.election?.voter_roll_count ?? 0) > 0
      ? `${committee.election?.turnout_pct ?? 0}%`
      : '—';
  const participationDetail =
    (committee.election?.voter_roll_count ?? 0) > 0
      ? `${committee.election?.votes_cast ?? 0} de ${committee.election?.voter_roll_count ?? 0} votos`
      : 'Sin votación registrada';
  const actLabel = facts.conformAct
    ? facts.conformAct.act_number
    : 'Acta de conformación pendiente';
  const dayLabel =
    next.days > 0
      ? `Faltan ${next.days} día${next.days === 1 ? '' : 's'}`
      : next.days === 0
        ? 'Vence hoy'
        : `Venció hace ${Math.abs(next.days)} día${
            Math.abs(next.days) === 1 ? '' : 's'
          }`;

  return (
    <section className="committee-process" aria-labelledby={titleId}>
      <div className="committee-process__head">
        <div>
          <span className="eyebrow">Conformación y elecciones</span>
          <h3 id={titleId}>
            Cómo se conformó y cuándo se elige de nuevo
          </h3>
          <p>
            Ficha legible para la empresa, el Ministerio y el responsable SST.
            Resume el periodo, las etapas, quién eligió a cada parte y la
            evidencia que queda guardada.
          </p>
        </div>
        <div className="committee-process__status">
          <span className={statusClass}>
            {committeeStatusLabel(committee.status)}
          </span>
          <small>{committeeStatusDescription(committee.status)}</small>
        </div>
      </div>

      <div
        className={`committee-process__next committee-process__next--${next.tone}`}
      >
        <div className="committee-process__next-date">
          <span className="stat-label">Próxima elección</span>
          <strong>{formatCommitteeDate(committee.period_end)}</strong>
          <span>{dayLabel}</span>
        </div>
        <div>
          <h4>{next.title}</h4>
          <p>{next.detail}</p>
          {next.recommendedStart && (
            <p className="committee-process__hint">
              Sugerencia operativa: abre la postulación desde el{' '}
              {formatCommitteeDate(next.recommendedStart)}.
            </p>
          )}
        </div>
      </div>

      <div className="committee-process__metrics">
        <div>
          <span className="stat-label">Periodo</span>
          <strong>
            {formatCommitteeDateRange(
              committee.period_start,
              committee.period_end,
            )}
          </strong>
        </div>
        <div>
          <span className="stat-label">Integrantes</span>
          <strong>{committee.members.length}</strong>
          <span>
            {facts.employers.length}{' '}
            {facts.employers.length === 1 ? 'empleador' : 'empleadores'} ·{' '}
            {facts.workers.length}{' '}
            {facts.workers.length === 1 ? 'trabajador' : 'trabajadores'}
          </span>
        </div>
        <div>
          <span className="stat-label">Participación</span>
          <strong>{participation}</strong>
          <span>{participationDetail}</span>
        </div>
        <div>
          <span className="stat-label">Actas</span>
          <strong>{committee.acts.length}</strong>
          <span>{actLabel}</span>
        </div>
      </div>

      <div className="committee-process__body">
        <div className="committee-process__timeline-wrap">
          <h4 className="committee-process__subhead">Ruta de conformación</h4>
          <ol className="committee-process__timeline">
            {timeline.map((step, index) => (
              <li
                key={step.id}
                className={`committee-process__step committee-process__step--${step.state}${
                  step.tone ? ` committee-process__step--${step.tone}` : ''
                }`}
              >
                <span className="committee-process__marker" aria-hidden="true">
                  {step.state === 'done' ? '✓' : index + 1}
                </span>
                <div className="committee-process__step-body">
                  <span className="committee-process__step-date">
                    {step.dateLabel}
                  </span>
                  <strong>{step.title}</strong>
                  <span>{step.detail}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="committee-process__side">
          <article className="committee-process__card">
            <h4>Cómo se conformó</h4>
            <ul>
              <li>
                <strong>Empleador:</strong> designó directamente a{' '}
                {facts.employers.length}{' '}
                {facts.employers.length === 1
                  ? 'representante'
                  : 'representantes'}
                .
              </li>
              <li>
                <strong>Trabajadores:</strong>{' '}
                {committeeWorkerSelectionSummary(committee)}
              </li>
              <li>
                <strong>Presidente:</strong>{' '}
                {facts.president?.employee_name ?? 'Pendiente'}
              </li>
              <li>
                <strong>Secretario:</strong>{' '}
                {facts.secretary?.employee_name ?? 'Pendiente'}
              </li>
              <li>
                <strong>Evidencia:</strong> {actLabel}
                {facts.votingAct ? ` · ${facts.votingAct.act_number}` : ''}
              </li>
            </ul>
            {!facts.hasVotingRecord && (
              <p className="committee-process__hint">
                La plataforma no registra una votación digital para este
                comité. La evidencia disponible es el acta de conformación y su
                PDF firmado.
              </p>
            )}
          </article>

          <article className="committee-process__card">
            <h4>Quién hace qué</h4>
            <ul>
              <li>
                <strong>Empleador:</strong> designa a sus representantes,
                aprueba candidaturas y firma el acta.
              </li>
              <li>
                <strong>Trabajadores:</strong> se postulan y votan una sola vez.
              </li>
              <li>
                <strong>Responsable SST:</strong> abre postulación y votación,
                cierra el escrutinio, conforma el comité y conserva las actas.
              </li>
              <li>
                <strong>Ministerio o auditor:</strong> consulta esta ficha, la
                participación y las actas; no necesita reconstruir el proceso.
              </li>
            </ul>
          </article>

          <article className="committee-process__card committee-process__card--note">
            <h4>Si cambia el responsable SST</h4>
            <p>
              La ficha y las actas quedan guardadas. El nuevo responsable debe
              verificar el periodo, revisar el acta de conformación y programar
              la nueva elección antes del{' '}
              {formatCommitteeDate(committee.period_end)}.
            </p>
          </article>
        </div>
      </div>

      {showManageLink && (
        <div className="row-actions">
          <Link
            className="button button--ghost button--small"
            to={`/app/comites?year=${year}`}
          >
            Gestionar comité y elecciones →
          </Link>
        </div>
      )}
    </section>
  );
}
