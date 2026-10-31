import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface Position360Actor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface PositionRow {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  risk_level: string | null;
  status: string;
  job_profile_id: string | null;
  job_profile_name: string | null;
  job_profile_description: string | null;
  job_profile_pdf_path: string | null;
}

const RELATED_STANDARDS = [
  '3.1.2',
  '3.1.3',
  '3.1.4',
  '3.1.5',
  '3.1.6',
  '4.1.1',
  '4.1.2',
  '4.1.3',
  '4.1.4',
  '4.2.1',
  '4.2.2',
  '4.2.3',
  '4.2.4',
  '4.2.5',
  '4.2.6',
];

export async function getPosition360(
  pool: Pool,
  actor: Position360Actor,
  positionId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);

      const positionResult = await client.query<PositionRow>(
        `SELECT p.id, p.code, p.name, p.description,
                p.risk_level::text, p.status::text,
                jp.id AS job_profile_id, jp.name AS job_profile_name,
                jp.description AS job_profile_description,
                jp.pdf_path AS job_profile_pdf_path
           FROM core.positions p
           LEFT JOIN hr.job_profiles jp
             ON jp.position_id = p.id AND jp.deleted_at IS NULL
          WHERE p.id = $1 AND p.tenant_id = $2 AND p.deleted_at IS NULL`,
        [positionId, actor.tenantId],
      );
      const position = positionResult.rows[0];
      if (!position) {
        throw new AppError('not_found', 'Cargo no encontrado', 404);
      }

      const employees = await client.query(
        `SELECT e.id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                e.site_id, s.name AS site_name,
                e.area_id, a.name AS area_name,
                e.employment_status::text,
                EXISTS (
                  SELECT 1 FROM sst.occupational_exams x
                   WHERE x.tenant_id = e.tenant_id
                     AND x.employee_id = e.id
                     AND x.deleted_at IS NULL
                     AND x.status = 'finished'
                     AND x.concept IN ('apto', 'apto_con_restricciones')
                     AND (x.next_exam_date IS NULL OR x.next_exam_date >= current_date)
                ) AS emo_current,
                (
                  SELECT count(*)::int
                    FROM hr.job_profile_requirements r
                   WHERE r.job_profile_id = e.job_profile_id
                     AND r.deleted_at IS NULL
                     AND r.is_required
                     AND NOT EXISTS (
                       SELECT 1 FROM hr.employee_documents d
                        WHERE d.employee_id = e.id
                          AND d.requirement_id = r.id
                          AND d.deleted_at IS NULL
                     )
                ) AS pending_requirements
           FROM hr.employees e
           JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
          WHERE e.tenant_id = $1
            AND e.position_id = $2
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
          ORDER BY e.first_name, e.last_name`,
        [actor.tenantId, positionId],
      );

      const siteAreas = await client.query(
        `SELECT s.name AS site_name, coalesce(a.name, 'Sin área') AS area_name,
                count(*)::int AS employees
           FROM hr.employees e
           JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
          WHERE e.tenant_id = $1
            AND e.position_id = $2
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
          GROUP BY s.name, a.name
          ORDER BY s.name, a.name`,
        [actor.tenantId, positionId],
      );

      const risks = await client.query(
        `SELECT r.id, h.code AS hazard_code, h.name AS hazard_name,
                h.factor::text, r.risk_level::text, r.risk_score,
                r.task, r.process, r.existing_controls,
                r.evaluation_date::text, r.status::text,
                a.name AS area_name,
                (SELECT count(*)::int FROM sst.risk_controls c
                  WHERE c.risk_assessment_id = r.id) AS controls_count,
                (SELECT count(*)::int FROM sst.risk_controls c
                  WHERE c.risk_assessment_id = r.id
                    AND c.status IN ('en_ejecucion', 'verificado', 'cerrado')) AS implemented_controls
           FROM sst.risk_assessments r
           JOIN sst.hazard_catalog h ON h.id = r.hazard_id
           LEFT JOIN core.areas a ON a.id = r.area_id
          WHERE r.tenant_id = $1
            AND r.position_id = $2
            AND r.deleted_at IS NULL
          ORDER BY r.risk_score DESC, h.name`,
        [actor.tenantId, positionId],
      );

      const controls = await client.query(
        `SELECT c.id, c.risk_assessment_id, h.name AS hazard_name,
                c.control_type::text, c.hierarchy_order, c.description,
                c.responsible, c.due_date::text, c.status::text,
                c.evidence_path
           FROM sst.risk_controls c
           JOIN sst.risk_assessments r ON r.id = c.risk_assessment_id
           JOIN sst.hazard_catalog h ON h.id = r.hazard_id
          WHERE c.tenant_id = $1
            AND r.position_id = $2
            AND r.deleted_at IS NULL
          ORDER BY c.hierarchy_order, h.name, c.created_at`,
        [actor.tenantId, positionId],
      );

      const epp = await client.query(
        `SELECT m.id, m.epp_id, e.code, e.name, e.category::text,
                m.quantity, m.is_required, m.replacement_frequency_days,
                m.notes, e.is_special, e.requires_serial,
                e.requires_inspection
           FROM sst.epp_position_matrix m
           JOIN sst.epp_catalog e ON e.id = m.epp_id
          WHERE m.tenant_id = $1
            AND m.position_id = $2
            AND e.deleted_at IS NULL
          ORDER BY e.name`,
        [actor.tenantId, positionId],
      );

      const requirements = position.job_profile_id
        ? await client.query(
            `SELECT id, name, kind::text, description, is_required, sort_order
               FROM hr.job_profile_requirements
              WHERE tenant_id = $1
                AND job_profile_id = $2
                AND deleted_at IS NULL
              ORDER BY sort_order, name`,
            [actor.tenantId, position.job_profile_id],
          )
        : { rows: [] };

      const profesiogramResult = await client.query<{
        id: string;
        version: number;
        status: string;
        effective_from: string;
        effective_to: string | null;
        notes: string | null;
      }>(
        `SELECT id, version, status::text, effective_from::text,
                effective_to::text, notes
           FROM sst.profesiograms
          WHERE tenant_id = $1
            AND position_id = $2
            AND status = 'vigente'
            AND deleted_at IS NULL
          ORDER BY version DESC
          LIMIT 1`,
        [actor.tenantId, positionId],
      );
      const profesiogramRow = profesiogramResult.rows[0] ?? null;
      const exams = profesiogramRow
        ? await client.query(
            `SELECT pe.id, pe.exam_type::text, pe.frequency_months,
                    pe.is_required,
                    coalesce(
                      json_agg(
                        json_build_object(
                          'id', pc.id,
                          'code', pc.code,
                          'name', pc.name,
                          'category', pc.category,
                          'frequency_months', pcl.frequency_months,
                          'is_required', pcl.is_required
                        )
                      ) FILTER (WHERE pc.id IS NOT NULL),
                      '[]'::json
                    ) AS paraclinicals
               FROM sst.profesiogram_exams pe
               LEFT JOIN sst.profesiogram_paraclinicals pcl
                 ON pcl.profesiogram_exam_id = pe.id
               LEFT JOIN sst.paraclinical_catalog pc
                 ON pc.id = pcl.paraclinical_id
              WHERE pe.profesiogram_id = $1
              GROUP BY pe.id
              ORDER BY pe.exam_type`,
            [profesiogramRow.id],
          )
        : { rows: [] };

      const standards = await client.query(
        `SELECT code, title, action_path, action_label,
                evidence_kind, module_hint
           FROM sst.standards_catalog
          WHERE code = ANY($1::text[])
            AND deleted_at IS NULL
          ORDER BY sort_order`,
        [RELATED_STANDARDS],
      );

      const activeEmployees = employees.rows.filter(
        (employee: { employment_status: string }) =>
          !['terminated', 'inactive'].includes(employee.employment_status),
      );
      const emoCurrent = activeEmployees.filter(
        (employee: { emo_current: boolean }) => employee.emo_current,
      ).length;
      const implementedControls = controls.rows.filter((control: { status: string }) =>
        ['en_ejecucion', 'verificado', 'cerrado'].includes(control.status),
      ).length;

      return {
        position,
        summary: {
          employees: activeEmployees.length,
          risks: risks.rows.length,
          high_risks: risks.rows.filter((risk: { risk_level: string }) =>
            ['importante', 'intolerable'].includes(risk.risk_level),
          ).length,
          controls: controls.rows.length,
          implemented_controls: implementedControls,
          epp_items: epp.rows.length,
          emo_current: emoCurrent,
          emo_total: activeEmployees.length,
          areas: new Set(siteAreas.rows.map((row: { area_name: string }) => row.area_name)).size,
          sites: new Set(siteAreas.rows.map((row: { site_name: string }) => row.site_name)).size,
        },
        employees: employees.rows,
        site_areas: siteAreas.rows,
        risks: risks.rows,
        controls: controls.rows,
        epp: epp.rows,
        job_profile: position.job_profile_id
          ? {
              id: position.job_profile_id,
              name: position.job_profile_name,
              description: position.job_profile_description,
              pdf_path: position.job_profile_pdf_path,
              requirements: requirements.rows,
            }
          : null,
        profesiogram: profesiogramRow
          ? { ...profesiogramRow, exams: exams.rows }
          : null,
        standards: standards.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
