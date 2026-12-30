import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import { colombiaYear } from '../../../lib/dates.js';
import { createSignedUrlForPath } from '../storage/service.js';
import { hashVotes } from './evidence.js';
import {
  committeeSeats,
  committeeShortLabel,
  committeeTypeLabel,
  type CommitteeType,
} from './rules.js';
import type {
  ConformCommitteeInput,
  CreateCandidateInput,
  CreateCommitteeInput,
  CreateCommitteeInspectionInput,
  CreateCommitteeMeetingInput,
  CreateCommitteeTrainingInput,
  NotifyCommitteeInput,
  UpdateCommitteeInspectionInput,
  UpdateCommitteeMeetingInput,
  UploadActInput,
} from './schemas.js';

export interface CommitteeActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId: string | null;
}

interface CommitteeRow {
  id: string;
  type: CommitteeType;
  year: number;
  period_start: string;
  period_end: string;
  status: string;
  worker_count: number;
  principals_per_party: number;
  alternates_per_party: number;
  legal_mode: string;
  notes: string | null;
  election_id: string | null;
  nominations_open_at: Date | null;
  nominations_close_at: Date | null;
  voting_open_at: Date | null;
  voting_close_at: Date | null;
  voter_roll_count: number | null;
  votes_cast: number | null;
  results: Record<string, unknown> | null;
  created_at: Date;
}

interface CandidateRow {
  id: string;
  employee_id: string;
  party: string;
  status: string;
  photo_path: string | null;
  photo_file_name: string | null;
  bio: string | null;
  motivation: string | null;
  votes_count: number;
  created_at: Date;
  eligibility_declared: boolean;
  employee_name: string;
  document_number: string;
  position_name: string | null;
  area_name: string | null;
}

interface MemberRow {
  id: string;
  employee_id: string;
  party: string;
  seat: string;
  role: string;
  employee_name: string;
  document_number: string;
  position_name: string | null;
}

interface ActRow {
  id: string;
  act_number: string;
  act_type: string;
  act_date: string;
  title: string;
  content: string;
  file_path: string | null;
  file_name: string | null;
  integrity_hash: string | null;
  created_at: Date;
}

interface MeetingRow {
  id: string;
  act_id: string | null;
  act_number: string | null;
  meeting_date: string;
  start_time: string | null;
  end_time: string | null;
  place: string | null;
  meeting_type: string;
  agenda: string;
  topics: string | null;
  conclusions: string | null;
  status: string;
  created_at: Date;
}

interface MeetingAttendeeRow {
  meeting_id: string;
  employee_id: string;
  attended: boolean;
  absence_reason: string | null;
  employee_name: string;
  party: string | null;
  seat: string | null;
  role: string | null;
}

interface TrainingRow {
  id: string;
  training_date: string;
  topic: string;
  trainer: string | null;
  modality: string;
  duration_hours: number;
  participant_count: number;
  evidence_path: string | null;
  evidence_file_name: string | null;
  notes: string | null;
  created_at: Date;
}

interface InspectionRow {
  id: string;
  inspection_date: string;
  scope: string;
  inspector_name: string | null;
  findings: string;
  risks_identified: string | null;
  recommendations: string | null;
  follow_up_date: string | null;
  status: string;
  evidence_path: string | null;
  evidence_file_name: string | null;
  created_at: Date;
}

interface CandidateResult {
  candidate_id: string;
  employee_id: string;
  employee_name: string;
  votes: number;
}

interface ElectionResults {
  closed_at?: string;
  voter_roll_count?: number;
  votes_cast?: number;
  turnout_pct?: number;
  integrity_hash?: string;
  principals?: CandidateResult[];
  alternates?: CandidateResult[];
  all?: CandidateResult[];
}

async function ctx(client: PoolClient, actor: CommitteeActor): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function hasPermission(
  client: PoolClient,
  permission: string,
): Promise<boolean> {
  const result = await client.query<{ allowed: boolean }>(
    'SELECT app.has_permission($1) AS allowed',
    [permission],
  );
  return Boolean(result.rows[0]?.allowed);
}

async function resolveEmployeeId(
  client: PoolClient,
  actor: CommitteeActor,
): Promise<string | null> {
  if (actor.employeeId) return actor.employeeId;
  const result = await client.query<{ id: string | null }>(
    'SELECT app.current_employee_id() AS id',
  );
  return result.rows[0]?.id ?? null;
}

async function activeWorkerCount(
  client: PoolClient,
  tenantId: string,
): Promise<number> {
  const result = await client.query<{ count: number }>(
    'SELECT app.active_employee_count($1)::int AS count',
    [tenantId],
  );
  return result.rows[0]?.count ?? 0;
}

