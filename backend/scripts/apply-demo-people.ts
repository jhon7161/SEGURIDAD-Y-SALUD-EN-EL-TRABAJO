// @ts-nocheck
/**
 * Carga perfiles sociodemográficos, tallas y casos de estabilidad laboral
 * en la empresa demo existente. Es idempotente.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { createClient } from '@supabase/supabase-js';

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
const superuser = new Client({ connectionString: superuserUrl });
await superuser.connect();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function buildPdf(text) {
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

async function upload(filePath, text) {
  const { error } = await admin.storage
    .from('employee-documents')
    .upload(filePath, buildPdf(text), {
      contentType: 'application/pdf',
      upsert: true,
    });
  if (error) throw new Error(error.message);
}

function dateOffset(days) {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

const FEMALE_NAMES = new Set([
  'Ana', 'Camila', 'Claudia', 'Diana', 'Juliana', 'Laura', 'Marcela',
  'María', 'Marta', 'Natalia', 'Paola', 'Sofía', 'Tatiana', 'Valentina',
]);
const MARITAL = ['soltero', 'casado', 'union_libre', 'separado', 'viudo'];
const EDUCATION = ['primaria', 'secundaria', 'tecnico', 'tecnologo', 'universitario', 'posgrado'];
const HOUSING = ['propia', 'arriendo', 'familiar', 'otra'];
const BLOOD = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const SHIRTS = ['S', 'M', 'L', 'XL'];
const PANTS = ['30', '32', '34', '36'];
const BOOTS = ['38', '39', '40', '41', '42', '43'];

try {
  const tenant = await superuser.query(
    `SELECT id, created_by FROM core.tenants WHERE slug = 'demo-integral'`,
  );
  if (!tenant.rows[0]) throw new Error('No existe la empresa demo');
  const tenantId = tenant.rows[0].id;
  const userId = tenant.rows[0].created_by;

  // Campo adicional configurable para demostrar la flexibilidad por empresa.
  await superuser.query(
    `INSERT INTO hr.sociodemographic_fields
       (tenant_id, code, label, field_type, options, help_text, is_required, sort_order)
     SELECT $1, 'medio_transporte', 'Medio de transporte', 'select',
            '["caminando","bicicleta","moto","carro","transporte_publico"]'::jsonb,
            '¿Cómo te movilizas principalmente al trabajo?', false, 110
      WHERE NOT EXISTS (
        SELECT 1 FROM hr.sociodemographic_fields
         WHERE tenant_id = $1 AND code = 'medio_transporte' AND deleted_at IS NULL
      )`,
    [tenantId],
  );

  const employees = await superuser.query(
    `SELECT id, site_id, first_name, last_name, email, birth_date
       FROM hr.employees
      WHERE tenant_id = $1 AND deleted_at IS NULL
        AND employment_status NOT IN ('terminated', 'inactive')
      ORDER BY first_name, last_name`,
    [tenantId],
  );

  let profiles = 0;
  for (let index = 0; index < employees.rows.length; index += 1) {
    const employee = employees.rows[index];
    const gender = FEMALE_NAMES.has(employee.first_name) ? 'F' : 'M';
    const city = ['Bogotá', 'Medellín', 'Cali', 'Barranquilla'][index % 4];
    const department = ['Cundinamarca', 'Antioquia', 'Valle del Cauca', 'Atlántico'][index % 4];
    await superuser.query(
      `UPDATE hr.employees
          SET gender = $3,
              phone = $4,
              home_address = $5,
              city = $6,
              department = $7,
              emergency_contact_name = $8,
              emergency_contact_phone = $9
        WHERE id = $1 AND tenant_id = $2`,
      [
        employee.id,
        tenantId,
        gender,
        `+57 300 555 01${String(index).padStart(2, '0')}`,
        `Calle ${10 + index} # ${20 + index}-${30 + index}`,
        city,
        department,
        `Contacto ${employee.first_name}`,
        `+57 310 555 02${String(index).padStart(2, '0')}`,
      ],
    );
    const disability = index % 11 === 0;
    const data = {
      marital_status: MARITAL[index % MARITAL.length],
      education_level: EDUCATION[index % EDUCATION.length],
      stratum: 1 + (index % 4),
      ethnicity: index % 7 === 0 ? 'afrocolombiano' : 'mestizo',
      disability,
      disability_type: disability ? (index % 2 === 0 ? 'fisica' : 'visual') : null,
      dependents_count: index % 3,
      housing_type: HOUSING[index % HOUSING.length],
      blood_type: BLOOD[index % BLOOD.length],
      allergies: index % 9 === 0 ? 'Alergia a penicilina' : null,
      medio_transporte: ['transporte_publico', 'moto', 'caminando', 'carro', 'bicicleta'][index % 5],
    };
    const shirt = SHIRTS[index % SHIRTS.length];
    const pants = PANTS[index % PANTS.length];
    const boots = BOOTS[index % BOOTS.length];
    await superuser.query(
      `INSERT INTO hr.employee_sociodemographic_profiles
         (tenant_id, employee_id, data, shirt_size, pants_size, boot_size,
          completed_at, updated_by)
       VALUES ($1,$2,$3::jsonb,$4,$5,$6, now(), $7)
       ON CONFLICT (tenant_id, employee_id) DO UPDATE SET
         data = EXCLUDED.data,
         shirt_size = EXCLUDED.shirt_size,
         pants_size = EXCLUDED.pants_size,
         boot_size = EXCLUDED.boot_size,
         completed_at = EXCLUDED.completed_at,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        tenantId,
        employee.id,
        JSON.stringify(data),
        shirt,
        pants,
        boots,
        userId,
      ],
    );
    profiles += 1;
  }

  const paola = employees.rows.find((e) => e.email === 'empleado@demo-integral.com');
  const carlos = employees.rows.find((e) => e.email === 'carlos.mendoza@demo-integral.com');
  const andres = employees.rows.find((e) => e.email === 'enfermera@demo-integral.com');
  const camila = employees.rows.find((e) => e.email === 'laboratorio@demo-integral.com');

  const cases = [
    paola && {
      employee: paola,
      case_type: 'embarazo',
      description:
        'Trabajadora reporta embarazo. Se activan ajustes de puesto, pausas y protección de maternidad.',
      start_date: dateOffset(-70),
      pregnancy_due_date: dateOffset(150),
      protection_start_date: dateOffset(-70),
      protection_end_date: dateOffset(240),
      status: 'protected',
    },
    carlos && {
      employee: carlos,
      case_type: 'prepensionado',
      description:
        'Colaborador a menos de tres años de la edad de pensión. Se garantiza estabilidad y acompañamiento.',
      start_date: dateOffset(-120),
      pension_expected_date: dateOffset(900),
      protection_start_date: dateOffset(-120),
      protection_end_date: dateOffset(900),
      status: 'protected',
    },
    andres && {
      employee: andres,
      case_type: 'discapacidad',
      description:
        'Colaborador con discapacidad física. Se realizan ajustes razonables y seguimiento de accesibilidad.',
      start_date: dateOffset(-200),
      disability_type: 'fisica',
      disability_percentage: 35,
      protection_start_date: dateOffset(-200),
      status: 'protected',
    },
    camila && {
      employee: camila,
      case_type: 'discapacidad',
      description:
        'Reporte en revisión para verificar soporte y definir ajustes razonables.',
      start_date: dateOffset(-12),
      disability_type: 'visual',
      disability_percentage: 20,
      protection_start_date: dateOffset(-12),
      status: 'under_review',
    },
  ].filter(Boolean);

  let inserted = 0;
  for (const item of cases) {
    const exists = await superuser.query(
      `SELECT 1 FROM hr.labor_stability_cases
        WHERE tenant_id = $1 AND employee_id = $2 AND case_type = $3
          AND deleted_at IS NULL LIMIT 1`,
      [tenantId, item.employee.id, item.case_type],
    );
    if (exists.rows[0]) continue;
    const filePath = `${tenantId}/${item.employee.site_id}/${item.employee.id}/stability/${item.case_type}.pdf`;
    await upload(filePath, `Soporte de estabilidad laboral - ${item.case_type}`);
    await superuser.query(
      `INSERT INTO hr.labor_stability_cases
         (tenant_id, employee_id, case_type, description, start_date,
          pregnancy_due_date, pension_expected_date, protection_start_date,
          protection_end_date, disability_type, disability_percentage, status,
          support_document_path, support_document_name, support_document_mime,
          support_document_size, reported_by, reviewed_by, reviewed_at,
          review_notes, metadata)
       VALUES ($1,$2,$3,$4,$5::date,$6::date,$7::date,$8::date,$9::date,
               $10,$11,$12,$13,$14,'application/pdf',1024,$15,$15,now(),
               'Caso demostrativo revisado por talento humano.',
               '{"source":"demo"}'::jsonb)`,
      [
        tenantId,
        item.employee.id,
        item.case_type,
        item.description,
        item.start_date,
        item.pregnancy_due_date ?? null,
        item.pension_expected_date ?? null,
        item.protection_start_date,
        item.protection_end_date ?? null,
        item.disability_type ?? null,
        item.disability_percentage ?? null,
        item.status,
        filePath,
        `${item.case_type}.pdf`,
        userId,
      ],
    );
    inserted += 1;
  }

  console.log('Perfiles sociodemográficos cargados:', profiles);
  console.log('Casos de estabilidad cargados:', inserted);

  // Responsables de área para el mapa operativo de sedes y áreas.
  const managerAssignments = [
    { area: 'Administración', first: 'Juliana', last: 'Sánchez' },
    { area: 'Calidad y Seguridad del Paciente', first: 'Diego', last: 'Quintero' },
    { area: 'Talento Humano', first: 'Diana', last: 'Rojas' },
    { area: 'Consulta Externa', first: 'Natalia', last: 'Vargas' },
    { area: 'Farmacia', first: 'Carlos', last: 'Mendoza' },
    { area: 'Hospitalización', first: 'Ana', last: 'Beltrán' },
    { area: 'Laboratorio Clínico', first: 'Camila', last: 'Ramírez' },
    { area: 'Quirófano', first: 'Felipe', last: 'Torres' },
    { area: 'Urgencias', first: 'Laura', last: 'García' },
    { area: 'Mantenimiento', first: 'Jorge', last: 'Díaz' },
    { area: 'Transporte Asistencial', first: 'Iván', last: 'Castro' },
  ];
  let managersAssigned = 0;
  for (const assignment of managerAssignments) {
    const result = await superuser.query(
      `UPDATE core.areas a
          SET manager_employee_id = e.id,
              updated_at = now()
         FROM hr.employees e
        WHERE a.tenant_id = $1
          AND a.name = $2
          AND a.deleted_at IS NULL
          AND e.tenant_id = a.tenant_id
          AND e.first_name = $3
          AND e.last_name = $4
          AND e.deleted_at IS NULL
          AND e.employment_status NOT IN ('terminated', 'inactive')`,
      [tenantId, assignment.area, assignment.first, assignment.last],
    );
    managersAssigned += result.rowCount ?? 0;
  }
  console.log('Responsables de área asignados:', managersAssigned);
  console.log('Tenant:', tenantId);
} finally {
  await superuser.end();
}
