// @ts-nocheck
/** Agenda entrevistas de demostración para el proceso de selección. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(here, '..', '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);
const projectRef = env.DATABASE_URL_APP_BACKEND.match(/^postgresql:\/\/[^:]+\.([^:]+):/)?.[1];
const superuserUrl = env.DATABASE_URL_APP_BACKEND.replace(
  /^postgresql:\/\/[^@]+@/,
  `postgresql://postgres.${projectRef}:${encodeURIComponent(env.SUPABASE_DB_PASSWORD)}@`,
);
const db = new Client({ connectionString: superuserUrl });
await db.connect();

function atOffset(days, hour) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

try {
  const tenant = await db.query(
    `SELECT id, created_by FROM core.tenants WHERE slug = 'demo-integral'`,
  );
  if (!tenant.rows[0]) throw new Error('No existe la empresa demo');
  const tenantId = tenant.rows[0].id;
  const adminId = tenant.rows[0].created_by;
  const interviewer = await db.query(
    `SELECT e.id AS employee_id, e.user_id
       FROM hr.employees e
      WHERE e.tenant_id = $1
        AND e.email = 'sst.coordinador@demo-integral.com'
        AND e.deleted_at IS NULL
      LIMIT 1`,
    [tenantId],
  );
  const interviewerEmployeeId = interviewer.rows[0]?.employee_id ?? null;
  const interviewerUserId = interviewer.rows[0]?.user_id ?? adminId;

  const applications = await db.query(
    `SELECT a.id, a.status::text, c.full_name, v.title
       FROM hr.applications a
       JOIN hr.candidates c ON c.id = a.candidate_id
       JOIN hr.vacancies v ON v.id = a.vacancy_id
      WHERE a.tenant_id = $1 AND a.deleted_at IS NULL
      ORDER BY a.applied_at DESC`,
    [tenantId],
  );
  const byName = (name) =>
    applications.rows.find((row) => row.full_name.includes(name));

  const seeds = [
    byName('Luisa') && {
      application: byName('Luisa'),
      interview_type: 'tecnica',
      platform: 'google_meet',
      meeting_url: 'https://meet.google.com/demo-medico-urgencias',
      meeting_code: 'DEMO-URG-2026',
      scheduled_at: atOffset(2, 15),
      duration_minutes: 60,
      status: 'scheduled',
      notes: 'Entrevista técnica con jefatura médica.',
    },
    byName('Juan') && {
      application: byName('Juan'),
      interview_type: 'psicologica',
      platform: 'zoom',
      meeting_url: 'https://zoom.us/j/demo-psicologica',
      meeting_code: 'PSI-2026',
      scheduled_at: atOffset(3, 10),
      duration_minutes: 45,
      status: 'scheduled',
      notes: 'Entrevista psicológica y de competencias.',
    },
    byName('Sara') && {
      application: byName('Sara'),
      interview_type: 'entrevista',
      platform: 'teams',
      meeting_url: 'https://teams.microsoft.com/l/meetup-join/demo-enfermeria',
      scheduled_at: atOffset(-5, 9),
      duration_minutes: 45,
      status: 'completed',
      score: 92,
      recommendation: 'advance',
      candidate_confirmed: true,
      strengths: 'Experiencia asistencial y manejo de protocolos.',
      concerns: 'Validar disponibilidad de turnos.',
      feedback: 'Cumple el perfil y continúa a pruebas.',
      notes: 'Entrevista inicial con talento humano.',
    },
  ].filter(Boolean);

  let inserted = 0;
  for (const item of seeds) {
    const exists = await db.query(
      `SELECT 1 FROM hr.selection_interviews
        WHERE tenant_id = $1 AND application_id = $2 AND deleted_at IS NULL
        LIMIT 1`,
      [tenantId, item.application.id],
    );
    if (exists.rows[0]) continue;
    await db.query(
      `INSERT INTO hr.selection_interviews
         (tenant_id, application_id, interview_type, platform, meeting_url,
          meeting_code, scheduled_at, duration_minutes, interviewer_user_id,
          interviewer_employee_id, status, candidate_confirmed, score,
          recommendation, strengths, concerns, feedback, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7::timestamptz,$8,$9,$10,$11,$12,$13,$14,
               $15,$16,$17,$18,$19)`,
      [
        tenantId,
        item.application.id,
        item.interview_type,
        item.platform,
        item.meeting_url,
        item.meeting_code ?? null,
        item.scheduled_at,
        item.duration_minutes,
        interviewerUserId,
        interviewerEmployeeId,
        item.status,
        item.candidate_confirmed ?? false,
        item.score ?? null,
        item.recommendation ?? null,
        item.strengths ?? null,
        item.concerns ?? null,
        item.feedback ?? null,
        item.notes ?? null,
        adminId,
      ],
    );
    if (
      ['received', 'screening'].includes(item.application.status) &&
      item.status === 'scheduled'
    ) {
      await db.query(
        `UPDATE hr.applications
            SET status = 'interview'::app.application_status, updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [item.application.id, tenantId],
      );
    }
    const stage = await db.query(
      `SELECT 1 FROM hr.selection_stages
        WHERE tenant_id = $1 AND application_id = $2 AND stage_name = 'entrevista'`,
      [tenantId, item.application.id],
    );
    if (!stage.rows[0]) {
      await db.query(
        `INSERT INTO hr.selection_stages
           (tenant_id, application_id, stage_name, stage_order, status, notes, reviewer_id)
         VALUES ($1,$2,'entrevista',2,'pending',$3,$4)`,
        [
          tenantId,
          item.application.id,
          `Entrevista agendada para ${item.scheduled_at}`,
          interviewerUserId,
        ],
      );
    }
    inserted += 1;
  }

  console.log('Entrevistas demo cargadas:', inserted);

  const luisa = byName('Luisa');
  const sara = byName('Sara');
  if (luisa) {
    await db.query(
      `UPDATE hr.selection_stages
          SET score = 84,
              completed_at = now() - interval '2 days',
              notes = 'Cumple requisitos de formación y experiencia.',
              updated_at = now()
        WHERE tenant_id = $1 AND application_id = $2 AND stage_type = 'screening'`,
      [tenantId, luisa.id],
    );
  }
  if (sara) {
    await db.query(
      `UPDATE hr.selection_stages
          SET score = 91,
              completed_at = now() - interval '7 days',
              notes = 'Prueba técnica aprobada con desempeño sobresaliente.',
              metadata = '{"test_name":"Prueba técnica de enfermería","evaluator":"Coordinación asistencial"}'::jsonb,
              updated_at = now()
        WHERE tenant_id = $1 AND application_id = $2 AND stage_type = 'tests'`,
      [tenantId, sara.id],
    );
    await db.query(
      `UPDATE hr.selection_stages
          SET score = 95,
              completed_at = now() - interval '6 days',
              notes = 'Referencias verificadas con jefes anteriores.',
              metadata = '{"reference_name":"Carolina Ruiz","reference_company":"Clínica del Norte","reference_phone":"3001112233","reference_relationship":"Jefa inmediata"}'::jsonb,
              updated_at = now()
        WHERE tenant_id = $1 AND application_id = $2 AND stage_type = 'references'`,
      [tenantId, sara.id],
    );
    const offer = await db.query(
      `SELECT 1 FROM hr.selection_stages
        WHERE tenant_id = $1 AND application_id = $2 AND stage_type = 'offer' LIMIT 1`,
      [tenantId, sara.id],
    );
    if (!offer.rows[0]) {
      await db.query(
        `INSERT INTO hr.selection_stages
           (tenant_id, application_id, stage_name, stage_type, stage_order,
            status, completed_at, notes, metadata, reviewer_id)
         VALUES ($1,$2,'Propuesta económica','offer',5,'passed',now(),
                 'Propuesta aceptada por la candidata.',
                 '{"salary":3800000,"start_date":"2026-11-15"}'::jsonb,$3)`,
        [tenantId, sara.id, adminId],
      );
    }
  }
  console.log('Detalle de etapas demo actualizado.');

  // Fechas históricas para que las métricas de selección muestren tiempos reales.
  const history = [
    { name: 'Sara', days: 21 },
    { name: 'Pedro', days: 16 },
    { name: 'Luisa', days: 9 },
    { name: 'Juan', days: 6 },
    { name: 'María', days: 2 },
  ];
  for (const item of history) {
    const application = byName(item.name);
    if (!application) continue;
    await db.query(
      `UPDATE hr.applications
          SET applied_at = now() - ($3 || ' days')::interval,
              updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [application.id, tenantId, String(item.days)],
    );
  }
  console.log('Fechas históricas de postulaciones actualizadas.');
} finally {
  await db.end();
}
