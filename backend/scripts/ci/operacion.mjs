// Se ejecuta una vez en una instancia desechable, después de crear demo-integral.
// Estos recorridos necesitan un periodo abierto con actividad, no el cierre histórico.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';
import { Client, Pool } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { checkTestTarget } from '../../../.github/scripts/check-sst-target.mjs';
import { updateResponsibility } from '../../dist/modules/tenant/sst/standards-service.js';
import { createManagementRecord } from '../../dist/modules/tenant/sst/management-service.js';
import { publishPolicy } from '../../dist/modules/tenant/sst/policy-service.js';

const env = process.env;
if (env.SST_CI_LOCAL !== '1') throw new Error('Se requiere Supabase local de CI.');
checkTestTarget(process.env, 'e2e');
const db = new Client({
  host: '127.0.0.1', port: 54322, database: 'postgres', user: 'postgres',
  password: env.SUPABASE_DB_PASSWORD,
});
const pool = new Pool({ connectionString: env.DATABASE_URL_APP_BACKEND });
const storage = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
}).storage.from('sst-evidence');

await db.connect();
try {
  const { rows: [admin] } = await db.query(`
    SELECT m.user_id, t.id AS tenant_id FROM core.tenants t
    JOIN core.memberships m ON m.tenant_id=t.id
    WHERE t.slug='demo-integral' AND m.email='admin@demo-integral.com' AND m.status='active'`);
  const tenantId = admin.tenant_id;
  const actor = { tenantId, userId: admin.user_id, requestId: 'operacion-ci' };
  const { rows: [assignment] } = await db.query(`
    SELECT r.id, e.document_number, e.first_name || ' ' || e.last_name AS name,
           r.signed_date::text AS signed_date
    FROM sst.responsibility_assignments r
    JOIN hr.employees e ON e.tenant_id=r.tenant_id AND e.id=r.employee_id
    WHERE r.tenant_id=$1 AND r.audience='sst_responsible' AND r.status='active'`, [tenantId]);

  async function support(name) {
    const path = tenantId + '/' + name;
    const { error } = await storage.upload(path, Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'), {
      contentType: 'application/pdf',
    });
    if (error) throw error;
    return path;
  }

  await updateResponsibility(pool, actor, assignment.id, {
    evidence_path: tenantId + '/standards/1.1.1.pdf',
    signed_date: assignment.signed_date,
    designation: {
      year: 2026, full_name: assignment.name, document_number: assignment.document_number,
      position_name: 'Coordinadora SST', license_number: 'CI-LIC-01', license_expires_at: '2032-01-01',
      license_file_path: await support('standards/licencia.pdf'),
      course_date: '2026-01-01', course_expires_at: '2029-01-01',
      course_file_path: await support('standards/curso.pdf'), notes: 'Prueba de historial',
    },
  });
  await db.query(`WITH previous AS (
    INSERT INTO sst.responsibility_assignments
      (tenant_id, audience, responsibility, signed_date, evidence_path, status)
    VALUES ($1,'sst_responsible','Responsable SST anterior','2025-01-02',$2,'inactive')
    RETURNING id, tenant_id
  )
  INSERT INTO sst.sst_responsibles
    (id,tenant_id,full_name,document_number,position_name,designation_date,license_number,
     license_expires_at,license_file_path,course_date,course_expires_at,course_file_path,
     end_date,change_reason,is_current)
  SELECT id,tenant_id,'Responsable anterior','12345000','Coordinador SST','2025-01-02',
         'CI-LIC-00','2028-01-01',$3,'2025-01-01','2028-01-01',$4,
         '2025-12-31','Cambio de responsable',false FROM previous`,
  [tenantId, await support('standards/anterior-acta.pdf'),
    await support('standards/anterior-licencia.pdf'), await support('standards/anterior-curso.pdf')]);

  await publishPolicy(pool, actor, {
    payload: {
      policy_date: assignment.signed_date, signed_by: 'Alta dirección',
      communication_date: assignment.signed_date, review_date: '2027-12-31',
      policy_summary: 'Clínica Demo Integral se compromete a prevenir lesiones y mejorar sus procesos de SST.',
    },
  });
  // La migración de ejemplo se ejecutó antes de existir la empresa. Copiar la
  // matriz a su vigencia anual sin tocar versiones anteriores.
  await db.query(readFileSync(new URL('../../../supabase/migrations/20261224230000_sst_demo_413_matrix.sql', import.meta.url), 'utf8'));
  await db.query(readFileSync(new URL('./operacion.sql', import.meta.url), 'utf8'));

  const { rows: [risk] } = await db.query(`
    SELECT r.id, r.hazard_id FROM sst.risk_assessments r
    JOIN sst.hazard_catalog h ON h.id=r.hazard_id
    WHERE r.tenant_id=$1 AND h.name='Trabajo en alturas' AND r.deleted_at IS NULL
      AND r.status='activo' ORDER BY r.evaluation_date DESC LIMIT 1`, [tenantId]);
  const events = [
    ['EL-2025-0004', '2025-11-10', 'Dermatitis ocupacional', 0],
    ['AT-2025-0001', '2025-09-18', 'Caída en escaleras', 2],
    ['EL-2026-0087', '2026-03-10', 'Lumbalgia ocupacional', 15],
    ['AT-2026-0142', '2026-05-14', 'Caída de altura en mantenimiento', 3],
    ['INC-2026-0031', '2026-06-05', 'Derrame en laboratorio', 0],
    ['AT-2026-0201', '2026-08-20', 'Golpe con objeto en bodega', 5],
    ['INC-2026-0032', '2026-10-06', 'Resbalón sin lesión', 0],
    ['AT-2026-0225', '2026-12-09', 'Sobreesfuerzo en movilización de paciente', 2],
  ];
  for (const [code, date, description, lostDays] of events) {
    const type = code.startsWith('INC') ? 'Incidente' : code.slice(0, 2);
    const name = code === 'AT-2026-0142' ? code + '.pdf' : null;
    const file = name && await support('standards/' + name);
    const metadata = {
      event_type: type, severity: code === 'AT-2026-0201' ? 'Grave' : 'Leve',
      lost_days: lostDays, charged_days: 0, report_date: date, investigation_date: date,
      causes: 'Condición detectada en inspección', actions: 'Revisar controles del área',
      copasst: 'Sí', case_status: code === 'EL-2025-0004' ? 'existing' : 'new',
    };
    if (code === 'AT-2026-0142') {
      metadata.event_links = [{
        key: 'risk:' + risk.id, association: 'Confirmada', hazardId: risk.hazard_id,
      }];
    }
    const { rows: [event] } = await db.query(`INSERT INTO sst.management_records
      (tenant_id, record_type, standard_codes, title, description, responsible_employee_id,
       start_date, due_date, status, progress, evidence_path, evidence_name, signed_date, metadata, created_by)
      SELECT $1, 'atel', ARRAY['3.2.1','3.2.2'], $2, $3, e.id, $4, $4, 'completed', 100,
             $5, $6, $4, $7, $8 FROM hr.employees e
      WHERE e.tenant_id=$1 AND e.email='empleado@demo-integral.com' RETURNING id`,
    [tenantId, code + ' · ' + description, description, date, file, name, metadata, actor.userId]);
    if (code === 'AT-2026-0142') {
      await createManagementRecord(pool, actor, {
        record_type: 'mejora', standard_codes: ['7.1.3', '7.1.4'],
        title: 'Verificar controles para trabajo en alturas',
        start_date: '2026-11-15', due_date: '2026-12-30', status: 'planned',
        metadata: {
          source: 'atel_follow_up', year: 2026, atel_event_id: event.id,
          risk_assessment_id: risk.id, responsible: assignment.name,
        },
      });
    }
  }
} finally {
  await pool.end();
  await db.end();
}
