// @ts-nocheck
/**
 * Semilla idempotente del Ecosistema SG-SST para la empresa demo.
 *
 * Crea:
 *  - Ciclo 2026 cerrado con diseño completo (contexto, política, objetivos, plan, capacitación, RACI y paquetes).
 *  - Ciclo 2027 activo con el mismo ecosistema y avance parcial para demostrar seguimiento.
 *  - Autoevaluación 2027 creada y recalculada con los registros actuales de la empresa.
 *  - Evidencias 2027 vigentes, por vencer y vencidas para mostrar el puntaje verificado.
 *  - Acciones 2027 abiertas y vencidas conectadas a estándares.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  SST_ECOSYSTEM_RACI_ROLES,
  SST_ECOSYSTEM_RACI_ROWS,
  SST_ECOSYSTEM_SECTOR_PACKAGES,
  SST_ECOSYSTEM_STANDARD_BY_CODE,
  SST_ECOSYSTEM_TRAINING_TEMPLATE,
  SST_ECOSYSTEM_WORK_PLAN_TEMPLATE,
} from '../src/modules/tenant/sst/ecosystem-catalog.generated.js';
import {
  getSelfAssessment,
  recalculateSelfAssessment,
} from '../src/modules/tenant/sst/service.js';
import { getEcosystemOverview } from '../src/modules/tenant/sst/ecosystem-service.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(here, '..', '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter(
      (line) =>
        line.trim() && !line.trim().startsWith('#') && line.includes('='),
    )
    .map((line) => {
      const i = line.indexOf('=');
      return [
        line.slice(0, i).trim(),
        line.slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, ''),
      ];
    }),
);

const projectRef = env.DATABASE_URL_APP_BACKEND.match(
  /^postgresql:\/\/[^:]+\.([^:]+):/,
)?.[1];
const superuserUrl = env.DATABASE_URL_APP_BACKEND.replace(
  /^postgresql:\/\/[^@]+@/,
  `postgresql://postgres.${projectRef}:${encodeURIComponent(env.SUPABASE_DB_PASSWORD)}@`,
);

const { Client, Pool } = pg;
const db = new Client({ connectionString: superuserUrl });
await db.connect();
const appPool = new Pool({ connectionString: env.DATABASE_URL_APP_BACKEND });

function isoDate(offsetDays = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function addYears(dateString, years) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return date.toISOString().slice(0, 10);
}

function raciFromCatalog() {
  const raci = {};
  for (const row of SST_ECOSYSTEM_RACI_ROWS) {
    const assignments = {};
    for (const role of SST_ECOSYSTEM_RACI_ROLES) {
      assignments[role.key] = row.assignments[role.key] || '-';
    }
    raci[row.process] = assignments;
  }
  return raci;
}

const RACI = raciFromCatalog();
const SECTOR_PACKAGES = SST_ECOSYSTEM_SECTOR_PACKAGES.slice(0, 6).map(
  (item) => item.id,
);

function buildPlan(year) {
  return SST_ECOSYSTEM_WORK_PLAN_TEMPLATE.map((item, index) => {
    const executed = year === 2026 ? true : index % 4 === 0;
    return {
      id: `${year}-${item.key}`,
      activity: item.activity,
      standards: item.standards,
      responsible: item.responsible || 'Coordinación SST',
      resource: item.resource || '',
      months: item.months.length > 0 ? item.months : [1],
      status: executed ? 'executed' : 'planned',
      progress: executed ? 100 : index % 4 === 1 ? 35 : 0,
    };
  });
}

function buildTraining(year) {
  return SST_ECOSYSTEM_TRAINING_TEMPLATE.map((item, index) => {
    const executed = year === 2026 ? true : index % 4 === 0;
    return {
      id: `${year}-${item.key}`,
      topic: item.topic,
      population: item.population,
      standards: item.standards,
      facilitator: item.facilitator || 'Por asignar',
      months: item.months.length > 0 ? item.months : [1],
      status: executed ? 'executed' : 'planned',
    };
  });
}

function buildDesign(year, siteNames) {
  const is2026 = year === 2026;
  return {
    context: {
      scope: is2026
        ? 'Clínica ambulatoria con sedes en Bogotá y Soacha: consulta externa, procedimientos, laboratorio clínico, imágenes diagnósticas, urgencias menores y procesos administrativos.'
        : 'Clínica ambulatoria sedes Bogotá y Soacha: consulta externa, procedimientos, laboratorio clínico, imágenes diagnósticas, urgencias menores y apoyo administrativo, con énfasis en riesgo biológico, químico y psicosocial.',
      sites: siteNames,
      processes: [
        'Consulta externa',
        'Procedimientos y cirugía ambulatoria',
        'Laboratorio clínico',
        'Imágenes diagnósticas',
        'Urgencias menores',
        'Gestión administrativa y financiera',
      ],
      worker_count: 22,
      risk_level: 'V',
      standard_set: 'large_60',
      responsible_name: 'Coordinación SST',
      notes: is2026
        ? 'Ciclo ejecutado y cerrado. Las brechas abiertas se trasladaron al plan 2027.'
        : 'Ciclo en ejecución con seguimiento mensual del plan y verificación de evidencias.',
    },
    direction: {
      policy: is2026
        ? 'Clínica Demo Integral se compromete a proteger la seguridad y salud de sus trabajadores, contratistas y visitantes mediante la identificación de peligros, la valoración de riesgos, la implementación de controles y la mejora continua del SG-SST, cumpliendo la normativa colombiana vigente y destinando los recursos necesarios.'
        : 'Clínica Demo Integral ratifica su política de Seguridad y Salud en el Trabajo para 2027: promover entornos laborales seguros y saludables, prevenir accidentes y enfermedades laborales, fortalecer la cultura de autocuidado y asegurar el cumplimiento legal con participación de los trabajadores y sus comités.',
      policy_date: is2026 ? '2026-01-20' : '2027-01-15',
      responsible_name: 'Coordinación SST',
      budget_cop: is2026 ? 34800000 : 38500000,
      resources_notes:
        'Presupuesto aprobado por la gerencia para talento humano SST, EPP, exámenes médicos, capacitación, mantenimiento, simulacros y mediciones ambientales.',
      objectives: is2026
        ? [
            {
              id: 'obj-2026-1',
              title: 'Reducir la accidentalidad laboral en los procesos asistenciales',
              indicator: 'Frecuencia de accidentalidad',
              target: '< 2 AT por cada 100 trabajadores',
              responsible: 'Coordinación SST',
              due_date: '2026-12-31',
            },
            {
              id: 'obj-2026-2',
              title: 'Mantener el EMO vigente y el seguimiento a restricciones laborales',
              indicator: '% trabajadores con EMO vigente',
              target: '≥ 95%',
              responsible: 'Coordinación SST y Talento Humano',
              due_date: '2026-12-31',
            },
            {
              id: 'obj-2026-3',
              title: 'Cumplir el plan de capacitación y reinducción anual',
              indicator: 'Cobertura del plan de capacitación',
              target: '≥ 90%',
              responsible: 'Coordinación SST',
              due_date: '2026-12-31',
            },
            {
              id: 'obj-2026-4',
              title: 'Cerrar las brechas priorizadas de la autoevaluación 0312',
              indicator: 'Estándares verificados con evidencia',
              target: '≥ 85%',
              responsible: 'Gerencia y Coordinación SST',
              due_date: '2026-12-15',
            },
          ]
        : [
            {
              id: 'obj-2027-1',
              title: 'Consolidar la verificación de estándares con evidencia vigente',
              indicator: 'Puntaje verificado de autoevaluación 0312',
              target: '≥ 90%',
              responsible: 'Coordinación SST',
              due_date: '2027-12-15',
            },
            {
              id: 'obj-2027-2',
              title: 'Reducir el ausentismo por causa médica',
              indicator: 'Ausentismo por causa médica',
              target: '< 2%',
              responsible: 'Coordinación SST y Talento Humano',
              due_date: '2027-12-31',
            },
            {
              id: 'obj-2027-3',
              title: 'Fortalecer la gestión del riesgo químico y biológico',
              indicator: '% peligros críticos con controles verificados',
              target: '100%',
              responsible: 'Coordinación SST',
              due_date: '2027-11-30',
            },
            {
              id: 'obj-2027-4',
              title: 'Renovar la brigada de emergencias y ejecutar simulacros',
              indicator: 'Simulacros ejecutados y brigadistas capacitados',
              target: '2 simulacros · 100% brigada',
              responsible: 'Coordinación SST y Brigada',
              due_date: '2027-11-30',
            },
          ],
    },
    plan: buildPlan(year),
    training: buildTraining(year),
    raci: RACI,
    sector_packages: SECTOR_PACKAGES,
  };
}

try {
  const tenantRes = await db.query(
    `SELECT id, created_by FROM core.tenants WHERE slug = 'demo-integral'`,
  );
  const tenant = tenantRes.rows[0];
  if (!tenant) throw new Error('No existe la empresa demo');
  const tenantId = tenant.id;

  const siteRes = await db.query(
    `SELECT id, name FROM core.sites
      WHERE tenant_id = $1 AND deleted_at IS NULL
      ORDER BY is_main DESC NULLS LAST, name`,
    [tenantId],
  );
  const siteNames = siteRes.rows.map((row) => row.name).slice(0, 6);

  const memberRes = await db.query(
    `SELECT user_id FROM core.memberships
      WHERE tenant_id = $1 AND deleted_at IS NULL AND status = 'active'
      ORDER BY is_owner DESC NULLS LAST, created_at
      LIMIT 1`,
    [tenantId],
  );
  const adminUserId = memberRes.rows[0]?.user_id ?? tenant.created_by;
  if (!adminUserId) throw new Error('La empresa demo no tiene usuario administrador');
  const actor = {
    tenantId,
    userId: adminUserId,
    requestId: 'seed-demo-ecosystem',
  };

  // 1. Autoevaluación 2027 y cálculo automático con los registros existentes.
  try {
    await getSelfAssessment(appPool, actor, { year: 2027 });
    await recalculateSelfAssessment(appPool, actor, 2027);
    console.log('Autoevaluación 2027 creada y recalculada');
  } catch (error) {
    console.warn(
      'No se pudo recalcular la autoevaluación 2027 desde el servicio; se continúa:',
      error.message,
    );
  }

  // 2. Ciclos 2026 (cerrado) y 2027 (activo).
  const design2026 = buildDesign(2026, siteNames);
  const design2027 = buildDesign(2027, siteNames);
  const upsertCycle = async ({
    year,
    status,
    design,
    publishedAt,
    closedAt,
    closure,
  }) => {
    await db.query(
      `INSERT INTO sst.cycles (
         tenant_id, year, status, standard_set, risk_level, worker_count,
         design, closure, published_at, closed_at, closed_by,
         created_by, updated_by
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb,
         $9::timestamptz, $10::timestamptz, $11, $12, $12
       )
       ON CONFLICT (tenant_id, year) DO UPDATE SET
         status = EXCLUDED.status,
         standard_set = EXCLUDED.standard_set,
         risk_level = EXCLUDED.risk_level,
         worker_count = EXCLUDED.worker_count,
         design = EXCLUDED.design,
         closure = EXCLUDED.closure,
         published_at = EXCLUDED.published_at,
         closed_at = EXCLUDED.closed_at,
         closed_by = EXCLUDED.closed_by,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        tenantId,
        year,
        status,
        design.context.standard_set,
        design.context.risk_level,
        design.context.worker_count,
        JSON.stringify(design),
        JSON.stringify(closure ?? {}),
        publishedAt,
        closedAt,
        status === 'closed' ? adminUserId : null,
        adminUserId,
      ],
    );
  };

  await upsertCycle({
    year: 2026,
    status: 'closed',
    design: design2026,
    publishedAt: '2026-01-25T12:00:00Z',
    closedAt: '2026-12-15T17:00:00Z',
    closure: {
      closedAt: '2026-12-15T17:00:00.000Z',
      carryover: 7,
    },
  });
  await upsertCycle({
    year: 2027,
    status: 'active',
    design: design2027,
    publishedAt: '2026-12-20T10:00:00Z',
    closedAt: null,
    closure: {},
  });
  console.log('Ciclos 2026 y 2027 listos');

  // 3. Evidencias 2027.
  const templateEvidence = await db.query(
    `SELECT file_path, file_name, mime_type, uploaded_by
       FROM sst.standard_evidence
      WHERE tenant_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [tenantId],
  );
  const template = templateEvidence.rows[0] ?? {
    file_path: `${tenantId}/ecosystem/demo-evidencia.pdf`,
    file_name: 'evidencia-demo.pdf',
    mime_type: 'application/pdf',
    uploaded_by: adminUserId,
  };
  const validCodes = [
    '1.1.1', '1.1.2', '1.1.3', '1.1.4', '1.1.5', '1.1.6', '1.1.7', '1.1.8',
    '1.2.2', '1.2.3', '2.1.1', '2.2.1', '2.3.1', '2.4.1', '2.5.1', '2.6.1',
    '2.7.1', '2.8.1', '2.9.1', '2.11.1', '3.1.1', '3.1.2', '3.1.3', '3.1.4',
    '3.1.6', '3.1.7', '3.1.8', '3.1.9', '3.2.1', '3.2.2', '3.2.3', '3.3.1',
    '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '4.1.1', '4.1.3',
    '4.1.4', '4.2.1', '4.2.3', '4.2.4', '4.2.5', '4.2.6', '5.1.1', '6.1.1',
    '6.1.3', '6.1.4', '7.1.1', '7.1.2', '7.1.4',
  ];
  const expiringCodes = ['2.10.1', '5.1.2', '6.1.2'];
  const expiredCodes = ['1.2.1', '4.2.2', '7.1.3'];

  await db.query(
    `DELETE FROM sst.standard_evidence
      WHERE tenant_id = $1 AND source_type = 'ecosystem_demo'`,
    [tenantId],
  );

  const insertEvidence = async ({
    code,
    signedDate,
    expiresAt,
    suffix,
  }) => {
    const guide = SST_ECOSYSTEM_STANDARD_BY_CODE.get(code);
    const title = `${guide?.evidence || 'Soporte del estándar'} (${code})${suffix}`;
    await db.query(
      `INSERT INTO sst.standard_evidence (
         tenant_id, standard_code, title, entity_name, file_path, file_name,
         mime_type, signed_date, expires_at, notes, uploaded_by, year,
         retention_until, related_standard_codes, source_type
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8::date, $9::date, $10, $11, 2027,
         $12::date, $13::text[], 'ecosystem_demo'
       )`,
      [
        tenantId,
        code,
        title,
        'Clínica Demo Integral',
        template.file_path,
        template.file_name,
        template.mime_type || 'application/pdf',
        signedDate,
        expiresAt,
        `Soporte de demostración del ciclo 2027 para el estándar ${code}.`,
        template.uploaded_by || adminUserId,
        addYears(signedDate, 20),
        [],
      ],
    );
  };

  for (const code of validCodes) {
    await insertEvidence({
      code,
      signedDate: '2026-12-15',
      expiresAt: '2028-06-30',
      suffix: '',
    });
  }
  for (const code of expiringCodes) {
    await insertEvidence({
      code,
      signedDate: '2025-12-31',
      expiresAt: isoDate(15),
      suffix: ' · por vencer',
    });
  }
  for (const code of expiredCodes) {
    await insertEvidence({
      code,
      signedDate: '2025-12-01',
      expiresAt: isoDate(-5),
      suffix: ' · vencida',
    });
  }
  console.log(
    `Evidencias 2027 sembradas: ${validCodes.length} vigentes, ${expiringCodes.length} por vencer, ${expiredCodes.length} vencidas`,
  );

  // 3.1. Un par de estándares quedan declarados como cumple sin evidencia
  // vigente para demostrar la diferencia entre puntaje declarado y verificado.
  const declaredOnlyCodes = ['4.1.2', '4.2.2'];
  for (const code of declaredOnlyCodes) {
    await db.query(
      `UPDATE sst.self_assessment_items i
          SET status = 'compliant',
              score = sc.weight,
              source = 'manual',
              manual_override = true,
              evaluated_at = now()
         FROM sst.standards_catalog sc, sst.self_assessments a
        WHERE i.standard_id = sc.id
          AND i.assessment_id = a.id
          AND i.tenant_id = $1
          AND a.year = 2027
          AND sc.code = $2`,
      [tenantId, code],
    );
  }
  try {
    await recalculateSelfAssessment(appPool, actor, 2027);
  } catch (error) {
    console.warn('No se pudo recalcular tras marcar brechas declaradas:', error.message);
  }
  console.log(
    `Estándares declarados sin evidencia vigente: ${declaredOnlyCodes.join(', ')}`,
  );

  // 4. Acciones 2027 conectadas a estándares.
  await db.query(
    `DELETE FROM sst.management_records
      WHERE tenant_id = $1 AND metadata->>'source' = 'ecosystem_demo'`,
    [tenantId],
  );
  const siteId = siteRes.rows[0]?.id ?? null;
  const actions = [
    {
      title: 'Cerrar hallazgo de inspección en laboratorio clínico',
      description:
        'Instalar señalización de riesgo biológico y verificar el kit de derrames del área de toma de muestras.',
      standards: ['4.2.4', '7.1.1'],
      responsible: 'Coordinación SST',
      start: isoDate(-15),
      due: isoDate(-4),
      status: 'in_progress',
      progress: 40,
      sourceLabel: 'Inspección planeada',
    },
    {
      title: 'Actualizar la matriz de peligros con riesgo psicosocial',
      description:
        'Incorporar los hallazgos de la batería psicosocial y definir controles en la matriz GTC 45.',
      standards: ['4.1.2', '7.1.4'],
      responsible: 'Coordinación SST',
      start: isoDate(-5),
      due: isoDate(12),
      status: 'planned',
      progress: 0,
      sourceLabel: 'Autoevaluación 0312',
    },
    {
      title: 'Verificar eficacia de la reinducción en SST',
      description:
        'Evaluar la asistencia, la evaluación de aprendizaje y la aplicación en los puestos de trabajo.',
      standards: ['1.2.2', '7.1.1'],
      responsible: 'Talento Humano',
      start: isoDate(0),
      due: isoDate(30),
      status: 'planned',
      progress: 0,
      sourceLabel: 'Plan de capacitación',
    },
    {
      title: 'Renovar evidencia vencida del programa de capacitación',
      description:
        'Actualizar el cronograma aprobado y cargar las listas de asistencia y evaluaciones del ciclo.',
      standards: ['1.2.1', '7.1.4'],
      responsible: 'Coordinación SST',
      start: isoDate(-2),
      due: isoDate(45),
      status: 'planned',
      progress: 0,
      sourceLabel: 'Repositorio de evidencias',
    },
    {
      title: 'Revisión de la política y los objetivos por la dirección',
      description:
        'Acta de revisión por la dirección con balance del ciclo, recursos y decisiones para 2027.',
      standards: ['2.1.1', '2.2.1', '6.1.3'],
      responsible: 'Gerencia',
      start: isoDate(-45),
      due: isoDate(-20),
      status: 'completed',
      progress: 100,
      sourceLabel: 'Revisión por la dirección',
    },
  ];
  for (const action of actions) {
    await db.query(
      `INSERT INTO sst.management_records (
         tenant_id, site_id, record_type, standard_codes, title, description,
         start_date, due_date, status, progress, metadata, created_by
       ) VALUES (
         $1, $2, 'mejora', $3::text[], $4, $5, $6::date, $7::date, $8, $9,
         $10::jsonb, $11
       )`,
      [
        tenantId,
        siteId,
        action.standards,
        action.title,
        action.description,
        action.start,
        action.due,
        action.status,
        action.progress,
        JSON.stringify({
          source: 'ecosystem_demo',
          source_label: action.sourceLabel,
          year: '2027',
          responsible: action.responsible,
          follow_up: 'Seguimiento mensual en el ciclo SG-SST 2027',
          resources: '',
          effectiveness: action.status === 'completed' ? 'Eficaz' : 'Pendiente',
        }),
        adminUserId,
      ],
    );
  }
  console.log(`Acciones 2027 sembradas: ${actions.length}`);

  // 5. Actualizar el resumen de cierre del ciclo 2026 con el cálculo real.
  try {
    const overview2026 = await getEcosystemOverview(appPool, actor, 2026);
    await db.query(
      `UPDATE sst.cycles
          SET closure = $3::jsonb, updated_at = now()
        WHERE tenant_id = $1 AND year = $2`,
      [
        tenantId,
        2026,
        JSON.stringify({
          closedAt: '2026-12-15T17:00:00.000Z',
          summary: {
            totalStandards: overview2026.summary.totalStandards,
            declaredPct: overview2026.summary.declaredPct,
            verifiedPct: overview2026.summary.verifiedPct,
            verifiedRatingLabel: overview2026.summary.verifiedRatingLabel,
          },
          gaps: overview2026.closureInfo?.gaps?.slice(0, 20) ?? [],
          carryover: overview2026.closureInfo?.gaps?.length ?? 0,
        }),
      ],
    );
    console.log(
      `Cierre 2026 actualizado: verificado ${overview2026.summary.verifiedPct}% / declarado ${overview2026.summary.declaredPct}%`,
    );
  } catch (error) {
    console.warn('No se pudo actualizar el resumen de cierre 2026:', error.message);
  }

  const overview2027 = await getEcosystemOverview(appPool, actor, 2027);
  console.log(
    `Ciclo 2027: estado ${overview2027.cycle.status}, verificado ${overview2027.summary.verifiedPct}% / declarado ${overview2027.summary.declaredPct}%, evidencias vigentes ${overview2027.summary.evidenceValid}, por vencer ${overview2027.summary.evidenceExpiring}, vencidas ${overview2027.summary.evidenceExpired}, acciones abiertas ${overview2027.summary.openActions} (vencidas ${overview2027.summary.overdueActions})`,
  );
  console.log('Diseño 2027:', JSON.stringify(overview2027.designProgress));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await appPool.end();
  await db.end();
}
