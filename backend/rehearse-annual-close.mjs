import fs from 'node:fs';
import pg from 'pg';

const envText = fs.readFileSync(new URL('./.env.local', import.meta.url), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')];
    }),
);
const ref = env.DATABASE_URL_APP_BACKEND.match(/^postgresql:\/\/[^:]+\.([^:]+):/)?.[1];
const superUrl = env.DATABASE_URL_APP_BACKEND.replace(
  /^postgresql:\/\/[^:]+:[^@]+@/,
  `postgresql://postgres.${ref}:${encodeURIComponent(env.SUPABASE_DB_PASSWORD)}@`,
);
const TENANT = '786c89b6-0154-4ca6-8e8f-9133241e5afa';
const YEARS = [2026, 2027, 2028];
const BACKUP_PATH = 'C:/Users/asus1/AppData/Local/Temp/opencode/demo-close-rehearsal-backup.json';
const db = new pg.Client({ connectionString: superUrl, ssl: { rejectUnauthorized: false } });
await db.connect();

const api = 'http://localhost:3000';

async function login() {
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email: 'admin@demo-integral.com', password: 'DemoVamostio2026!' }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error('login failed ' + JSON.stringify(body));
  return body.access_token;
}

const token = await login();
async function call(method, path, body) {
  const res = await fetch(api + path, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let parsed;
  try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
  return { status: res.status, body: parsed, text };
}

function assert(condition, message) {
  if (!condition) throw new Error('ASSERT: ' + message);
  console.log('OK -', message);
}

async function snapshot() {
  const cycles = (await db.query(
    `SELECT row_to_json(c) AS row FROM sst.cycles c WHERE tenant_id=$1 AND year = ANY($2::int[]) ORDER BY year`,
    [TENANT, YEARS],
  )).rows.map((r) => r.row);
  const reviews = (await db.query(
    `SELECT row_to_json(a) AS row FROM sst.annual_reviews a WHERE tenant_id=$1 AND year = ANY($2::int[]) ORDER BY year, entry_id, revision`,
    [TENANT, YEARS],
  )).rows.map((r) => r.row);
  return { cycles, reviews };
}

async function restore(backup) {
  await db.query('BEGIN');
  await db.query("SET LOCAL session_replication_role = 'replica'");
  await db.query(`DELETE FROM sst.annual_reviews WHERE tenant_id=$1 AND year = ANY($2::int[])`, [TENANT, YEARS]);
  await db.query(`DELETE FROM sst.cycles WHERE tenant_id=$1 AND year = ANY($2::int[])`, [TENANT, YEARS]);
  if (backup.cycles.length) {
    await db.query(
      `INSERT INTO sst.cycles SELECT * FROM jsonb_populate_recordset(NULL::sst.cycles, $1::jsonb)`,
      [JSON.stringify(backup.cycles)],
    );
  }
  if (backup.reviews.length) {
    await db.query(
      `INSERT INTO sst.annual_reviews SELECT * FROM jsonb_populate_recordset(NULL::sst.annual_reviews, $1::jsonb)`,
      [JSON.stringify(backup.reviews)],
    );
  }
  await db.query('COMMIT');
}

const original = await snapshot();
fs.writeFileSync(BACKUP_PATH, JSON.stringify(original, null, 2), 'utf8');
let changed = false;
try {
  await db.query('BEGIN');
  await db.query("SET LOCAL session_replication_role = 'replica'");
  await db.query(
    `UPDATE sst.cycles
        SET status='active', closure='{}'::jsonb, closed_at=NULL, closed_by=NULL
      WHERE tenant_id=$1 AND year=2026`,
    [TENANT],
  );
  await db.query(`DELETE FROM sst.annual_reviews WHERE tenant_id=$1 AND year = ANY($2::int[])`, [TENANT, [2027, 2028]]);
  await db.query(`DELETE FROM sst.cycles WHERE tenant_id=$1 AND year = ANY($2::int[])`, [TENANT, [2027, 2028]]);
  const admin = (await db.query(`SELECT id FROM auth.users WHERE email=$1`, ['admin@demo-integral.com'])).rows[0].id;
  const testEntry = '11111111-1111-4111-8111-111111111111';
  await db.query(`DELETE FROM sst.annual_reviews WHERE tenant_id=$1 AND entry_id=$2`, [TENANT, testEntry]);
  await db.query(
    `INSERT INTO sst.annual_reviews (tenant_id, year, entry_id, revision, kind, payload, author_id)
     VALUES ($1, 2026, $2, 1, 'legal', $3::jsonb, $4)`,
    [
      TENANT,
      testEntry,
      JSON.stringify({
        kind: 'legal',
        title: 'Norma de ensayo de cierre',
        article: 'Artículo 1 de ensayo',
        source: 'https://example.org/norma-ensayo',
        starts: '2026-01-01',
        ends: '',
        standard: '2.7.1',
        scope: 'applies',
        change: 'new',
        impact: 'Ensayo de continuidad anual',
        due: '2026-11-30',
        reason: 'Revisión de ensayo',
        responsible: 'SST',
        action: 'Acción de ensayo',
        evidence: 'Acta de ensayo',
        verified: true,
      }),
      admin,
    ],
  );
  await db.query('COMMIT');
  changed = true;

  const beforeRes = await call('GET', '/v1/tenant/sst/ecosystem/overview?year=2026');
  assert(beforeRes.status === 200, 'overview 2026 responde antes del cierre');
  const before = beforeRes.body;
  assert(before.cycle.status === 'active', 'ciclo 2026 queda activo para el ensayo de cierre');
  const expectedGaps = before.closureInfo.gaps.length;
  assert(expectedGaps > 0, 'el ciclo 2026 tiene brechas abiertas para arrastrar');

  const close = await call('POST', '/v1/tenant/sst/ecosystem/cycles/2026/close');
  assert(close.status === 200, 'POST close 2026 responde 200');
  const body = close.body;
  assert(body.closedYear === 2026 && body.nextYear === 2027, 'respuesta declara cierre 2026 y apertura 2027');
  assert(body.closedCycle.cycle.status === 'closed' && Boolean(body.closedCycle.cycle.closed_at), '2026 queda cerrado con fecha');
  assert(body.closure.gaps.length === expectedGaps, 'la foto de cierre conserva todas las brechas');
  assert(Array.isArray(body.closure.standards) && body.closure.standards.length === 60, 'la foto de cierre guarda los 60 estándares');
  const clinical = body.closure.standards.filter((s) => ['3.1.1', '3.1.4', '3.1.5', '3.1.6', '3.1.7'].includes(s.code));
  assert(clinical.every((s) => s.evidenceTotal === 0 && s.autoEvidence === null && s.hasValidEvidence === false), 'la foto de cierre redacta evidencia clínica');
  assert(body.nextCycle.cycle.exists && body.nextCycle.cycle.status === 'draft', '2027 se abre como borrador');
  assert(body.nextCycle.design.plan.length === expectedGaps, '2027 recibe una actividad por cada brecha del cierre');
  assert(body.nextCycle.design.plan.every((item) => String(item.id).startsWith('carry-2026-')), 'las actividades arrastradas conservan identificador de origen');
  assert(body.nextCycle.design.training.length === 0, 'capacitación 2027 inicia vacía para planificarse');
  assert(body.nextCycle.design.context.scope === before.design.context.scope, 'contexto y alcance se conservan en 2027');
  assert(body.nextCycle.design.direction.policy === before.design.direction.policy, 'política y dirección se conservan en 2027');
  assert(JSON.stringify(body.nextCycle.design.raci) === JSON.stringify(before.design.raci), 'matriz RACI se conserva en 2027');

  const closedAgain = await call('POST', '/v1/tenant/sst/ecosystem/cycles/2026/close');
  assert(closedAgain.status === 409, 'no se puede cerrar dos veces 2026');
  const publishClosed = await call('POST', '/v1/tenant/sst/ecosystem/cycles/2026/publish');
  assert(publishClosed.status === 409, 'no se puede publicar un ciclo cerrado');
  const editClosed = await call('PUT', '/v1/tenant/sst/ecosystem/cycles/2026/design', { context: { notes: 'No debe guardar' } });
  assert(editClosed.status === 409, 'no se puede editar el diseño de un ciclo cerrado');

  const overviewClosed = await call('GET', '/v1/tenant/sst/ecosystem/overview?year=2026');
  assert(overviewClosed.status === 200 && overviewClosed.body.cycle.status === 'closed', 'overview 2026 refleja ciclo cerrado');
  assert(overviewClosed.body.closureInfo.alreadyClosed === true && overviewClosed.body.closureInfo.canClose === false, 'closureInfo marca 2026 como cerrado');

  const overviewNext = await call('GET', '/v1/tenant/sst/ecosystem/overview?year=2027');
  assert(overviewNext.status === 200 && overviewNext.body.cycle.status === 'draft', 'overview 2027 refleja borrador abierto');
  assert(overviewNext.body.design.plan.length === expectedGaps, 'overview 2027 muestra las actividades arrastradas');
  assert(overviewNext.body.availableYears.includes(2026) && overviewNext.body.availableYears.includes(2027), '2026 y 2027 disponibles en el selector');

  const copied = await db.query(
    `SELECT year, revision, payload FROM sst.annual_reviews WHERE tenant_id=$1 AND entry_id=$2 ORDER BY year`,
    [TENANT, testEntry],
  );
  assert(copied.rows.length === 2, 'la revisión legal se copia a 2027');
  assert(copied.rows[0].year === 2026 && copied.rows[1].year === 2027 && copied.rows[1].revision === 1, 'copia 2027 usa revisión 1');
  const p = copied.rows[1].payload;
  assert(p.verified === false && p.evidence === '' && p.scope === 'pending' && p.due === '', 'copia 2027 limpia verificación, evidencia, alcance y plazo');
  assert(p.fromYear === 2026 && p.reason === 'Revisión anual pendiente', 'copia 2027 conserva año de origen y motivo pendiente');

  const draftSave = await call('PUT', '/v1/tenant/sst/ecosystem/cycles/2027/design', { context: { notes: 'Borrador editable tras apertura' } });
  assert(draftSave.status === 200, '2027 borrador admite guardar diseño');
  const publishDraft = await call('POST', '/v1/tenant/sst/ecosystem/cycles/2027/publish');
  // Publicar requiere plan, capacitación y objetivos; el borrador arrastrado aún no tiene capacitación.
  assert(publishDraft.status === 422, '2027 no se publica hasta completar el diseño (capacitación vacía)');
} catch (error) {
  console.error('REHEARSAL ERROR', error);
  process.exitCode = 1;
} finally {
  if (changed) {
    await restore(original);
  }
  const restored = await snapshot();
  const sameCycles = JSON.stringify(restored.cycles) === JSON.stringify(original.cycles);
  const sameReviews = JSON.stringify(restored.reviews) === JSON.stringify(original.reviews);
  console.log('RESTORE', sameCycles && sameReviews ? 'OK' : 'MISMATCH');
  if (!sameCycles || !sameReviews) process.exitCode = 1;
  await db.end();
}
