import type {
  Committee,
  CommitteeAct,
  CommitteeMember,
  CommitteeSeatsInfo,
  CommitteeType,
} from '../../api/tenantApi';

export const COMMITTEE_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  nominations: 'Postulación abierta',
  voting: 'Votación abierta',
  closed: 'Escrutinio listo',
  conformed: 'Conformado',
  cancelled: 'Cancelado',
};

export const COMMITTEE_STATUS_DESCRIPTIONS: Record<string, string> = {
  draft: 'El comité fue creado. Falta abrir la postulación de los trabajadores.',
  nominations:
    'Los trabajadores pueden postularse. La empresa debe revisar y aprobar las candidaturas.',
  voting:
    'La votación está abierta. Cada trabajador con cuenta puede votar una sola vez.',
  closed:
    'La votación cerró y el escrutinio está listo. Falta designar al empleador, elegir presidente y secretario, y firmar el acta.',
  conformed:
    'El comité está conformado. El acta de conformación queda como evidencia ante el Ministerio.',
  cancelled: 'El proceso fue cancelado. Debe crearse un nuevo comité.',
};

export function committeeTypeShortLabel(type: CommitteeType): string {
  return type === 'copasst' ? 'COPASST' : 'Comité de Convivencia Laboral';
}

export function committeeStatusLabel(status: string): string {
  return COMMITTEE_STATUS_LABELS[status] ?? status;
}

export function committeeStatusDescription(status: string): string {
  return COMMITTEE_STATUS_DESCRIPTIONS[status] ?? '';
}

function parseCommitteeDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12);
  }
  return new Date(value);
}