async function notifyEmployees(
  client: PoolClient,
  tenantId: string,
  kind: string,
  title: string,
  message: string,
  committeeId: string,
): Promise<void> {
  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
     SELECT $1, e.user_id, $2, $3, $4, 'committee', $5
       FROM hr.employees e
      WHERE e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND e.user_id IS NOT NULL
        AND e.employment_status NOT IN ('terminated', 'inactive')`,
    [tenantId, kind, title, message, committeeId],
  );
}

async function getCommitteeRow(
  client: PoolClient,
  tenantId: string,
  committeeId: string,
  forUpdate = false,
): Promise<CommitteeRow> {
  const result = await client.query<CommitteeRow>(
    `SELECT c.id, c.type::text, c.year, c.period_start::text, c.period_end::text,
            c.status::text, c.worker_count, c.principals_per_party,
            c.alternates_per_party, c.legal_mode, c.notes, c.created_at,
            e.id AS election_id, e.nominations_open_at, e.nominations_close_at,
            e.voting_open_at, e.voting_close_at, e.voter_roll_count,
            e.votes_cast, e.results
       FROM sst.committees c
       LEFT JOIN sst.committee_elections e ON e.committee_id = c.id
      WHERE c.id = $1
        AND c.tenant_id = $2
        AND c.deleted_at IS NULL
      ${forUpdate ? 'FOR UPDATE OF c' : ''}`,
    [committeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('committee_not_found', 'Comité no encontrado', 404);
  }
  return row;
}

function assertStatus(row: CommitteeRow, allowed: string[]): void {
  if (!allowed.includes(row.status)) {
    throw new AppError(
      'committee_invalid_status',
      `El comité está en estado ${row.status} y la acción requiere ${allowed.join(' o ')}`,
      409,
    );
  }
}

async function signCandidate(
  row: CandidateRow,
): Promise<CandidateRow & { photo_url: string | null }> {
  const photo_url = row.photo_path
    ? await createSignedUrlForPath('sst-evidence', row.photo_path, 900)
    : null;
  return { ...row, photo_url };
}

async function signAct(
  row: ActRow,
): Promise<ActRow & { file_url: string | null }> {
  const file_url = row.file_path
    ? await createSignedUrlForPath('sst-evidence', row.file_path, 900)
    : null;
  return { ...row, file_url };
}

const COMMITTEE_MEETING_CADENCE: Record<
  CommitteeType,
  {
    key: 'monthly' | 'quarterly';
    months: number;
    label: string;
    legalBasis: string;
    requirement: string;
  }
> = {
  copasst: {
    key: 'monthly',
    months: 1,
    label: 'mensual',
    legalBasis:
      'Decreto 1072 de 2015, art. 2.2.4.6.8 y Resolución 2013 de 1986',
    requirement:
      'El COPASST debe reunirse mensualmente y dejar acta de cada reunión.',
  },
  convivencia: {
    key: 'monthly',
    months: 1,
    label: 'mensual',
    legalBasis: 'Resolución 3461 de 2025, art. 9',
    requirement:
      'El Comité de Convivencia Laboral debe reunirse ordinariamente cada mes para actividades administrativas y de forma extraordinaria cuando reciba una queja, dejando acta.',
  },
};

function parseIsoDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
}

function isoDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function todayUtc(): Date {
  return parseIsoDate(isoDateOnly(new Date()));
}

function addUtcMonths(value: Date, months: number): Date {
  const firstOfMonth = new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(
      firstOfMonth.getUTCFullYear(),
      firstOfMonth.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();
  firstOfMonth.setUTCDate(Math.min(value.getUTCDate(), lastDay));
  return firstOfMonth;
}

type MeetingViewRow = MeetingRow & { attendees: MeetingAttendeeRow[] };

function buildCommitteeCompliance(
  row: CommitteeRow,
  meetings: MeetingViewRow[],
  acts: ActRow[],
  trainingsCount: number,
  inspectionsCount: number,
) {
  const cadence = COMMITTEE_MEETING_CADENCE[row.type];
  const today = todayUtc();
  const periodStart = parseIsoDate(row.period_start);
  const periodEnd = parseIsoDate(row.period_end);
  const limit = periodEnd < today ? periodEnd : today;
  const periodEnded = periodEnd < today;

  let expectedMeetings = 0;
  if (limit >= periodStart) {
    const elapsedMonths =
      (limit.getUTCFullYear() - periodStart.getUTCFullYear()) * 12 +
      (limit.getUTCMonth() - periodStart.getUTCMonth());
    expectedMeetings = Math.floor(elapsedMonths / cadence.months) + 1;
  }

  const heldMeetings = meetings
    .filter((meeting) => {
      const meetingDate = parseIsoDate(meeting.meeting_date);
      return (
        meeting.status === 'held' &&
        meetingDate >= periodStart &&
        meetingDate <= today
      );
    })
    .sort((a, b) => b.meeting_date.localeCompare(a.meeting_date));
  const meetingsWithAct = heldMeetings.filter((meeting) => meeting.act_id);
  const meetingPct =
    expectedMeetings > 0
      ? Math.min(
          100,
          Math.round((heldMeetings.length / expectedMeetings) * 100),
        )
      : 0;

  let nextMeetingDate: string | null = null;
  if (today < periodStart) {
    nextMeetingDate = row.period_start;
  } else if (!periodEnded) {
    let next = heldMeetings[0]
      ? addUtcMonths(
          parseIsoDate(heldMeetings[0].meeting_date),
          cadence.months,
        )
      : today;
    while (next < today) {
      next = addUtcMonths(next, cadence.months);
    }
    if (next > periodEnd) {
      next = periodEnd;
    }
    nextMeetingDate = isoDateOnly(next);
  }

  const hasConformationAct = acts.some(
    (act) => act.act_type === 'conformacion',
  );
  const meetingsComplete =
    expectedMeetings > 0 && heldMeetings.length >= expectedMeetings;
  const minutesComplete =
    heldMeetings.length > 0 && meetingsWithAct.length === heldMeetings.length;

  return {
    meeting_frequency: cadence.key,
    meeting_frequency_label: cadence.label,
    meeting_legal_basis: cadence.legalBasis,
    meeting_requirement: cadence.requirement,
    expected_meetings: expectedMeetings,
    held_meetings: heldMeetings.length,
    meetings_with_act: meetingsWithAct.length,
    trainings_count: trainingsCount,
    inspections_count: inspectionsCount,
    meeting_compliance_pct: meetingPct,
    last_meeting_date: heldMeetings[0]?.meeting_date ?? null,
    next_meeting_date: nextMeetingDate,
    period_ended: periodEnded,
    requirements: [
      {
        code: 'meetings',
        label: `Reunión ${cadence.label} del comité`,
        legal_basis: cadence.legalBasis,
        status: meetingsComplete
          ? 'complete'
          : heldMeetings.length > 0
            ? 'partial'
            : 'pending',
        detail: `${heldMeetings.length} de ${expectedMeetings} reunión(es) registrada(s) en el periodo.`,
      },
      {
        code: 'minutes',
        label: 'Acta de cada reunión',
        legal_basis:
          'Resolución 3461 de 2025, arts. 8 y 11',
        status: minutesComplete
          ? 'complete'
          : heldMeetings.length > 0
            ? 'partial'
            : 'pending',
        detail: `${meetingsWithAct.length} de ${heldMeetings.length} reunión(es) tienen acta generada.`,
      },
      {
        code: 'training',
        label: 'Capacitación de los integrantes',
        legal_basis: cadence.legalBasis,
        status: trainingsCount > 0 ? 'complete' : 'pending',
        detail:
          trainingsCount > 0
            ? `${trainingsCount} capacitación(es) registrada(s).`
            : 'Aún no hay capacitaciones registradas.',
      },
      {
        code: 'inspections',
        label: 'Participación en inspecciones',
        legal_basis:
          'Decreto 1072 de 2015, art. 2.2.4.6.8 y Resolución 2013 de 1986',
        status: inspectionsCount > 0 ? 'complete' : 'pending',
        detail:
          inspectionsCount > 0
            ? `${inspectionsCount} inspección(es) registrada(s).`
            : 'Aún no hay inspecciones con participación del comité.',
      },
      {
        code: 'conformation',
        label: 'Acta de conformación',
        legal_basis:
          'Resolución 2013 de 1986 (COPASST) y Resolución 3461 de 2025, arts. 3 y 5 (CCL)',
        status: hasConformationAct ? 'complete' : 'pending',
        detail: hasConformationAct
          ? 'El acta de conformación está disponible.'
          : 'Falta el acta de conformación del comité.',
      },
    ],
  };
}

async function buildCommitteeView(
  client: PoolClient,
  actor: CommitteeActor,
  row: CommitteeRow,
  isManager: boolean,
  canRead: boolean,
  employeeId: string | null,
) {
  const candidates = row.election_id
    ? await client.query<CandidateRow>(
        `SELECT c.id, c.employee_id, c.party::text, c.status::text,
                c.photo_path, c.photo_file_name, c.bio, c.motivation,
                c.votes_count, c.created_at, c.eligibility_declared,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                coalesce(pos.name, jp.name) AS position_name,
                a.name AS area_name
           FROM sst.committee_candidates c
           JOIN hr.employees e ON e.id = c.employee_id
           LEFT JOIN core.positions pos ON pos.id = e.position_id
           LEFT JOIN hr.job_profiles jp ON jp.id = e.job_profile_id
           LEFT JOIN core.areas a ON a.id = e.area_id
          WHERE c.election_id = $1
            AND c.deleted_at IS NULL
            AND (
              $2::boolean
              OR c.status = 'approved'
              OR c.employee_id = $3
            )
          ORDER BY c.votes_count DESC, c.created_at ASC`,
        [row.election_id, canRead || isManager, employeeId],
      )
    : { rows: [] as CandidateRow[] };

  const members = await client.query<MemberRow>(
    `SELECT m.id, m.employee_id, m.party::text, m.seat::text, m.role::text,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number,
            coalesce(pos.name, jp.name) AS position_name
       FROM sst.committee_members m
       JOIN hr.employees e ON e.id = m.employee_id
       LEFT JOIN core.positions pos ON pos.id = e.position_id
       LEFT JOIN hr.job_profiles jp ON jp.id = e.job_profile_id
      WHERE m.committee_id = $1
        AND m.is_active
      ORDER BY m.party, m.seat, m.role`,
    [row.id],
  );

  const acts = await client.query<ActRow>(
    `SELECT id, act_number, act_type::text, act_date::text, title, content,
            file_path, file_name, integrity_hash, created_at
       FROM sst.committee_acts
      WHERE committee_id = $1
      ORDER BY act_date DESC, created_at DESC`,
    [row.id],
  );

  const meetings = await client.query<MeetingRow>(
    `SELECT m.id, m.act_id, a.act_number, m.meeting_date::text,
            m.start_time::text, m.end_time::text, m.place,
            COALESCE(m.meeting_type, 'ordinary') AS meeting_type, m.agenda,
            m.topics, m.conclusions, m.status, m.created_at
       FROM sst.committee_meetings m
       LEFT JOIN sst.committee_acts a ON a.id = m.act_id
      WHERE m.committee_id = $1
        AND m.deleted_at IS NULL
      ORDER BY m.meeting_date DESC, m.start_time DESC NULLS LAST, m.created_at DESC`,
    [row.id],
  );

  const meetingAttendees = meetings.rows.length
    ? await client.query<MeetingAttendeeRow>(
        `SELECT ma.meeting_id, ma.employee_id, ma.attended, ma.absence_reason,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                m.party::text, m.seat::text, m.role::text
           FROM sst.committee_meeting_attendees ma
           JOIN hr.employees e ON e.id = ma.employee_id
           LEFT JOIN sst.committee_members m
             ON m.committee_id = $2
            AND m.employee_id = ma.employee_id
            AND m.is_active
          WHERE ma.meeting_id = ANY($1::uuid[])
            AND ma.tenant_id = $3
          ORDER BY e.first_name, e.last_name`,
        [
          meetings.rows.map((meeting) => meeting.id),
          row.id,
          actor.tenantId,
        ],
      )
    : { rows: [] as MeetingAttendeeRow[] };

  const trainings = await client.query<TrainingRow>(
    `SELECT id, training_date::text, topic, trainer, modality,
            duration_hours::float8, participant_count, evidence_path,
            evidence_file_name, notes, created_at
       FROM sst.committee_trainings
      WHERE committee_id = $1
        AND deleted_at IS NULL
      ORDER BY training_date DESC, created_at DESC`,
    [row.id],
  );

  const inspections = await client.query<InspectionRow>(
    `SELECT id, inspection_date::text, scope, inspector_name, findings,
            risks_identified, recommendations, follow_up_date::text, status,
            evidence_path, evidence_file_name, created_at
       FROM sst.committee_inspections
      WHERE committee_id = $1
        AND deleted_at IS NULL
      ORDER BY inspection_date DESC, created_at DESC`,
    [row.id],
  );

  const myVote = row.election_id && employeeId
    ? await client.query<{ candidate_id: string }>(
        `SELECT candidate_id
           FROM sst.committee_votes
          WHERE election_id = $1 AND voter_employee_id = $2`,
        [row.election_id, employeeId],
      )
    : { rows: [] as Array<{ candidate_id: string }> };

  const votingRows =
    isManager && row.election_id
      ? await client.query<{
          voter_employee_id: string;
          candidate_id: string;
          voted_at: Date;
          employee_name: string;
        }>(
          `SELECT v.voter_employee_id, v.candidate_id, v.voted_at,
                  trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name
             FROM sst.committee_votes v
             JOIN hr.employees e ON e.id = v.voter_employee_id
            WHERE v.election_id = $1
            ORDER BY v.voted_at ASC, v.voter_employee_id ASC`,
          [row.election_id],
        )
      : { rows: [] as Array<{
          voter_employee_id: string;
          candidate_id: string;
          voted_at: Date;
          employee_name: string;
        }> };

  const votingHash = row.election_id ? hashVotes(votingRows.rows) : null;

  const candidateViews = await Promise.all(candidates.rows.map(signCandidate));
  const actViews = await Promise.all(acts.rows.map(signAct));
  const attendeesByMeeting = new Map<string, MeetingAttendeeRow[]>();
  for (const attendee of meetingAttendees.rows) {
    const list = attendeesByMeeting.get(attendee.meeting_id) ?? [];
    list.push(attendee);
    attendeesByMeeting.set(attendee.meeting_id, list);
  }
  const meetingViews: MeetingViewRow[] = meetings.rows.map((meeting) => ({
    ...meeting,
    attendees: attendeesByMeeting.get(meeting.id) ?? [],
  }));
  const myCandidate = employeeId
    ? candidateViews.find((candidate) => candidate.employee_id === employeeId) ?? null
    : null;
  const myMembership = employeeId
    ? members.rows.find((member) => member.employee_id === employeeId) ?? null
    : null;
  const hasVoted = myVote.rows.length > 0;
  const seats = committeeSeats(
    row.type,
    row.worker_count,
    row.legal_mode === 'voluntary',
  );

  return {
    id: row.id,
    type: row.type,
    type_label: committeeTypeLabel(row.type),
    short_label: committeeShortLabel(row.type),
    year: row.year,
    period_start: row.period_start,
    period_end: row.period_end,
    status: row.status,
    worker_count: row.worker_count,
    principals_per_party: row.principals_per_party,
    alternates_per_party: row.alternates_per_party,
    legal_mode: row.legal_mode,
    legal_basis: seats.legalBasis,
    legal_notice: seats.notice,
    notes: row.notes,
    created_at: row.created_at,
    election: row.election_id
      ? {
          id: row.election_id,
          nominations_open_at: row.nominations_open_at,
          nominations_close_at: row.nominations_close_at,
          voting_open_at: row.voting_open_at,
          voting_close_at: row.voting_close_at,
          voter_roll_count: row.voter_roll_count ?? 0,
          votes_cast: row.votes_cast ?? 0,
          turnout_pct:
            row.voter_roll_count && row.voter_roll_count > 0
              ? Number(
                  (((row.votes_cast ?? 0) / row.voter_roll_count) * 100).toFixed(2),
                )
              : 0,
          results: row.results,
        }
      : null,
    candidates: candidateViews,
    members: members.rows,
    acts: actViews,
    meetings: meetingViews,
    trainings: trainings.rows,
    inspections: inspections.rows,
    compliance: buildCommitteeCompliance(
      row,
      meetingViews,
      acts.rows,
      trainings.rows.length,
      inspections.rows.length,
    ),
    voting_evidence: isManager
      ? {
          integrity_hash: votingHash,
          votes_cast: votingRows.rows.length,
          voter_roll_count: row.voter_roll_count ?? 0,
          turnout_pct:
            row.voter_roll_count && row.voter_roll_count > 0
              ? Number(
                  (
                    (votingRows.rows.length / row.voter_roll_count) *
                    100
                  ).toFixed(2),
                )
              : 0,
          participation: votingRows.rows.map((vote) => ({
            employee_id: vote.voter_employee_id,
            employee_name: vote.employee_name,
            voted_at: vote.voted_at,
          })),
        }
      : null,
    my: employeeId
      ? {
          employee_id: employeeId,
          candidate: myCandidate,
          membership: myMembership,
          has_voted: hasVoted,
          can_nominate:
            row.status === 'nominations' && !myCandidate && employeeId !== null,
          can_vote:
            row.status === 'voting' &&
            !hasVoted &&
            candidateViews.some((candidate) => candidate.status === 'approved'),
        }
      : null,
    permissions: {
      can_manage: isManager,
      can_read: canRead,
    },
  };
}

async function getCommitteeViewById(
  client: PoolClient,
  actor: CommitteeActor,
  committeeId: string,
  isManager: boolean,
  canRead: boolean,
  employeeId: string | null,
) {
  const row = await getCommitteeRow(client, actor.tenantId, committeeId);
  return buildCommitteeView(
    client,
    actor,
    row,
    isManager,
    canRead,
    employeeId,
  );
}

export async function listCommittees(
  pool: Pool,
  actor: CommitteeActor,
  input: { year?: number } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const year = input.year ?? colombiaYear();
      const isManager = await hasPermission(client, 'sst.manage');
      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      const workerCount = await activeWorkerCount(client, actor.tenantId);

      const readiness = await client.query<{
        active_workers: number;
        with_account: number;
        without_account: number;
      }>(
        `SELECT count(*)::int AS active_workers,
                count(*) FILTER (WHERE user_id IS NOT NULL)::int AS with_account,
                count(*) FILTER (WHERE user_id IS NULL)::int AS without_account
           FROM hr.employees
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND employment_status NOT IN ('terminated', 'inactive')`,
        [actor.tenantId],
      );
      const readinessRow = readiness.rows[0] ?? {
        active_workers: 0,
        with_account: 0,
        without_account: 0,
      };
      const withoutAccount = isManager
        ? await client.query<{ id: string; employee_name: string }>(
            `SELECT id,
                    trim(first_name || ' ' || coalesce(last_name, '')) AS employee_name
               FROM hr.employees
              WHERE tenant_id = $1
                AND deleted_at IS NULL
                AND user_id IS NULL
                AND employment_status NOT IN ('terminated', 'inactive')
              ORDER BY first_name, last_name
              LIMIT 100`,
            [actor.tenantId],
          )
        : { rows: [] as Array<{ id: string; employee_name: string }> };

      if (!isManager && !canRead && !employeeId) {
        throw new AppError(
          'forbidden',
          'No tienes acceso al módulo de comités',
          403,
        );
      }

      const rows = await client.query<CommitteeRow>(
        `SELECT DISTINCT ON (c.type)
                c.id, c.type::text, c.year, c.period_start::text, c.period_end::text,
                c.status::text, c.worker_count, c.principals_per_party,
                c.alternates_per_party, c.legal_mode, c.notes, c.created_at,
                e.id AS election_id, e.nominations_open_at, e.nominations_close_at,
                e.voting_open_at, e.voting_close_at, e.voter_roll_count,
                e.votes_cast, e.results
           FROM sst.committees c
           LEFT JOIN sst.committee_elections e ON e.committee_id = c.id
          WHERE c.tenant_id = $1
            AND c.deleted_at IS NULL
            AND ($3::boolean OR c.status <> 'draft')
            AND (
              c.year = $2
              OR (
                c.period_start <= make_date($2, 12, 31)
                AND c.period_end >= make_date($2, 1, 1)
              )
            )
          ORDER BY c.type, (c.year = $2) DESC, c.period_start DESC`,
        [actor.tenantId, year, isManager],
      );

      const items = [];
      for (const row of rows.rows) {
        items.push(
          await buildCommitteeView(
            client,
            actor,
            row,
            isManager,
            canRead,
            employeeId,
          ),
        );
      }

      return {
        year,
        worker_count: workerCount,
        voter_readiness: {
          active_workers: readinessRow.active_workers,
          with_account: readinessRow.with_account,
          without_account: readinessRow.without_account,
          without_account_workers: withoutAccount.rows,
        },
        seats: {
          copasst: committeeSeats('copasst', workerCount),
          convivencia: committeeSeats('convivencia', workerCount),
        },
        items,
        permissions: { can_manage: isManager, can_read: canRead },
        my_employee_id: employeeId,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCommittee(
  pool: Pool,
  actor: CommitteeActor,
  input: CreateCommitteeInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para crear comités',
          403,
        );
      }

      const workerCount = await activeWorkerCount(client, actor.tenantId);
      const seats = committeeSeats(
        input.type,
        workerCount,
        input.force_voluntary,
      );
      if (!seats.required) {
        throw new AppError(
          'committee_vigia_required',
          seats.notice,
          409,
          { seats, worker_count: workerCount },
        );
      }

      const periodStart = input.period_start ?? `${input.year}-01-01`;
      const periodEnd = input.period_end ?? `${input.year + 1}-12-31`;
      if (new Date(periodEnd) <= new Date(periodStart)) {
        throw new AppError(
          'bad_request',
          'La fecha de fin del periodo debe ser posterior a la fecha de inicio',
          400,
        );
      }

      let committeeId: string;
      try {
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO sst.committees (
             tenant_id, type, year, period_start, period_end, status,
             worker_count, principals_per_party, alternates_per_party,
             legal_mode, notes, created_by, updated_by
           ) VALUES ($1, $2::sst.committee_type, $3, $4::date, $5::date, 'draft',
                     $6, $7, $8, $9, $10, $11, $11)
           RETURNING id`,
          [
            actor.tenantId,
            input.type,
            input.year,
            periodStart,
            periodEnd,
            workerCount,
            seats.principalsPerParty,
            seats.alternatesPerParty,
            seats.mode,
            input.notes ?? null,
            actor.userId,
          ],
        );
        committeeId = inserted.rows[0]!.id;
      } catch (error) {
        const dbError = error as { code?: string };
        if (dbError.code === '23505') {
          throw new AppError(
            'conflict',
            'Ya existe un comité de este tipo para el año seleccionado',
            409,
          );
        }
        throw error;
      }

      await client.query(
        `INSERT INTO sst.committee_elections (committee_id, tenant_id)
         VALUES ($1, $2)`,
        [committeeId, actor.tenantId],
      );

      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function openNominations(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para abrir postulaciones',
          403,
        );
      }
      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
        true,
      );
      assertStatus(row, ['draft']);

      await client.query(
        `UPDATE sst.committees SET status = 'nominations', updated_by = $2
          WHERE id = $1`,
        [committeeId, actor.userId],
      );
      await client.query(
        `UPDATE sst.committee_elections
            SET nominations_open_at = now(),
                nominations_close_at = now() + interval '15 days'
          WHERE committee_id = $1`,
        [committeeId],
      );
      await notifyEmployees(
        client,
        actor.tenantId,
        'committee.nomination_open',
        `Postulación abierta: ${committeeShortLabel(row.type)}`,
        'Ya puedes postularte como representante de los trabajadores. Ingresa a Comités y elecciones.',
        committeeId,
      );

      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function addCandidate(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: CreateCandidateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      const ownEmployeeId = await resolveEmployeeId(client, actor);
      const employeeId = input.employee_id ?? ownEmployeeId;
      if (!employeeId) {
        throw new AppError(
          'bad_request',
          'Debes indicar el colaborador que se postula',
          400,
        );
      }
      if (!isManager && employeeId !== ownEmployeeId) {
        throw new AppError(
          'forbidden',
          'Solo puedes postularte a ti mismo',
          403,
        );
      }

      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
        true,
      );
      assertStatus(row, ['nominations']);
      if (!row.election_id) {
        throw new AppError(
          'committee_invalid_status',
          'El comité no tiene una elección asociada',
          409,
        );
      }

      const employee = await client.query<{ id: string }>(
        `SELECT e.id
           FROM hr.employees e
          WHERE e.id = $1
            AND e.tenant_id = $2
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')`,
        [employeeId, actor.tenantId],
      );
      if (employee.rowCount === 0) {
        throw new AppError(
          'bad_request',
          'El colaborador no está activo en la empresa',
          400,
        );
      }

      const existing = await client.query<{ id: string }>(
        `SELECT id FROM sst.committee_candidates
          WHERE election_id = $1 AND employee_id = $2`,
        [row.election_id, employeeId],
      );
      if ((existing.rowCount ?? 0) > 0) {
        throw new AppError(
          'conflict',
          'El colaborador ya está postulado para este comité',
          409,
        );
      }

      if (input.photo_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.photo_path,
          `${actor.tenantId}/committees/${committeeId}/candidates/${employeeId}/`,
        );
      }

      if (row.type === 'convivencia' && !input.eligibility_declared) {
        throw new AppError(
          'bad_request',
          'El candidato debe declarar que no tiene una queja de acoso laboral vigente ni fue víctima en el último año.',
          400,
        );
      }

      await client.query(
        `INSERT INTO sst.committee_candidates (
           election_id, committee_id, tenant_id, employee_id, party, status,
           photo_path, photo_file_name, bio, motivation, nominated_by,
           eligibility_declared
         ) VALUES ($1, $2, $3, $4, 'worker', 'nominated', $5, $6, $7, $8, $9, $10)`,
        [
          row.election_id,
          committeeId,
          actor.tenantId,
          employeeId,
          input.photo_path ?? null,
          input.photo_file_name ?? null,
          input.bio ?? null,
          input.motivation ?? null,
          actor.userId,
          input.eligibility_declared ?? false,
        ],
      );

      const canRead = await hasPermission(client, 'sst.read');
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        ownEmployeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCandidateStatus(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  candidateId: string,
  status: 'approved' | 'rejected',
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para aprobar candidatos',
          403,
        );
      }
      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
      );
      assertStatus(row, ['nominations']);

      const candidate = await client.query<{ id: string }>(
        `SELECT id FROM sst.committee_candidates
          WHERE id = $1
            AND committee_id = $2
            AND tenant_id = $3
            AND deleted_at IS NULL`,
        [candidateId, committeeId, actor.tenantId],
      );
      if (candidate.rowCount === 0) {
        throw new AppError('not_found', 'Candidato no encontrado', 404);
      }

      await client.query(
        `UPDATE sst.committee_candidates
            SET status = $2::sst.committee_candidate_status,
                approved_by = $3,
                approved_at = now()
          WHERE id = $1`,
        [candidateId, status, actor.userId],
      );

      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function openVoting(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para abrir la votación',
          403,
        );
      }
      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
        true,
      );
      assertStatus(row, ['nominations']);
      if (!row.election_id) {
        throw new AppError(
          'committee_invalid_status',
          'El comité no tiene una elección asociada',
          409,
        );
      }

      const approved = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM sst.committee_candidates
          WHERE election_id = $1
            AND party = 'worker'
            AND status = 'approved'
            AND deleted_at IS NULL`,
        [row.election_id],
      );
      const approvedCount = approved.rows[0]?.count ?? 0;
      const required = row.principals_per_party + row.alternates_per_party;
      if (approvedCount < required) {
        throw new AppError(
          'committee_not_enough_candidates',
          `Necesitas al menos ${required} candidatos aprobados para abrir la votación. Hay ${approvedCount}.`,
          409,
          { required, approved: approvedCount },
        );
      }

      const voterCount = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM hr.employees
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND user_id IS NOT NULL
            AND employment_status NOT IN ('terminated', 'inactive')`,
        [actor.tenantId],
      );
      if ((voterCount.rows[0]?.count ?? 0) === 0) {
        throw new AppError(
          'committee_no_voters',
          'No hay trabajadores activos con cuenta de usuario. Crea o activa las cuentas antes de abrir la votación.',
          409,
        );
      }

      const workerCount = await activeWorkerCount(client, actor.tenantId);
      await client.query(
        `UPDATE sst.committees SET status = 'voting', updated_by = $2
          WHERE id = $1`,
        [committeeId, actor.userId],
      );
      await client.query(
        `UPDATE sst.committee_elections
            SET voting_open_at = now(),
                voter_roll_count = $2
          WHERE committee_id = $1`,
        [committeeId, workerCount],
      );
      await notifyEmployees(
        client,
        actor.tenantId,
        'committee.vote_open',
        `Votación abierta: ${committeeShortLabel(row.type)}`,
        'Es hora de elegir a tus representantes. Ingresa a Comités y elecciones para votar.',
        committeeId,
      );

      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function castVote(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  candidateId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employeeId = await resolveEmployeeId(client, actor);
      if (!employeeId) {
        throw new AppError(
          'forbidden',
          'Tu usuario no está vinculado a un colaborador de la empresa',
          403,
        );
      }

      const voter = await client.query<{ id: string }>(
        `SELECT id
           FROM hr.employees
          WHERE id = $1
            AND tenant_id = $2
            AND deleted_at IS NULL
            AND employment_status NOT IN ('terminated', 'inactive')`,
        [employeeId, actor.tenantId],
      );
      if (voter.rowCount === 0) {
        throw new AppError(
          'forbidden',
          'Tu colaborador no está activo para participar en la votación',
          403,
        );
      }

      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
      );
      assertStatus(row, ['voting']);
      if (!row.election_id) {
        throw new AppError(
          'committee_invalid_status',
          'El comité no tiene una elección asociada',
          409,
        );
      }

      const candidate = await client.query<{
        id: string;
        status: string;
        party: string;
      }>(
        `SELECT id, status::text, party::text
           FROM sst.committee_candidates
          WHERE id = $1
            AND election_id = $2
            AND tenant_id = $3
            AND deleted_at IS NULL`,
        [candidateId, row.election_id, actor.tenantId],
      );
      const candidateRow = candidate.rows[0];
      if (!candidateRow) {
        throw new AppError('not_found', 'Candidato no encontrado', 404);
      }
      if (candidateRow.status !== 'approved' || candidateRow.party !== 'worker') {
        throw new AppError(
          'bad_request',
          'El candidato no está aprobado para la votación',
          400,
        );
      }

      try {
        await client.query(
          `INSERT INTO sst.committee_votes (
             election_id, committee_id, tenant_id, voter_employee_id, candidate_id
           ) VALUES ($1, $2, $3, $4, $5)`,
          [
            row.election_id,
            committeeId,
            actor.tenantId,
            employeeId,
            candidateId,
          ],
        );
      } catch (error) {
        const dbError = error as { code?: string };
        if (dbError.code === '23505') {
          throw new AppError(
            'committee_vote_already_cast',
            'Ya registraste tu voto para este comité',
            409,
          );
        }
        throw error;
      }

      await client.query(
        `UPDATE sst.committee_elections e
            SET votes_cast = (
              SELECT count(*)::int
                FROM sst.committee_votes v
               WHERE v.election_id = e.id
            )
          WHERE e.id = $1`,
        [row.election_id],
      );

      return { ok: true, candidate_id: candidateId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function closeVoting(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cerrar la votación',
          403,
        );
      }
      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
        true,
      );
      assertStatus(row, ['voting']);
      if (!row.election_id) {
        throw new AppError(
          'committee_invalid_status',
          'El comité no tiene una elección asociada',
          409,
        );
      }

      const candidates = await client.query<{
        id: string;
        employee_id: string;
        employee_name: string;
        votes: number;
        created_at: Date;
      }>(
        `SELECT c.id, c.employee_id, c.created_at,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                count(v.id)::int AS votes
           FROM sst.committee_candidates c
           JOIN hr.employees e ON e.id = c.employee_id
           LEFT JOIN sst.committee_votes v ON v.candidate_id = c.id
          WHERE c.election_id = $1
            AND c.status = 'approved'
            AND c.party = 'worker'
            AND c.deleted_at IS NULL
          GROUP BY c.id, c.employee_id, c.created_at, e.first_name, e.last_name
          ORDER BY count(v.id) DESC, c.created_at ASC`,
        [row.election_id],
      );

      const all: CandidateResult[] = candidates.rows.map((candidate) => ({
        candidate_id: candidate.id,
        employee_id: candidate.employee_id,
        employee_name: candidate.employee_name,
        votes: candidate.votes,
      }));
      const principals = all.slice(0, row.principals_per_party);
      const alternates = all.slice(
        row.principals_per_party,
        row.principals_per_party + row.alternates_per_party,
      );

      const votes = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM sst.committee_votes
          WHERE election_id = $1`,
        [row.election_id],
      );
      const votesCast = votes.rows[0]?.count ?? 0;
      const turnoutPct =
        row.voter_roll_count && row.voter_roll_count > 0
          ? Number(((votesCast / row.voter_roll_count) * 100).toFixed(2))
          : 0;

      const voteDetails = await client.query<{
        voter_employee_id: string;
        candidate_id: string;
        voted_at: Date;
      }>(
        `SELECT voter_employee_id, candidate_id, voted_at
           FROM sst.committee_votes
          WHERE election_id = $1
          ORDER BY voter_employee_id, voted_at`,
        [row.election_id],
      );
      const integrityHash = hashVotes(voteDetails.rows);

      const results: ElectionResults = {
        closed_at: new Date().toISOString(),
        voter_roll_count: row.voter_roll_count ?? 0,
        votes_cast: votesCast,
        turnout_pct: turnoutPct,
        integrity_hash: integrityHash,
        principals,
        alternates,
        all,
      };

      await client.query(
        `UPDATE sst.committee_candidates c
            SET votes_count = v.votes
           FROM (
             SELECT candidate_id, count(*)::int AS votes
               FROM sst.committee_votes
              WHERE election_id = $1
              GROUP BY candidate_id
           ) v
          WHERE c.id = v.candidate_id`,
        [row.election_id],
      );
      await client.query(
        `UPDATE sst.committee_elections
            SET results = $2::jsonb,
                voting_close_at = now(),
                votes_cast = $3
          WHERE committee_id = $1`,
        [committeeId, JSON.stringify(results), votesCast],
      );
      await client.query(
        `UPDATE sst.committees SET status = 'closed', updated_by = $2
          WHERE id = $1`,
        [committeeId, actor.userId],
      );

      const actNumber = `ACTA-${row.type.toUpperCase()}-${row.year}-VOTACION`;
      const actDate = new Date().toISOString().slice(0, 10);
      const resultLines = all.length
        ? all
            .map(
              (candidate) =>
                `- ${candidate.employee_name}: ${candidate.votes} voto(s)`,
            )
            .join('\n')
        : '- Sin votos registrados.';
      const actContent = [
        'ACTA DE ESCRUTINIO',
        committeeTypeLabel(row.type).toUpperCase(),
        '',
        `Acta No. ${actNumber}`,
        `Fecha: ${actDate}`,
        `Periodo: ${row.period_start} a ${row.period_end}`,
        `Trabajadores activos: ${row.voter_roll_count ?? 0}`,
        `Votos emitidos: ${votesCast}`,
        `Participación: ${turnoutPct}%`,
        '',
        'RESULTADOS',
        resultLines,
        '',
        `Huella SHA-256 del registro de votos: ${integrityHash}`,
        '',
        'La huella anterior permite verificar que el registro de votos no fue alterado después del escrutinio.',
        '',
        'FIRMAS',
        '',
        '_______________________________',
        'Responsable de la elección',
        '',
        '_______________________________',
        'Testigo',
      ].join('\n');

      await client.query(
        `INSERT INTO sst.committee_acts (
           committee_id, tenant_id, act_number, act_type, act_date, title,
           content, integrity_hash, created_by
         ) VALUES ($1, $2, $3, 'votacion', $4::date, $5, $6, $7, $8)
         ON CONFLICT (committee_id, act_number) DO UPDATE SET
           content = EXCLUDED.content,
           integrity_hash = EXCLUDED.integrity_hash`,
        [
          committeeId,
          actor.tenantId,
          actNumber,
          actDate,
          `Acta de escrutinio - ${committeeShortLabel(row.type)} ${row.year}`,
          actContent,
          integrityHash,
          actor.userId,
        ],
      );

      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function buildActContent(
  client: PoolClient,
  row: CommitteeRow,
  results: ElectionResults,
  employerMembers: Array<{
    employee_id: string;
    employee_name: string;
    seat: string;
  }>,
  presidentName: string,
  secretaryName: string,
  actNumber: string,
  actDate: string,
  notes: string | null,
): Promise<string> {
  const company = await client.query<{
    display_name: string;
    legal_name: string;
  }>(
    `SELECT t.display_name, t.legal_name
       FROM core.tenants t
       JOIN sst.committees c ON c.tenant_id = t.id
      WHERE c.id = $1`,
    [row.id],
  );
  const companyName =
    company.rows[0]?.display_name ??
    company.rows[0]?.legal_name ??
    'la empresa';
  const seats = committeeSeats(
    row.type,
    row.worker_count,
    row.legal_mode === 'voluntary',
  );
  const lines: string[] = [];
  lines.push('ACTA DE CONFORMACIÓN');
  lines.push(committeeTypeLabel(row.type).toUpperCase());
  lines.push('');
  lines.push(`Acta No. ${actNumber}`);
  lines.push(`Empresa: ${companyName}`);
  lines.push(`Fecha: ${actDate}`);
  lines.push(`Periodo: ${row.period_start} a ${row.period_end}`);
  lines.push(`Número de trabajadores: ${row.worker_count}`);
  lines.push('');
  lines.push(
    `En cumplimiento de la ${seats.legalBasis.replace(/\.$/, '')}, se conforma el ${committeeTypeLabel(row.type)} con representantes del empleador y de los trabajadores.`,
  );
  lines.push(
    `Composición: ${row.principals_per_party} representante(s) principal(es) y ${row.alternates_per_party} suplente(s) por cada parte.`,
  );
  lines.push('');
  lines.push('REPRESENTANTES DE LOS TRABAJADORES');
  for (const candidate of results.principals ?? []) {
    lines.push(
      `- Principal: ${candidate.employee_name} (${candidate.votes} voto(s)).`,
    );
  }
  for (const candidate of results.alternates ?? []) {
    lines.push(
      `- Suplente: ${candidate.employee_name} (${candidate.votes} voto(s)).`,
    );
  }
  lines.push('');
  lines.push('REPRESENTANTES DEL EMPLEADOR');
  for (const member of employerMembers.filter(
    (item) => item.seat === 'principal',
  )) {
    lines.push(`- Principal: ${member.employee_name}.`);
  }
  for (const member of employerMembers.filter(
    (item) => item.seat === 'alternate',
  )) {
    lines.push(`- Suplente: ${member.employee_name}.`);
  }
  lines.push('');
  lines.push(`Presidente: ${presidentName}.`);
  lines.push(`Secretario: ${secretaryName}.`);
  lines.push('');
  lines.push(
    'Los integrantes electos y designados aceptan el cargo y manifiestan conocer sus responsabilidades legales.',
  );
  if (notes) {
    lines.push('');
    lines.push(`Observaciones: ${notes}`);
  }
  lines.push('');
  lines.push('FIRMAS');
  lines.push('');
  lines.push('_______________________________');
  lines.push(`${presidentName} - Presidente`);
  lines.push('');
  lines.push('_______________________________');
  lines.push(`${secretaryName} - Secretario`);
  lines.push('');
  lines.push('_______________________________');
  lines.push('Representante legal del empleador');
  return lines.join('\n');
}

export async function conformCommittee(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: ConformCommitteeInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para conformar el comité',
          403,
        );
      }
      const row = await getCommitteeRow(
        client,
        actor.tenantId,
        committeeId,
        true,
      );
      assertStatus(row, ['closed']);
      if (!row.election_id || !row.results) {
        throw new AppError(
          'committee_not_enough_candidates',
          'Primero debes cerrar la votación y obtener los resultados',
          409,
        );
      }

      const results = row.results as ElectionResults;
      const workerPrincipals = results.principals ?? [];
      const workerAlternates = results.alternates ?? [];
      if (
        workerPrincipals.length !== row.principals_per_party ||
        workerAlternates.length !== row.alternates_per_party
      ) {
        throw new AppError(
          'committee_not_enough_candidates',
          'No se eligieron todos los representantes de los trabajadores requeridos. Agrega más candidatos y repite la votación.',
          409,
        );
      }

      const employerPrincipals = input.employer_members.filter(
        (member) => member.seat === 'principal',
      );
      const employerAlternates = input.employer_members.filter(
        (member) => member.seat === 'alternate',
      );
      if (
        employerPrincipals.length !== row.principals_per_party ||
        employerAlternates.length !== row.alternates_per_party
      ) {
        throw new AppError(
          'committee_invalid_conformation',
          `Debes designar ${row.principals_per_party} representante(s) principal(es) y ${row.alternates_per_party} suplente(s) del empleador.`,
          400,
        );
      }

      const employerIds = input.employer_members.map(
        (member) => member.employee_id,
      );
      if (new Set(employerIds).size !== employerIds.length) {
        throw new AppError(
          'committee_invalid_conformation',
          'No puedes designar a la misma persona dos veces',
          400,
        );
      }

      const workerIds = new Set(
        [...workerPrincipals, ...workerAlternates].map(
          (candidate) => candidate.employee_id,
        ),
      );
      if (employerIds.some((employeeId) => workerIds.has(employeeId))) {
        throw new AppError(
          'committee_invalid_conformation',
          'Un representante del empleador no puede ser también representante de los trabajadores',
          400,
        );
      }

      const employerEmployees = await client.query<{
        id: string;
        employee_name: string;
      }>(
        `SELECT e.id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name
           FROM hr.employees e
          WHERE e.tenant_id = $1
            AND e.id = ANY($2::uuid[])
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')`,
        [actor.tenantId, employerIds],
      );
      if (employerEmployees.rowCount !== employerIds.length) {
        throw new AppError(
          'committee_invalid_conformation',
          'Uno de los representantes del empleador no está activo en la empresa',
          400,
        );
      }
      const employerById = new Map(
        employerEmployees.rows.map((employee) => [employee.id, employee]),
      );

      const allMembers: Array<{
        employee_id: string;
        employee_name: string;
        party: 'employer' | 'worker';
        seat: 'principal' | 'alternate';
      }> = [
        ...workerPrincipals.map((candidate) => ({
          employee_id: candidate.employee_id,
          employee_name: candidate.employee_name,
          party: 'worker' as const,
          seat: 'principal' as const,
        })),
        ...workerAlternates.map((candidate) => ({
          employee_id: candidate.employee_id,
          employee_name: candidate.employee_name,
          party: 'worker' as const,
          seat: 'alternate' as const,
        })),
        ...employerPrincipals.map((member) => ({
          employee_id: member.employee_id,
          employee_name: employerById.get(member.employee_id)!.employee_name,
          party: 'employer' as const,
          seat: 'principal' as const,
        })),
        ...employerAlternates.map((member) => ({
          employee_id: member.employee_id,
          employee_name: employerById.get(member.employee_id)!.employee_name,
          party: 'employer' as const,
          seat: 'alternate' as const,
        })),
      ];

      if (
        input.president_employee_id === input.secretary_employee_id
      ) {
        throw new AppError(
          'committee_invalid_conformation',
          'El presidente y el secretario deben ser personas diferentes',
          400,
        );
      }
      const president = allMembers.find(
        (member) => member.employee_id === input.president_employee_id,
      );
      const secretary = allMembers.find(
        (member) => member.employee_id === input.secretary_employee_id,
      );
      if (!president || !secretary) {
        throw new AppError(
          'committee_invalid_conformation',
          'El presidente y el secretario deben ser integrantes del comité',
          400,
        );
      }
      if (row.type === 'copasst' && president.party !== 'employer') {
        throw new AppError(
          'committee_invalid_conformation',
          'En el COPASST el presidente debe ser un representante del empleador',
          400,
        );
      }

      await client.query(
        `DELETE FROM sst.committee_members WHERE committee_id = $1`,
        [committeeId],
      );
      for (const member of allMembers) {
        const role =
          member.employee_id === input.president_employee_id
            ? 'president'
            : member.employee_id === input.secretary_employee_id
              ? 'secretary'
              : member.seat === 'alternate'
                ? 'alternate'
                : 'member';
        await client.query(
          `INSERT INTO sst.committee_members (
             committee_id, tenant_id, employee_id, party, seat, role
           ) VALUES ($1, $2, $3, $4::sst.committee_party, $5::sst.committee_seat, $6::sst.committee_role)`,
          [
            committeeId,
            actor.tenantId,
            member.employee_id,
            member.party,
            member.seat,
            role,
          ],
        );
      }

      const count = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM sst.committee_acts
          WHERE committee_id = $1`,
        [committeeId],
      );
      const actNumber = `ACTA-${row.type.toUpperCase()}-${row.year}-${String(
        (count.rows[0]?.count ?? 0) + 1,
      ).padStart(3, '0')}`;
      const actDate = input.act_date ?? new Date().toISOString().slice(0, 10);
      const content = await buildActContent(
        client,
        row,
        results,
        employerPrincipals
          .map((member) => ({
            employee_id: member.employee_id,
            employee_name: employerById.get(member.employee_id)!.employee_name,
            seat: 'principal',
          }))
          .concat(
            employerAlternates.map((member) => ({
              employee_id: member.employee_id,
              employee_name: employerById.get(member.employee_id)!.employee_name,
              seat: 'alternate',
            })),
          ),
        president.employee_name,
        secretary.employee_name,
        actNumber,
        actDate,
        input.notes ?? null,
      );

      await client.query(
        `INSERT INTO sst.committee_acts (
           committee_id, tenant_id, act_number, act_type, act_date, title,
           content, created_by
         ) VALUES ($1, $2, $3, 'conformacion', $4::date, $5, $6, $7)`,
        [
          committeeId,
          actor.tenantId,
          actNumber,
          actDate,
          `Acta de conformación - ${committeeShortLabel(row.type)} ${row.year}`,
          content,
          actor.userId,
        ],
      );
      await client.query(
        `UPDATE sst.committees SET status = 'conformed', updated_by = $2
          WHERE id = $1`,
        [committeeId, actor.userId],
      );
      await notifyEmployees(
        client,
        actor.tenantId,
        'committee.conformed',
        `${committeeShortLabel(row.type)} conformado`,
        'El comité quedó conformado. Consulta el acta y los integrantes en Comités y elecciones.',
        committeeId,
      );

      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function resolveMeetingAttendees(
  client: PoolClient,
  tenantId: string,
  employeeIds: string[],
): Promise<string[]> {
  const unique = [...new Set(employeeIds)];
  if (unique.length === 0) return [];
  const employees = await client.query<{ id: string }>(
    `SELECT id
       FROM hr.employees
      WHERE tenant_id = $1
        AND id = ANY($2::uuid[])
        AND deleted_at IS NULL`,
    [tenantId, unique],
  );
  if (employees.rowCount !== unique.length) {
    throw new AppError(
      'bad_request',
      'Uno o más asistentes no pertenecen a la empresa.',
      400,
    );
  }
  return unique;
}

async function loadMeetingAttendees(
  client: PoolClient,
  meetingId: string,
  tenantId: string,
): Promise<MeetingAttendeeRow[]> {
  const result = await client.query<MeetingAttendeeRow>(
    `SELECT ma.meeting_id, ma.employee_id, ma.attended, ma.absence_reason,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            m.party::text, m.seat::text, m.role::text
       FROM sst.committee_meeting_attendees ma
       JOIN hr.employees e ON e.id = ma.employee_id
       LEFT JOIN sst.committee_members m
         ON m.committee_id = (
              SELECT committee_id
                FROM sst.committee_meetings
               WHERE id = ma.meeting_id
            )
        AND m.employee_id = ma.employee_id
        AND m.is_active
      WHERE ma.meeting_id = $1
        AND ma.tenant_id = $2
      ORDER BY e.first_name, e.last_name`,
    [meetingId, tenantId],
  );
  return result.rows;
}

async function writeMeetingAct(
  client: PoolClient,
  actor: CommitteeActor,
  row: CommitteeRow,
  meeting: {
    id: string;
    meeting_date: string;
    start_time: string | null;
    end_time: string | null;
    place: string | null;
    agenda: string;
    topics: string | null;
    conclusions: string | null;
  },
  attendees: MeetingAttendeeRow[],
  actId: string | null,
): Promise<string> {
  const company = await client.query<{
    display_name: string;
    legal_name: string;
  }>(
    `SELECT t.display_name, t.legal_name
       FROM core.tenants t
      WHERE t.id = $1`,
    [actor.tenantId],
  );
  const companyName =
    company.rows[0]?.display_name ??
    company.rows[0]?.legal_name ??
    'la empresa';

  const signatures = await client.query<{
    employee_name: string;
    role: string;
  }>(
    `SELECT trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            m.role::text
       FROM sst.committee_members m
       JOIN hr.employees e ON e.id = m.employee_id
      WHERE m.committee_id = $1
        AND m.is_active
        AND m.role IN ('president', 'secretary')`,
    [row.id],
  );
  const president =
    signatures.rows.find((item) => item.role === 'president')?.employee_name ??
    'Presidente del comité';
  const secretary =
    signatures.rows.find((item) => item.role === 'secretary')?.employee_name ??
    'Secretario del comité';

  let actNumber: string | null = null;
  if (actId) {
    const current = await client.query<{ act_number: string }>(
      `SELECT act_number
         FROM sst.committee_acts
        WHERE id = $1 AND committee_id = $2 AND tenant_id = $3`,
      [actId, row.id, actor.tenantId],
    );
    actNumber = current.rows[0]?.act_number ?? null;
  }
  if (!actNumber) {
    const count = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count
         FROM sst.committee_acts
        WHERE committee_id = $1 AND act_type = 'reunion'`,
      [row.id],
    );
    actNumber = `ACTA-${row.type.toUpperCase()}-${row.year}-REUNION-${String(
      (count.rows[0]?.count ?? 0) + 1,
    ).padStart(2, '0')}`;
  }

  const attendanceLines =
    attendees.length > 0
      ? attendees
          .map((attendee) => {
            const role = [
              attendee.role,
              attendee.party === 'employer'
                ? 'Empleador'
                : attendee.party === 'worker'
                  ? 'Trabajadores'
                  : null,
            ]
              .filter(Boolean)
              .join(' - ');
            const state = attendee.attended
              ? 'Asistió'
              : `No asistió${attendee.absence_reason ? ` - ${attendee.absence_reason}` : ''}`;
            return `- ${attendee.employee_name}${role ? ` (${role})` : ''}: ${state}.`;
          })
          .join('\n')
      : '- Sin asistentes registrados.';

  const content = [
    'ACTA DE REUNIÓN',
    committeeTypeLabel(row.type).toUpperCase(),
    '',
    `Acta No. ${actNumber}`,
    `Empresa: ${companyName}`,
    `Tipo de reunión: ${(meeting as MeetingRow).meeting_type === 'extraordinary' ? 'Extraordinaria' : 'Ordinaria'}`,
    `Fecha: ${meeting.meeting_date}`,
    `Hora: ${meeting.start_time ?? 'No registrada'} - ${meeting.end_time ?? 'No registrada'}`,
    `Lugar: ${meeting.place ?? 'No registrado'}`,
    `Periodo: ${row.period_start} a ${row.period_end}`,
    '',
    'ASISTENTES',
    attendanceLines,
    '',
    'ORDEN DEL DÍA',
    meeting.agenda,
    '',
    'TEMAS TRATADOS',
    meeting.topics ?? 'Sin temas adicionales registrados.',
    '',
    'CONCLUSIONES Y COMPROMISOS',
    meeting.conclusions ?? 'Sin conclusiones registradas.',
    '',
    `Constancia: esta reunión corresponde a la periodicidad ${COMMITTEE_MEETING_CADENCE[row.type].label} del comité.`,
    '',
    'FIRMAS',
    '',
    '_______________________________',
    `${president} - Presidente`,
    '',
    '_______________________________',
    `${secretary} - Secretario`,
  ].join('\n');

  const title = `Acta de reunión - ${committeeShortLabel(row.type)} ${row.year}`;
  if (actId) {
    await client.query(
      `UPDATE sst.committee_acts
          SET act_date = $2::date,
              title = $3,
              content = $4,
              updated_at = now()
        WHERE id = $1`,
      [actId, meeting.meeting_date, title, content],
    );
    return actId;
  }
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO sst.committee_acts (
       committee_id, tenant_id, act_number, act_type, act_date, title,
       content, created_by
     ) VALUES ($1, $2, $3, 'reunion', $4::date, $5, $6, $7)
     RETURNING id`,
    [
      row.id,
      actor.tenantId,
      actNumber,
      meeting.meeting_date,
      title,
      content,
      actor.userId,
    ],
  );
  return inserted.rows[0]!.id;
}

export async function createCommitteeMeeting(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: CreateCommitteeMeetingInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para registrar reuniones del comité',
          403,
        );
      }
      const row = await getCommitteeRow(client, actor.tenantId, committeeId);
      assertStatus(row, ['conformed']);
      const attendeeIds = await resolveMeetingAttendees(
        client,
        actor.tenantId,
        input.attendee_employee_ids,
      );

      const created = await client.query<MeetingRow>(
        `INSERT INTO sst.committee_meetings (
           committee_id, tenant_id, meeting_date, start_time, end_time,
           place, meeting_type, agenda, topics, conclusions, status,
           created_by, updated_by
         ) VALUES ($1, $2, $3::date, $4::time, $5::time, $6, $7, $8, $9, $10, $11, $12, $12)
         RETURNING id, act_id, NULL::text AS act_number, meeting_date::text,
                   start_time::text, end_time::text, place, meeting_type,
                   agenda, topics, conclusions, status, created_at`,
        [
          row.id,
          actor.tenantId,
          input.meeting_date,
          input.start_time ?? null,
          input.end_time ?? null,
          input.place ?? null,
          input.meeting_type ?? 'ordinary',
          input.agenda,
          input.topics ?? null,
          input.conclusions ?? null,
          input.status,
          actor.userId,
        ],
      );
      const meeting = created.rows[0]!;

      for (const employeeId of attendeeIds) {
        await client.query(
          `INSERT INTO sst.committee_meeting_attendees
             (meeting_id, tenant_id, employee_id, attended)
           VALUES ($1, $2, $3, true)
           ON CONFLICT (meeting_id, employee_id) DO NOTHING`,
          [meeting.id, actor.tenantId, employeeId],
        );
      }

      if (input.status === 'held') {
        const attendees = await loadMeetingAttendees(
          client,
          meeting.id,
          actor.tenantId,
        );
        const actId = await writeMeetingAct(
          client,
          actor,
          row,
          meeting,
          attendees,
          null,
        );
        await client.query(
          `UPDATE sst.committee_meetings SET act_id = $2 WHERE id = $1`,
          [meeting.id, actId],
        );
      }

      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        await hasPermission(client, 'sst.read'),
        await resolveEmployeeId(client, actor),
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCommitteeMeeting(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  meetingId: string,
  input: UpdateCommitteeMeetingInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para actualizar reuniones del comité',
          403,
        );
      }
      const row = await getCommitteeRow(client, actor.tenantId, committeeId);
      assertStatus(row, ['conformed']);
      const existing = await client.query<MeetingRow>(
        `SELECT id, act_id, NULL::text AS act_number, meeting_date::text,
                start_time::text, end_time::text, place,
                COALESCE(meeting_type, 'ordinary') AS meeting_type, agenda,
                topics, conclusions, status, created_at
           FROM sst.committee_meetings
          WHERE id = $1
            AND committee_id = $2
            AND tenant_id = $3
            AND deleted_at IS NULL`,
        [meetingId, committeeId, actor.tenantId],
      );
      const meeting = existing.rows[0];
      if (!meeting) {
        throw new AppError('not_found', 'La reunión no existe', 404);
      }

      const next = {
        meeting_date: input.meeting_date ?? meeting.meeting_date,
        start_time:
          input.start_time === undefined ? meeting.start_time : input.start_time,
        end_time:
          input.end_time === undefined ? meeting.end_time : input.end_time,
        place: input.place === undefined ? meeting.place : input.place,
        meeting_type:
          input.meeting_type ?? meeting.meeting_type ?? 'ordinary',
        agenda: input.agenda ?? meeting.agenda,
        topics: input.topics === undefined ? meeting.topics : input.topics,
        conclusions:
          input.conclusions === undefined
            ? meeting.conclusions
            : input.conclusions,
        status: input.status ?? meeting.status,
      };

      await client.query(
        `UPDATE sst.committee_meetings
            SET meeting_date = $2::date,
                start_time = $3::time,
                end_time = $4::time,
                place = $5,
                meeting_type = $6,
                agenda = $7,
                topics = $8,
                conclusions = $9,
                status = $10,
                updated_by = $11,
                updated_at = now()
          WHERE id = $1`,
        [
          meeting.id,
          next.meeting_date,
          next.start_time,
          next.end_time,
          next.place,
          next.meeting_type,
          next.agenda,
          next.topics,
          next.conclusions,
          next.status,
          actor.userId,
        ],
      );

      if (input.attendee_employee_ids) {
        const attendeeIds = await resolveMeetingAttendees(
          client,
          actor.tenantId,
          input.attendee_employee_ids,
        );
        await client.query(
          `DELETE FROM sst.committee_meeting_attendees WHERE meeting_id = $1`,
          [meeting.id],
        );
        for (const employeeId of attendeeIds) {
          await client.query(
            `INSERT INTO sst.committee_meeting_attendees
               (meeting_id, tenant_id, employee_id, attended)
             VALUES ($1, $2, $3, true)`,
            [meeting.id, actor.tenantId, employeeId],
          );
        }
      }

      let actId = meeting.act_id;
      if (next.status === 'held') {
        const attendees = await loadMeetingAttendees(
          client,
          meeting.id,
          actor.tenantId,
        );
        actId = await writeMeetingAct(
          client,
          actor,
          row,
          { ...meeting, ...next },
          attendees,
          actId,
        );
        if (actId !== meeting.act_id) {
          await client.query(
            `UPDATE sst.committee_meetings SET act_id = $2 WHERE id = $1`,
            [meeting.id, actId],
          );
        }
      }

      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        await hasPermission(client, 'sst.read'),
        await resolveEmployeeId(client, actor),
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCommitteeTraining(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: CreateCommitteeTrainingInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para registrar capacitaciones del comité',
          403,
        );
      }
      const row = await getCommitteeRow(client, actor.tenantId, committeeId);
      assertStatus(row, ['conformed']);
      if (input.evidence_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.evidence_path,
          `${actor.tenantId}/committees/${committeeId}/trainings/`,
        );
      }
      await client.query(
        `INSERT INTO sst.committee_trainings (
           committee_id, tenant_id, training_date, topic, trainer, modality,
           duration_hours, participant_count, evidence_path,
           evidence_file_name, notes, created_by, updated_by
         ) VALUES ($1, $2, $3::date, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)`,
        [
          committeeId,
          actor.tenantId,
          input.training_date,
          input.topic,
          input.trainer ?? null,
          input.modality,
          input.duration_hours,
          input.participant_count,
          input.evidence_path ?? null,
          input.evidence_file_name ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        await hasPermission(client, 'sst.read'),
        await resolveEmployeeId(client, actor),
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCommitteeInspection(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: CreateCommitteeInspectionInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para registrar inspecciones del comité',
          403,
        );
      }
      const row = await getCommitteeRow(client, actor.tenantId, committeeId);
      assertStatus(row, ['conformed']);
      if (input.evidence_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.evidence_path,
          `${actor.tenantId}/committees/${committeeId}/inspections/`,
        );
      }
      await client.query(
        `INSERT INTO sst.committee_inspections (
           committee_id, tenant_id, inspection_date, scope, inspector_name,
           findings, risks_identified, recommendations, follow_up_date,
           status, evidence_path, evidence_file_name, created_by, updated_by
         ) VALUES ($1, $2, $3::date, $4, $5, $6, $7, $8, $9::date, $10, $11, $12, $13, $13)`,
        [
          committeeId,
          actor.tenantId,
          input.inspection_date,
          input.scope,
          input.inspector_name ?? null,
          input.findings,
          input.risks_identified ?? null,
          input.recommendations ?? null,
          input.follow_up_date ?? null,
          input.status,
          input.evidence_path ?? null,
          input.evidence_file_name ?? null,
          actor.userId,
        ],
      );
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        await hasPermission(client, 'sst.read'),
        await resolveEmployeeId(client, actor),
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCommitteeInspection(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  inspectionId: string,
  input: UpdateCommitteeInspectionInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para actualizar inspecciones del comité',
          403,
        );
      }
      await getCommitteeRow(client, actor.tenantId, committeeId);
      const updated = await client.query(
        `UPDATE sst.committee_inspections
            SET status = coalesce($3, status),
                follow_up_date = CASE
                  WHEN $4::boolean THEN $5::date
                  ELSE follow_up_date
                END,
                recommendations = CASE
                  WHEN $6::boolean THEN $7
                  ELSE recommendations
                END,
                updated_by = $8,
                updated_at = now()
          WHERE id = $1
            AND committee_id = $2
            AND tenant_id = $9
            AND deleted_at IS NULL`,
        [
          inspectionId,
          committeeId,
          input.status ?? null,
          input.follow_up_date !== undefined,
          input.follow_up_date ?? null,
          input.recommendations !== undefined,
          input.recommendations ?? null,
          actor.userId,
          actor.tenantId,
        ],
      );
      if (updated.rowCount === 0) {
        throw new AppError('not_found', 'La inspección no existe', 404);
      }
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        await hasPermission(client, 'sst.read'),
        await resolveEmployeeId(client, actor),
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function uploadAct(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: UploadActInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para cargar actas',
          403,
        );
      }
      await getCommitteeRow(client, actor.tenantId, committeeId);
      assertTenantStoragePath(
        actor.tenantId,
        input.file_path,
        `${actor.tenantId}/committees/${committeeId}/acts/`,
      );
      const act = input.act_id
        ? await client.query<{ id: string }>(
            `SELECT id FROM sst.committee_acts
              WHERE id = $1
                AND committee_id = $2
                AND tenant_id = $3
              LIMIT 1`,
            [input.act_id, committeeId, actor.tenantId],
          )
        : await client.query<{ id: string }>(
            `SELECT id FROM sst.committee_acts
              WHERE committee_id = $1 AND tenant_id = $2
              ORDER BY created_at DESC LIMIT 1`,
            [committeeId, actor.tenantId],
          );
      if (act.rowCount === 0) {
        throw new AppError(
          'committee_invalid_status',
          'Primero debes conformar el comité para cargar el acta',
          409,
        );
      }
      await client.query(
        `UPDATE sst.committee_acts
            SET file_path = $2, file_name = $3
          WHERE id = $1`,
        [act.rows[0]!.id, input.file_path, input.file_name ?? null],
      );
      const canRead = await hasPermission(client, 'sst.read');
      const employeeId = await resolveEmployeeId(client, actor);
      return getCommitteeViewById(
        client,
        actor,
        committeeId,
        isManager,
        canRead,
        employeeId,
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function notifyCommittee(
  pool: Pool,
  actor: CommitteeActor,
  committeeId: string,
  input: NotifyCommitteeInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const isManager = await hasPermission(client, 'sst.manage');
      if (!isManager) {
        throw new AppError(
          'forbidden',
          'No tienes permiso para enviar alertas',
          403,
        );
      }
      const row = await getCommitteeRow(client, actor.tenantId, committeeId);
      if (input.kind === 'nomination') {
        assertStatus(row, ['nominations']);
        await notifyEmployees(
          client,
          actor.tenantId,
          'committee.nomination_open',
          `Postulación abierta: ${committeeShortLabel(row.type)}`,
          'Ya puedes postularte como representante de los trabajadores. Ingresa a Comités y elecciones.',
          committeeId,
        );
      } else {
        assertStatus(row, ['voting']);
        await notifyEmployees(
          client,
          actor.tenantId,
          'committee.vote_open',
          `Votación abierta: ${committeeShortLabel(row.type)}`,
          'Es hora de elegir a tus representantes. Ingresa a Comités y elecciones para votar.',
          committeeId,
        );
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
