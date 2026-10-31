import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface OrganizationOverviewActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface SiteRow {
  id: string;
  code: string;
  name: string;
  city: string | null;
  department: string | null;
  risk_level: string | null;
  status: string;
  is_main: boolean;
}

interface AreaRow {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  status: string;
  site_id: string;
  site_name: string;
  manager_employee_id: string | null;
  manager_name: string | null;
}

interface EmployeeStatsRow {
  site_id: string;
  area_id: string | null;
  employees: number;
  positions: number;
  emo_current: number;
  emo_total: number;
}

interface RiskStatsRow {
  site_id: string;
  area_id: string | null;
  risks: number;
  high_risks: number;
  controls: number;
  implemented_controls: number;
}

function emptyStats() {
  return {
    employees: 0,
    positions: 0,
    emo_current: 0,
    emo_total: 0,
    risks: 0,
    high_risks: 0,
    controls: 0,
    implemented_controls: 0,
  };
}

export async function getOrganizationOverview(
  pool: Pool,
  actor: OrganizationOverviewActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);

      const sites = await client.query<SiteRow>(
        `SELECT id, code, name, city, department, risk_level::text, status::text, is_main
           FROM core.sites
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY is_main DESC, name`,
        [actor.tenantId],
      );

      const areas = await client.query<AreaRow>(
        `SELECT a.id, a.code, a.name, a.description, a.status::text,
                a.site_id, s.name AS site_name,
                a.manager_employee_id,
                NULLIF(trim(coalesce(m.first_name, '') || ' ' || coalesce(m.last_name, '')), '') AS manager_name
           FROM core.areas a
           JOIN core.sites s ON s.id = a.site_id AND s.deleted_at IS NULL
           LEFT JOIN hr.employees m
             ON m.id = a.manager_employee_id AND m.deleted_at IS NULL
          WHERE a.tenant_id = $1 AND a.deleted_at IS NULL
          ORDER BY s.name, a.name`,
        [actor.tenantId],
      );

      const employeeStats = await client.query<EmployeeStatsRow>(
        `SELECT e.site_id, e.area_id,
                count(*)::int AS employees,
                count(DISTINCT e.position_id)::int AS positions,
                count(*) FILTER (
                  WHERE EXISTS (
                    SELECT 1 FROM sst.occupational_exams x
                     WHERE x.tenant_id = e.tenant_id
                       AND x.employee_id = e.id
                       AND x.deleted_at IS NULL
                       AND x.status = 'finished'
                       AND x.concept IN ('apto', 'apto_con_restricciones')
                       AND (x.next_exam_date IS NULL OR x.next_exam_date >= current_date)
                  )
                )::int AS emo_current,
                count(*)::int AS emo_total
           FROM hr.employees e
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
          GROUP BY e.site_id, e.area_id`,
        [actor.tenantId],
      );

      const riskStats = await client.query<RiskStatsRow>(
        `SELECT r.site_id, r.area_id,
                count(DISTINCT r.id)::int AS risks,
                count(DISTINCT r.id) FILTER (
                  WHERE r.risk_level IN ('importante', 'intolerable')
                )::int AS high_risks,
                count(c.id)::int AS controls,
                count(c.id) FILTER (
                  WHERE c.status IN ('en_ejecucion', 'verificado', 'cerrado')
                )::int AS implemented_controls
           FROM sst.risk_assessments r
           LEFT JOIN sst.risk_controls c ON c.risk_assessment_id = r.id
          WHERE r.tenant_id = $1 AND r.deleted_at IS NULL
          GROUP BY r.site_id, r.area_id`,
        [actor.tenantId],
      );

      const areaEmployeeStats = new Map<string, EmployeeStatsRow>();
      const siteEmployeeStats = new Map<string, ReturnType<typeof emptyStats>>();
      for (const row of employeeStats.rows) {
        const site = siteEmployeeStats.get(row.site_id) ?? emptyStats();
        site.employees += row.employees;
        site.positions += row.positions;
        site.emo_current += row.emo_current;
        site.emo_total += row.emo_total;
        siteEmployeeStats.set(row.site_id, site);
        if (row.area_id) {
          areaEmployeeStats.set(row.area_id, row);
        }
      }

      const areaRiskStats = new Map<string, RiskStatsRow>();
      const siteRiskStats = new Map<string, ReturnType<typeof emptyStats>>();
      for (const row of riskStats.rows) {
        const site = siteRiskStats.get(row.site_id) ?? emptyStats();
        site.risks += row.risks;
        site.high_risks += row.high_risks;
        site.controls += row.controls;
        site.implemented_controls += row.implemented_controls;
        siteRiskStats.set(row.site_id, site);
        if (row.area_id) {
          areaRiskStats.set(row.area_id, row);
        }
      }

      const managersBySite = new Map<string, Set<string>>();
      const areasBySite = new Map<string, number>();
      for (const area of areas.rows) {
        areasBySite.set(area.site_id, (areasBySite.get(area.site_id) ?? 0) + 1);
        if (area.manager_name) {
          const managers = managersBySite.get(area.site_id) ?? new Set<string>();
          managers.add(area.manager_name);
          managersBySite.set(area.site_id, managers);
        }
      }

      const siteItems = sites.rows.map((site) => {
        const employees = siteEmployeeStats.get(site.id) ?? emptyStats();
        const risks = siteRiskStats.get(site.id) ?? emptyStats();
        return {
          ...site,
          managers: [...(managersBySite.get(site.id) ?? [])].sort(),
          areas: areasBySite.get(site.id) ?? 0,
          employees: employees.employees,
          positions: employees.positions,
          emo_current: employees.emo_current,
          emo_total: employees.emo_total,
          risks: risks.risks,
          high_risks: risks.high_risks,
          controls: risks.controls,
          implemented_controls: risks.implemented_controls,
        };
      });

      const areaItems = areas.rows.map((area) => {
        const employees = areaEmployeeStats.get(area.id);
        const risks = areaRiskStats.get(area.id);
        return {
          ...area,
          employees: employees?.employees ?? 0,
          positions: employees?.positions ?? 0,
          emo_current: employees?.emo_current ?? 0,
          emo_total: employees?.emo_total ?? 0,
          risks: risks?.risks ?? 0,
          high_risks: risks?.high_risks ?? 0,
          controls: risks?.controls ?? 0,
          implemented_controls: risks?.implemented_controls ?? 0,
        };
      });

      const managerNames = new Set(
        areaItems
          .map((area) => area.manager_name)
          .filter((name): name is string => Boolean(name)),
      );

      return {
        summary: {
          sites: siteItems.length,
          areas: areaItems.length,
          employees: siteItems.reduce((total, site) => total + site.employees, 0),
          managers: managerNames.size,
          areas_without_manager: areaItems.filter((area) => !area.manager_employee_id)
            .length,
        },
        sites: siteItems,
        areas: areaItems,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
