// @ts-nocheck
/** Carga responsables y evidencias de estándares en la empresa demo existente. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { createClient } from '@supabase/supabase-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(here, '..', '.env.local');
const raw = fs.readFileSync(envPath, 'utf8');
const env = Object.fromEntries(
  raw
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

async function upload(filePath) {
  const { error } = await admin.storage
    .from('sst-evidence')
    .upload(filePath, buildPdf(), { contentType: 'application/pdf', upsert: true });
  if (error) throw new Error(error.message);
}

function dateOffset(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

try {
  const tenant = await superuser.query(
    `SELECT id, created_by FROM core.tenants WHERE slug = 'demo-integral'`,
  );
  if (!tenant.rows[0]) throw new Error('No existe la empresa demo');
  const tenantId = tenant.rows[0].id;
  const userId = tenant.rows[0].created_by;
  const employees = await superuser.query(
    `SELECT id, email, first_name, last_name FROM hr.employees
      WHERE tenant_id = $1 AND email IN
        ('sst.coordinador@demo-integral.com','felipe.torres@demo-integral.com')
      ORDER BY email`,
    [tenantId],
  );
  const sstEmployee = employees.rows.find((e) => e.email.startsWith('sst.'));
  const managerEmployee = employees.rows.find((e) => e.email.startsWith('felipe.'));
  if (!sstEmployee || !managerEmployee) throw new Error('Faltan colaboradores demo');

  const responsibilities = [
    ['sst_responsible', null, sstEmployee.id, 'Diseñar, implementar, mantener y mejorar el Sistema de Gestión de Seguridad y Salud en el Trabajo, rindiendo cuentas anualmente a la alta dirección.'],
    ['manager', null, managerEmployee.id, 'Aprobar los recursos del SG-SST, revisar el desempeño anual y garantizar el cumplimiento legal de la empresa.'],
    ['all_workers', null, null, 'Cumplir las normas de seguridad, reportar actos y condiciones inseguras, usar correctamente los EPP y participar en las actividades de SST.'],
    ['standard', '1.1.2', sstEmployee.id, 'Mantener actualizada la matriz de responsabilidades por rol y verificar su divulgación a todos los trabajadores.'],
  ];
  for (const [audience, standardCode, employeeId, text] of responsibilities) {
    const exists = await superuser.query(
      `SELECT 1 FROM sst.responsibility_assignments r
        WHERE r.tenant_id=$1 AND r.audience=$2
          AND r.standard_code IS NOT DISTINCT FROM $3
          AND r.employee_id IS NOT DISTINCT FROM $4
          AND r.deleted_at IS NULL
        LIMIT 1`,
      [tenantId, audience, standardCode, employeeId],
    );
    if (exists.rows[0]) continue;
    await superuser.query(
      `INSERT INTO sst.responsibility_assignments
         (tenant_id, standard_code, audience, employee_id, responsibility, signed_date, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [tenantId, standardCode, audience, employeeId, text, dateOffset(-30), userId],
    );
  }

  const evidence = [
    ['1.1.1', 'Acto de designación del responsable SST', 'Asamblea de socios'],
    ['1.1.2', 'Matriz de responsabilidades SST firmada', 'Alta dirección'],
    ['2.1.1', 'Política de Seguridad y Salud en el Trabajo', 'Alta dirección'],
    ['3.1.5', 'Convenio de custodia de historias clínicas', 'IPS Salud Ocupacional Demo'],
  ];
  for (const [code, title, entity] of evidence) {
    const filePath = `${tenantId}/standards/${code}.pdf`;
    await upload(filePath);
    const exists = await superuser.query(
      `SELECT 1 FROM sst.standard_evidence e
        WHERE e.tenant_id=$1 AND e.standard_code=$2 AND e.title=$3 AND e.deleted_at IS NULL
        LIMIT 1`,
      [tenantId, code, title],
    );
    if (exists.rows[0]) continue;
    await superuser.query(
      `INSERT INTO sst.standard_evidence
         (tenant_id, standard_code, title, entity_name, file_path, file_name, signed_date, uploaded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [tenantId, code, title, entity, filePath, `${code}.pdf`, dateOffset(-30), userId],
    );
  }

  // Completar datos sociodemográficos y controles para que la demo muestre
  // el potencial de la evidencia automática.
  await superuser.query(
    `UPDATE hr.employees
        SET birth_date = COALESCE(
              birth_date,
              make_date(
                1980 + (abs(hashtext(document_number)::bigint) % 18)::int,
                1 + (abs(hashtext(document_number)::bigint) % 12)::int,
                1 + (abs(hashtext(document_number)::bigint) % 27)::int
              )
            ),
            gender = COALESCE(
              gender,
              CASE
                WHEN abs(hashtext(document_number)::bigint) % 2 = 0 THEN 'M'
                ELSE 'F'
              END
            )
      WHERE tenant_id = $1 AND deleted_at IS NULL`,
    [tenantId],
  );
  await superuser.query(
    `INSERT INTO sst.risk_controls
       (tenant_id, risk_assessment_id, control_type, description,
        hierarchy_order, responsible, status)
     SELECT r.tenant_id, r.id, 'administrativo', 
            'Control administrativo de demostración con seguimiento periódico.',
            3, 'Coordinador SST', 'verificado'
       FROM sst.risk_assessments r
      WHERE r.tenant_id = $1
        AND r.deleted_at IS NULL
        AND r.status IN ('activo', 'revisado')
        AND NOT EXISTS (
          SELECT 1 FROM sst.risk_controls c
           WHERE c.risk_assessment_id = r.id
             AND c.status IN ('en_ejecucion', 'verificado', 'cerrado')
        )`,
    [tenantId],
  );

  const managementSeed: Array<{
    type: string;
    codes: string[];
    title: string;
    description: string;
  }> = [
    {
      type: 'compra',
      codes: ['1.1.3'],
      title: 'Presupuesto SST y recursos asignados 2026',
      description:
        'Presupuesto aprobado para EPP, capacitación, higiene, emergencias y demás recursos del SG-SST.',
    },
    {
      type: 'capacitacion',
      codes: ['1.1.7'],
      title: 'Capacitación del COPASST en investigación de incidentes',
      description:
        'Jornada anual de capacitación del COPASST sobre investigación de incidentes y acciones correctivas.',
    },
    {
      type: 'capacitacion',
      codes: ['1.2.1'],
      title: 'Programa anual de capacitación y promoción 2026',
      description:
        'Programa de capacitación en promoción y prevención con cronograma, responsables y cobertura.',
    },
    {
      type: 'capacitacion',
      codes: ['1.2.2'],
      title: 'Inducción y reinducción en SST',
      description:
        'Registro de inducción y reinducción para trabajadores nuevos y reincorporados.',
    },
    {
      type: 'capacitacion',
      codes: ['1.2.3'],
      title: 'Curso de 50 horas del responsable del SG-SST',
      description:
        'Certificado del curso de 50 horas en SG-SST del responsable designado.',
    },
    {
      type: 'objetivo',
      codes: ['2.2.1'],
      title: 'Objetivos y metas del SG-SST 2026',
      description:
        'Objetivos medibles, líneas base y metas anuales aprobadas por la alta dirección.',
    },
    {
      type: 'evaluacion_inicial',
      codes: ['2.3.1'],
      title: 'Evaluación inicial del SG-SST',
      description:
        'Diagnóstico inicial con priorización de peligros, requisitos legales y brechas.',
    },
    {
      type: 'plan_anual',
      codes: ['2.4.1'],
      title: 'Plan Anual de Trabajo 2026',
      description:
        'Actividades, responsables, presupuesto y fechas del plan anual de SST.',
    },
    {
      type: 'archivo',
      codes: ['2.5.1'],
      title: 'Archivo y retención documental del SG-SST',
      description:
        'Inventario documental, tiempos de retención y responsable del archivo SST.',
    },
    {
      type: 'rendicion',
      codes: ['2.6.1'],
      title: 'Rendición de cuentas a la alta dirección 2026',
      description:
        'Informe de resultados y presentación anual ante la alta dirección.',
    },
    {
      type: 'matriz_legal',
      codes: ['2.7.1'],
      title: 'Matriz legal SST 2026',
      description:
        'Requisitos legales aplicables, evidencia de cumplimiento y responsable.',
    },
    {
      type: 'comunicacion',
      codes: ['2.8.1'],
      title: 'Mecanismos de comunicación y auto reporte',
      description:
        'Canales de comunicación, buzón de auto reporte y divulgación del SG-SST.',
    },
    {
      type: 'compra',
      codes: ['2.9.1'],
      title: 'Evaluación de compras y adquisiciones SST',
      description:
        'Criterios de SST aplicados a la adquisición de bienes y servicios.',
    },
    {
      type: 'proveedor',
      codes: ['2.10.1'],
      title: 'Evaluación de proveedores y contratistas',
      description:
        'Selección y evaluación de proveedores y contratistas con criterios de SST.',
    },
    {
      type: 'gestion_cambio',
      codes: ['2.11.1'],
      title: 'Gestión del cambio: nueva línea de producción',
      description:
        'Análisis de impacto en SST, controles y aprobación del cambio.',
    },
    {
      type: 'bienestar',
      codes: ['3.1.7'],
      title: 'Programa de estilos de vida y entornos saludables',
      description:
        'Actividades de pausas activas, alimentación saludable y prevención de riesgo cardiovascular.',
    },
    {
      type: 'inspeccion',
      codes: ['3.1.8'],
      title: 'Inspección de agua potable, saneamiento y basuras',
      description:
        'Inspección de instalaciones sanitarias, agua potable y disposición de residuos.',
    },
    {
      type: 'inspeccion',
      codes: ['3.1.9'],
      title: 'Gestión de residuos sólidos y líquidos',
      description:
        'Clasificación, almacenamiento y disposición final de residuos.',
    },
    {
      type: 'atel',
      codes: ['3.2.1', '3.2.2'],
      title: 'Reporte e investigación de AT/EL 2026',
      description:
        'Reporte, investigación y seguimiento de accidentes e incidentes laborales.',
    },
    {
      type: 'atel',
      codes: ['3.2.3'],
      title: 'Análisis estadístico de AT/EL 2026',
      description:
        'Consolidado estadístico de accidentes y enfermedades laborales del periodo.',
    },
    {
      type: 'indicador',
      codes: ['3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '6.1.1'],
      title: 'Tablero de indicadores SST 2026',
      description:
        'Indicadores de accidentalidad, severidad, mortalidad, prevalencia, incidencia y ausentismo.',
    },
    {
      type: 'procedimiento',
      codes: ['4.2.3'],
      title: 'Procedimientos e instructivos de control operacional',
      description:
        'Procedimientos, fichas y protocolos para los peligros prioritarios.',
    },
    {
      type: 'inspeccion',
      codes: ['4.2.4'],
      title: 'Inspecciones sistemáticas a instalaciones y equipos',
      description:
        'Cronograma y resultados de inspecciones de seguridad.',
    },
    {
      type: 'mantenimiento',
      codes: ['4.2.5'],
      title: 'Mantenimiento periódico de instalaciones y equipos',
      description:
        'Programa de mantenimiento preventivo y correctivo con registros.',
    },
    {
      type: 'emergencia',
      codes: ['5.1.1'],
      title: 'Plan de prevención y respuesta ante emergencias',
      description:
        'Plan de emergencias, rutas de evacuación, simulacros y evaluación.',
    },
    {
      type: 'brigada',
      codes: ['5.1.2'],
      title: 'Brigada de emergencias 2026',
      description:
        'Conformación, capacitación y entrenamiento de la brigada de emergencias.',
    },
    {
      type: 'auditoria',
      codes: ['6.1.2', '6.1.4'],
      title: 'Auditoría anual del SG-SST 2026',
      description:
        'Auditoría interna con hallazgos, plan de acción y participación del COPASST.',
    },
    {
      type: 'revision_direccion',
      codes: ['6.1.3'],
      title: 'Revisión por la alta dirección 2026',
      description:
        'Revisión del desempeño del SG-SST y decisiones de mejora.',
    },
    {
      type: 'mejora',
      codes: ['7.1.1', '7.1.2', '7.1.3', '7.1.4'],
      title: 'Plan de mejoramiento y acciones correctivas 2026',
      description:
        'Acciones preventivas, correctivas y de mejora con seguimiento y cierre.',
    },
  ];
  for (let index = 0; index < managementSeed.length; index += 1) {
    const item = managementSeed[index]!;
    const filePath = `${tenantId}/management/${item.type}-${index + 1}.pdf`;
    await upload(filePath);
    const exists = await superuser.query(
      `SELECT 1 FROM sst.management_records r
        WHERE r.tenant_id = $1 AND r.title = $2 AND r.deleted_at IS NULL
        LIMIT 1`,
      [tenantId, item.title],
    );
    if (exists.rows[0]) continue;
    await superuser.query(
      `INSERT INTO sst.management_records
         (tenant_id, record_type, standard_codes, title, description,
          responsible_employee_id, start_date, due_date, status, progress,
          evidence_path, evidence_name, signed_date, created_by)
       VALUES ($1,$2,$3::text[],$4,$5,$6,$7::date,$8::date,'completed',100,
               $9,$10,$11::date,$12)`,
      [
        tenantId,
        item.type,
        item.codes,
        item.title,
        item.description,
        sstEmployee.id,
        dateOffset(-60),
        dateOffset(30),
        filePath,
        `${item.type}-${index + 1}.pdf`,
        dateOffset(-20),
        userId,
      ],
    );
  }

  // Eventos AT/EL de demostración para que los indicadores 3.3.1 a 3.3.5
  // tengan resultados reales desde la primera carga.
  const allEmployees = await superuser.query(
    `SELECT id, first_name, last_name
       FROM hr.employees
      WHERE tenant_id = $1 AND deleted_at IS NULL`,
    [tenantId],
  );
  const employeeByFirstName = (firstName) =>
    allEmployees.rows.find((row) => row.first_name === firstName)?.id ??
    sstEmployee.id;
  const eventSeed = [
    {
      title: 'AT-2026-0142 · Caída de altura en mantenimiento',
      date: '2026-05-14',
      employeeId: employeeByFirstName('Jorge'),
      metadata: {
        norm: 'Resolución 1401 de 2007',
        causes:
          'Escalera sin apoyo estable, falta de inspección preoperacional y ausencia de línea de vida para trabajo en alturas.',
        actions:
          'Retiro de la escalera, compra de plataforma certificada, inspección preoperacional, capacitación en trabajo seguro en alturas y señalización del área.',
        copasst: 'Sí',
        severity: 'Leve',
        lost_days: 3,
        event_type: 'AT',
        report_deadline: '2026-05-16',
        arl_report_number: 'ARL-2026-0142',
        affected_body_part: 'Rodilla derecha',
        investigation_date: '2026-05-20',
        investigation_deadline: '2026-05-29',
        investigation_responsible: 'Diana Rojas · Coordinadora SST',
      },
    },
    {
      title: 'EL-2026-0087 · Lumbalgia ocupacional en auxiliar de enfermería',
      date: '2026-03-10',
      employeeId: employeeByFirstName('Ana'),
      metadata: {
        norm: 'Resolución 1401 de 2007',
        causes:
          'Movilización manual de pacientes sin ayuda mecánica, sobrecarga postural y ausencia de pausas activas.',
        actions:
          'Implementación de ayudas mecánicas, capacitación en manejo manual de cargas, pausas activas y seguimiento con fisioterapia.',
        copasst: 'Sí',
        diagnosis: 'Lumbalgia ocupacional',
        lost_days: 15,
        event_type: 'EL',
        report_deadline: '2026-03-12',
        arl_report_number: 'ARL-2026-0087',
        investigation_date: '2026-03-20',
        investigation_deadline: '2026-03-25',
        investigation_responsible: 'Diana Rojas · Coordinadora SST',
      },
    },
    {
      title: 'INC-2026-0031 · Casi accidente por derrame en laboratorio',
      date: '2026-06-05',
      employeeId: employeeByFirstName('Marcela'),
      metadata: {
        norm: 'Resolución 1401 de 2007',
        causes:
          'Derrame no señalizado, almacenamiento inadecuado del reactivo y demora en la limpieza.',
        actions:
          'Kit de derrames, señalización inmediata, capacitación en manejo de sustancias químicas y checklist de laboratorio.',
        copasst: 'Parcial',
        severity: 'Sin lesión',
        lost_days: 0,
        event_type: 'Incidente',
        report_deadline: '2026-06-07',
        arl_report_number: 'No aplica',
        investigation_date: '2026-06-08',
        investigation_deadline: '2026-06-20',
        investigation_responsible: 'Diana Rojas · Coordinadora SST',
      },
    },
    {
      title: 'AT-2026-0201 · Golpe con objeto en bodega',
      date: '2026-08-20',
      employeeId: employeeByFirstName('Andrés'),
      metadata: {
        norm: 'Resolución 1401 de 2007',
        causes:
          'Objeto almacenado sobre el borde de la estantería sin señalización ni sujeción.',
        actions:
          'Reubicación del almacenamiento, inspección de estanterías, señalización y capacitación en orden y aseo.',
        copasst: 'Sí',
        severity: 'Grave',
        lost_days: 5,
        event_type: 'AT',
        affected_body_part: 'Mano derecha',
        diagnosis: 'Traumatismo en mano derecha',
        report_deadline: '2026-08-22',
        arl_report_number: 'ARL-2026-0201',
        investigation_date: '2026-08-25',
        investigation_deadline: '2026-08-30',
        investigation_responsible: 'Diana Rojas · Coordinadora SST',
      },
    },
    {
      title: 'EL-2025-0004 · Dermatitis ocupacional en servicios generales',
      date: '2025-11-10',
      employeeId: employeeByFirstName('Paola'),
      metadata: {
        norm: 'Resolución 1401 de 2007',
        causes:
          'Exposición prolongada a agentes de limpieza sin guantes compatibles.',
        actions:
          'Sustitución del producto, guantes de nitrilo, capacitación y seguimiento dermatológico.',
        copasst: 'Sí',
        case_status: 'existing',
        diagnosis: 'Dermatitis ocupacional',
        lost_days: 0,
        event_type: 'EL',
        report_deadline: '2025-11-12',
        arl_report_number: 'ARL-2025-0004',
        investigation_date: '2025-11-20',
        investigation_deadline: '2025-11-28',
        investigation_responsible: 'Diana Rojas · Coordinadora SST',
      },
    },
  ];
  for (let index = 0; index < eventSeed.length; index += 1) {
    const item = eventSeed[index]!;
    const exists = await superuser.query(
      `SELECT 1 FROM sst.management_records r
        WHERE r.tenant_id = $1 AND r.title = $2 AND r.deleted_at IS NULL
        LIMIT 1`,
      [tenantId, item.title],
    );
    if (exists.rows[0]) continue;
    const filePath = `${tenantId}/management/atel-event-${index + 1}.pdf`;
    await upload(filePath);
    await superuser.query(
      `INSERT INTO sst.management_records
         (tenant_id, record_type, standard_codes, title, description,
          responsible_employee_id, start_date, due_date, status, progress,
          evidence_path, evidence_name, signed_date, metadata, created_by)
       VALUES ($1,'atel',$2::text[],$3,$4,$5,$6::date,$7::date,'completed',100,
               $8,$9,$10::date,$11::jsonb,$12)`,
      [
        tenantId,
        ['3.2.1', '3.2.2'],
        item.title,
        `Evento de demostración para los indicadores de accidentalidad y enfermedad laboral.`,
        item.employeeId,
        item.date,
        item.date,
        filePath,
        `atel-event-${index + 1}.pdf`,
        item.date,
        JSON.stringify(item.metadata),
        userId,
      ],
    );
  }

  const convivencia = await superuser.query<{ id: string }>(
    `SELECT id FROM sst.committees
      WHERE tenant_id = $1 AND type = 'convivencia' AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [tenantId],
  );
  if (convivencia.rows[0]) {
    const committeeId = convivencia.rows[0].id;
    await superuser.query(
      `UPDATE sst.committees
          SET status = 'conformed', updated_at = now()
        WHERE id = $1`,
      [committeeId],
    );
    const members = await superuser.query<{ id: string }>(
      `SELECT id FROM hr.employees
        WHERE tenant_id = $1 AND deleted_at IS NULL
        ORDER BY hire_date, created_at
        LIMIT 4`,
      [tenantId],
    );
    const memberSeeds = [
      [members.rows[0]?.id, 'employer', 'principal', 'president'],
      [members.rows[1]?.id, 'employer', 'alternate', 'member'],
      [members.rows[2]?.id, 'worker', 'principal', 'secretary'],
      [members.rows[3]?.id, 'worker', 'alternate', 'member'],
    ];
    for (const [employeeId, party, seat, role] of memberSeeds) {
      if (!employeeId) continue;
      await superuser.query(
        `INSERT INTO sst.committee_members
           (committee_id, tenant_id, employee_id, party, seat, role)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (committee_id, employee_id) DO NOTHING`,
        [committeeId, tenantId, employeeId, party, seat, role],
      );
    }
    const actPath = `${tenantId}/committees/${committeeId}/acts/acta-convivencia.pdf`;
    await upload(actPath);
    await superuser.query(
      `INSERT INTO sst.committee_acts
         (committee_id, tenant_id, act_number, act_type, act_date, title,
          content, file_path, file_name, created_by)
       SELECT $1,$2,'ACTA-CONV-2026','conformacion',current_date,
              'Acta de conformación del Comité de Convivencia Laboral',
              'Conformación del Comité de Convivencia Laboral para el periodo vigente.',
              $3,'acta-convivencia.pdf',$4
        WHERE NOT EXISTS (
          SELECT 1 FROM sst.committee_acts
           WHERE committee_id = $1 AND act_number = 'ACTA-CONV-2026'
        )`,
      [committeeId, tenantId, actPath, userId],
    );
  }

  const auth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  // Dejar que la evidencia automática gobierne los estándares demostrativos.
  await superuser.query(
    `UPDATE sst.self_assessment_items i
        SET manual_override = false,
            source = 'auto',
            status = 'pending',
            score = 0,
            evaluated_at = NULL
       FROM sst.self_assessments a,
            sst.standards_catalog sc
      WHERE i.assessment_id = a.id
        AND i.standard_id = sc.id
        AND a.tenant_id = $1
        AND a.year = $2
        AND sc.auto_rule IS NOT NULL`,
    [tenantId, new Date().getFullYear()],
  );
  const login = await auth.auth.signInWithPassword({
    email: 'admin@demo-integral.com',
    password: 'DemoVamostio2026!',
  });
  if (!login.data.session) throw new Error('No se pudo iniciar sesión demo');
  const response = await fetch('http://localhost:3000/v1/tenant/sst/self-assessment/recalculate', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${login.data.session.access_token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ year: new Date().getFullYear() }),
  });
  const body = await response.text();
  console.log('Responsables y evidencias cargados.');
  console.log('Recálculo autoevaluación:', response.status, body.slice(0, 300));
} finally {
  await superuser.end();
}
