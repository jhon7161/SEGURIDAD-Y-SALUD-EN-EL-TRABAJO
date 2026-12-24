// @ts-nocheck
/**
 * Completa datos de demostración para los indicadores de proceso.
 *
 * Uso:
 *   npx tsx scripts/apply-demo-indicators.ts
 *
 * Es idempotente: solo crea o actualiza lo que falta y no elimina información.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, Pool } from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, '..');
const envPath = path.join(backendRoot, '.env.local');
const rawEnv = fs.readFileSync(envPath, 'utf8');
const env = Object.fromEntries(
  rawEnv
    .split(/\r?\n/)
    .filter(
      (line) =>
        line.trim() && !line.trim().startsWith('#') && line.includes('='),
    )
    .map((line) => {
      const index = line.indexOf('=');
      return [
        line.slice(0, index).trim(),
        line.slice(index + 1).trim().replace(/^["']|["']$/g, ''),
      ];
    }),
);

const BACKEND_URL = env.DATABASE_URL_APP_BACKEND;
const DB_PASSWORD = env.SUPABASE_DB_PASSWORD;
if (!BACKEND_URL || !DB_PASSWORD) {
  throw new Error('Faltan variables en backend/.env.local');
}
const projectRef = BACKEND_URL.match(
  /^postgresql:\/\/[^:]+\.([^:]+):/,
)?.[1];
if (!projectRef) throw new Error('No se pudo extraer el project ref');
const superuserUrl = BACKEND_URL.replace(
  /^postgresql:\/\/[^@]+@/,
  `postgresql://postgres.${projectRef}:${encodeURIComponent(DB_PASSWORD)}@`,
);

const year = Number(process.env.DEMO_INDICATOR_YEAR ?? new Date().getFullYear());
const previousYear = year - 1;

function addDays(dateValue, days) {
  const date = new Date(`${dateValue}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function log(section, message = '') {
  console.log(`\n[${section}] ${message}`.trim());
}

async function main() {
  const superuser = new Client({ connectionString: superuserUrl });
  await superuser.connect();
  const pool = new Pool({ connectionString: BACKEND_URL, max: 5 });

  try {
    const found = await superuser.query(
      `SELECT t.id AS tenant_id, m.user_id
         FROM core.tenants t
         JOIN core.memberships m
           ON m.tenant_id = t.id AND m.deleted_at IS NULL
        WHERE t.slug = $1
          AND m.email = $2
          AND m.status = 'active'
          AND t.deleted_at IS NULL
        ORDER BY m.created_at
        LIMIT 1`,
      ['demo-integral', 'admin@demo-integral.com'],
    );
    if (!found.rows[0]) {
      throw new Error('No se encontró la empresa demo-integral con su administrador');
    }
    const tenantId = found.rows[0].tenant_id;
    const userId = found.rows[0].user_id;
    const actor = { tenantId, userId, requestId: 'demo-indicators' };
    log('empresa', `tenant=${tenantId} year=${year}`);

    const committeesService = await import(
      '../src/modules/tenant/committees/service.js'
    );
    const emergencyService = await import(
      '../src/modules/tenant/emergency/service.js'
    );
    const hygieneService = await import(
      '../src/modules/tenant/hygiene/service.js'
    );
    const managementService = await import(
      '../src/modules/tenant/sst/management-service.js'
    );

    // 1. Reuniones mensuales del COPASST (6 de 12 en el año demo).
    log('comités', 'Asegurando reuniones realizadas del COPASST');
    const committeeActor = { ...actor, employeeId: null };
    const committeeData = await committeesService.listCommittees(
      pool,
      committeeActor,
      { year },
    );
    const copasst = committeeData.items.find((item) => item.type === 'copasst');
    if (copasst) {
      const attendeeIds = [
        ...new Set(
          (copasst.members ?? [])
            .map((member) => member.employee_id)
            .filter(Boolean),
        ),
      ];
      const existingDates = new Set(
        (copasst.meetings ?? []).map((meeting) => meeting.meeting_date),
      );
      const plannedDates = [
        `${year}-01-22`,
        `${year}-02-19`,
        `${year}-03-19`,
        `${year}-04-23`,
        `${year}-05-21`,
        `${year}-06-18`,
        `${year}-07-16`,
        `${year}-08-20`,
        `${year}-09-17`,
        `${year}-10-15`,
        `${year}-11-19`,
        `${year}-12-17`,
      ];
      let created = 0;
      for (const meetingDate of plannedDates) {
        if (existingDates.has(meetingDate)) continue;
        await committeesService.createCommitteeMeeting(
          pool,
          committeeActor,
          copasst.id,
          {
            meeting_date: meetingDate,
            start_time: '09:00',
            end_time: '10:30',
            place: 'Sala de juntas',
            agenda:
              'Revisión mensual de indicadores de SST, accidentalidad, ausentismo y avance del plan de trabajo.',
            topics:
              'Seguimiento a indicadores de proceso y resultado, acciones de mejora e inspecciones.',
            conclusions:
              'Se aprueba el seguimiento del periodo y se asignan responsables de las acciones.',
            status: 'held',
            attendee_employee_ids: attendeeIds,
          },
        );
        created += 1;
      }
      console.log(
        `  Reuniones COPASST creadas: ${created}; existentes: ${existingDates.size}`,
      );
    } else {
      console.warn('  No se encontró comité COPASST');
    }

    // 2. Simulacro ejecutado en emergencias.
    log('emergencias', 'Asegurando simulacro ejecutado');
    const overview = await emergencyService.getEmergencyOverview(pool, actor);
    const executedDrill = (overview.drills ?? []).find(
      (drill) => drill.status === 'executed',
    );
    if (!executedDrill) {
      const planned =
        (overview.drills ?? []).find((drill) =>
          /simulacro/i.test(drill.title ?? ''),
        ) ?? (overview.drills ?? []).find((drill) => drill.status === 'planned');
      const execution = {
        status: 'executed',
        executed_at: `${year}-11-20T10:00:00.000Z`,
        participants_count: 18,
        findings:
          'Evacuación completa en 4 minutos; se identificó congestión en la salida principal.',
        actions:
          'Reubicar señalización, reforzar la brigada de evacuación y programar el simulacro del siguiente año.',
        notes: 'Simulacro anual de evacuación por conato de incendio.',
      };
      if (planned) {
        await emergencyService.updateEmergencyDrill(
          pool,
          actor,
          planned.id,
          execution,
        );
        console.log(`  Simulacro actualizado a ejecutado: ${planned.title}`);
      } else {
        const site = await superuser.query(
          `SELECT id FROM core.sites
            WHERE tenant_id = $1 AND deleted_at IS NULL
            ORDER BY created_at LIMIT 1`,
          [tenantId],
        );
        if (site.rows[0]) {
          await emergencyService.createEmergencyDrill(pool, actor, {
            site_id: site.rows[0].id,
            plan_id: overview.plans?.[0]?.id ?? null,
            brigade_id: overview.brigades?.[0]?.id ?? null,
            drill_type: 'simulacro',
            title: 'Simulacro de evacuación demo',
            scheduled_date: `${year}-11-20`,
            scenario: 'Evacuación por conato de incendio en hospitalización.',
            ...execution,
          });
          console.log('  Simulacro ejecutado creado');
        }
      }
    } else {
      console.log(`  Ya existe simulacro ejecutado: ${executedDrill.title}`);
    }

    // 3. Fecha de reporte real en eventos AT/EL.
    log('AT/EL', 'Asegurando fecha de reporte (report_date)');
    const atelResponse = await managementService.listManagementRecords(
      pool,
      actor,
      { recordType: 'atel' },
    );
    const reportDateOverrides = {
      '2026-03-10': '2026-03-11',
      '2026-05-14': '2026-05-15',
      '2026-06-05': '2026-06-05',
      '2026-08-20': '2026-08-24',
      '2025-11-10': '2025-11-11',
    };
    let reportDatesUpdated = 0;
    for (const record of atelResponse.items) {
      const eventType = record.metadata?.event_type;
      if (!['AT', 'EL', 'Incidente'].includes(eventType)) continue;
      if (record.metadata?.report_date) continue;
      const eventDate = record.start_date ?? record.created_at.slice(0, 10);
      const reportDate =
        reportDateOverrides[eventDate] ?? addDays(eventDate, 1);
      await managementService.updateManagementRecord(pool, actor, record.id, {
        metadata: {
          ...record.metadata,
          report_date: reportDate,
        },
      });
      reportDatesUpdated += 1;
    }
    console.log(`  Fechas de reporte agregadas: ${reportDatesUpdated}`);

    // 4. Registros SVE completados para que el programa sea medible.
    log('SVE', 'Asegurando registros SVE completados');
    const sveResponse = await managementService.listManagementRecords(
      pool,
      actor,
      { recordType: 'otro', standardCode: '3.1.4' },
    );
    const sveRecords = (sveResponse.items ?? [])
      .filter(
        (record) =>
          record.metadata?.sve === true &&
          typeof record.metadata?.sve_program === 'string',
      )
      .sort((a, b) => String(a.title).localeCompare(String(b.title)));
    const targetCompleted = Math.ceil(sveRecords.length * 0.67);
    let completed = sveRecords.filter((record) =>
      ['completed', 'verified'].includes(record.status),
    ).length;
    let sveUpdated = 0;
    for (const record of sveRecords) {
      if (completed >= targetCompleted) break;
      if (['completed', 'verified'].includes(record.status)) continue;
      await managementService.updateManagementRecord(pool, actor, record.id, {
        status: 'completed',
      });
      completed += 1;
      sveUpdated += 1;
    }
    console.log(
      `  SVE total=${sveRecords.length}; completados=${completed}; actualizados=${sveUpdated}`,
    );

    // 5. Reporte de factores habilitados con/sin medición en Higiene.
    log('higiene', 'Verificando factores habilitados y mediciones');
    const hygieneConfig = await hygieneService.getHygieneConfig(
      pool,
      actor,
    );
    const hygieneMeasurements = await hygieneService.listMeasurements(
      pool,
      actor,
      { year },
    );
    const enabledFactors = hygieneConfig.items
      .filter((item) => item.enabled)
      .map((item) => item.code);
    const measuredFactors = new Set(
      hygieneMeasurements.items.map((item) => item.factor),
    );
    const missingFactors = enabledFactors.filter(
      (code) => !measuredFactors.has(code),
    );
    console.log(
      `  Factores habilitados=${enabledFactors.length}; medidos=${enabledFactors.length - missingFactors.length}; faltan=${missingFactors.join(', ') || 'ninguno'}`,
    );
    if (missingFactors.length > 0) {
      const areas = await hygieneService.listAreas(pool, actor, {});
      const areaId = areas.items?.[0]?.id;
      const defaults = {
        ergonomic: {
          value: 1,
          unit: 'puntos',
          agent: 'Evaluación ergonómica REBA',
          limit_value: 5,
          limit_reference: 'Criterio interno demo',
          notes: 'Evaluación ergonómica de demostración.',
        },
        biological: {
          value: 10,
          unit: 'UFC/m³',
          agent: 'Recuento de bioaerosoles',
          limit_value: 500,
          limit_reference: 'Criterio interno demo',
          notes: 'Monitoreo biológico ambiental de demostración.',
        },
        psychosocial: {
          value: 2,
          unit: 'puntos',
          agent: 'Evaluación de riesgo psicosocial',
          limit_value: 5,
          limit_reference: 'Criterio interno demo',
          notes: 'Evaluación psicosocial de demostración.',
        },
      };
      if (areaId) {
        let createdMeasurements = 0;
        for (const factor of missingFactors) {
          const config = defaults[factor];
          if (!config) continue;
          await hygieneService.createMeasurement(pool, actor, {
            area_id: areaId,
            factor,
            measured_at: `${year}-11-15`,
            ...config,
          });
          createdMeasurements += 1;
        }
        console.log(
          `  Mediciones creadas para factores faltantes: ${createdMeasurements}`,
        );
      }
    }

    // 6. Datos del año anterior para cumplir el análisis de los dos últimos años
    //    del artículo 2.2.4.6.16 (numeral 8 y parágrafo 1).
    log('comparación', `Asegurando datos demo de ${previousYear}`);
    const existingRecords = await managementService.listManagementRecords(
      pool,
      actor,
      {},
    );
    const existingTitles = new Set(
      (existingRecords.items ?? []).map((item) => item.title),
    );
    const previousAtelTitle = `AT-${previousYear}-0048 · Manejo manual de carga en bodega`;
    if (!existingTitles.has(previousAtelTitle)) {
      await managementService.createManagementRecord(pool, actor, {
        record_type: 'atel',
        standard_codes: ['3.2.1', '3.2.2'],
        title: previousAtelTitle,
        description:
          'Accidente de trabajo de demostración del año anterior para comparar los dos últimos años.',
        start_date: `${previousYear}-09-18`,
        status: 'completed',
        progress: 100,
        metadata: {
          norm: 'Resolución 1401 de 2007',
          event_type: 'AT',
          severity: 'Leve',
          lost_days: 2,
          report_date: `${previousYear}-09-19`,
          report_deadline: `${previousYear}-09-23`,
          arl_report_number: `ARL-${previousYear}-0048`,
          investigation_date: `${previousYear}-09-25`,
          investigation_deadline: `${previousYear}-10-02`,
          investigation_responsible: 'Diana Rojas · Coordinadora SST',
          causes: 'Manipulación manual de cajas sin ayuda mecánica.',
          actions:
            'Uso de carreta, capacitación en manejo de cargas y pausas activas.',
          copasst: 'Sí',
        },
      });
      console.log(`  Evento AT ${previousYear} creado`);
    } else {
      console.log(`  Evento AT ${previousYear} ya existe`);
    }

    const previousManagementRecords = [
      {
        record_type: 'inspeccion',
        standard_codes: ['4.2.4'],
        title: `Inspección de seguridad ${previousYear}`,
        description:
          'Inspección planeada de puestos y áreas de trabajo del año anterior.',
        start_date: `${previousYear}-02-20`,
        due_date: `${previousYear}-02-25`,
        status: 'completed',
        progress: 100,
        metadata: { demo_year: previousYear },
      },
      {
        record_type: 'mantenimiento',
        standard_codes: ['4.2.5'],
        title: `Mantenimiento preventivo ${previousYear}`,
        description:
          'Mantenimiento preventivo de instalaciones y equipos del año anterior.',
        start_date: `${previousYear}-05-15`,
        due_date: `${previousYear}-05-20`,
        status: 'completed',
        progress: 100,
        metadata: { demo_year: previousYear },
      },
      {
        record_type: 'evaluacion_inicial',
        standard_codes: ['2.3.1'],
        title: `Evaluación inicial ${previousYear}`,
        description:
          'Actualización de la evaluación inicial del SG-SST del año anterior.',
        start_date: `${previousYear}-02-10`,
        due_date: `${previousYear}-02-28`,
        status: 'completed',
        progress: 100,
        metadata: { demo_year: previousYear },
      },
      {
        record_type: 'mejora',
        standard_codes: ['7.1.3'],
        title: `Acción de mejora ${previousYear}`,
        description:
          'Acción preventiva y correctiva cerrada del año anterior.',
        start_date: `${previousYear}-06-15`,
        due_date: `${previousYear}-08-30`,
        status: 'completed',
        progress: 100,
        metadata: { demo_year: previousYear },
      },
      {
        record_type: 'archivo',
        standard_codes: ['2.5.1'],
        title: `Archivo y retención documental ${previousYear}`,
        description:
          'Actividad de archivo y retención documental del año anterior.',
        start_date: `${previousYear}-12-01`,
        due_date: `${previousYear}-12-15`,
        status: 'completed',
        progress: 100,
        metadata: { demo_year: previousYear },
      },
    ];
    let createdPreviousRecords = 0;
    for (const record of previousManagementRecords) {
      if (existingTitles.has(record.title)) continue;
      await managementService.createManagementRecord(pool, actor, {
        ...record,
        responsible_user_id: userId,
      });
      existingTitles.add(record.title);
      createdPreviousRecords += 1;
    }
    console.log(
      `  Registros de gestión ${previousYear} creados: ${createdPreviousRecords}`,
    );

    const previousDrillYear = String(previousYear);
    const hasPreviousDrill = (overview.drills ?? []).some((drill) =>
      String(drill.scheduled_date ?? drill.executed_at ?? '').startsWith(
        `${previousDrillYear}-`,
      ),
    );
    if (!hasPreviousDrill) {
      const previousSite = await superuser.query(
        `SELECT id FROM core.sites
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY created_at LIMIT 1`,
        [tenantId],
      );
      if (previousSite.rows[0]) {
        await emergencyService.createEmergencyDrill(pool, actor, {
          site_id: previousSite.rows[0].id,
          plan_id: overview.plans?.[0]?.id ?? null,
          brigade_id: overview.brigades?.[0]?.id ?? null,
          drill_type: 'simulacro',
          title: `Simulacro de evacuación ${previousYear}`,
          scheduled_date: `${previousYear}-11-21`,
          scenario:
            'Evacuación por conato de incendio en hospitalización (demo año anterior).',
          status: 'executed',
          executed_at: `${previousYear}-11-21T10:00:00.000Z`,
          participants_count: 20,
          findings: 'Evacuación completa en 4 minutos y medio.',
          actions:
            'Reforzar señalización y capacitación de brigadistas.',
          notes: 'Simulacro anual de demostración del año anterior.',
        });
        console.log(`  Simulacro ${previousYear} creado`);
      }
    } else {
      console.log(`  Simulacro ${previousYear} ya existe`);
    }

    // 7. Mediciones del año anterior para comparar el indicador 4.1.4.
    const currentMeasurements = await hygieneService.listMeasurements(
      pool,
      actor,
      { year },
    );
    const previousMeasurements = await hygieneService.listMeasurements(
      pool,
      actor,
      { year: previousYear },
    );
    const sourceByFactor = new Map();
    for (const item of currentMeasurements.items ?? []) {
      if (!sourceByFactor.has(item.factor)) {
        sourceByFactor.set(item.factor, item);
      }
    }
    const measuredPreviousFactors = new Set(
      (previousMeasurements.items ?? []).map((item) => item.factor),
    );
    const previousTargets = enabledFactors.slice(0, 6);
    let createdPreviousMeasurements = 0;
    for (const factor of previousTargets) {
      if (measuredPreviousFactors.has(factor)) continue;
      const source = sourceByFactor.get(factor);
      if (!source) continue;
      await hygieneService.createMeasurement(pool, actor, {
        area_id: source.area_id,
        factor,
        measured_at: `${previousYear}-11-15`,
        value: source.value,
        unit: source.unit,
        measurement_point: source.measurement_point,
        instrument: source.instrument,
        method: source.method,
        duration_minutes: source.duration_minutes,
        conditions: source.conditions,
        agent: source.agent,
        limit_value: source.limit_value,
        limit_reference: source.limit_reference,
        notes: `Medición demo ${previousYear} para comparación de indicadores.`,
      });
      createdPreviousMeasurements += 1;
    }
    console.log(
      `  Mediciones ${previousYear}: factores medidos=${measuredPreviousFactors.size + createdPreviousMeasurements}; creadas=${createdPreviousMeasurements}`,
    );

    // 8. Datos de diciembre (mes de cierre) para que los indicadores mensuales
    //    tengan resultado en la vista por defecto del Dashboard.
    log('diciembre', `Asegurando cuadro de turnos y eventos de diciembre ${year}`);
    const decemberShifts = await superuser.query(
      `SELECT count(*)::int AS count
         FROM nm.shift_assignments
        WHERE tenant_id = $1
          AND deleted_at IS NULL
          AND shift_date >= make_date($2, 12, 1)
          AND shift_date < make_date($2 + 1, 1, 1)`,
      [tenantId, year],
    );
    if ((decemberShifts.rows[0]?.count ?? 0) === 0) {
      const cloned = await superuser.query(
        `INSERT INTO nm.shift_assignments
           (tenant_id, employee_id, site_id, shift_date, start_time, end_time,
            status, notes, created_by, template_id, hours, break_minutes,
            shift_kind, is_holiday, is_additional, extra_hours)
         SELECT tenant_id, employee_id, site_id, shift_date + interval '30 days',
                start_time, end_time, status,
                replace(coalesce(notes, ''),
                        to_char(shift_date, 'YYYY-MM'),
                        to_char(make_date($2, 12, 1), 'YYYY-MM')),
                created_by, template_id, hours, break_minutes, shift_kind,
                is_holiday, is_additional, extra_hours
           FROM nm.shift_assignments
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND shift_date >= make_date($2, 11, 1)
            AND shift_date < make_date($2, 12, 1)
            AND absence_type IS NULL`,
        [tenantId, year],
      );
      console.log(
        `  Turnos de diciembre clonados desde noviembre: ${cloned.rowCount}`,
      );

      const baseRequest = await superuser.query(
        `SELECT employee_id, site_id, request_type, subject, description,
                document_path, document_name, document_mime, document_size,
                status, reviewed_by, payment_rule, payment_percentage
           FROM hr.employee_requests
          WHERE tenant_id = $1
            AND request_type = 'incapacidad'
            AND status = 'approved'
            AND incapacity_origin = 'eps'
            AND deleted_at IS NULL
          ORDER BY start_date DESC
          LIMIT 1`,
        [tenantId],
      );
      if (baseRequest.rows[0]) {
        const req = baseRequest.rows[0];
        const existingReq = await superuser.query(
          `SELECT id
             FROM hr.employee_requests
            WHERE tenant_id = $1
              AND employee_id = $2
              AND request_type = 'incapacidad'
              AND deleted_at IS NULL
              AND start_date >= make_date($3, 12, 1)
              AND start_date < make_date($3 + 1, 1, 1)
            LIMIT 1`,
          [tenantId, req.employee_id, year],
        );
        let requestId = existingReq.rows[0]?.id;
        if (!requestId) {
          const createdReq = await superuser.query(
            `INSERT INTO hr.employee_requests
               (tenant_id, employee_id, site_id, request_type, subject, description,
                start_date, end_date, document_path, document_name, document_mime,
                document_size, status, reviewed_by, reviewed_at, review_notes,
                incapacity_origin, payment_rule, payment_percentage, created_at, updated_at)
             VALUES ($1,$2,$3,$4::app.employee_request_type,$5,$6,
                     make_date($7,12,10), make_date($7,12,11),$8,$9,$10,$11,
                     $12::app.employee_request_status,$13, now(), $14,
                     'eps',$15,$16, now(), now())
             RETURNING id`,
            [
              tenantId,
              req.employee_id,
              req.site_id,
              req.request_type,
              'Incapacidad común',
              'Incapacidad común de diciembre para demostración de ausentismo.',
              year,
              req.document_path,
              req.document_name,
              req.document_mime,
              req.document_size,
              req.status,
              req.reviewed_by,
              'Aprobada para la liquidación de prueba',
              req.payment_rule,
              req.payment_percentage,
            ],
          );
          requestId = createdReq.rows[0]?.id;
        }
        if (requestId) {
          for (const day of [10, 11]) {
            const existingAbsence = await superuser.query(
              `SELECT 1
                 FROM nm.shift_assignments
                WHERE tenant_id = $1
                  AND employee_id = $2
                  AND shift_date = make_date($3, 12, $4)
                  AND absence_type = 'incapacidad'
                  AND deleted_at IS NULL
                LIMIT 1`,
              [tenantId, req.employee_id, year, day],
            );
            if (existingAbsence.rowCount) continue;
            const existingShift = await superuser.query(
              `SELECT id
                 FROM nm.shift_assignments
                WHERE tenant_id = $1
                  AND employee_id = $2
                  AND shift_date = make_date($3, 12, $4)
                  AND deleted_at IS NULL
                LIMIT 1`,
              [tenantId, req.employee_id, year, day],
            );
            if (existingShift.rows[0]) {
              await superuser.query(
                `UPDATE nm.shift_assignments
                    SET absence_type = 'incapacidad',
                        status = 'incapacidad',
                        absence_request_id = $2,
                        notes = 'Incapacidad común aprobada (diciembre)',
                        updated_at = now()
                  WHERE id = $1`,
                [existingShift.rows[0].id, requestId],
              );
            } else {
              await superuser.query(
                `INSERT INTO nm.shift_assignments
                   (tenant_id, employee_id, site_id, shift_date, start_time, end_time,
                    status, notes, created_by, hours, break_minutes, shift_kind,
                    absence_request_id, absence_type, is_holiday, is_additional, extra_hours)
                 VALUES ($1,$2,$3, make_date($4, 12, $5), '08:00', '17:00',
                         'incapacidad', 'Incapacidad común aprobada (diciembre)',
                         $6, 8, 60, 'administrativo', $7, 'incapacidad',
                         false, false, 0)`,
                [
                  tenantId,
                  req.employee_id,
                  req.site_id,
                  year,
                  day,
                  userId,
                  requestId,
                ],
              );
            }
          }
          console.log(
            '  Incapacidad común EPS de diciembre asegurada (2 días)',
          );
        }
      }
    } else {
      console.log(
        `  Turnos de diciembre ya existen (${decemberShifts.rows[0].count})`,
      );
    }

    const decemberWorker = await superuser.query(
      `SELECT id
         FROM hr.employees
        WHERE tenant_id = $1
          AND deleted_at IS NULL
          AND employment_status = 'active'
        ORDER BY first_name, last_name
        LIMIT 1`,
      [tenantId],
    );
    const decemberAtTitle = `AT-${year}-0225 · Sobreesfuerzo en movilización de paciente`;
    if (!existingTitles.has(decemberAtTitle)) {
      await managementService.createManagementRecord(pool, actor, {
        record_type: 'atel',
        standard_codes: ['3.2.1', '3.2.2'],
        title: decemberAtTitle,
        description:
          'El 9 de diciembre de 2026 el auxiliar de enfermería presentó dolor lumbar agudo al movilizar un paciente en hospitalización. Se reportó a la ARL y se inició investigación dentro del plazo.',
        responsible_user_id: null,
        responsible_employee_id: decemberWorker.rows[0]?.id ?? null,
        start_date: `${year}-12-09`,
        due_date: `${year}-12-23`,
        status: 'completed',
        progress: 100,
        metadata: {
          norm: 'Resolución 1401 de 2007',
          event_type: 'AT',
          severity: 'Leve',
          lost_days: 2,
          charged_days: 0,
          diagnosis: 'Lumbalgia mecánica aguda',
          report_date: `${year}-12-10`,
          report_deadline: `${year}-12-11`,
          arl_report_number: `ARL-${year}-0225`,
          investigation_date: `${year}-12-15`,
          investigation_deadline: `${year}-12-23`,
          investigation_responsible: 'Diana Rojas · Coordinadora SST',
          causes: 'Movilización manual de paciente sin ayuda mecánica.',
          actions:
            'Uso de grúa de transferencia, capacitación en movilización segura y pausas activas.',
          copasst: 'Sí',
        },
      });
      existingTitles.add(decemberAtTitle);
      console.log(`  Evento AT de diciembre creado: ${decemberAtTitle}`);
    } else {
      console.log('  Evento AT de diciembre ya existe');
    }

    const decemberInspectionTitle = `Inspección de seguridad diciembre ${year}`;
    if (!existingTitles.has(decemberInspectionTitle)) {
      await managementService.createManagementRecord(pool, actor, {
        record_type: 'inspeccion',
        standard_codes: ['4.2.4'],
        title: decemberInspectionTitle,
        description:
          'Inspección planeada de puestos y áreas de trabajo de diciembre.',
        responsible_user_id: userId,
        start_date: `${year}-12-10`,
        due_date: `${year}-12-12`,
        status: 'completed',
        progress: 100,
        metadata: { demo_year: year, month: `${year}-12` },
      });
      existingTitles.add(decemberInspectionTitle);
      console.log(`  Inspección de diciembre creada: ${decemberInspectionTitle}`);
    } else {
      console.log('  Inspección de diciembre ya existe');
    }
  } finally {
    await pool.end().catch(() => {});
    await superuser.end().catch(() => {});
  }
}

main()
  .then(() => {
    console.log('\nListo. Datos demo de indicadores actualizados.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\nERROR:', error);
    process.exit(1);
  });
