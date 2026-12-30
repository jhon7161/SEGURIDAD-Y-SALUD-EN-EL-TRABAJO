import { currentYear } from '../../lib/year';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useCastCommitteeVoteMutation,
  useCloseCommitteeVotingMutation,
  useCreateCommitteeMutation,
  useGetCommitteesQuery,
  useNotifyCommitteeMutation,
  useOpenCommitteeNominationsMutation,
  useOpenCommitteeVotingMutation,
  useUpdateCommitteeCandidateMutation,
  type Committee,
  type CommitteeCandidate,
  type CommitteeType,
} from '../api/tenantApi';
import { CommitteeActaPanel } from './committees/CommitteeActaPanel';
import { CommitteeActivitiesPanel } from './committees/CommitteeActivitiesPanel';
import { CommitteeCandidateCard } from './committees/CommitteeCandidateCard';
import { CommitteeCandidateDialog } from './committees/CommitteeCandidateDialog';
import { CommitteeConformDialog } from './committees/CommitteeConformDialog';
import { CommitteeProcessPanel } from './committees/CommitteeProcessPanel';
import { committeeSeatPhrase } from './committees/committeeProcess';
import { CommitteeVotingEvidence } from './committees/CommitteeVotingEvidence';

const TYPE_TABS: Array<{ id: CommitteeType; label: string; hint: string }> = [
  {
    id: 'copasst',
    label: 'COPASST',
    hint: 'Comité Paritario de Seguridad y Salud en el Trabajo',
  },
  {
    id: 'convivencia',
    label: 'Convivencia laboral',
    hint: 'Comité de Convivencia Laboral',
  },
];

const STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  nominations: 'Postulación',
  voting: 'Votación',
  closed: 'Votación cerrada',
  conformed: 'Conformado',
  cancelled: 'Cancelado',
};

interface ResultEntry {
  candidate_id: string;
  employee_id: string;
  employee_name: string;
  votes: number;
}

