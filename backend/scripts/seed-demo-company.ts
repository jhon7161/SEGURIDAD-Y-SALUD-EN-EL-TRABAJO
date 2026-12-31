// @ts-nocheck
/**
 * Siembra una empresa demo completa en OPTIMUS.
 *
 * Uso:
 *   npx tsx scripts/seed-demo-company.ts
 *
 * Requiere backend/.env.local y que el esquema esté migrado.
 * El script es idempotente: elimina y recrea únicamente la empresa demo.
 */
import { colombiaToday, colombiaYear } from '../src/lib/dates.js';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { createClient } from '@supabase/supabase-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, '..');
const envPath = path.join(backendRoot, '.env.local');
const ci = process.env.SST_CI_LOCAL === '1';
if (ci && (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted' ||
    process.env.SUPABASE_URL !== 'http://127.0.0.1:54321' ||
    !/^postgresql:\/\/app_backend:[a-f0-9]{48}@127\.0\.0\.1:54322\/postgres$/.test(process.env.DATABASE_URL_APP_BACKEND ?? '') ||
    !process.env.E2E_PASSWORD)) throw new Error('Destino CI no permitido');
const rawEnv = ci ? '' : fs.readFileSync(envPath, 'utf8');
const env = ci ? process.env : Object.fromEntries(
  rawEnv
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);

const SUPABASE_URL = env.SUPABASE_URL;
const SERVICE_ROLE = env.SUPABASE_SERVICE_ROLE_KEY;
const BACKEND_URL = env.DATABASE_URL_APP_BACKEND;
const DB_PASSWORD = env.SUPABASE_DB_PASSWORD;
if (!SUPABASE_URL || !SERVICE_ROLE || !BACKEND_URL || !DB_PASSWORD) {
  throw new Error('Faltan variables en backend/.env.local');
}
const projectRef = BACKEND_URL.match(/^postgresql:\/\/[^:]+\.([^:]+):/)?.[1];
if (!ci && !projectRef) throw new Error('No se pudo extraer el project ref');
const superuserUrl = ci ? 'postgresql://postgres:' + encodeURIComponent(DB_PASSWORD) + '@127.0.0.1:54322/postgres' : BACKEND_URL.replace(
  /^postgresql:\/\/[^@]+@/,
  `postgresql://postgres.${projectRef}:${encodeURIComponent(DB_PASSWORD)}@`,
);

const DEMO = {
  slug: 'demo-integral',
  email: 'admin@demo-integral.com',
  domain: '@demo-integral.com',
  password: ci ? env.E2E_PASSWORD : 'DemoVamostio2026!',
  legalName: 'Clínica Demo Integral S.A.S.',
  displayName: 'Clínica Demo Integral',
  taxId: '901987654-3',
};

const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function log(section, message = '') {
  console.log(`\n[${section}] ${message}`.trim());
}

