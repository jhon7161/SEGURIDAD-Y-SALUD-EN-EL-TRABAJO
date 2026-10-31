import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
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
  NotifyCommitteeInput,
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
            c.alternates_per_party, c.legal_mode, c.notes,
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
      const year = input.year ?? new Date().getFullYear();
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
        `SELECT c.id, c.type::text, c.year, c.period_start::text, c.period_end::text,
                c.status::text, c.worker_count, c.principals_per_party,
                c.alternates_per_party, c.legal_mode, c.notes,
                e.id AS election_id, e.nominations_open_at, e.nominations_close_at,
                e.voting_open_at, e.voting_close_at, e.voter_roll_count,
                e.votes_cast, e.results
           FROM sst.committees c
           LEFT JOIN sst.committee_elections e ON e.committee_id = c.id
          WHERE c.tenant_id = $1
            AND c.year = $2
            AND c.deleted_at IS NULL
            AND ($3::boolean OR c.status <> 'draft')
          ORDER BY c.type`,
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
      const act = await client.query<{ id: string }>(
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
