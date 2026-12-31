// @ts-nocheck
/**
 * Repara el comité de Convivencia de la empresa demo para que tenga una
 * elección completa y una conformación coherente con 2+2 por parte.
 *
 * Es idempotente: se puede ejecutar varias veces sobre la demo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Client } from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(here, '..', '.env.local');
const ci = process.env.SST_CI_LOCAL === '1';
if (ci) {
  const { checkTestTarget } = await import('../../.github/scripts/check-sst-target.mjs');
  checkTestTarget(process.env, 'e2e');
}
const raw = ci ? '' : fs.readFileSync(envPath, 'utf8');
const env = ci ? process.env : Object.fromEntries(
  raw
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [
        line.slice(0, i).trim(),
        line.slice(i + 1).trim().replace(/^["']|["']$/g, ''),
      ];
    }),
);
const projectRef = env.DATABASE_URL_APP_BACKEND.match(
  /^postgresql:\/\/[^:]+\.([^:]+):/,
)?.[1];
const url = new URL(env.DATABASE_URL_APP_BACKEND);
const client = new Client(ci ? {
  host: '127.0.0.1', port: 54322, database: 'postgres', user: 'postgres',
  password: env.SUPABASE_DB_PASSWORD,
} : {
  connectionString: `postgresql://postgres.${projectRef}:${encodeURIComponent(
    env.SUPABASE_DB_PASSWORD,
  )}@${url.host}/postgres`,
  ssl: { rejectUnauthorized: false },
});

function hashVotes(votes) {
  const payload = votes
    .map(
      (vote) =>
        `${vote.voter_employee_id}|${vote.candidate_id}|${new Date(
          vote.voted_at,
        ).toISOString()}`,
    )
    .sort()
    .join('\n');
  return createHash('sha256').update(payload).digest('hex');
}

await client.connect();
try {
  const tenant = await client.query(
    `SELECT id, display_name, legal_name, created_by
       FROM core.tenants WHERE slug = 'demo-integral'`,
  );
  if (!tenant.rows[0]) throw new Error('No existe la empresa demo');
  const { id: tenantId, created_by: userId } = tenant.rows[0];
  const companyName =
    tenant.rows[0].display_name ?? tenant.rows[0].legal_name ?? 'la empresa';

  const committeeResult = await client.query(
    `SELECT id, year, period_start::text, period_end::text, worker_count,
            principals_per_party, alternates_per_party
       FROM sst.committees
      WHERE tenant_id = $1 AND type = 'convivencia' AND deleted_at IS NULL
      ORDER BY created_at DESC LIMIT 1`,
    [tenantId],
  );
  const committee = committeeResult.rows[0];
  if (!committee) throw new Error('No existe el comité de Convivencia demo');

  const electionResult = await client.query(
    `SELECT id FROM sst.committee_elections WHERE committee_id = $1`,
    [committee.id],
  );
  const electionId =
    electionResult.rows[0]?.id ??
    (
      await client.query(
        `INSERT INTO sst.committee_elections (committee_id, tenant_id)
         VALUES ($1, $2) RETURNING id`,
        [committee.id, tenantId],
      )
    ).rows[0].id;

  const workerEmails = [
    'felipe.torres@demo-integral.com',
    'medico@demo-integral.com',
    'empleado@demo-integral.com',
    'laboratorio@demo-integral.com',
  ];
  const employerEmails = [
    ci ? 'diego.quintero@demo-integral.com' : 'claudia.rincon@demo-integral.com',
    'sst.coordinador@demo-integral.com',
    ci ? 'marcela.cortes@demo-integral.com' : 'oscar.molina@demo-integral.com',
    'marta.gomez@demo-integral.com',
  ];
  const people = await client.query(
    `SELECT e.id, e.email, trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS name,
            e.document_number, coalesce(pos.name, jp.name) AS position_name
       FROM hr.employees e
       LEFT JOIN core.positions pos ON pos.id = e.position_id
       LEFT JOIN hr.job_profiles jp ON jp.id = e.job_profile_id
      WHERE e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND e.email = ANY($2::text[])`,
    [tenantId, [...workerEmails, ...employerEmails]],
  );
  const byEmail = new Map(people.rows.map((person) => [person.email, person]));
  const workers = workerEmails.map((email) => byEmail.get(email)).filter(Boolean);
  const employers = employerEmails
    .map((email) => byEmail.get(email))
    .filter(Boolean);
  if (workers.length < 4 || employers.length < 4) {
    throw new Error('Faltan colaboradores demo para conformar el comité');
  }

  const candidateSeeds = [
    { person: workers[0], votes: 4 },
    { person: workers[1], votes: 3 },
    { person: workers[2], votes: 2 },
    { person: workers[3], votes: 1 },
  ];
  const candidateRows = [];
  for (const [index, seed] of candidateSeeds.entries()) {
    const candidate = await client.query(
      `INSERT INTO sst.committee_candidates (
         election_id, committee_id, tenant_id, employee_id, party, status,
         bio, motivation, votes_count, approved_by, approved_at, eligibility_declared
       ) VALUES ($1, $2, $3, $4, 'worker'::sst.committee_party,
                 'approved'::sst.committee_candidate_status, $5, $6, $7, $8, now(), true)
       ON CONFLICT (election_id, employee_id) DO UPDATE SET
         status = 'approved',
         votes_count = EXCLUDED.votes_count,
         bio = EXCLUDED.bio,
         motivation = EXCLUDED.motivation,
         eligibility_declared = true,
         approved_by = EXCLUDED.approved_by,
         approved_at = now(),
         deleted_at = NULL
       RETURNING id`,
      [
        electionId,
        committee.id,
        tenantId,
        seed.person.id,
        `Candidato de Convivencia demo ${index + 1}`,
        'Promover la convivencia laboral y los canales de reporte.',
        seed.votes,
        userId,
      ],
    );
    candidateRows.push({
      candidateId: candidate.rows[0].id,
      employeeId: seed.person.id,
      employeeName: seed.person.name,
      votes: seed.votes,
    });
  }

  const voters = await client.query(
    `SELECT id
       FROM hr.employees
      WHERE tenant_id = $1
        AND deleted_at IS NULL
        AND employment_status NOT IN ('terminated', 'inactive')
        AND id <> ALL($2::uuid[])
      ORDER BY hire_date, created_at
      LIMIT 10`,
    [tenantId, candidateRows.map((candidate) => candidate.employeeId)],
  );
  if (voters.rows.length < 10) {
    throw new Error('No hay suficientes trabajadores demo para la votación');
  }

  await client.query(
    `DELETE FROM sst.committee_votes WHERE election_id = $1`,
    [electionId],
  );
  const votes = [];
  let voterIndex = 0;
  for (const candidate of candidateRows) {
    for (let index = 0; index < candidate.votes; index += 1) {
      const voter = voters.rows[voterIndex];
      const votedAt = new Date(
        Date.UTC(2026, 9, 30, 14, 0, voterIndex * 7),
      ).toISOString();
      await client.query(
        `INSERT INTO sst.committee_votes (
           election_id, committee_id, tenant_id, voter_employee_id,
           candidate_id, voted_at
         ) VALUES ($1, $2, $3, $4, $5, $6::timestamptz)`,
        [
          electionId,
          committee.id,
          tenantId,
          voter.id,
          candidate.candidateId,
          votedAt,
        ],
      );
      votes.push({
        voter_employee_id: voter.id,
        candidate_id: candidate.candidateId,
        voted_at: votedAt,
      });
      voterIndex += 1;
    }
  }

  const integrityHash = hashVotes(votes);
  const results = {
    closed_at: '2026-10-30T21:00:00.000Z',
    voter_roll_count: committee.worker_count,
    votes_cast: votes.length,
    turnout_pct: Number(
      ((votes.length / committee.worker_count) * 100).toFixed(2),
    ),
    integrity_hash: integrityHash,
    principals: candidateRows.slice(0, 2).map((candidate) => ({
      candidate_id: candidate.candidateId,
      employee_id: candidate.employeeId,
      employee_name: candidate.employeeName,
      votes: candidate.votes,
    })),
    alternates: candidateRows.slice(2, 4).map((candidate) => ({
      candidate_id: candidate.candidateId,
      employee_id: candidate.employeeId,
      employee_name: candidate.employeeName,
      votes: candidate.votes,
    })),
    all: candidateRows.map((candidate) => ({
      candidate_id: candidate.candidateId,
      employee_id: candidate.employeeId,
      employee_name: candidate.employeeName,
      votes: candidate.votes,
    })),
  };

  await client.query(
    `UPDATE sst.committee_elections
        SET nominations_open_at = '2026-10-15T13:00:00.000Z',
            nominations_close_at = '2026-10-29T23:59:00.000Z',
            voting_open_at = '2026-10-30T13:00:00.000Z',
            voting_close_at = '2026-10-30T21:00:00.000Z',
            voter_roll_count = $2,
            votes_cast = $3,
            results = $4::jsonb
      WHERE committee_id = $1`,
    [committee.id, committee.worker_count, votes.length, JSON.stringify(results)],
  );

  await client.query(
    `UPDATE sst.committees
        SET status = 'conformed',
            notes = 'Comité de convivencia de demostración con elección completa',
            updated_at = now()
      WHERE id = $1`,
    [committee.id],
  );

  await client.query(
    `DELETE FROM sst.committee_members WHERE committee_id = $1`,
    [committee.id],
  );
  const memberSeeds = [
    [employers[0], 'employer', 'principal', 'president'],
    [employers[1], 'employer', 'principal', 'member'],
    [employers[2], 'employer', 'alternate', 'alternate'],
    [employers[3], 'employer', 'alternate', 'alternate'],
    [workers[0], 'worker', 'principal', 'secretary'],
    [workers[1], 'worker', 'principal', 'member'],
    [workers[2], 'worker', 'alternate', 'alternate'],
    [workers[3], 'worker', 'alternate', 'alternate'],
  ];
  for (const [person, party, seat, role] of memberSeeds) {
    await client.query(
      `INSERT INTO sst.committee_members
         (committee_id, tenant_id, employee_id, party, seat, role)
       VALUES ($1, $2, $3, $4::sst.committee_party,
               $5::sst.committee_seat, $6::sst.committee_role)`,
      [committee.id, tenantId, person.id, party, seat, role],
    );
  }

  const workerLines = candidateRows
    .map(
      (candidate, index) =>
        `- ${index < 2 ? 'Principal' : 'Suplente'}: ${candidate.employeeName} (${candidate.votes} voto(s)).`,
    )
    .join('\n');
  const employerLines = employers
    .map(
      (person, index) =>
        `- ${index < 2 ? 'Principal' : 'Suplente'}: ${person.name}${person.position_name ? `, ${person.position_name}` : ''}.`,
    )
    .join('\n');
  const conformContent = [
    'ACTA DE CONFORMACIÓN',
    'COMITÉ DE CONVIVENCIA LABORAL',
    '',
    'Acta No. ACTA-CONV-2026',
    `Empresa: ${companyName}`,
    'Fecha: 2026-10-30',
    `Periodo: ${committee.period_start} a ${committee.period_end}`,
    `Número de trabajadores: ${committee.worker_count}`,
    '',
    'En cumplimiento de la Resolución 3461 de 2025, artículo 3, se conforma el Comité de Convivencia Laboral con representantes del empleador y de los trabajadores.',
    `Composición: ${committee.principals_per_party} representante(s) principal(es) y ${committee.alternates_per_party} suplente(s) por cada parte.`,
    '',
    'REPRESENTANTES DE LOS TRABAJADORES',
    workerLines,
    '',
    'REPRESENTANTES DEL EMPLEADOR',
    employerLines,
    '',
    `Presidente: ${employers[0].name}.`,
    `Secretario: ${workers[0].name}.`,
    '',
    'Los integrantes electos y designados aceptan el cargo y manifiestan conocer sus responsabilidades legales.',
    '',
    'FIRMAS',
    '',
    '_______________________________',
    `${employers[0].name} - Presidente`,
    '',
    '_______________________________',
    `${workers[0].name} - Secretario`,
    '',
    '_______________________________',
    'Representante legal del empleador',
  ].join('\n');

  await client.query(
    `INSERT INTO sst.committee_acts (
       committee_id, tenant_id, act_number, act_type, act_date, title, content,
       integrity_hash, created_by
     ) VALUES ($1, $2, 'ACTA-CONV-2026', 'conformacion', '2026-10-30',
               'Acta de conformación del Comité de Convivencia Laboral',
               $3, NULL, $4)
     ON CONFLICT (committee_id, act_number) DO UPDATE SET
       act_type = 'conformacion',
       act_date = '2026-10-30',
       title = EXCLUDED.title,
       content = EXCLUDED.content,
       integrity_hash = NULL`,
    [committee.id, tenantId, conformContent, userId],
  );

  const votingContent = [
    'ACTA DE ESCRUTINIO',
    'COMITÉ DE CONVIVENCIA LABORAL',
    '',
    'Acta No. ACTA-CONV-2026-VOTACION',
    'Fecha: 2026-10-30',
    `Periodo: ${committee.period_start} a ${committee.period_end}`,
    `Trabajadores activos: ${committee.worker_count}`,
    `Votos emitidos: ${votes.length}`,
    `Participación: ${results.turnout_pct}%`,
    '',
    'RESULTADOS',
    ...candidateRows.map(
      (candidate) => `- ${candidate.employeeName}: ${candidate.votes} voto(s)`,
    ),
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
       committee_id, tenant_id, act_number, act_type, act_date, title, content,
       integrity_hash, created_by
     ) VALUES ($1, $2, 'ACTA-CONV-2026-VOTACION', 'votacion', '2026-10-30',
               'Acta de escrutinio - Comité de Convivencia Laboral 2026',
               $3, $4, $5)
     ON CONFLICT (committee_id, act_number) DO UPDATE SET
       act_type = 'votacion',
       act_date = '2026-10-30',
       title = EXCLUDED.title,
       content = EXCLUDED.content,
       integrity_hash = EXCLUDED.integrity_hash`,
    [committee.id, tenantId, votingContent, integrityHash, userId],
  );

  console.log(
    JSON.stringify(
      {
        committee_id: committee.id,
        election_id: electionId,
        votes: votes.length,
        candidates: candidateRows,
        members: memberSeeds.length,
        acts: ['ACTA-CONV-2026', 'ACTA-CONV-2026-VOTACION'],
      },
      null,
      2,
    ),
  );
} finally {
  await client.end();
}