interface CommitteeResults {
  principals?: ResultEntry[];
  alternates?: ResultEntry[];
  votes_cast?: number;
  voter_roll_count?: number;
  turnout_pct?: number;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value}T12:00:00`));
}

function statusClass(status: string): string {
  return `badge badge--committee-${status.replace(/_/g, '-')}`;
}

function roleLabel(member: { role: string; seat: string }): string {
  if (member.role === 'president') return 'Presidente';
  if (member.role === 'secretary') return 'Secretario';
  return member.seat === 'alternate' ? 'Suplente' : 'Principal';
}

function membersByParty(committee: Committee, party: 'employer' | 'worker') {
  return committee.members.filter((member) => member.party === party);
}

function CandidateGrid({
  committee,
  canManage,
  canVote,
  selectedCandidateId,
  onSelect,
  onApprove,
  onReject,
}: {
  committee: Committee;
  canManage: boolean;
  canVote: boolean;
  selectedCandidateId: string;
  onSelect: (candidate: CommitteeCandidate) => void;
  onApprove: (candidate: CommitteeCandidate) => void;
  onReject: (candidate: CommitteeCandidate) => void;
}) {
  const showVotes = ['closed', 'conformed'].includes(committee.status);
  const candidates = committee.candidates.filter(
    (candidate) =>
      candidate.status === 'approved' ||
      canManage ||
      committee.my?.candidate?.id === candidate.id,
  );

  if (candidates.length === 0) {
    return (
      <div className="empty-state empty-state--compact">
        <h3> Todavía no hay candidatos</h3>
        <p>
          {canManage
            ? 'Abre la postulación y agrega candidatos para que los trabajadores voten.'
            : 'Cuando se abra la postulación podrás inscribirte como candidato.'}
        </p>
      </div>
    );
  }

  return (
    <div className="committee-candidate-grid">
      {candidates.map((candidate) => (
        <CommitteeCandidateCard
          key={candidate.id}
          candidate={candidate}
          canManage={canManage && committee.status === 'nominations'}
          showVotes={showVotes}
          selected={selectedCandidateId === candidate.id}
          onSelect={
            canVote && candidate.status === 'approved'
              ? () => onSelect(candidate)
              : undefined
          }
          onApprove={() => onApprove(candidate)}
          onReject={() => onReject(candidate)}
        />
      ))}
    </div>
  );
}

const CURRENT_YEAR = currentYear;

interface TenantCommitteesPageProps {
  fixedType?: CommitteeType;
  hideActivityMeetings?: boolean;
}

export function TenantCommitteesPage({
  fixedType,
  hideActivityMeetings = false,
}: TenantCommitteesPageProps = {}) {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const requestedYear = Number(searchParams.get('year'));
  const initialYear =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2020 &&
    requestedYear <= 2100
      ? requestedYear
      : CURRENT_YEAR;
  const currentYear = CURRENT_YEAR;
  const [type, setType] = useState<CommitteeType>(fixedType ?? 'copasst');
  const [year, setYear] = useState(initialYear);
  const [createOpen, setCreateOpen] = useState(false);
  const [candidateOpen, setCandidateOpen] = useState(false);
  const [conformOpen, setConformOpen] = useState(false);
  const [forceVoluntary, setForceVoluntary] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showConformation, setShowConformation] = useState(() => {
    const view = searchParams.get('vista');
    return view === 'conformacion' || view === 'comite';
  });

  const { data, isLoading, isError, error, refetch } = useGetCommitteesQuery({
    year,
  });
  const yearOptions = useMemo(() => {
    const values = new Set<number>();
    values.add(year);
    for (let offset = 1; offset >= -5; offset -= 1) {
      values.add(currentYear + offset);
    }
    return [...values]
      .filter((value) => value >= 2020 && value <= 2100)
      .sort((a, b) => b - a);
  }, [currentYear, year]);
  const [createCommittee, { isLoading: creating }] =
    useCreateCommitteeMutation();
  const [openNominations, { isLoading: openingNominations }] =
    useOpenCommitteeNominationsMutation();
  const [openVoting, { isLoading: openingVoting }] =
    useOpenCommitteeVotingMutation();
  const [updateCandidate] = useUpdateCommitteeCandidateMutation();
  const [castVote, { isLoading: voting }] = useCastCommitteeVoteMutation();
  const [closeVoting, { isLoading: closingVoting }] =
    useCloseCommitteeVotingMutation();
  const [notify, { isLoading: notifying }] = useNotifyCommitteeMutation();

  const committee = data?.items.find((item) => item.type === type);
  const seats = data?.seats[type];
  const canManage =
    data?.permissions.can_manage ??
    Boolean(context?.permissions.includes('sst.manage') && !context?.read_only);
  const myEmployeeId = data?.my_employee_id ?? context?.employee_id ?? null;
  const isReadOnly = Boolean(context?.read_only);
  const results = (committee?.election?.results ?? null) as
    | CommitteeResults
    | null;
  const approvedCandidates =
    committee?.candidates.filter((candidate) => candidate.status === 'approved') ??
    [];
  const requiredCandidates =
    (committee?.principals_per_party ?? 0) +
    (committee?.alternates_per_party ?? 0);

  const employerMembers = committee ? membersByParty(committee, 'employer') : [];
  const workerMembers = committee ? membersByParty(committee, 'worker') : [];

  async function runAction(
    action: () => Promise<unknown>,
    successMessage: string,
  ) {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMessage);
      await refetch();
    } catch (err) {
      setActionError(queryErrorMessage(err));
    }
  }

  async function handleCreate() {
    if (!seats) return;
    await runAction(
      () =>
        createCommittee({
          type,
          year,
          force_voluntary: seats.required ? false : forceVoluntary,
        }).unwrap(),
      'Comité creado. Ya puedes abrir la postulación.',
    );
    setCreateOpen(false);
  }

  function handleCreateClick() {
    setActionError(null);
    setNotice(null);
    setCreateOpen(true);
  }

  function handleSelectCandidate(candidate: CommitteeCandidate) {
    setSelectedCandidateId(candidate.id);
  }

  async function handleVote() {
    if (!committee || !selectedCandidateId) {
      setActionError('Selecciona un candidato en el tarjetón antes de votar.');
      return;
    }
    await runAction(
      () =>
        castVote({
          id: committee.id,
          candidate_id: selectedCandidateId,
        }).unwrap(),
      'Voto registrado. Gracias por participar.',
    );
  }

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Comités</span>
            <h2>Comités y elecciones</h2>
            <p>Cargando comités, candidatos y actas…</p>
          </div>
        </div>
        <div className="table-loading">Cargando comités…</div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Comités</span>
            <h2>Comités y elecciones</h2>
          </div>
        </div>
        <div style={{ padding: 24 }}>
          <Alert tone="error" title="No se pudo cargar el módulo">
            {queryErrorMessage(error)}
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Comités</span>
          <h2>Comités y elecciones</h2>
          <p>
            Postulación, votación, escrutinio y acta de conformación para el
            COPASST y el Comité de Convivencia Laboral.
          </p>
        </div>
        <div className="row-actions">
          {committee?.status === 'conformed' && (
            <button
              type="button"
              className="button button--ghost button--small"
              aria-label="Mostrar u ocultar conformación y elecciones"
              onClick={() => setShowConformation((current) => !current)}
            >
              {showConformation
                ? 'Ocultar conformación y elecciones'
                : 'Conformación y elecciones'}
            </button>
          )}
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          <select
            className="input input--compact"
            value={year}
            onChange={(event) => {
              setYear(Number(event.target.value));
              setSelectedCandidateId('');
            }}
            aria-label="Año del comité"
          >
            {yearOptions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="committee-body">
        {!fixedType && (
          <div className="committee-tabs" role="tablist" aria-label="Tipo de comité">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={type === tab.id}
                className={`committee-tab${type === tab.id ? ' committee-tab--active' : ''}`}
                onClick={() => {
                  setType(tab.id);
                  setSelectedCandidateId('');
                  setActionError(null);
                  setNotice(null);
                }}
              >
                <strong>{tab.label}</strong>
                <span>{tab.hint}</span>
              </button>
            ))}
          </div>
        )}

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {actionError && (
          <Alert tone="error" onClose={() => setActionError(null)}>
            {actionError}
          </Alert>
        )}

        {committee?.status === 'conformed' && (
          <CommitteeActivitiesPanel
            committee={committee}
            canManage={canManage && !isReadOnly}
            hideMeetings={hideActivityMeetings}
          />
        )}

        {!committee && (
          <div className="committee-create-card">
            <div>
              <span className="eyebrow">Convocatoria {year}</span>
              <h3>{TYPE_TABS.find((tab) => tab.id === type)?.label}</h3>
              <p>{seats?.legalBasis}</p>
              <p>{seats?.notice}</p>
              <div className="committee-seat-pills">
                <span className="badge badge--none">
                  {seats?.principalsPerParty ?? 0} principal(es) por parte
                </span>
                <span className="badge badge--none">
                  {seats?.alternatesPerParty ?? 0} suplente(s) por parte
                </span>
                <span className="badge badge--none">
                  {data.worker_count} trabajador(es) activos
                </span>
              </div>
            </div>
            {canManage && !isReadOnly ? (
              <button
                type="button"
                className="button button--primary"
                onClick={handleCreateClick}
              >
                Crear comité {year}
              </button>
            ) : (
              <Alert tone="info">
                Aún no hay una convocatoria para este año. Cuando el área SST la
                cree, podrás postularte y votar.
              </Alert>
            )}
          </div>
        )}

        {committee && (
          <>
            {(committee.status !== 'conformed' || showConformation) && (
            <div className="committee-summary">
              <div className="committee-summary-main">
                <div className="committee-summary-title">
                  <span className={statusClass(committee.status)}>
                    {STATUS_LABELS[committee.status] ?? committee.status}
                  </span>
                  <h3>{committee.type_label}</h3>
                  {committee.legal_mode === 'voluntary' && (
                    <span className="badge badge--self-partial">
                      Comité voluntario
                    </span>
                  )}
                  <span className="badge badge--none">
                    Votación digital · conteo automático
                  </span>
                </div>
                <p>
                  Periodo {formatDate(committee.period_start)} –{' '}
                  {formatDate(committee.period_end)} · {committee.worker_count}{' '}
                  {committee.worker_count === 1 ? 'trabajador' : 'trabajadores'} ·
                  conformación{' '}
                  {committeeSeatPhrase(
                    committee.principals_per_party,
                    committee.alternates_per_party,
                  )}
                  .
                </p>
                <p className="committee-legal-note">{committee.legal_notice}</p>
              </div>
              <div className="committee-summary-actions">
                {canManage && !isReadOnly && committee.status === 'draft' && (
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() =>
                      void runAction(
                        () => openNominations(committee.id).unwrap(),
                        'Postulación abierta. Se envió la alerta a los trabajadores.',
                      )
                    }
                    disabled={openingNominations}
                  >
                    {openingNominations ? 'Abriendo…' : 'Abrir postulación'}
                  </button>
                )}
                {canManage && !isReadOnly && committee.status === 'nominations' && (
                  <>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => setCandidateOpen(true)}
                    >
                      Añadir candidato
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        void runAction(
                          () =>
                            notify({
                              id: committee.id,
                              kind: 'nomination',
                            }).unwrap(),
                          'Alerta de postulación enviada.',
                        )
                      }
                      disabled={notifying}
                    >
                      Recordar postulación
                    </button>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      onClick={() =>
                        void runAction(
                          () => openVoting(committee.id).unwrap(),
                          'Votación abierta. Se envió la alerta a los trabajadores.',
                        )
                      }
                      disabled={
                        openingVoting ||
                        approvedCandidates.length < requiredCandidates
                      }
                      title={
                        approvedCandidates.length < requiredCandidates
                          ? `Aprueba al menos ${requiredCandidates} candidatos para abrir la votación`
                          : 'Abrir votación'
                      }
                    >
                      {openingVoting ? 'Abriendo…' : 'Abrir votación'}
                    </button>
                  </>
                )}
                {canManage && !isReadOnly && committee.status === 'voting' && (
                  <>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        void runAction(
                          () =>
                            notify({
                              id: committee.id,
                              kind: 'voting',
                            }).unwrap(),
                          'Recordatorio de votación enviado.',
                        )
                      }
                      disabled={notifying}
                    >
                      Recordar votación
                    </button>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      onClick={() =>
                        void runAction(
                          () => closeVoting(committee.id).unwrap(),
                          'Votación cerrada. Revisa el escrutinio y conforma el comité.',
                        )
                      }
                      disabled={closingVoting}
                    >
                      {closingVoting ? 'Cerrando…' : 'Cerrar votación'}
                    </button>
                  </>
                )}
                {canManage && !isReadOnly && committee.status === 'closed' && (
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => setConformOpen(true)}
                  >
                    Conformar y generar acta
                  </button>
                )}
              </div>
            </div>
            )}

            {(committee.status !== 'conformed' || showConformation) && (
              <>
                <CommitteeProcessPanel
                  committee={committee}
                  type={type}
                  year={year}
                  seats={seats ?? null}
                  showManageLink={false}
                />

            {canManage && (
              <div
                className={`committee-readiness${
                  data.voter_readiness.without_account > 0
                    ? ' committee-readiness--warning'
                    : ' committee-readiness--ok'
                }`}
              >
                <div>
                  <span className="eyebrow">Alistamiento digital</span>
                  <h4>Cuentas para votar</h4>
                  <p>
                    {data.voter_readiness.with_account} de{' '}
                    {data.voter_readiness.active_workers} trabajadores activos
                    tienen cuenta. No hay voto sin cuenta.
                    {data.voter_readiness.without_account > 0
                      ? ` ${data.voter_readiness.without_account} trabajador(es) no podrán votar hasta que se les cree o active el acceso.`
                      : ' Todos los trabajadores activos pueden votar.'}
                  </p>
                  {data.voter_readiness.without_account_workers.length > 0 && (
                    <ul className="committee-readiness-list">
                      {data.voter_readiness.without_account_workers
                        .slice(0, 8)
                        .map((worker) => (
                          <li key={worker.id}>{worker.employee_name}</li>
                        ))}
                      {data.voter_readiness.without_account_workers.length > 8 && (
                        <li>
                          y{' '}
                          {data.voter_readiness.without_account_workers.length -
                            8}{' '}
                          más…
                        </li>
                      )}
                    </ul>
                  )}
                </div>
                {data.voter_readiness.without_account > 0 &&
                  !isReadOnly && (
                    <Link
                      className="button button--primary button--small"
                      to="/app/colaboradores"
                    >
                      Crear o activar cuentas
                    </Link>
                  )}
              </div>
            )}

            {committee.my && (
              <div className="committee-my-panel">
                {committee.my.can_nominate && (
                  <Alert tone="success" title="Postulación abierta">
                    Puedes postularte como representante de los trabajadores.
                    <div className="row-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="button button--primary button--small"
                        onClick={() => setCandidateOpen(true)}
                      >
                        Postularme
                      </button>
                    </div>
                  </Alert>
                )}
                {committee.my.candidate && (
                  <Alert tone="info" title="Tu postulación">
                    Estás postulado como representante de los trabajadores.
                    Estado: {committee.my.candidate.status}.
                  </Alert>
                )}
                {committee.my.can_vote && (
                  <Alert tone="warning" title="Votación abierta">
                    Selecciona un candidato en el tarjetón y registra tu voto.
                    Solo puedes votar una vez.
                  </Alert>
                )}
                {committee.my.has_voted && (
                  <Alert tone="success" title="Voto registrado">
                    Ya participaste en esta elección. Gracias por ejercer tu
                    derecho al voto.
                  </Alert>
                )}
                {committee.my.membership && (
                  <Alert tone="info" title="Eres integrante del comité">
                    {roleLabel(committee.my.membership)} ·{' '}
                    {committee.my.membership.party === 'employer'
                      ? 'Representante del empleador'
                      : 'Representante de los trabajadores'}
                    .
                  </Alert>
                )}
                {!committee.my.candidate &&
                  !committee.my.can_nominate &&
                  !committee.my.can_vote &&
                  committee.status === 'nominations' && (
                    <Alert tone="info">
                      La postulación está abierta, pero tu usuario no está
                      vinculado a un colaborador activo o ya tienes una
                      candidatura.
                    </Alert>
                  )}
              </div>
            )}

            {!myEmployeeId && (
              <Alert tone="info">
                Tu usuario no está vinculado a un colaborador. Puedes consultar
                la información, pero para postularte o votar necesitas una cuenta
                de colaborador.
              </Alert>
            )}

            <section className="committee-section">
              <div className="committee-section-heading">
                <div>
                  <span className="eyebrow">Tarjetón</span>
                  <h3>Candidatos de los trabajadores</h3>
                  <p>
                    {approvedCandidates.length} candidato(s) aprobado(s) de{' '}
                    {requiredCandidates} requerido(s).
                    {committee.election && (
                      <>
                        {' '}
                        Participación: {committee.election.votes_cast} de{' '}
                        {committee.election.voter_roll_count} (
                        {committee.election.turnout_pct}%).
                      </>
                    )}
                  </p>
                </div>
                {canManage && !isReadOnly && committee.status === 'nominations' && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => setCandidateOpen(true)}
                  >
                    Añadir candidato
                  </button>
                )}
              </div>

              {committee.status === 'voting' && (
                <p className="committee-ballot-note">
                  <strong>Votación 100% digital.</strong> El trabajador elige
                  aquí y el sistema cuenta automáticamente al cerrar. No se
                  imprimen tarjetones ni se suben resultados manualmente. Los más
                  votados serán principales y los siguientes, suplentes.
                </p>
              )}

              <CandidateGrid
                committee={committee}
                canManage={canManage && !isReadOnly}
                canVote={Boolean(committee.my?.can_vote)}
                selectedCandidateId={selectedCandidateId}
                onSelect={handleSelectCandidate}
                onApprove={(candidate) =>
                  void runAction(
                    () =>
                      updateCandidate({
                        id: committee.id,
                        candidateId: candidate.id,
                        status: 'approved',
                      }).unwrap(),
                    'Candidatura aprobada.',
                  )
                }
                onReject={(candidate) =>
                  void runAction(
                    () =>
                      updateCandidate({
                        id: committee.id,
                        candidateId: candidate.id,
                        status: 'rejected',
                      }).unwrap(),
                    'Candidatura rechazada.',
                  )
                }
              />

              {committee.my?.can_vote && (
                <div className="committee-vote-bar">
                  <div>
                    <strong>Tu voto</strong>
                    <p>
                      {selectedCandidateId
                        ? 'Candidato seleccionado. Confirma tu voto.'
                        : 'Selecciona un candidato en el tarjetón.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => void handleVote()}
                    disabled={voting || !selectedCandidateId}
                  >
                    {voting ? 'Registrando…' : 'Registrar voto'}
                  </button>
                </div>
              )}
            </section>

            {results && (
              <section className="committee-section">
                <div className="committee-section-heading">
                  <div>
                    <span className="eyebrow">Escrutinio</span>
                    <h3>Resultados de la votación</h3>
                    <p>
                      {results.votes_cast ?? 0} voto(s) de{' '}
                      {results.voter_roll_count ?? 0} trabajador(es) activo(s) ·{' '}
                      {results.turnout_pct ?? 0}% de participación.
                    </p>
                  </div>
                </div>
                <div className="committee-results-grid">
                  <div>
                    <h4>Principales</h4>
                    {(results.principals ?? []).length === 0 ? (
                      <p className="committee-help">Sin resultados.</p>
                    ) : (
                      <ul className="committee-result-list">
                        {(results.principals ?? []).map((item) => (
                          <li key={item.candidate_id}>
                            <strong>{item.employee_name}</strong>
                            <span>{item.votes} voto(s)</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <h4>Suplentes</h4>
                    {(results.alternates ?? []).length === 0 ? (
                      <p className="committee-help">Sin suplentes.</p>
                    ) : (
                      <ul className="committee-result-list">
                        {(results.alternates ?? []).map((item) => (
                          <li key={item.candidate_id}>
                            <strong>{item.employee_name}</strong>
                            <span>{item.votes} voto(s)</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            )}

            <CommitteeVotingEvidence committee={committee} />

            {committee.members.length > 0 && (
              <section className="committee-section">
                <div className="committee-section-heading">
                  <div>
                    <span className="eyebrow">Conformación</span>
                    <h3>Integrantes del comité</h3>
                    <p>
                      Presidente y secretario asignados en el acta de
                      conformación.
                    </p>
                  </div>
                </div>
                <div className="committee-members-grid">
                  <div>
                    <h4>Representantes del empleador</h4>
                    <ul className="committee-member-list">
                      {employerMembers.map((member) => (
                        <li key={member.id}>
                          <div>
                            <strong>{member.employee_name}</strong>
                            <span>{member.position_name ?? 'Empleador'}</span>
                          </div>
                          <span className="badge badge--none">
                            {roleLabel(member)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4>Representantes de los trabajadores</h4>
                    <ul className="committee-member-list">
                      {workerMembers.map((member) => (
                        <li key={member.id}>
                          <div>
                            <strong>{member.employee_name}</strong>
                            <span>{member.position_name ?? 'Trabajador'}</span>
                          </div>
                          <span className="badge badge--none">
                            {roleLabel(member)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}
              </>
            )}

            {(committee.status !== 'conformed' || showConformation) && (
              <>
                {committee.acts.map((act) => (
                  <CommitteeActaPanel
                    key={act.id}
                    committee={committee}
                    act={act}
                    canManage={canManage && !isReadOnly}
                  />
                ))}
              </>
            )}
          </>
        )}
      </div>

      <FullScreenView
        open={createOpen}
        title={`Crear ${TYPE_TABS.find((tab) => tab.id === type)?.label}`}
        eyebrow={`Convocatoria ${year}`}
        onClose={() => setCreateOpen(false)}
      >
        <div className="committee-form">
          <Alert tone="info" title="Base legal">
            {seats?.legalBasis} {seats?.notice}
          </Alert>
          <div className="committee-seat-pills">
            <span className="badge badge--none">
              {seats?.principalsPerParty ?? 0} principal(es) por parte
            </span>
            <span className="badge badge--none">
              {seats?.alternatesPerParty ?? 0} suplente(s) por parte
            </span>
          </div>
          {seats && !seats.required && (
            <Alert tone="warning" title="Vigía de SST">
              La norma exige Vigía de SST para menos de 10 trabajadores. Si la
              empresa decide conformar un COPASST voluntario, activa la
              confirmación.
              <label className="committee-check">
                <input
                  type="checkbox"
                  checked={forceVoluntary}
                  onChange={(event) => setForceVoluntary(event.target.checked)}
                />
                Crear COPASST voluntario con 1 principal y 1 suplente por parte
              </label>
            </Alert>
          )}
          {actionError && (
            <Alert tone="error" onClose={() => setActionError(null)}>
              {actionError}
            </Alert>
          )}
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void handleCreate()}
              disabled={
                creating || Boolean(seats && !seats.required && !forceVoluntary)
              }
            >
              {creating ? 'Creando…' : 'Crear comité'}
            </button>
          </div>
        </div>
      </FullScreenView>

      {committee && (
        <>
          <CommitteeCandidateDialog
            open={candidateOpen}
            committee={committee}
            isManager={canManage && !isReadOnly}
            myEmployeeId={myEmployeeId}
            onClose={() => setCandidateOpen(false)}
            onSaved={() => {
              setCandidateOpen(false);
              setNotice('Postulación registrada. El comité la revisará.');
              void refetch();
            }}
          />
          <CommitteeConformDialog
            open={conformOpen}
            committee={committee}
            onClose={() => setConformOpen(false)}
            onSaved={() => {
              setConformOpen(false);
              setNotice('Comité conformado y acta generada.');
              void refetch();
            }}
          />
        </>
      )}
    </section>
  );
}