function dateOffset(days) {
  const d = new Date(colombiaToday() + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function uploadPlaceholder(bucket, filePath, contentType = 'application/pdf') {
  const content =
    contentType === 'image/png'
      ? Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z1XQAAAAASUVORK5CYII=',
          'base64',
        )
      : buildPdf();
  const { error } = await admin.storage
    .from(bucket)
    .upload(filePath, content, { contentType, upsert: true });
  if (error) console.warn(`  ! Storage ${bucket}/${filePath}: ${error.message}`);
}

function buildPdf() {
  const text = 'OPTIMUS - Documento de demostracion';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length + 40} >>\nstream\nBT /F1 14 Tf 50 780 Td (${text}) Tj ET\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

async function cleanDemo(superuser) {
  const existing = await superuser.query(
    `SELECT id FROM core.tenants WHERE slug = $1`,
    [DEMO.slug],
  );
  if (existing.rows[0]) {
    const tenantId = existing.rows[0].id;
    const users = await superuser.query(
      `SELECT DISTINCT user_id FROM core.memberships WHERE tenant_id = $1
       UNION
       SELECT DISTINCT user_id FROM hr.employees WHERE tenant_id = $1 AND user_id IS NOT NULL`,
      [tenantId],
    );
    await superuser.query(`DELETE FROM core.tenants WHERE id = $1`, [tenantId]);
    for (const row of users.rows) {
      await superuser.query(`DELETE FROM auth.users WHERE id = $1`, [row.user_id]).catch(() => {});
    }
  }
  await superuser
    .query(`DELETE FROM auth.users WHERE email LIKE $1`, [`%${DEMO.domain}`])
    .catch(() => {});
}

async function main() {
  const superuser = new Client({ connectionString: superuserUrl });
  await superuser.connect();
  const pool = new (await import('pg')).Pool({ connectionString: BACKEND_URL, max: 5 });

  if (ci && (await superuser.query('SELECT 1 FROM core.tenants LIMIT 1')).rowCount) {
    throw new Error('La demostración de CI requiere una base nueva.');
  }
  if (!ci) await cleanDemo(superuser);

  log('empresa', 'Creando usuario administrador en Supabase Auth');
  const created = await admin.auth.admin.createUser({
    email: DEMO.email,
    password: DEMO.password,
    email_confirm: true,
    user_metadata: { full_name: 'Administrador Demo Integral' },
  });
  if (created.error || !created.data.user) {
    throw new Error(`No se pudo crear el usuario admin: ${created.error?.message}`);
  }
  const userId = created.data.user.id;
  const tenantId = randomUUID();

  log('empresa', 'Creando tenant, suscripción y membresía');
  await superuser.query(
    `INSERT INTO core.tenants
       (id, slug, legal_name, display_name, tax_id, email, phone, address,
        city, department, country_code, status, risk_level, worker_count,
        timezone, currency, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'CO','active','V',60,
             'America/Bogota','COP',$11,$11)`,
    [
      tenantId,
      DEMO.slug,
      DEMO.legalName,
      DEMO.displayName,
      DEMO.taxId,
      'contacto@demo-integral.com',
      '+57 601 555 0142',
      'Calle 100 # 15-20, Torre Empresarial',
      'Bogotá',
      'Cundinamarca',
      userId,
    ],
  );
  await superuser.query(
    `INSERT INTO billing.subscriptions
       (tenant_id, plan_code, contracted_users, status)
     VALUES ($1,'premium',100,'active')`,
    [tenantId],
  );
  const membership = await superuser.query(
    `INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status)
     VALUES ($1,$2,$3,'Administrador Demo Integral','active')
     RETURNING id`,
    [tenantId, userId, DEMO.email],
  );
  const membershipId = membership.rows[0].id;
  const role = await superuser.query(
    `SELECT id FROM core.roles
      WHERE code = 'company_admin' AND tenant_id IS NULL AND deleted_at IS NULL
      LIMIT 1`,
  );
  const platformAdmin = await superuser.query(
    `SELECT user_id FROM core.platform_admins WHERE status = 'active' LIMIT 1`,
  );
  if (!platformAdmin.rows[0]) throw new Error('No hay superadministrador de plataforma');
  await superuser.query('BEGIN');
  await superuser.query('SELECT app.set_platform_context($1,$2)', [
    platformAdmin.rows[0].user_id,
    'demo-seed',
  ]);
  try {
    await superuser.query(
      `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
       VALUES ($1,$2,$3,NULL)`,
      [tenantId, membershipId, role.rows[0].id],
    );
  } finally {
    await superuser.query('COMMIT');
  }

  // Subir documentos base de demostración
  log('archivos', 'Subiendo documentos PDF/PNG de demostración');
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/demo.pdf`);
  await uploadPlaceholder('job-profiles', `${tenantId}/profiles/demo.pdf`);
  await uploadPlaceholder('sst-evidence', `${tenantId}/demo/evidence.png`, 'image/png');
  await uploadPlaceholder('employee-documents', `${tenantId}/contracts/demo.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/requirements/demo.pdf`);

  // Servicios
  const { updateTenantSettings } = await import('../src/modules/tenant/settings/service.js');
  const { createSite } = await import('../src/modules/tenant/sites/service.js');
  const { createJobProfile } = await import('../src/modules/tenant/job-profiles/service.js');
  const { createArea, createPosition, upsertPlantNeed } = await import('../src/modules/th/organization/service.js');
  const { createEmployee, terminateEmployee, createEmployeeAccount, registerEmployeeDocument } = await import('../src/modules/tenant/employees/service.js');
  const { createTenantUser } = await import('../src/modules/tenant/users/service.js');
  const { listRoles, createRole } = await import('../src/modules/tenant/roles/service.js');
  const { createExam, createRecommendation } = await import('../src/modules/tenant/emo/service.js');
  const { updateHygieneConfig, getHygieneConfig, upsertCharacterization, createAreaEvidence, createMeasurement, createDosimetry, listAlerts, acknowledgeAlert, closeAlert } = await import('../src/modules/tenant/hygiene/service.js');
  const { listRiskMatrix, createRiskAssessment, createRiskControl } = await import('../src/modules/tenant/risks/service.js');
  const { getProfesiogramOverview, saveProfesiogram } = await import('../src/modules/tenant/profesiograms/service.js');
  const { listEppOverview, createEppCatalogItem, adjustEppInventory, upsertEppMatrix, createSpecialItem, createEppInspection, createPurchaseRequest, updatePurchaseStatus, upsertEppBudget, getEppDeliveryContext, identifyBiometric, createEppDelivery } = await import('../src/modules/tenant/epp/service.js');
  const { createRelocation, applyRelocation, cancelRelocation } = await import('../src/modules/tenant/relocations/service.js');
  const { createCommittee, openNominations, addCandidate, updateCandidateStatus, openVoting, castVote, closeVoting, conformCommittee, uploadAct } = await import('../src/modules/tenant/committees/service.js');
  const { getSelfAssessment, updateSelfAssessmentItem, recalculateSelfAssessment, finalizeSelfAssessment } = await import('../src/modules/tenant/sst/service.js');
  const { createEmployeeRequest, reviewEmployeeRequest } = await import('../src/modules/tenant/employee-requests/service.js');
  const { assignShift } = await import('../src/modules/tenant/compliance/service.js');
  const { createRequisition, approveRequisition, createVacancy, publishVacancy, applyToVacancy, listApplications, addStage, decide, hire } = await import('../src/modules/tenant/recruitment/service.js');

  const actor = { tenantId, userId, requestId: 'demo-seed' };
  const eppActor = { ...actor, employeeId: null };

  log('configuración', 'Actualizando marca, contacto y redes');
  await updateTenantSettings(
    pool,
    {
      legal_name: DEMO.legalName,
      display_name: DEMO.displayName,
      email: 'contacto@demo-integral.com',
      phone: '+57 601 555 0142',
      address: 'Calle 100 # 15-20, Torre Empresarial',
      city: 'Bogotá',
      department: 'Cundinamarca',
      logo_url: 'https://placehold.co/240x240/0f766e/ffffff?text=CD',
      primary_color: '#0f766e',
      branding: {
        logo_url: 'https://placehold.co/240x240/0f766e/ffffff?text=CD',
        primary_color: '#0f766e',
        accent_color: '#14b8a6',
      },
      contact: {
        email: 'contacto@demo-integral.com',
        phone: '+57 601 555 0142',
        address: 'Calle 100 # 15-20, Torre Empresarial',
        city: 'Bogotá',
        department: 'Cundinamarca',
      },
      social: {
        website: 'https://demo-integral.vamostio.com',
        instagram: 'https://instagram.com/clinicademointegral',
        linkedin: 'https://linkedin.com/company/clinica-demo-integral',
        whatsapp: '+576015550142',
      },
      notifications: {
        email_enabled: true,
        sms_enabled: false,
        license_warning: true,
        contract_expiry: true,
        invitation_created: true,
      },
      login_message: 'Bienvenido al portal de Clínica Demo Integral. Ingresa con tu cuenta corporativa.',
    },
    { ...actor, canUpdateTenant: true },
  );

  log('sedes', 'Creando cuatro sedes');
  const siteDefinitions = [
    { code: 'PRINCIPAL', name: 'Sede Principal', city: 'Bogotá', department: 'Cundinamarca', risk_level: 'V', status: 'active' },
    { code: 'NORTE', name: 'Sede Norte', city: 'Medellín', department: 'Antioquia', risk_level: 'IV', status: 'active' },
    { code: 'SUR', name: 'Sede Sur', city: 'Cali', department: 'Valle del Cauca', risk_level: 'III', status: 'active' },
    { code: 'ADMIN', name: 'Sede Administrativa', city: 'Chía', department: 'Cundinamarca', risk_level: 'II', status: 'active' },
  ];
  const sites = [];
  for (const site of siteDefinitions) {
    const createdSite = await createSite(pool, site, { ...actor, tenantWide: true });
    sites.push(createdSite);
  }
  await superuser.query(
    `UPDATE core.sites SET is_main = (id = $1), updated_at = now()
      WHERE tenant_id = $2`,
    [sites[0].id, tenantId],
  );

  log('estructura', 'Creando áreas, cargos y necesidades de planta');
  const areaDefinitions = [
    { site: 0, code: 'URG', name: 'Urgencias' },
    { site: 0, code: 'HOSP', name: 'Hospitalización' },
    { site: 0, code: 'QUIRO', name: 'Quirófano' },
    { site: 0, code: 'LAB', name: 'Laboratorio Clínico' },
    { site: 0, code: 'ADM', name: 'Administración' },
    { site: 1, code: 'CONS', name: 'Consulta Externa' },
    { site: 1, code: 'FARM', name: 'Farmacia' },
    { site: 2, code: 'MANT', name: 'Mantenimiento' },
    { site: 2, code: 'TRANS', name: 'Transporte Asistencial' },
    { site: 3, code: 'TH', name: 'Talento Humano' },
    { site: 3, code: 'CAL', name: 'Calidad y Seguridad del Paciente' },
  ];
  const areas = [];
  for (const area of areaDefinitions) {
    const createdArea = await createArea(pool, actor, {
      site_id: sites[area.site].id,
      code: area.code,
      name: area.name,
      description: `Área de ${area.name} de la empresa demo.`,
      status: 'active',
    });
    areas.push({ ...createdArea, ...area });
  }

  const profileDefinitions = [
    { name: 'Médico de urgencias', requirements: ['Médico cirujano', 'Curso ACLS', 'Experiencia en urgencias'] },
    { name: 'Enfermero jefe', requirements: ['Enfermero profesional', 'Curso de liderazgo', 'Experiencia en coordinación'] },
    { name: 'Auxiliar de enfermería', requirements: ['Técnico auxiliar de enfermería', 'Curso de bioseguridad', 'Certificado de vacunas'] },
    { name: 'Cirujano', requirements: ['Médico cirujano', 'Especialización quirúrgica', 'Curso de cirugía segura'] },
    { name: 'Bacteriólogo', requirements: ['Bacteriología', 'Curso de bioseguridad', 'Experiencia en laboratorio'] },
    { name: 'Auxiliar administrativo', requirements: ['Bachiller académico', 'Curso de servicio al cliente'] },
    { name: 'Regente de farmacia', requirements: ['Regente de farmacia', 'Curso de farmacovigilancia'] },
    { name: 'Técnico de mantenimiento', requirements: ['Técnico electrónico', 'Curso de trabajo en alturas', 'Curso de riesgo eléctrico'] },
    { name: 'Conductor de ambulancia', requirements: ['Licencia de conducción C2', 'Curso de primeros auxilios', 'Curso de transporte asistencial'] },
    { name: 'Coordinador SST', requirements: ['Profesional en SST', 'Licencia SST', 'Curso de 50 horas'] },
    { name: 'Nutricionista', requirements: ['Nutrición y dietética', 'Curso de soporte nutricional'] },
    { name: 'Enfermero asistencial', requirements: ['Enfermero profesional', 'Curso de RCP'] },
    { name: 'Auxiliar de laboratorio', requirements: ['Técnico de laboratorio', 'Curso de bioseguridad'] },
    { name: 'Recepcionista', requirements: ['Bachiller académico', 'Curso de atención al usuario'] },
    { name: 'Supervisor de seguridad', requirements: ['Tecnólogo en SST', 'Curso de trabajo en alturas', 'Curso de espacios confinados'] },
    { name: 'Coordinador de calidad', requirements: ['Profesional en salud', 'Curso de auditoría en salud'] },
  ];
  const profiles = [];
  for (const profile of profileDefinitions) {
    const createdProfile = await createJobProfile(
      pool,
      {
        name: profile.name,
        description: `Perfil de cargo demo para ${profile.name}.`,
        is_active: true,
        pdf_path: `${tenantId}/profiles/demo.pdf`,
        pdf_file_name: 'perfil-demo.pdf',
        pdf_size_bytes: 1024,
        requirements: profile.requirements.map((name, index) => ({
          name,
          kind: index === 0 ? 'diploma' : index === 1 ? 'curso' : 'experiencia',
          is_required: true,
          sort_order: index,
          description: `Requisito demostrativo: ${name}`,
        })),
      },
      actor,
    );
    profiles.push(createdProfile);
  }

  const positionDefinitions = [
    { profile: 0, area: 0, name: 'Médico de urgencias', risk: 'V' },
    { profile: 1, area: 1, name: 'Enfermero jefe', risk: 'IV' },
    { profile: 2, area: 1, name: 'Auxiliar de enfermería', risk: 'III' },
    { profile: 3, area: 2, name: 'Cirujano', risk: 'V' },
    { profile: 4, area: 3, name: 'Bacteriólogo', risk: 'III' },
    { profile: 5, area: 4, name: 'Auxiliar administrativo', risk: 'I' },
    { profile: 6, area: 6, name: 'Regente de farmacia', risk: 'II' },
    { profile: 7, area: 7, name: 'Técnico de mantenimiento', risk: 'IV' },
    { profile: 8, area: 8, name: 'Conductor de ambulancia', risk: 'IV' },
    { profile: 9, area: 9, name: 'Coordinador SST', risk: 'III' },
    { profile: 10, area: 5, name: 'Nutricionista', risk: 'II' },
    { profile: 11, area: 5, name: 'Enfermero asistencial', risk: 'III' },
    { profile: 12, area: 3, name: 'Auxiliar de laboratorio', risk: 'II' },
    { profile: 13, area: 4, name: 'Recepcionista', risk: 'I' },
    { profile: 14, area: 7, name: 'Supervisor de seguridad', risk: 'IV' },
    { profile: 15, area: 10, name: 'Coordinador de calidad', risk: 'II' },
  ];
  const positions = [];
  for (const position of positionDefinitions) {
    const createdPosition = await createPosition(pool, actor, {
      name: position.name,
      code: `CAR-${String(positions.length + 1).padStart(3, '0')}`,
      description: `Cargo demo de ${position.name}.`,
      risk_level: position.risk,
      status: 'active',
      job_profile_id: profiles[position.profile].id,
    });
    positions.push({ ...createdPosition, ...position });
  }

  for (const [index, area] of areas.entries()) {
    await upsertPlantNeed(pool, actor, {
      area_id: area.id,
      position_id: positions[index % positions.length].id,
      required_count: 2 + (index % 4),
      notes: 'Necesidad de planta demo',
    });
  }

  log('colaboradores', 'Creando 24 colaboradores');
  const employeeDefinitions = [
    ['Laura', 'García', 'CC', '10101001', 'medico@demo-integral.com', 0, 0, 0, 'active', '2019-02-11'],
    ['Andrés', 'López', 'CC', '10101002', 'enfermera@demo-integral.com', 0, 1, 1, 'active', '2020-05-18'],
    ['Paola', 'Martínez', 'CC', '10101003', 'empleado@demo-integral.com', 0, 1, 2, 'active', '2021-08-02'],
    ['Camila', 'Ramírez', 'CC', '10101004', 'laboratorio@demo-integral.com', 0, 3, 4, 'active', '2022-01-17'],
    ['Felipe', 'Torres', 'CC', '10101005', 'felipe.torres@demo-integral.com', 0, 2, 3, 'active', '2018-09-10'],
    ['Marta', 'Gómez', 'CC', '10101006', 'marta.gomez@demo-integral.com', 0, 4, 5, 'active', '2023-03-06'],
    ['Jorge', 'Díaz', 'CC', '10101007', 'jorge.diaz@demo-integral.com', 2, 7, 7, 'active', '2020-11-23'],
    ['Iván', 'Castro', 'CC', '10101008', 'ivan.castro@demo-integral.com', 2, 8, 8, 'active', '2021-06-14'],
    ['Diana', 'Rojas', 'CC', '10101009', 'sst.coordinador@demo-integral.com', 3, 9, 9, 'active', '2019-07-01'],
    ['Natalia', 'Vargas', 'CC', '10101010', 'natalia.vargas@demo-integral.com', 1, 5, 10, 'active', '2022-10-09'],
    ['Carlos', 'Mendoza', 'CC', '10101011', 'carlos.mendoza@demo-integral.com', 1, 6, 6, 'active', '2021-12-01'],
    ['Ana', 'Beltrán', 'CC', '10101012', 'ana.beltran@demo-integral.com', 0, 1, 2, 'on_leave', '2020-02-24'],
    ['Luis', 'Herrera', 'CC', '10101013', 'luis.herrera@demo-integral.com', 0, 0, 0, 'active', '2023-01-16'],
    ['Sofía', 'Pardo', 'CC', '10101014', 'sofia.pardo@demo-integral.com', 1, 5, 11, 'active', '2022-04-04'],
    ['Ricardo', 'Peña', 'CE', '20102015', 'ricardo.pena@demo-integral.com', 3, 10, 15, 'active', '2021-09-27'],
    ['Juliana', 'Sánchez', 'CC', '10101016', 'juliana.sanchez@demo-integral.com', 3, 10, 13, 'active', '2023-05-15'],
    ['Mateo', 'Cárdenas', 'CC', '10101017', 'mateo.cardenas@demo-integral.com', 2, 7, 14, 'on_leave', '2019-11-11'],
    ['Valentina', 'Ortiz', 'CC', '10101018', 'valentina.ortiz@demo-integral.com', 1, 5, 10, 'active', '2024-02-19'],
    ['Sebastián', 'Navarro', 'CC', '10101019', 'sebastian.navarro@demo-integral.com', 2, 8, 8, 'suspended', '2020-08-31'],
    ['Claudia', 'Rincón', 'CC', '10101020', 'claudia.rincon@demo-integral.com', 0, 4, 5, 'terminated', '2017-03-13'],
    ['Óscar', 'Molina', 'CC', '10101021', 'oscar.molina@demo-integral.com', 2, 7, 7, 'terminated', '2018-06-05'],
    ['Tatiana', 'Suárez', 'CC', '10101022', 'tatiana.suarez@demo-integral.com', 3, 10, 12, 'inactive', '2022-07-18'],
    ['Diego', 'Quintero', 'CC', '10101023', 'diego.quintero@demo-integral.com', 3, 10, 5, 'active', '2024-01-08'],
    ['Marcela', 'Cortés', 'CC', '10101024', 'marcela.cortes@demo-integral.com', 0, 3, 12, 'active', '2023-09-25'],
  ];
  const employees = [];
  for (const [index, item] of employeeDefinitions.entries()) {
    const [firstName, lastName, docType, docNumber, email, siteIndex, areaIndex, positionIndex, status, hireDate] = item;
    let employee;
    try {
      employee = await createEmployee(
        pool,
        {
          site_id: sites[siteIndex].id,
          area_id: areas[areaIndex].id,
          position_id: positions[positionIndex].id,
          job_profile_id: profiles[positions[positionIndex].profile].id,
          document_type: docType,
          document_number: docNumber,
          first_name: firstName,
          last_name: lastName,
          email,
          phone: `+57 300 ${String(1000000 + index * 7919).slice(0, 7)}`,
          hire_date: hireDate,
          employment_status: status === 'terminated' ? 'active' : status,
        },
        actor,
      );
    } catch (error) {
      console.error('EMPLEADO FALLÓ', index, item, 'site', sites[siteIndex]?.name, 'area', areas[areaIndex]?.name, 'pos', positions[positionIndex]?.name);
      throw error;
    }
    employees.push({
      ...employee,
      siteIndex,
      areaIndex,
      positionIndex,
      status,
      hireDate,
      email,
      docNumber,
    });
  }
  const terminatedIndexes = [19, 20];
  for (const index of terminatedIndexes) {
    const employee = employees[index];
    await terminateEmployee(
      pool,
      employee.id,
      { termination_date: dateOffset(-20 - index), termination_reason: 'Retiro voluntario demo', notes: 'Dato de demostración' },
      actor,
    );
  }

  log('contratos', 'Creando contratos, afiliaciones, cumplimiento y documentos');
  const contractIds = new Map();
  for (const [index, employee] of employees.entries()) {
    if (employee.status === 'inactive') continue;
    const contractType = ['indefinido', 'fijo', 'obra_labor', 'aprendizaje', 'prestacion_servicios'][index % 5];
    const startDate = employee.hireDate;
    const endDate = employee.status === 'terminated' ? dateOffset(-20 - index) : contractType === 'fijo' ? dateOffset(180 + index) : null;
    const result = await superuser.query(
      `INSERT INTO hr.contracts
         (tenant_id, employee_id, site_id, contract_number, contract_type,
          start_date, end_date, base_salary_cop, salary_period, work_mode,
          status, signed_at, document_path, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5::app.contract_type,$6,$7,$8,'monthly','onsite',
               $9,now(),$10,$11,$11)
       RETURNING id`,
      [
        tenantId,
        employee.id,
        sites[employee.siteIndex].id,
        `CT-DEMO-${String(index + 1).padStart(3, '0')}`,
        contractType,
        startDate,
        endDate,
        2800000 + index * 350000,
        employee.status === 'terminated' ? 'terminated' : 'active',
        `${tenantId}/contracts/demo.pdf`,
        userId,
      ],
    );
    contractIds.set(employee.id, result.rows[0].id);
    await superuser.query(
      `INSERT INTO hr.employee_lifecycle_events
         (tenant_id, employee_id, event_type, event_date, contract_id, site_id,
          area_id, position_id, job_profile_id, base_salary_cop, reason, created_by)
       VALUES ($1,$2,'hire',$3,$4,$5,$6,$7,$8,$9,'Contratación demo',$10)`,
      [
        tenantId,
        employee.id,
        startDate,
        result.rows[0].id,
        sites[employee.siteIndex].id,
        areas[employee.areaIndex].id,
        positions[employee.positionIndex].id,
        profiles[positions[employee.positionIndex].profile].id,
        2800000 + index * 350000,
        userId,
      ],
    );
    if (employee.status === 'terminated') {
      await superuser.query(
        `INSERT INTO hr.employee_lifecycle_events
           (tenant_id, employee_id, event_type, event_date, contract_id, site_id,
            area_id, position_id, job_profile_id, reason, created_by)
         VALUES ($1,$2,'termination',$3,$4,$5,$6,$7,$8,'Retiro voluntario demo',$9)`,
        [
          tenantId,
          employee.id,
          endDate,
          result.rows[0].id,
          sites[employee.siteIndex].id,
          areas[employee.areaIndex].id,
          positions[employee.positionIndex].id,
          profiles[positions[employee.positionIndex].profile].id,
          userId,
        ],
      );
    }
  }

  const entityNames = {
    eps: ['EPS Sura', 'Nueva EPS', 'Sanitas'],
    arl: ['ARL Positiva', 'ARL Sura'],
    pension: ['Protección Pensiones', 'Porvenir', 'Colpensiones'],
    compensation_fund: ['Compensar', 'Cafam', 'Colsubsidio'],
  };
  for (const [index, employee] of employees.entries()) {
    const rows = await superuser.query(
      `SELECT id, entity_type::text FROM hr.social_security_affiliations
        WHERE tenant_id = $1 AND employee_id = $2 AND deleted_at IS NULL`,
      [tenantId, employee.id],
    );
    for (const row of rows.rows) {
      const list = entityNames[row.entity_type] ?? ['Entidad demo'];
      await superuser.query(
        `UPDATE hr.social_security_affiliations
            SET entity_name = $2,
                affiliation_number = $3,
                start_date = COALESCE(start_date, $4::date),
                status = $5::app.affiliation_status,
                notes = 'Afiliación demo'
          WHERE id = $1`,
        [
          row.id,
          list[index % list.length],
          `AFF-${row.entity_type.toUpperCase()}-${String(index + 1).padStart(3, '0')}`,
          employee.hireDate,
          employee.status === 'terminated' ? 'terminated' : 'active',
        ],
      );
    }
  }

  const mandatoryDocs = [
    ['arl', 'Afiliación ARL', 'arl.pdf'],
    ['eps', 'Afiliación EPS', 'eps.pdf'],
    ['pension', 'Afiliación pensión', 'pension.pdf'],
    ['compensation_fund', 'Afiliación caja de compensación', 'caja.pdf'],
    ['induction', 'Inducción de áreas', 'induccion.pdf'],
    ['certificate', 'Certificado de vinculación', 'certificado.pdf'],
  ];
  for (const [index, employee] of employees.entries()) {
    if (employee.status === 'inactive') continue;
    for (const [type, title, file] of mandatoryDocs) {
      let expiresAt = dateOffset(365 + index * 3);
      if (index === 18 && type === 'eps') expiresAt = dateOffset(-3);
      if (index === 11 && type === 'arl') expiresAt = dateOffset(12);
      await superuser.query(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, contract_id, document_type, responsible_area,
            is_required, blocks_shift, title, file_path, issued_at, expires_at,
            last_uploaded_at, created_by)
         VALUES ($1,$2,$3,$4::app.compliance_document_type,'th',true,true,$5,$6,
                 $7::date,$8::date,now(),$9)`,
        [
          tenantId,
          employee.id,
          contractIds.get(employee.id) ?? null,
          type,
          title,
          `${tenantId}/compliance/${file}`,
          employee.hireDate,
          expiresAt,
          userId,
        ],
      );
    }
    await superuser.query(
      `INSERT INTO hr.document_compliance
         (tenant_id, employee_id, contract_id, document_type, responsible_area,
          is_required, blocks_shift, title, file_path, issued_at, expires_at,
          last_uploaded_at, created_by)
       VALUES
         ($1,$2,$3,'course','sst',false,false,'Curso de bioseguridad',
          $4,$5::date,$6::date,now(),$7),
         ($1,$2,$3,'vaccine','sst',false,false,'Esquema de vacunación',
          $4,$5::date,$6::date,now(),$7)`,
      [
        tenantId,
        employee.id,
        contractIds.get(employee.id) ?? null,
        `${tenantId}/compliance/curso.pdf`,
        employee.hireDate,
        dateOffset(180 + index * 2),
        userId,
      ],
    );

    const requirement = await superuser.query(
      `SELECT r.id
         FROM hr.job_profile_requirements r
        WHERE r.tenant_id = $1 AND r.job_profile_id = $2 AND r.deleted_at IS NULL
        ORDER BY r.sort_order`,
      [tenantId, employees[index].job_profile_id],
    );
    for (const row of index < 12 ? requirement.rows : []) {
      const requirementPath = `${tenantId}/${sites[employee.siteIndex].id}/${employee.id}/requirements/${row.id}.pdf`;
      await uploadPlaceholder('employee-documents', requirementPath);
      try {
        await registerEmployeeDocument(
          pool,
          employee.id,
          {
            requirement_id: row.id,
            issued_at: dateOffset(-5),
            file_name: 'requisito-demo.pdf',
            storage_path: requirementPath,
            mime_type: 'application/pdf',
            size_bytes: 1024,
          },
          actor,
        );
      } catch (error) {
        console.warn(`  ! Documento de requisito ${employee.email}: ${error.message}`);
      }
    }
  }
  await superuser.query('SELECT app.refresh_compliance_statuses($1)', [tenantId]);

  log('cuentas', 'Creando usuarios de gestión y cuentas de colaboradores');
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/curso.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/eps.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/arl.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/pension.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/caja.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/induccion.pdf`);
  await uploadPlaceholder('employee-documents', `${tenantId}/compliance/certificado.pdf`);

  const roles = await listRoles(pool, { ...actor, tenantWide: true });
  const roleByCode = Object.fromEntries(roles.map((role) => [role.code, role]));
  const demoAuditorRole = await createRole(
    pool,
    {
      code: 'demo_auditor',
      name: 'Auditor SST Demo',
      description: 'Rol personalizado de solo lectura para auditoría',
      scope: 'tenant',
      permission_codes: ['sst.read', 'employee.read', 'audit.read', 'report.read', 'job_profile.read'],
    },
    { ...actor, tenantWide: true },
  );
  const managerUsers = [
    ['sst@demo-integral.com', 'Coordinador SST Demo', roleByCode.sst_manager.id],
    ['th@demo-integral.com', 'Jefe de Talento Humano Demo', roleByCode.hr_manager.id],
    ['nomina@demo-integral.com', 'Jefe de Nómina Demo', roleByCode.nm_manager.id],
    ['auditor@demo-integral.com', 'Auditor SST Demo', demoAuditorRole.id],
  ];
  const users = [];
  for (const [email, fullName, roleId] of managerUsers) {
    try {
      const user = await createTenantUser(
        pool,
        actor,
        {
          email,
          full_name: fullName,
          password: DEMO.password,
          role_id: roleId,
          site_id: null,
        },
      );
      users.push(user);
    } catch (error) {
      console.warn(`  ! Usuario ${email}: ${error.message}`);
    }
  }

  const accountEmployees = [0, 1, 2, 3, 8];
  for (const index of accountEmployees) {
    try {
      const account = await createEmployeeAccount(
        pool,
        employees[index].id,
        actor,
        { password: DEMO.password },
      );
      users.push(account);
    } catch (error) {
      console.warn(`  ! Cuenta colaborador ${employees[index].email}: ${error.message}`);
    }
  }

  log('base', `Empresa ${DEMO.displayName} creada con ${employees.length} colaboradores y ${users.length} usuarios`);

  const safe = async (label, fn) => {
    try {
      return await fn();
    } catch (error) {
      console.warn(`  ! ${label}: ${error.message}`);
      return null;
    }
  };
  const accountByEmployee = new Map(
    users.filter((user) => user.employee_id).map((user) => [user.employee_id, user]),
  );
  const currentYear = colombiaYear();

  log('página pública', 'Publicando página institucional y vacantes');
  await superuser.query(`DELETE FROM core.public_pages WHERE tenant_id = $1`, [tenantId]);
  await superuser.query(
    `INSERT INTO core.public_pages
       (tenant_id, slug, title, description, content, seo, status, published_at, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,'published',now(),$7,$7)`,
    [
      tenantId,
      DEMO.slug,
      DEMO.displayName,
      'Atención humana, segura y oportuna para toda la familia.',
      JSON.stringify({
        hero: {
          title: DEMO.displayName,
          subtitle: 'Atención humana, segura y oportuna',
          image: 'https://placehold.co/1200x600/0f766e/ffffff?text=Clinica+Demo+Integral',
        },
        about:
          'Somos una institución prestadora de servicios de salud con atención de urgencias, hospitalización, cirugía, laboratorio y consulta externa.',
        services: [
          { title: 'Urgencias 24/7', description: 'Atención inmediata con equipo interdisciplinario.' },
          { title: 'Hospitalización', description: 'Habitaciones confortables y vigilancia médica permanente.' },
          { title: 'Cirugía', description: 'Quirófanos equipados con estándares de seguridad.' },
          { title: 'Laboratorio clínico', description: 'Resultados oportunos y confiables.' },
          { title: 'Consulta externa', description: 'Especialidades médicas y programas de promoción.' },
        ],
        contact: {
          email: 'contacto@demo-integral.com',
          phone: '+57 601 555 0142',
          address: 'Calle 100 # 15-20, Torre Empresarial',
          city: 'Bogotá',
          department: 'Cundinamarca',
        },
        cta: { label: 'Ingresar al portal', url: '/login' },
      }),
      JSON.stringify({
        title: `${DEMO.displayName} · Salud segura`,
        description: 'IPS con atención de urgencias, hospitalización, cirugía y laboratorio.',
      }),
      userId,
    ],
  );

  log('higiene', 'Configurando factores, áreas, mediciones y dosimetría');
  const hygieneConfig = await getHygieneConfig(pool, actor);
  await updateHygieneConfig(pool, actor, hygieneConfig.items.map((item) => item.code)).catch(
    (error) => console.warn(`  ! Config higiene: ${error.message}`),
  );
  const hygieneAreaMeta = {
    URG: { process: 'Atención de urgencias y triage', hazards: 'Ruido, biológico, ergonómico', radiation: false },
    HOSP: { process: 'Hospitalización y cuidado de pacientes', hazards: 'Biológico, ergonómico, químico', radiation: false },
    QUIRO: { process: 'Cirugías programadas y de urgencia', hazards: 'Radiaciones ionizantes, químico, biológico', radiation: true },
    LAB: { process: 'Procesamiento de muestras clínicas', hazards: 'Biológico, químico, ruido', radiation: true },
    ADM: { process: 'Gestión administrativa', hazards: 'Psicosocial, visual', radiation: false },
    CONS: { process: 'Consulta médica especializada', hazards: 'Biológico, ergonómico', radiation: false },
    FARM: { process: 'Dispensación de medicamentos', hazards: 'Químico, ergonómico', radiation: false },
    MANT: { process: 'Mantenimiento preventivo y correctivo', hazards: 'Eléctrico, alturas, ruido', radiation: false },
    TRANS: { process: 'Transporte asistencial de pacientes', hazards: 'Tránsito, vibración, ergonómico', radiation: false },
    TH: { process: 'Gestión de talento humano', hazards: 'Psicosocial, visual', radiation: false },
    CAL: { process: 'Auditoría y seguridad del paciente', hazards: 'Psicosocial, biológico', radiation: false },
  };
  for (const area of areas) {
    const meta = hygieneAreaMeta[area.code] ?? {};
    await safe(`caracterización ${area.code}`, () =>
      upsertCharacterization(pool, actor, area.id, {
        is_radiation_area: Boolean(meta.radiation),
        process_description: meta.process ?? 'Proceso demo',
        worker_count: 3 + (area.id.charCodeAt(0) % 8),
        work_schedule: 'Lunes a viernes, jornada diurna',
        hazards: meta.hazards ?? 'Peligros demo',
        last_inspection_at: dateOffset(-45),
        status: 'characterized',
      }),
    );
  }
  for (const area of areas.slice(0, 4)) {
    const evidencePath = `${tenantId}/areas/${area.id}/evidence/evidencia.png`;
    await uploadPlaceholder('sst-evidence', evidencePath, 'image/png');
    await safe(`evidencia ${area.code}`, () =>
      createAreaEvidence(pool, actor, area.id, {
        kind: 'photo',
        title: `Evidencia fotográfica ${area.name}`,
        description: 'Registro visual de condiciones del área.',
        file_path: evidencePath,
        file_name: 'evidencia.png',
        mime_type: 'image/png',
        size_bytes: 2048,
        captured_at: dateOffset(-10),
      }),
    );
  }
  const measurementPlan = [
    [0, 'noise', 92, 'dB(A)', 'Sala de espera'],
    [1, 'noise', 78, 'dB(A)', 'Estación de enfermería'],
    [2, 'illumination', 250, 'lux', 'Quirófano 1'],
    [3, 'chemical', 1.5, 'ppm', 'Área de reactivos'],
    [4, 'temperature', 30, '°C', 'Oficinas administrativas'],
    [5, 'illumination', 220, 'lux', 'Consultorio 3'],
    [6, 'temperature', 26, '°C', 'Farmacia'],
    [7, 'vibration', 6, 'm/s²', 'Taller de mantenimiento'],
    [8, 'noise', 88, 'dB(A)', 'Ambulancia'],
    [9, 'illumination', 300, 'lux', 'Oficina de TH'],
    [10, 'non_ionizing', 6, 'mW/cm²', 'Sala de radiología'],
    [1, 'thermal_stress', 32, '°C', 'Hospitalización'],
  ];
  for (const [areaIndex, factor, value, unit, point] of measurementPlan) {
    await safe(`medición ${factor} ${areas[areaIndex].code}`, () =>
      createMeasurement(pool, actor, {
        area_id: areas[areaIndex].id,
        factor,
        value,
        measured_at: dateOffset(-5 - (areaIndex % 8)),
        measurement_point: point,
        instrument: 'Equipo calibrado demo',
        method: 'Medición directa',
        duration_minutes: 15,
        conditions: 'Jornada normal',
        agent:
          factor === 'chemical'
            ? 'Formol'
            : factor === 'non_ionizing'
              ? 'Lámpara UV'
              : factor === 'thermal_stress'
                ? 'WBGT'
                : null,
        limit_value:
          factor === 'chemical'
            ? 1
            : factor === 'non_ionizing'
              ? 10
              : factor === 'thermal_stress'
                ? 28
                : null,
        limit_reference:
          factor === 'chemical'
            ? 'Límite de exposición ocupacional demo'
            : factor === 'non_ionizing'
              ? 'Límite de exposición a UV demo'
              : factor === 'thermal_stress'
                ? 'Límite WBGT demo'
                : null,
        unit,
        notes: 'Medición de demostración',
      }),
    );
  }
  for (const [areaIndex, employeeIndex, month, dose] of [
    [2, 0, 1, 2.4],
    [3, 3, 2, 1.8],
    [2, 4, 3, 0.9],
  ]) {
    await safe(`dosimetría ${employeeIndex}`, () =>
      createDosimetry(pool, actor, {
        area_id: areas[areaIndex].id,
        employee_id: employees[employeeIndex].id,
        year: currentYear,
        month,
        dose_msv: dose,
        measured_at: dateOffset(-30),
        provider: 'Dosimetría Demo',
        notes: 'Registro mensual de demostración',
      }),
    );
  }
  const hygieneAlerts = await listAlerts(pool, actor, {}).catch(() => ({ items: [] }));
  if (hygieneAlerts.items[0]) {
    await safe('reconocer alerta', () =>
      acknowledgeAlert(pool, actor, hygieneAlerts.items[0].id, 'Se instaló aislamiento y EPP auditivo.'),
    );
    await safe('cerrar alerta', () =>
      closeAlert(pool, actor, hygieneAlerts.items[0].id, 'Verificado y cerrado por SST.'),
    );
  }

  log('GTC 45', 'Creando matriz de riesgos y controles');
  const matrix = await listRiskMatrix(pool, actor);
  const hazardByCode = new Map(matrix.hazards.map((hazard) => [hazard.code, hazard]));
  const riskDefinitions = [
    [0, 0, 'BIO-05', 'Atención de pacientes con exposición a fluidos', 4, 4],
    [1, 1, 'BIO-01', 'Cuidado de pacientes con infecciones respiratorias', 4, 4],
    [1, 2, 'BIO-M03', 'Movilización manual de pacientes', 5, 4],
    [2, 3, 'FIS-05', 'Apoyo en procedimientos con rayos X', 4, 5],
    [2, 3, 'QUI-02', 'Exposición a vapores anestésicos', 3, 5],
    [3, 4, 'BIO-02', 'Manipulación de muestras biológicas', 4, 4],
    [3, 12, 'QUI-06', 'Preparación de reactivos corrosivos', 3, 4],
    [4, 5, 'PSI-01', 'Carga mental por atención al público', 3, 3],
    [4, 13, 'PSI-03', 'Trabajo en jornadas extendidas', 3, 4],
    [5, 10, 'BIO-01', 'Consulta de pacientes con síntomas respiratorios', 3, 3],
    [5, 11, 'BIO-M02', 'Movimientos repetitivos en digitación', 3, 3],
    [6, 6, 'QUI-03', 'Almacenamiento de medicamentos y gases', 3, 4],
    [7, 7, 'SEG-02', 'Mantenimiento de equipos eléctricos', 4, 5],
    [7, 7, 'SEG-04', 'Trabajo en alturas en infraestructura', 4, 5],
    [7, 14, 'FIS-01', 'Uso de herramientas y compresores', 4, 4],
    [8, 8, 'SEG-06', 'Conducción de ambulancia en tráfico', 4, 5],
    [8, 8, 'FIS-04', 'Vibración del vehículo', 3, 4],
    [9, 9, 'PSI-02', 'Atención de casos de acoso laboral', 2, 4],
    [9, 9, 'BIO-M01', 'Posturas prolongadas en oficina', 3, 3],
    [10, 15, 'PSI-01', 'Auditoría de procesos y metas', 3, 3],
    [10, 15, 'SEG-03', 'Desplazamientos en área hospitalaria', 2, 3],
    [3, 12, 'BIO-04', 'Exposición a parásitos en muestras', 3, 4],
    [7, 14, 'NAT-01', 'Sismo durante la jornada laboral', 2, 5],
    [4, 5, 'SEG-07', 'Incendio en área administrativa', 2, 4],
  ];
  const risks = [];
  for (const [areaIndex, positionIndex, hazardCode, task, probability, consequence] of riskDefinitions) {
    const hazard = hazardByCode.get(hazardCode);
    if (!hazard) continue;
    const createdRisk = await safe(`riesgo ${hazardCode}`, () =>
      createRiskAssessment(pool, actor, {
        site_id: sites[areas[areaIndex].site].id,
        area_id: areas[areaIndex].id,
        position_id: positions[positionIndex].id,
        hazard_id: hazard.id,
        process: areas[areaIndex].name,
        task,
        exposure_route: hazardCode.startsWith('BIO') ? 'Inhalatoria, dérmica' : 'Directa',
        workers_exposed: 2 + (risks.length % 8),
        probability,
        consequence,
        existing_controls: 'Controles administrativos y EPP básico',
        evaluation_date: dateOffset(-60 + (risks.length % 20)),
        review_date: dateOffset(180 + risks.length),
        status: 'activo',
        notes: 'Evaluación de demostración GTC 45',
      }),
    );
    if (createdRisk) risks.push(createdRisk);
  }
  for (const [index, risk] of risks.slice(0, 14).entries()) {
    const controlTypes = ['eliminacion', 'sustitucion', 'ingenieria', 'administrativo', 'epp'];
    await safe(`control riesgo ${index}`, () =>
      createRiskControl(pool, actor, risk.id, {
        control_type: controlTypes[index % controlTypes.length],
        description: `Control de demostración para ${risk.hazard_name}`,
        hierarchy_order: (index % 5) + 1,
        responsible: index % 2 === 0 ? 'Coordinador SST' : 'Jefe de área',
        due_date: dateOffset(30 + index * 5),
        status: index % 3 === 0 ? 'verificado' : 'en_ejecucion',
        notes: 'Control GTC 45 demo',
      }),
    );
  }

  log('profesiograma', 'Creando profesiogramas por cargo');
  const profesiogramOverview = await getProfesiogramOverview(pool, actor);
  const paraclinicalByCode = new Map(
    profesiogramOverview.paraclinicals.map((item) => [item.code, item]),
  );
  const paraclinicalIds = (...codes) =>
    codes.map((code) => paraclinicalByCode.get(code)?.id).filter(Boolean);
  for (const [index, position] of positions.entries()) {
    const positionRisks = risks
      .filter((risk) => risk.position_id === position.id)
      .slice(0, 4)
      .map((risk) => risk.id);
    const exams = [
      {
        exam_type: 'ingreso',
        is_required: true,
        paraclinical_ids: paraclinicalIds('AUDIO', 'VISIO', index % 3 === 0 ? 'ESPIRO' : 'CUADRO'),
      },
      {
        exam_type: 'periodica',
        frequency_months: 12,
        is_required: true,
        paraclinical_ids: paraclinicalIds('AUDIO', 'VISIO', 'ORINA'),
      },
      {
        exam_type: 'egreso',
        is_required: true,
        paraclinical_ids: paraclinicalIds('AUDIO', 'VISIO'),
      },
    ];
    if (index % 4 === 0) {
      exams.push({
        exam_type: 'reubicacion',
        is_required: true,
        paraclinical_ids: paraclinicalIds('ESPIRO', 'EKG'),
      });
    }
    await safe(`profesiograma ${position.name}`, () =>
      saveProfesiogram(pool, actor, {
        position_id: position.id,
        effective_from: dateOffset(-180),
        notes: `Profesiograma demo para ${position.name}`,
        exams,
        risk_ids: positionRisks,
      }),
    );
  }

  log('EMO', 'Creando exámenes médicos y recomendaciones');
  const examByEmployee = new Map();
  for (const [index, employee] of employees.entries()) {
    if (!contractIds.has(employee.id)) continue;
    const isTerminated = employee.status === 'terminated';
    const examType = isTerminated
      ? 'egreso'
      : index % 9 === 0
        ? 'reubicacion'
        : index % 7 === 0
          ? 'post_incapacidad'
          : index % 5 === 0
            ? 'periodica'
            : 'ingreso';
    const concept =
      index === 5 ? 'no_apto' : index === 12 ? 'aplazado' : index === 1 || index === 9 ? 'apto_con_restricciones' : 'apto';
    const exam = await safe(`EMO ${employee.email}`, () =>
      createExam(pool, actor, {
        employee_id: employee.id,
        site_id: sites[employee.siteIndex].id,
        area_id: areas[employee.areaIndex].id,
        exam_type: examType,
        status: 'finished',
        performed_date: dateOffset(-30 - index * 4),
        provider_name: 'IPS Demo Integral',
        concept,
        result_summary:
          concept === 'no_apto'
            ? 'No apto temporal, requiere valoración especializada'
            : concept === 'aplazado'
              ? 'Pendiente de resultados'
              : 'Apto para el cargo con recomendaciones',
        document_path: `${tenantId}/compliance/demo.pdf`,
        next_exam_date: isTerminated ? null : dateOffset(365 - index * 12),
        notes: 'EMO de demostración',
      }),
    );
    if (exam) examByEmployee.set(employee.id, exam);
  }
  for (const index of [1, 9, 12, 4]) {
    const employee = employees[index];
    const exam = examByEmployee.get(employee.id);
    if (!exam) continue;
    await safe(`recomendación ${employee.email}`, () =>
      createRecommendation(pool, actor, {
        exam_id: exam.id,
        employee_id: employee.id,
        kind: index === 4 ? 'recommendation' : 'restriction',
        description:
          index === 1
            ? 'Evitar turnos nocturnos por tres meses'
            : index === 9
              ? 'Realizar pausas activas cada dos horas'
              : index === 12
                ? 'Requiere valoración por medicina laboral'
                : 'Mantener seguimiento nutricional',
        is_permanent: false,
        start_date: dateOffset(-20),
        end_date: index === 12 ? dateOffset(15) : dateOffset(90),
        max_risk_level: index === 1 ? 'III' : null,
        notes: 'Recomendación de demostración',
      }),
    );
  }

  log('EPP', 'Creando catálogo, inventario, matriz, seriales y compras');
  const { eppCatalogSchema } = await import('../src/modules/tenant/epp/schemas.js');
  const extraEpp = [
    {
      code: 'EPP-CARETA',
      name: 'Careta facial',
      category: 'visual',
      unit: 'unidad',
      is_special: false,
      requires_serial: false,
      requires_inspection: false,
      inspection_frequency_days: null,
      useful_life_days: 365,
      min_stock: 2,
      reorder_point: 5,
      reference_unit_cost: 45000,
      notes: 'Protección facial para procedimientos',
    },
    {
      code: 'EPP-PROTECTOR-SOLAR',
      name: 'Protector solar industrial',
      category: 'otro',
      unit: 'unidad',
      is_special: false,
      requires_serial: false,
      requires_inspection: false,
      inspection_frequency_days: null,
      useful_life_days: 180,
      min_stock: 5,
      reorder_point: 10,
      reference_unit_cost: 32000,
      notes: 'Protección para trabajo exterior',
    },
    {
      code: 'EPP-OVEROL',
      name: 'Overol de protección',
      category: 'cuerpo',
      unit: 'unidad',
      is_special: false,
      requires_serial: false,
      requires_inspection: false,
      inspection_frequency_days: null,
      useful_life_days: 365,
      min_stock: 3,
      reorder_point: 6,
      reference_unit_cost: 85000,
      notes: 'Overol para áreas de laboratorio y mantenimiento',
    },
    {
      code: 'EPP-BOTAS-DIEL',
      name: 'Botas dieléctricas',
      category: 'electrico',
      unit: 'par',
      is_special: true,
      requires_serial: true,
      requires_inspection: true,
      inspection_frequency_days: 180,
      useful_life_days: 365,
      min_stock: 1,
      reorder_point: 2,
      reference_unit_cost: 260000,
      notes: 'Calzado dieléctrico para mantenimiento eléctrico',
    },
  ];
  for (const item of extraEpp) {
    await safe(`catálogo ${item.code}`, () => createEppCatalogItem(pool, eppActor, eppCatalogSchema.parse(item)));
  }
  const eppOverview = await listEppOverview(pool, eppActor);
  const eppByCode = new Map(eppOverview.catalog.map((item) => [item.code, item]));
  const inventoryPlan = [
    ['EPP-CASCO', 15, 8, 0, 25],
    ['EPP-GAFAS', 12, 6, 3, 18],
    ['EPP-AUDITIVO', 10, 4, 2, 20],
    ['EPP-RESPIRADOR', 8, 5, 1, 25],
    ['EPP-GUANTES', 50, 30, 10, 80],
    ['EPP-BOTAS', 12, 5, 2, 20],
    ['EPP-CHALECO', 6, 3, 0, 15],
    ['EPP-ARNES', 2, 1, 0, 3],
    ['EPP-PLOMADO', 1, 0, 0, 1],
    ['EPP-DIELECTRICO', 2, 1, 1, 2],
    ['EPP-CARETA', 5, 2, 1, 8],
    ['EPP-OVEROL', 4, 2, 0, 8],
  ];
  for (const [code, ...quantities] of inventoryPlan) {
    const epp = eppByCode.get(code);
    if (!epp) continue;
    for (const [siteIndex, quantity] of quantities.entries()) {
      if (!quantity) continue;
      await safe(`inventario ${code} sede ${siteIndex}`, () =>
        adjustEppInventory(pool, eppActor, {
          site_id: sites[siteIndex].id,
          epp_id: epp.id,
          quantity,
          unit_cost: Number(epp.reference_unit_cost ?? 0),
          movement_type: 'entrada',
          notes: 'Inventario inicial demo',
        }),
      );
    }
  }
  const matrixPlan = [
    [0, ['EPP-GUANTES', 'EPP-RESPIRADOR', 'EPP-GAFAS']],
    [1, ['EPP-GUANTES', 'EPP-RESPIRADOR', 'EPP-GAFAS']],
    [2, ['EPP-GUANTES', 'EPP-RESPIRADOR', 'EPP-GAFAS']],
    [3, ['EPP-GUANTES', 'EPP-RESPIRADOR', 'EPP-GORRO']],
    [4, ['EPP-GUANTES', 'EPP-GAFAS', 'EPP-OVEROL']],
    [5, ['EPP-GAFAS', 'EPP-GUANTES']],
    [6, ['EPP-GUANTES', 'EPP-GAFAS', 'EPP-OVEROL']],
    [7, ['EPP-CASCO', 'EPP-GUANTES', 'EPP-BOTAS', 'EPP-ARNES']],
    [8, ['EPP-CHALECO', 'EPP-GUANTES', 'EPP-BOTAS']],
    [9, ['EPP-GAFAS', 'EPP-GUANTES']],
    [10, ['EPP-GUANTES', 'EPP-GAFAS', 'EPP-OVEROL']],
    [11, ['EPP-GUANTES', 'EPP-RESPIRADOR', 'EPP-GAFAS']],
    [12, ['EPP-GUANTES', 'EPP-GAFAS', 'EPP-OVEROL']],
    [13, ['EPP-GAFAS']],
    [14, ['EPP-CASCO', 'EPP-GUANTES', 'EPP-BOTAS', 'EPP-ARNES']],
    [15, ['EPP-GAFAS', 'EPP-GUANTES']],
  ];
  for (const [positionIndex, codes] of matrixPlan) {
    for (const code of codes) {
      const epp = eppByCode.get(code);
      if (!epp) continue;
      await safe(`matriz ${positions[positionIndex].name} ${code}`, () =>
        upsertEppMatrix(pool, eppActor, {
          position_id: positions[positionIndex].id,
          epp_id: epp.id,
          quantity: 1,
          is_required: true,
          replacement_frequency_days: 180,
          notes: 'Matriz de EPP demo',
        }),
      );
    }
  }
  const specialPlans = [
    ['EPP-ARNES', 2, 'ARN-DEMO-001', dateOffset(500), dateOffset(30), 'operativo'],
    ['EPP-ARNES', 2, 'ARN-DEMO-002', dateOffset(-10), dateOffset(-5), 'vencido'],
    ['EPP-PLOMADO', 0, 'PLOM-DEMO-001', dateOffset(700), dateOffset(60), 'operativo'],
    ['EPP-DIELECTRICO', 2, 'DIEL-DEMO-001', dateOffset(300), dateOffset(90), 'operativo'],
    ['EPP-DIELECTRICO', 2, 'DIEL-DEMO-002', dateOffset(300), dateOffset(20), 'operativo'],
  ];
  const specialItems = [];
  for (const [code, siteIndex, serial, expiration, _inspection, state] of specialPlans) {
    const epp = eppByCode.get(code);
    if (!epp) continue;
    const item = await safe(`serial ${serial}`, () =>
      createSpecialItem(pool, eppActor, {
        epp_id: epp.id,
        site_id: sites[siteIndex].id,
        serial_number: serial,
        asset_tag: serial.replace('DEMO-', 'ACT-'),
        manufacture_date: dateOffset(-400),
        expiration_date: expiration,
        inspection_frequency_days: 180,
        notes: 'EPP especial de demostración',
      }),
    );
    if (item) specialItems.push({ ...item, state, code });
  }
  for (const [index, item] of specialItems.slice(0, 3).entries()) {
    await safe(`inspección ${index}`, () =>
      createEppInspection(pool, eppActor, item.id, {
        inspection_type: index === 1 ? 'funcional' : 'visual',
        inspected_at: dateOffset(-5),
        inspector_name: 'Inspector SST Demo',
        result: index === 1 ? 'aprobado_con_observaciones' : 'aprobado',
        findings: index === 1 ? 'Se recomienda revisión de costuras' : 'Sin hallazgos',
        next_inspection_at: dateOffset(180),
        certificate_number: `CERT-DEMO-${index + 1}`,
        notes: 'Inspección de demostración',
      }),
    );
  }

  await superuser.query(
    `UPDATE sst.epp_catalog
        SET reference_unit_cost = CASE code
          WHEN 'EPP-CASCO' THEN 45000
          WHEN 'EPP-GAFAS' THEN 25000
          WHEN 'EPP-AUDITIVO' THEN 15000
          WHEN 'EPP-RESPIRADOR' THEN 12000
          WHEN 'EPP-GUANTES' THEN 28000
          WHEN 'EPP-BOTAS' THEN 180000
          WHEN 'EPP-CHALECO' THEN 35000
          WHEN 'EPP-ARNES' THEN 260000
          WHEN 'EPP-PLOMADO' THEN 450000
          WHEN 'EPP-DIELECTRICO' THEN 260000
          ELSE reference_unit_cost
        END,
        updated_at = now()
      WHERE tenant_id = $1`,
    [tenantId],
  );
  await superuser.query(
    `UPDATE sst.epp_inventory i
        SET unit_cost = e.reference_unit_cost
       FROM sst.epp_catalog e
      WHERE i.tenant_id = $1 AND e.id = i.epp_id AND i.unit_cost = 0`,
    [tenantId],
  );

  const budget = await safe('presupuesto', () =>
    upsertEppBudget(pool, eppActor, currentYear, 50000000, 'Presupuesto anual demo de EPP'),
  );  const purchaseDefinitions = [
    { code: 'EPP-GUANTES', quantity: 40, unitCost: 28000, advance: ['cotizado', 'aprobado', 'comprado', 'en_bodega'] },
    { code: 'EPP-CASCO', quantity: 15, unitCost: 42000, advance: ['cotizado', 'aprobado'] },
    { code: 'EPP-BOTAS', quantity: 10, unitCost: 180000, advance: ['cotizado'] },
    { code: 'EPP-RESPIRADOR', quantity: 60, unitCost: 12000, advance: [] },
  ];
  for (const purchase of purchaseDefinitions) {
    const epp = eppByCode.get(purchase.code);
    if (!epp) continue;
    const created = await safe(`compra ${purchase.code}`, () =>
      createPurchaseRequest(pool, eppActor, {
        site_id: sites[0].id,
        budget_id: budget?.id ?? null,
        supplier: 'Proveedor Demo Integral',
        quote_number: `COT-DEMO-${purchase.code}`,
        expected_delivery: dateOffset(15),
        notes: 'Solicitud de compra demo',
        items: [{ epp_id: epp.id, quantity: purchase.quantity, unit_cost: purchase.unitCost }],
      }),
    );
    if (!created) continue;
    for (const status of purchase.advance) {
      await safe(`compra ${purchase.code} ${status}`, () =>
        updatePurchaseStatus(pool, eppActor, created.id, status, sites[0].id, `Cambio a ${status} demo`),
      );
    }
  }

  log('entregas', 'Registrando entregas de EPP con biometría y comprobante');
  for (const employeeIndex of [0, 1, 2, 6]) {
    const employee = employees[employeeIndex];
    const context = await safe(`contexto EPP ${employee.email}`, () =>
      getEppDeliveryContext(pool, eppActor, employee.id),
    );
    if (!context) continue;
    const standard = context.epp_items.find(
      (item) => !item.is_special && !item.requires_serial && item.stock >= item.quantity,
    );
    const special = context.epp_items.find(
      (item) => (item.is_special || item.requires_serial) && item.special_items.length > 0,
    );
    const chosen = employeeIndex === 6 && special ? special : standard;
    if (!chosen) continue;
    const biometric = await safe(`biometría ${employee.email}`, () =>
      identifyBiometric(pool, eppActor, {
        employee_id: employee.id,
        device_id: 'DEMO-TERMINAL-01',
        device_model: 'Lector demo',
        app_version: 'demo-1.0',
        provider: 'mock',
      }),
    );
    if (!biometric) continue;
    await safe(`entrega ${employee.email}`, () =>
      createEppDelivery(pool, eppActor, {
        idempotency_key: `demo-${employee.id}-${Date.now()}`,
        delivery_reason: 'dotacion',
        employee_id: employee.id,
        site_id: sites[employee.siteIndex].id,
        area_id: areas[employee.areaIndex].id,
        position_id: positions[employee.positionIndex].id,
        biometric_verification_id: biometric.verification_id,
        device_id: 'DEMO-TERMINAL-01',
        app_version: 'demo-1.0',
        emo_acknowledged: context.warnings.some((warning) => warning.includes('EMO')),
        notes: 'Entrega de demostración',
        items: [
          chosen.is_special || chosen.requires_serial
            ? { epp_id: chosen.epp_id, special_item_id: chosen.special_items[0].id, quantity: 1 }
            : { epp_id: chosen.epp_id, quantity: 1 },
        ],
        checklist: context.checklist_template.map((item) => ({
          item_code: item.code,
          completed: true,
        })),
      }),
    );
  }

  log('reubicaciones', 'Creando reubicaciones en distintos estados');
  const relocationPlans = [
    [5, 4, 13, 'apply'],
    [10, 10, 15, 'cancel'],
    [15, 4, 5, 'pending'],
  ];
  for (const [employeeIndex, areaIndex, positionIndex, action] of relocationPlans) {
    const relocation = await safe(`reubicación ${employeeIndex}`, () =>
      createRelocation(pool, actor, {
        employee_id: employees[employeeIndex].id,
        destination_site_id: sites[areas[areaIndex].site].id,
        destination_area_id: areas[areaIndex].id,
        destination_position_id: positions[positionIndex].id,
        reason: 'Reubicación de demostración',
        effective_date: dateOffset(1),
        compatibility_confirmed: true,
        compatibility_notes: 'Validado por SST para la demostración',
        document_path: `${tenantId}/compliance/demo.pdf`,
      }),
    );
    if (!relocation) continue;
    if (action === 'apply') {
      await safe('aplicar reubicación', () => applyRelocation(pool, actor, relocation.id));
    } else if (action === 'cancel') {
      await safe('cancelar reubicación', () => cancelRelocation(pool, actor, relocation.id));
    }
  }

  log('comités', 'Creando COPASST y comité de convivencia');
  const committeeActor = { ...actor, employeeId: null };
  const copasst = await safe('crear COPASST', () =>
    createCommittee(pool, committeeActor, {
      type: 'copasst',
      year: currentYear,
      force_voluntary: false,
      notes: 'COPASST de demostración',
    }),
  );
  if (copasst) {
    await safe('abrir postulaciones COPASST', () => openNominations(pool, committeeActor, copasst.id));
    const candidateIds = [];
    for (const employeeIndex of [0, 1, 2, 3]) {
      const view = await safe(`postular ${employeeIndex}`, () =>
        addCandidate(pool, committeeActor, copasst.id, {
          employee_id: employees[employeeIndex].id,
          bio: `Candidato demo ${employeeIndex + 1}`,
          motivation: 'Representar a los trabajadores',
        }),
      );
      const candidate = view?.candidates?.find(
        (item) => item.employee_id === employees[employeeIndex].id,
      );
      if (candidate) candidateIds.push(candidate.id);
    }
    for (const candidateId of candidateIds) {
      await safe('aprobar candidato', () =>
        updateCandidateStatus(pool, committeeActor, copasst.id, candidateId, 'approved'),
      );
    }
    await safe('abrir votación COPASST', () => openVoting(pool, committeeActor, copasst.id));
    for (const [index, employeeIndex] of [0, 1, 2, 3].entries()) {
      const account = accountByEmployee.get(employees[employeeIndex].id);
      const candidateId = candidateIds[index % candidateIds.length];
      if (!account || !candidateId) continue;
      await safe(`voto ${employeeIndex}`, () =>
        castVote(
          pool,
          { ...committeeActor, employeeId: employees[employeeIndex].id, userId: account.user_id },
          copasst.id,
          candidateId,
        ),
      );
    }
    const closed = await safe('cerrar votación COPASST', () =>
      closeVoting(pool, committeeActor, copasst.id),
    );
    if (closed) {
      const conformed = await safe('conformar COPASST', () =>
        conformCommittee(pool, committeeActor, copasst.id, {
          employer_members: [
            { employee_id: employees[4].id, seat: 'principal' },
            { employee_id: employees[5].id, seat: 'alternate' },
          ],
          president_employee_id: employees[4].id,
          secretary_employee_id: employees[5].id,
          act_date: dateOffset(0),
          notes: 'Conformación de demostración',
        }),
      );
      if (conformed) {
        const actPath = `${tenantId}/committees/${copasst.id}/acts/acta-demo.pdf`;
        await uploadPlaceholder('sst-evidence', actPath);
        await safe('acta COPASST', () =>
          uploadAct(pool, committeeActor, copasst.id, {
            file_path: actPath,
            file_name: 'acta-demo.pdf',
          }),
        );
      }
    }
  }
  const convivencia = await safe('crear convivencia', () =>
    createCommittee(pool, committeeActor, {
      type: 'convivencia',
      year: currentYear,
      force_voluntary: false,
      notes: 'Comité de convivencia de demostración',
    }),
  );
  if (convivencia) {
    await safe('postulaciones convivencia', () => openNominations(pool, committeeActor, convivencia.id));
    for (const employeeIndex of [2, 3, 4]) {
      const view = await safe(`postular convivencia ${employeeIndex}`, () =>
        addCandidate(pool, committeeActor, convivencia.id, {
          employee_id: employees[employeeIndex].id,
          bio: `Candidato convivencia demo ${employeeIndex + 1}`,
          motivation: 'Promover la convivencia laboral',
          eligibility_declared: true,
        }),
      );
      const candidate = view?.candidates?.find(
        (item) => item.employee_id === employees[employeeIndex].id,
      );
      if (candidate && employeeIndex < 4) {
        await safe('aprobar candidato convivencia', () =>
          updateCandidateStatus(pool, committeeActor, convivencia.id, candidate.id, 'approved'),
        );
      }
    }
  }

  log('estándares', 'Cargando responsables, política y custodia de historias clínicas');
  const responsibilitySeed = [
    {
      audience: 'sst_responsible',
      employee: employees[8],
      responsibility:
        'Diseñar, implementar, mantener y mejorar el Sistema de Gestión de Seguridad y Salud en el Trabajo, rindiendo cuentas anualmente a la alta dirección.',
    },
    {
      audience: 'manager',
      employee: employees[4],
      responsibility:
        'Aprobar los recursos del SG-SST, revisar el desempeño anual y garantizar el cumplimiento legal de la empresa.',
    },
    {
      audience: 'all_workers',
      employee: null,
      responsibility:
        'Cumplir las normas de seguridad, reportar actos y condiciones inseguras, usar correctamente los EPP y participar en las actividades de SST.',
    },
    {
      audience: 'standard',
      employee: employees[8],
      standard_code: '1.1.2',
      responsibility:
        'Mantener actualizada la matriz de responsabilidades por rol y verificar su divulgación a todos los trabajadores.',
    },
  ];
  for (const item of responsibilitySeed) {
    await superuser.query(
      `INSERT INTO sst.responsibility_assignments
         (tenant_id, standard_code, audience, employee_id, responsibility,
          signed_date, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        tenantId,
        item.standard_code ?? null,
        item.audience,
        item.employee?.id ?? null,
        item.responsibility,
        dateOffset(-30),
        userId,
      ],
    );
  }
  const standardEvidenceSeed = [
    ['1.1.1', 'Acto de designación del responsable SST', 'Asamblea de socios'],
    ['1.1.2', 'Matriz de responsabilidades SST firmada', 'Alta dirección'],
    ['2.1.1', 'Política de Seguridad y Salud en el Trabajo', 'Alta dirección'],
    ['3.1.5', 'Convenio de custodia de historias clínicas', 'IPS Salud Ocupacional Demo'],
  ];
  for (const [code, title, entity] of standardEvidenceSeed) {
    const filePath = `${tenantId}/standards/${code}.pdf`;
    await uploadPlaceholder('sst-evidence', filePath);
    await superuser.query(
      `INSERT INTO sst.standard_evidence
         (tenant_id, standard_code, title, entity_name, file_path, file_name,
          signed_date, uploaded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        tenantId,
        code,
        title,
        entity,
        filePath,
        `${code}.pdf`,
        dateOffset(-30),
        userId,
      ],
    );
  }

  log('autoevaluación', 'Generando autoevaluación vigente y un ciclo histórico finalizado');
  const selfAssessment = await safe('autoevaluación actual', () =>
    getSelfAssessment(pool, actor, { year: currentYear }),
  );
  if (selfAssessment) {
    const statuses = ['compliant', 'partial', 'non_compliant', 'not_applicable'];
    for (const [index, item] of selfAssessment.items.slice(0, 18).entries()) {
      await safe(`estándar ${item.code}`, () =>
        updateSelfAssessmentItem(pool, actor, item.id, {
          status: statuses[index % statuses.length],
          evidence: 'Evidencia cargada desde la empresa demo.',
          responsible: index % 2 === 0 ? 'Coordinador SST' : 'Jefe de área',
          due_date: dateOffset(30 + index),
          notes: 'Evaluación de demostración',
        }),
      );
    }
    await safe('recalcular autoevaluación', () =>
      recalculateSelfAssessment(pool, actor, currentYear),
    );
  }
  const previousYear = currentYear - 1;
  const historical = await safe('autoevaluación histórica', () =>
    getSelfAssessment(pool, actor, { year: previousYear }),
  );
  if (historical) {
    await superuser.query(
      `UPDATE sst.self_assessment_items
          SET status = 'not_applicable',
              score = 0,
              source = 'manual',
              manual_override = true
        WHERE assessment_id = $1
          AND is_applicable
          AND status = 'pending'`,
      [historical.assessment.id],
    );
    await safe('finalizar autoevaluación histórica', () =>
      finalizeSelfAssessment(pool, actor, previousYear),
    );
  }

  log('novedades', 'Creando solicitudes y notificaciones');
  const requestTypes = ['permiso', 'vacaciones', 'incapacidad', 'licencia', 'otro'];
  for (const [index, employeeIndex] of [0, 1, 2].entries()) {
    const employee = employees[employeeIndex];
    const account = accountByEmployee.get(employee.id);
    if (!account) continue;
    for (let number = 0; number < 2; number += 1) {
      const requestPath = `${tenantId}/${sites[employee.siteIndex].id}/${employee.id}/requests/soporte-${index}-${number}.pdf`;
      await uploadPlaceholder('employee-documents', requestPath);
      await safe(`novedad ${employee.email} ${number}`, () =>
        createEmployeeRequest(
          pool,
          {
            request_type: requestTypes[(index + number) % requestTypes.length],
            subject: `Novedad demo ${number + 1}`,
            description: 'Solicitud creada para probar el flujo de novedades.',
            start_date: dateOffset(2 + index),
            end_date: dateOffset(2 + index + number),
            document_path: requestPath,
            document_name: 'soporte.pdf',
            document_mime: 'application/pdf',
            document_size: 2048,
          },
          { tenantId, userId: account.user_id, requestId: 'demo-seed' },
        ),
      );
    }
  }
  if (selfAssessment) {
    // Revisar las dos primeras novedades con el administrador.
    const pending = await superuser.query(
      `SELECT id FROM hr.employee_requests
        WHERE tenant_id = $1 AND status = 'pending' AND deleted_at IS NULL
        ORDER BY created_at LIMIT 2`,
      [tenantId],
    );
    for (const [index, row] of pending.rows.entries()) {
      await safe(`revisar novedad ${index}`, () =>
        reviewEmployeeRequest(
          pool,
          row.id,
          {
            decision: index === 0 ? 'approved' : 'rejected',
            review_notes: index === 0 ? 'Aprobada en demo' : 'Rechazada en demo',
          },
          actor,
        ),
      );
    }
  }

  log('turnos', 'Asignando turnos');
  for (let index = 0; index < 10; index += 1) {
    const employee = employees[index];
    if (employee.status === 'terminated' || employee.status === 'inactive') continue;
    await safe(`turno ${employee.email}`, () =>
      assignShift(pool, actor, {
        employee_id: employee.id,
        site_id: sites[employee.siteIndex].id,
        shift_date: dateOffset(1 + (index % 3)),
        start_time: index % 2 === 0 ? '06:00' : '14:00',
        end_time: index % 2 === 0 ? '14:00' : '22:00',
        notes: 'Turno de demostración',
      }),
    );
  }

  if (ci) {
    // La suite recorre el filtro de periódicos programados y abre el detalle
    // de una nómina calculada. No aprobar ni pagar el periodo de prueba.
    const employee = employees[0];
    await createExam(pool, actor, {
      employee_id: employee.id,
      site_id: sites[employee.siteIndex].id,
      area_id: areas[employee.areaIndex].id,
      exam_type: 'periodica',
      status: 'scheduled',
      scheduled_date: dateOffset(7),
    });
    const { createPayrollPeriod, calculatePayrollPeriod } = await import(
      '../src/modules/tenant/payroll/service.js'
    );
    const [year, month] = colombiaToday().split('-').map(Number);
    const period = await createPayrollPeriod(pool, actor, { year, month });
    await calculatePayrollPeriod(pool, actor, period.id);
  }

  log('reclutamiento', 'Creando requisiciones, vacantes, postulaciones y contratación');
  const requisitionData = [
    { position: 0, area: 0, status: 'approve', title: 'Médico de urgencias adicional' },
    { position: 2, area: 1, status: 'approve', title: 'Auxiliar de enfermería turno noche' },
    { position: 7, area: 7, status: 'reject', title: 'Técnico de mantenimiento biomédico' },
  ];
  const requisitions = [];
  for (const [index, req] of requisitionData.entries()) {
    const created = await safe(`requisición ${index}`, () =>
      createRequisition(pool, actor, {
        site_id: sites[areas[req.area].site].id,
        area_id: areas[req.area].id,
        position_id: positions[req.position].id,
        job_profile_id: profiles[positions[req.position].profile].id,
        title: req.title,
        description: 'Requisición de personal de demostración',
        positions_requested: 1,
        need_type: 'vacante',
        requested_date: dateOffset(-15),
        salary_min: 3000000,
        salary_max: 6500000,
        justification: 'Crecimiento de la operación demo',
      }),
    );
    if (created) {
      requisitions.push(created);
      await safe(`decisión requisición ${index}`, () =>
        approveRequisition(pool, actor, created.id, req.status === 'approve'),
      );
    }
  }
  const approvedRequisitions = requisitions.slice(0, 2);
  const vacancyData = [
    {
      requisition: approvedRequisitions[0]?.id ?? null,
      slug: 'medico-urgencias-demo',
      title: 'Médico de urgencias',
      publish: true,
      description: 'Únete a nuestro equipo de urgencias.',
      requirements: 'Médico cirujano con experiencia en urgencias.',
    },
    {
      requisition: approvedRequisitions[1]?.id ?? null,
      slug: 'auxiliar-enfermeria-demo',
      title: 'Auxiliar de enfermería',
      publish: true,
      description: 'Atención de pacientes en hospitalización.',
      requirements: 'Técnico auxiliar de enfermería con curso de bioseguridad.',
    },
    {
      requisition: null,
      slug: 'regente-farmacia-demo',
      title: 'Regente de farmacia',
      publish: false,
      description: 'Vacante en borrador para farmacia.',
      requirements: 'Regente de farmacia.',
    },
    {
      requisition: null,
      slug: 'conductor-ambulancia-demo',
      title: 'Conductor de ambulancia',
      publish: false,
      description: 'Vacante cerrada para transporte asistencial.',
      requirements: 'Licencia C2 y curso de primeros auxilios.',
    },
  ];
  const vacancies = [];
  for (const vacancy of vacancyData) {
    const created = await safe(`vacante ${vacancy.slug}`, () =>
      createVacancy(pool, actor, {
        requisition_id: vacancy.requisition,
        slug: vacancy.slug,
        title: vacancy.title,
        description: vacancy.description,
        requirements: vacancy.requirements,
        benefits: 'Contrato con todas las prestaciones de ley.',
      }),
    );
    if (!created) continue;
    vacancies.push({ ...created, ...vacancy });
    if (vacancy.publish) {
      await safe(`publicar ${vacancy.slug}`, () =>
        publishVacancy(pool, actor, created.id, true),
      );
    }
  }
  if (vacancies[3]) {
    await safe('publicar y cerrar vacante', async () => {
      await publishVacancy(pool, actor, vacancies[3].id, true);
      await publishVacancy(pool, actor, vacancies[3].id, false);
    });
  }
  const candidateData = [
    ['María', 'Restrepo', 'CC', '30101001', 'maria.restrepo@example.com', vacancies[0]?.slug],
    ['Juan', 'Salazar', 'CC', '30101002', 'juan.salazar@example.com', vacancies[0]?.slug],
    ['Luisa', 'Fernández', 'CC', '30101003', 'luisa.fernandez@example.com', vacancies[0]?.slug],
    ['Pedro', 'Morales', 'CC', '30101004', 'pedro.morales@example.com', vacancies[1]?.slug],
    ['Sara', 'Gutiérrez', 'CC', '30101005', 'sara.gutierrez@example.com', vacancies[1]?.slug],
  ];
  for (const [index, [first, last, docType, document, email, vacancySlug]] of candidateData.entries()) {
    if (!vacancySlug) continue;
    await safe(`postulación ${email}`, () =>
      applyToVacancy(pool, DEMO.slug, vacancySlug, {
        document_type: docType,
        document_number: document,
        first_name: first,
        last_name: last,
        email,
        phone: `+57 300 200 ${String(1000 + index)}`,
      }),
    );
  }
  const applications = await listApplications(pool, actor).catch(() => ({ items: [] }));
  if (applications.items[0]) {
    await safe('etapa de selección', () =>
      addStage(pool, actor, applications.items[0].id, {
        stage_name: 'Entrevista técnica',
        status: 'passed',
        notes: 'Cumple el perfil',
      }),
    );
    for (let step = 0; step < 5; step += 1) {
      await safe(`avance selección ${step}`, () =>
        decide(pool, actor, applications.items[0].id, {
          decision: 'advance',
          reason: 'Avance de demostración',
        }),
      );
    }
    await safe('contratar candidato', () =>
      hire(pool, actor, applications.items[0].id, {
        employee: {
          site_id: sites[0].id,
          area_id: areas[0].id,
          position_id: positions[0].id,
          job_profile_id: profiles[0].id,
          document_type: candidateData[0][2],
          document_number: candidateData[0][3],
          first_name: candidateData[0][0],
          last_name: candidateData[0][1],
          email: candidateData[0][4],
          phone: '+57 300 200 1000',
          hire_date: dateOffset(0),
        },
        contract_type: 'indefinido',
        contract_file_path: `${tenantId}/contracts/demo.pdf`,
        start_date: dateOffset(0),
        salary: 6500000,
      }),
    );
  }
  if (applications.items[1]) {
    await safe('rechazar postulación', () =>
      decide(pool, actor, applications.items[1].id, {
        decision: 'reject',
        reason: 'No cumple el perfil para la demo',
      }),
    );
  }
  if (applications.items[2]) {
    await safe('avanzar postulación', () =>
      decide(pool, actor, applications.items[2].id, {
        decision: 'advance',
        reason: 'Continúa en el proceso',
      }),
    );
    await safe('avanzar postulación 2', () =>
      decide(pool, actor, applications.items[2].id, {
        decision: 'advance',
        reason: 'Continúa en el proceso',
      }),
    );
  }

  log('resumen', 'Consultando conteos finales');
  const counts = await superuser.query(
    `SELECT
       (SELECT count(*)::int FROM core.sites WHERE tenant_id=$1 AND deleted_at IS NULL) AS sites,
       (SELECT count(*)::int FROM core.areas WHERE tenant_id=$1 AND deleted_at IS NULL) AS areas,
       (SELECT count(*)::int FROM core.positions WHERE tenant_id=$1 AND deleted_at IS NULL) AS positions,
       (SELECT count(*)::int FROM hr.employees WHERE tenant_id=$1 AND deleted_at IS NULL) AS employees,
       (SELECT count(*)::int FROM hr.contracts WHERE tenant_id=$1 AND deleted_at IS NULL) AS contracts,
       (SELECT count(*)::int FROM hr.social_security_affiliations WHERE tenant_id=$1 AND deleted_at IS NULL) AS affiliations,
       (SELECT count(*)::int FROM hr.document_compliance WHERE tenant_id=$1 AND deleted_at IS NULL) AS compliance,
       (SELECT count(*)::int FROM sst.occupational_exams WHERE tenant_id=$1 AND deleted_at IS NULL) AS exams,
       (SELECT count(*)::int FROM sst.risk_assessments WHERE tenant_id=$1 AND deleted_at IS NULL) AS risks,
       (SELECT count(*)::int FROM sst.profesiograms WHERE tenant_id=$1 AND deleted_at IS NULL) AS profesiograms,
       (SELECT count(*)::int FROM sst.epp_inventory WHERE tenant_id=$1) AS inventory,
       (SELECT count(*)::int FROM sst.epp_special_items WHERE tenant_id=$1) AS special_items,
       (SELECT count(*)::int FROM sst.epp_deliveries WHERE tenant_id=$1) AS deliveries,
       (SELECT count(*)::int FROM sst.committees WHERE tenant_id=$1 AND deleted_at IS NULL) AS committees,
       (SELECT count(*)::int FROM hr.employee_requests WHERE tenant_id=$1 AND deleted_at IS NULL) AS requests,
       (SELECT count(*)::int FROM nm.shift_assignments WHERE tenant_id=$1 AND deleted_at IS NULL) AS shifts,
       (SELECT count(*)::int FROM hr.vacancies WHERE tenant_id=$1 AND deleted_at IS NULL) AS vacancies,
       (SELECT count(*)::int FROM hr.applications WHERE tenant_id=$1 AND deleted_at IS NULL) AS applications`,
    [tenantId],
  );
  console.log('  Contadores demo:', counts.rows[0]);

  globalThis.__demo = {
    superuser,
    pool,
    tenantId,
    userId,
    sites,
    areas,
    positions,
    profiles,
    employees,
    contractIds,
    users,
    actor,
    eppActor,
    services: {
      createExam, createRecommendation,
      updateHygieneConfig, upsertCharacterization, createAreaEvidence, createMeasurement, createDosimetry, listAlerts, acknowledgeAlert, closeAlert,
      listRiskMatrix, createRiskAssessment, createRiskControl,
      getProfesiogramOverview, saveProfesiogram,
      listEppOverview, createEppCatalogItem, adjustEppInventory, upsertEppMatrix, createSpecialItem, createEppInspection, createPurchaseRequest, updatePurchaseStatus, upsertEppBudget, getEppDeliveryContext, identifyBiometric, createEppDelivery,
      createRelocation, applyRelocation, cancelRelocation,
      createCommittee, openNominations, addCandidate, updateCandidateStatus, openVoting, castVote, closeVoting, conformCommittee, uploadAct,
      getSelfAssessment, updateSelfAssessmentItem, recalculateSelfAssessment, finalizeSelfAssessment,
      createEmployeeRequest, reviewEmployeeRequest,
      assignShift,
      createRequisition, approveRequisition, createVacancy, publishVacancy, applyToVacancy, listApplications, addStage, decide, hire,
      updateTenantSettings,
    },
  };
}

main()
  .then(async () => {
    const demo = globalThis.__demo;
    if (demo?.superuser) await demo.superuser.end();
    if (demo?.pool) await demo.pool.end();
    if (!process.env.SKIP_DEMO_INDICATORS) {
      const { spawnSync } = await import('node:child_process');
      const indicators = spawnSync(
        process.execPath,
        [
          path.join(backendRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
          path.join(backendRoot, 'scripts', 'apply-demo-indicators.ts'),
        ],
        {
          cwd: backendRoot,
          stdio: 'inherit',
          env: process.env,
        },
      );
      if (indicators.status !== 0) {
        console.warn(
          '  ! No se pudieron aplicar los datos demo de indicadores. Ejecuta: npx tsx scripts/apply-demo-indicators.ts',
        );
      }
    }
    console.log('\nListo. Empresa demo creada.');
    console.log(`  Portal:  http://localhost:5173/empresa/${DEMO.slug}/login`);
    console.log(`  Admin:   ${DEMO.email}`);
    console.log(`  Usuarios: sst@, th@, nomina@, auditor@, medico@, enfermera@, empleado@, laboratorio@, sst.coordinador@ (todos ${DEMO.domain} con la misma clave)`);
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('\nERROR:', error);
    const demo = globalThis.__demo;
    if (demo?.superuser) await demo.superuser.end().catch(() => {});
    if (demo?.pool) await demo.pool.end().catch(() => {});
    process.exit(1);
  });
