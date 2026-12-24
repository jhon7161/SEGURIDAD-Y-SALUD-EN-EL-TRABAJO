import type { PoolClient } from 'pg';

/**
 * Proyección de solo lectura de los trabajadores de alto riesgo y sus
 * mediciones especiales. Se usa como respaldo cuando el registro del estándar
 * 1.1.5 todavía no tiene trabajadores en su payload (por ejemplo, datos demo o
 * registros creados desde el módulo anterior).
 */
export async function loadHighRiskWorkers(
  client: PoolClient,
  tenantId: string,
) {
  const result = await client.query(
    `SELECT w.id,
            w.employee_id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number,
            coalesce(wp.name, p.name) AS position_name,
            coalesce(wa.name, a.name) AS area_name,
            coalesce(wa.id, a.id)::text AS area_id,
            w.critical_activity_code,
            c.name AS critical_activity_name,
            w.risk_level::text AS risk_level,
            w.start_date::text,
            w.end_date::text,
            w.closure_reason,
            w.closure_notes,
            w.pension_scheme,
            w.pension_entity,
            w.pension_evidence_path,
            w.notes,
            coalesce(
              jsonb_agg(
                jsonb_build_object(
                  'id', m.id,
                  'type', m.measurement_type,
                  'date', m.measurement_date::text,
                  'next_date', m.next_date::text,
                  'provider', m.provider,
                  'result', m.result,
                  'concept', m.concept,
                  'notes', m.notes,
                  'evidence_path', m.evidence_path
                )
                ORDER BY m.measurement_date DESC
              ) FILTER (WHERE m.id IS NOT NULL),
              '[]'::jsonb
            ) AS measurements
       FROM sst.high_risk_workers w
       JOIN hr.employees e
         ON e.id = w.employee_id AND e.deleted_at IS NULL
       JOIN sst.critical_activity_catalog c
         ON c.code = w.critical_activity_code
       LEFT JOIN core.positions p ON p.id = e.position_id
       LEFT JOIN core.areas a ON a.id = e.area_id
       LEFT JOIN core.positions wp ON wp.id = w.position_id
       LEFT JOIN core.areas wa ON wa.id = w.area_id
       LEFT JOIN sst.special_measurements m
         ON m.worker_id = w.id AND m.deleted_at IS NULL
      WHERE w.tenant_id = $1 AND w.deleted_at IS NULL
      GROUP BY w.id, e.first_name, e.last_name, e.document_number,
               p.name, a.name, wp.name, wa.name, c.name,
               coalesce(wa.id, a.id), e.area_id
      ORDER BY e.first_name, e.last_name`,
    [tenantId],
  );
  return result.rows;
}