export function formatCommitteeDate(value?: string | null): string {
  if (!value) return 'Sin fecha';
  const date = parseCommitteeDate(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatCommitteeDateTime(value?: string | null): string {
  if (!value) return 'Sin fecha';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatCommitteeDate(value);
  const date = parseCommitteeDate(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatCommitteeDateRange(
  start?: string | null,
  end?: string | null,
): string {
  if (start && end) {
    const startDate = parseCommitteeDate(start);
    const endDate = parseCommitteeDate(end);
    if (
      !Number.isNaN(startDate.getTime()) &&
      !Number.isNaN(endDate.getTime()) &&
      startDate.toDateString() === endDate.toDateString()
    ) {
      return formatCommitteeDate(start);
    }
    return `${formatCommitteeDate(start)} – ${formatCommitteeDate(end)}`;
  }
  if (start) return `Desde ${formatCommitteeDate(start)}`;
  if (end) return `Hasta ${formatCommitteeDate(end)}`;
  return 'Sin programar';
}

function utcDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function committeeDaysUntil(
  value: string,
  today: Date = new Date(),
): number {
  const target = parseCommitteeDate(value);
  return Math.round((utcDay(target) - utcDay(today)) / 86_400_000);
}

export function committeeDateMinusDays(value: string, days: number): string {
  const date = parseCommitteeDate(value);
  date.setDate(date.getDate() - days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function plural(
  count: number,
  singular: string,
  pluralForm: string,
): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function committeeSeatPhrase(
  principals: number,
  alternates: number,
): string {
  const principalText =
    principals === 1
      ? '1 representante principal'
      : `${principals} representantes principales`;
  const alternateText =
    alternates === 0
      ? 'sin suplentes'
      : alternates === 1
        ? '1 suplente'
        : `${alternates} suplentes`;
  return `${principalText} y ${alternateText} por parte`;
}

export interface CommitteeNextElectionInfo {
  tone: 'ok' | 'warning' | 'danger' | 'info';
  title: string;
  detail: string;
  days: number;
  recommendedStart: string | null;
}

export function getCommitteeNextElection(
  committee: Committee,
  today: Date = new Date(),
): CommitteeNextElectionInfo {
  const days = committeeDaysUntil(committee.period_end, today);
  const daysToStart = committeeDaysUntil(committee.period_start, today);
  const deadline = formatCommitteeDate(committee.period_end);
  const start = formatCommitteeDate(committee.period_start);
  const recommendedStart =
    committee.status === 'conformed' && days > 30
      ? committeeDateMinusDays(committee.period_end, 30)
      : null;

  if (committee.status === 'cancelled') {
    return {
      tone: 'danger',
      title: 'Comité cancelado',
      detail: `El proceso fue cancelado. Crea un nuevo comité y programa la elección antes del ${deadline}.`,
      days,
      recommendedStart: null,
    };
  }

  if (committee.status === 'conformed' && daysToStart > 0) {
    return {
      tone: 'info',
      title: 'Periodo programado',
      detail: `El periodo inicia el ${start} y termina el ${deadline}. La próxima elección se realizará antes del cierre.`,
      days,
      recommendedStart: null,
    };
  }

  if (committee.status !== 'conformed') {
    if (days < 0) {
      return {
        tone: 'danger',
        title: 'Periodo vencido sin conformar',
        detail: `El periodo terminó el ${deadline} y el comité no está conformado. Completa el proceso o crea un comité para el nuevo periodo.`,
        days,
        recommendedStart: null,
      };
    }
    return {
      tone: 'info',
      title: 'Conformación en curso',
      detail: `El periodo va hasta el ${deadline}. Completa la postulación, la votación y el acta de conformación antes de esa fecha.`,
      days,
      recommendedStart: null,
    };
  }

  if (days < 0) {
    return {
      tone: 'danger',
      title: 'Periodo vencido',
      detail: `El periodo terminó el ${deadline}. Programa la nueva elección para renovar el comité.`,
      days,
      recommendedStart: null,
    };
  }

  if (days === 0) {
    return {
      tone: 'warning',
      title: 'La próxima elección vence hoy',
      detail: `El periodo termina hoy, ${deadline}. Programa la nueva elección para renovar el comité.`,
      days,
      recommendedStart: null,
    };
  }

  if (days <= 90) {
    return {
      tone: 'warning',
      title: 'La próxima elección está cerca',
      detail: `La nueva elección debe realizarse antes del ${deadline}; faltan ${plural(
        days,
        'día',
        'días',
      )}. Abre la postulación y prepara el acta.`,
      days,
      recommendedStart,
    };
  }

  return {
    tone: 'ok',
    title: 'Periodo vigente',
    detail: `La próxima elección debe realizarse antes del ${deadline}; faltan ${plural(
      days,
      'día',
      'días',
    )}.`,
    days,
    recommendedStart,
  };
}

export interface CommitteeFacts {
  employers: CommitteeMember[];
  workers: CommitteeMember[];
  president: CommitteeMember | null;
  secretary: CommitteeMember | null;
  approvedCandidates: number;
  votingAct: CommitteeAct | null;
  conformAct: CommitteeAct | null;
  hasVotingRecord: boolean;
}

export function getCommitteeFacts(committee: Committee): CommitteeFacts {
  const votingAct =
    committee.acts.find((act) => act.act_type === 'votacion') ?? null;
  const conformAct =
    committee.acts.find((act) => act.act_type === 'conformacion') ?? null;
  return {
    employers: committee.members.filter((member) => member.party === 'employer'),
    workers: committee.members.filter((member) => member.party === 'worker'),
    president:
      committee.members.find((member) => member.role === 'president') ?? null,
    secretary:
      committee.members.find((member) => member.role === 'secretary') ?? null,
    approvedCandidates: committee.candidates.filter(
      (candidate) => candidate.status === 'approved',
    ).length,
    votingAct,
    conformAct,
    hasVotingRecord: Boolean(
      votingAct ||
        committee.election?.voting_close_at ||
        (committee.election?.votes_cast ?? 0) > 0,
    ),
  };
}

export function committeeWorkerSelectionSummary(committee: Committee): string {
  const facts = getCommitteeFacts(committee);
  const votes = committee.election?.votes_cast ?? 0;
  const workerText =
    facts.workers.length === 1
      ? '1 representante de los trabajadores'
      : `${facts.workers.length} representantes de los trabajadores`;
  if (votes === 0) {
    return `${workerText}. No hay votos registrados en la elección. ${
      facts.conformAct
        ? 'Verifica el acta de conformación para conocer cómo se designaron.'
        : 'Falta el acta de conformación y la evidencia de la elección.'
    }`;
  }
  return `${workerText}, ${
    facts.workers.length === 1 ? 'elegido' : 'elegidos'
  } por votación con ${plural(votes, 'voto', 'votos')} ${
    votes === 1 ? 'registrado' : 'registrados'
  }.`;
}

export function committeeMemberOrigin(
  committee: Committee,
  member: CommitteeMember,
): string {
  if (member.party === 'employer') return 'Designado por el empleador';
  const candidate = committee.candidates.find(
    (item) => item.employee_id === member.employee_id,
  );
  if (candidate && candidate.votes_count > 0) {
    return `Elegido · ${plural(candidate.votes_count, 'voto', 'votos')}`;
  }
  if (candidate) return 'Postulado · sin votos';
  if ((committee.election?.votes_cast ?? 0) === 0) {
    return committee.acts.some((act) => act.act_type === 'conformacion')
      ? 'Registrado en el acta'
      : 'Pendiente de votación';
  }
  return 'Elegido por votación';
}

export interface CommitteeTimelineStep {
  id: string;
  title: string;
  dateLabel: string;
  detail: string;
  state: 'done' | 'current' | 'pending';
  tone?: 'warning' | 'danger';
}

type StepState = CommitteeTimelineStep['state'];

function stepState(done: boolean, current: boolean): StepState {
  if (done) return 'done';
  if (current) return 'current';
  return 'pending';
}

export function getCommitteeTimeline(
  committee: Committee,
  today: Date = new Date(),
): CommitteeTimelineStep[] {
  const facts = getCommitteeFacts(committee);
  const election = committee.election;
  const status = committee.status;
  const next = getCommitteeNextElection(committee, today);
  const statusIsBeforeVoting = status === 'draft' || status === 'nominations';
  const statusIsVoting = status === 'voting';
  const statusIsClosed = status === 'closed';
  const candidatesRegistered = committee.candidates.length;
  const resultsClosedAt =
    committee.election?.results &&
    typeof committee.election.results === 'object'
      ? (committee.election.results as { closed_at?: string }).closed_at
      : undefined;
  const votingDetail =
    (election?.voter_roll_count ?? 0) > 0
      ? `${election?.votes_cast ?? 0} de ${election?.voter_roll_count ?? 0} ${
          (election?.voter_roll_count ?? 0) === 1 ? 'trabajador' : 'trabajadores'
        } votaron (${election?.turnout_pct ?? 0}%).`
      : statusIsVoting
        ? 'Votación abierta; aún no hay votos registrados.'
        : statusIsBeforeVoting
          ? 'Se habilita cuando haya candidatos aprobados.'
          : 'No hay votación registrada.';
  const candidateDetail =
    candidatesRegistered === 0
      ? statusIsBeforeVoting
        ? 'Aún no se ha abierto la postulación.'
        : 'No hay candidaturas registradas.'
      : `${plural(
          candidatesRegistered,
          'candidatura registrada',
          'candidaturas registradas',
        )}; ${plural(
          facts.approvedCandidates,
          'aprobada',
          'aprobadas',
        )}.`;

  return [
    {
      id: 'creation',
      title: 'Creación del comité',
      dateLabel: formatCommitteeDate(committee.created_at),
      detail: `Periodo ${formatCommitteeDateRange(committee.period_start, committee.period_end)}. Composición: ${committeeSeatPhrase(committee.principals_per_party, committee.alternates_per_party)}.`,
      state: 'done',
    },
    {
      id: 'nominations',
      title: 'Postulación de trabajadores',
      dateLabel: election
        ? formatCommitteeDateRange(
            election.nominations_open_at,
            election.nominations_close_at,
          )
        : 'Sin programar',
      detail: candidateDetail,
      state: stepState(
        Boolean(election?.nominations_open_at) && !statusIsBeforeVoting,
        statusIsBeforeVoting,
      ),
    },
    {
      id: 'voting',
      title: 'Votación de los trabajadores',
      dateLabel: election
        ? formatCommitteeDateRange(
            election.voting_open_at,
            election.voting_close_at,
          )
        : 'Sin programar',
      detail: votingDetail,
      state: stepState(
        facts.hasVotingRecord,
        statusIsVoting,
      ),
    },
    {
      id: 'scrutiny',
      title: 'Escrutinio y acta de votación',
      dateLabel: facts.votingAct
        ? formatCommitteeDate(facts.votingAct.act_date)
        : resultsClosedAt
          ? formatCommitteeDate(resultsClosedAt)
          : 'Pendiente',
      detail: facts.votingAct
        ? `Acta ${facts.votingAct.act_number}. El conteo y la huella de integridad quedan guardados.`
        : statusIsClosed || status === 'conformed'
          ? 'No hay acta de escrutinio registrada.'
          : 'El sistema cuenta los votos al cerrar la votación y genera el acta.',
      state: stepState(Boolean(facts.votingAct), statusIsClosed),
      tone:
        !facts.votingAct &&
        (statusIsClosed || status === 'conformed') &&
        !facts.hasVotingRecord
          ? 'warning'
          : undefined,
    },
    {
      id: 'conformation',
      title: 'Conformación y acta',
      dateLabel: facts.conformAct
        ? formatCommitteeDate(facts.conformAct.act_date)
        : 'Pendiente',
      detail: facts.conformAct
        ? `Acta ${facts.conformAct.act_number}. Presidente: ${facts.president?.employee_name ?? 'pendiente'}; secretario: ${facts.secretary?.employee_name ?? 'pendiente'}.`
        : 'Falta designar representantes del empleador, presidente y secretario, y firmar el acta.',
      state: stepState(Boolean(facts.conformAct), statusIsClosed),
    },
    {
      id: 'next-election',
      title: 'Nueva elección',
      dateLabel: `Antes del ${formatCommitteeDate(committee.period_end)}`,
      detail:
        status === 'conformed'
          ? 'Renueva el comité para el siguiente periodo con una nueva postulación, votación y acta.'
          : 'La renovación se programa antes de que termine el periodo.',
      state:
        status === 'conformed' && next.days <= 0 ? 'current' : 'pending',
      tone:
        next.tone === 'danger'
          ? 'danger'
          : next.tone === 'warning'
            ? 'warning'
            : undefined,
    },
  ];
}

export function committeeSeatSummary(seats: CommitteeSeatsInfo | null): string {
  if (!seats) return 'Composición pendiente de configurar.';
  return seats.notice;
}
