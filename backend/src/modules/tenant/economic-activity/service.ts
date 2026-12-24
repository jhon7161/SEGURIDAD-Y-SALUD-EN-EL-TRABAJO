import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  ActivitySearchInput,
  ApplyActivityProfileInput,
  CriticalActivityInput,
  SiteActivityInput,
  UpdateSiteActivityInput,
  UpdateTenantActivityInput,
} from './schemas.js';

export interface EconomicActivityActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface ActivityRow {
  code: string;
  ciiu_class: string;
  risk_class: number;
  risk_level: string;
  additional_code: string;
  description: string;
  section_code: string;
  section_name: string;
  division_code: string;
  division_name: string;
  class_name: string;
}

interface ProfileSummaryRow {
  risk_level: string;
  worker_count: number;
  applicable_standard_count: number;
  standard_set: string;
  rationale: string | null;
  activity_code: string | null;
  activity_profile_id: string | null;
  risk_source: string;
  critical_activity_count: number;
  site_risk_max: string | null;
  force_full_set_on_critical: boolean;
  tenant_worker_count: number;
  tenant_risk_level: string;
}

export interface ActivityProfile {
  id: string;
  profile_key: string;
  name: string;
  description: string;
  source: string;
  source_url: string | null;
  hazards: Array<{
    code: string;
    name: string;
    factor: string;
    is_primary: boolean;
    notes: string | null;
  }>;
  epp: Array<{
    code: string;
    name: string;
    category: string | null;
    configured: boolean;
    notes: string | null;
  }>;
  exams: Array<{
    code: string;
    name: string;
    category: string;
    frequency_months: number | null;
    notes: string | null;
  }>;
  critical_activities: Array<{
    code: string;
    name: string;
    measurement_type: string | null;
    frequency: string;
    unit: string | null;
    notes: string | null;
  }>;
  standards: Array<{
    code: string;
    title: string;
    group_name: string | null;
    cycle: string;
    priority: number;
    notes: string | null;
  }>;
}

interface TenantCriticalActivity {
  id: string;
  activity_code: string;
  name: string;
  measurement_type: string | null;
  frequency: string;
  unit: string | null;
  site_id: string | null;
  site_name: string | null;
  source: string;
  is_active: boolean;
  start_date: string;
  end_date: string | null;
  notes: string | null;
  evidence_path: string | null;
}

interface SiteActivity {
  id: string;
  code: string;
  name: string;
  is_main: boolean;
  worker_count: number;
  base_risk: string | null;
  activity_code: string | null;
  activity_description: string | null;
  activity_risk: string | null;
  effective_risk: string | null;
  risk_source: string;
  risk_override: string | null;
  risk_override_reason: string | null;
}

export interface TenantActivityResponse {
  settings: {
    main_activity_code: string | null;
    use_activity_risk: boolean;
    risk_override: string | null;
    risk_override_reason: string | null;
    force_full_set_on_critical: boolean;
  };
  main_activity: ActivityRow | null;
  secondary_activities: ActivityRow[];
  sites: SiteActivity[];
  risk: {
    level: string;
    source: string;
    rationale: string;
  };
  standard_set: {
    code: string;
    count: number;
    label: string;
  };
  profile: ActivityProfile | null;
  profile_pending: boolean;
  critical_activities: TenantCriticalActivity[];
  critical_catalog: Array<{
    code: string;
    name: string;
    measurement_type: string | null;
    frequency: string;
    unit: string | null;
    description: string | null;
  }>;
}

const SET_LABELS: Record<string, string> = {
  small_7: '7 estándares',
  medium_21: '21 estándares',
  large_60: '60 estándares',
};

function activitySelect(): string {
  return `
    SELECT a.code, a.ciiu_class, a.risk_class, a.risk_level::text,
           a.additional_code, a.description,
           a.section_code, sec.name AS section_name,
           a.division_code, div.name AS division_name,
           cls.name AS class_name
      FROM sst.sgrl_activities a
      JOIN sst.ciiu_sections sec ON sec.code = a.section_code
      JOIN sst.ciiu_divisions div ON div.code = a.division_code
      JOIN sst.ciiu_classes cls ON cls.code = a.ciiu_class
  `;
}

async function loadActivity(
  client: PoolClient,
  code: string,
): Promise<ActivityRow | null> {
  const result = await client.query<ActivityRow>(
    `${activitySelect()} WHERE a.code = $1 AND a.is_active`,
    [code],
  );
  return result.rows[0] ?? null;
}

async function loadProfile(
  client: PoolClient,
  profileId: string | null,
  tenantId: string,
): Promise<ActivityProfile | null> {
  if (!profileId) return null;
  const profile = await client.query<{
    id: string;
    profile_key: string;
    name: string;
    description: string;
    source: string;
    source_url: string | null;
  }>(
    `SELECT id, profile_key, name, description, source, source_url
       FROM sst.activity_profiles
      WHERE id = $1 AND is_active`,
    [profileId],
  );
  const row = profile.rows[0];
  if (!row) return null;

  const [hazards, epp, exams, critical, standards] = await Promise.all([
    client.query<{
      code: string;
      name: string;
      factor: string;
      is_primary: boolean;
      notes: string | null;
    }>(
      `SELECT h.code, h.name, h.factor::text, ph.is_primary, ph.notes
         FROM sst.activity_profile_hazards ph
         JOIN sst.hazard_catalog h ON h.code = ph.hazard_code
        WHERE ph.profile_id = $1
        ORDER BY ph.is_primary DESC, h.code`,
      [profileId],
    ),
    client.query<{
      code: string;
      name: string;
      category: string | null;
      configured: boolean;
      notes: string | null;
    }>(
      `SELECT pe.epp_code AS code,
              COALESCE(e.name, pe.epp_code) AS name,
              e.category::text AS category,
              (e.id IS NOT NULL) AS configured,
              pe.notes
         FROM sst.activity_profile_epp pe
         LEFT JOIN sst.epp_catalog e
           ON e.tenant_id = $2
          AND e.code = pe.epp_code
          AND e.deleted_at IS NULL
        WHERE pe.profile_id = $1
        ORDER BY pe.epp_code`,
      [profileId, tenantId],
    ),
    client.query<{
      code: string;
      name: string;
      category: string;
      frequency_months: number | null;
      notes: string | null;
    }>(
      `SELECT pc.code, pc.name, pc.category, pe.frequency_months, pe.notes
         FROM sst.activity_profile_exams pe
         JOIN sst.paraclinical_catalog pc ON pc.code = pe.exam_code
        WHERE pe.profile_id = $1
        ORDER BY pc.code`,
      [profileId],
    ),
    client.query<{
      code: string;
      name: string;
      measurement_type: string | null;
      frequency: string;
      unit: string | null;
      notes: string | null;
    }>(
      `SELECT ca.code, ca.name, ca.measurement_type, ca.frequency,
              ca.unit, pca.notes
         FROM sst.activity_profile_critical_activities pca
         JOIN sst.critical_activity_catalog ca ON ca.code = pca.activity_code
        WHERE pca.profile_id = $1
        ORDER BY ca.name`,
      [profileId],
    ),
    client.query<{
      code: string;
      title: string;
      group_name: string | null;
      cycle: string;
      priority: number;
      notes: string | null;
    }>(
      `SELECT sc.code, sc.title, sc.group_name, sc.cycle::text,
              ps.priority, ps.notes
         FROM sst.activity_profile_standards ps
         JOIN sst.standards_catalog sc
           ON sc.code = ps.standard_code AND sc.deleted_at IS NULL
        WHERE ps.profile_id = $1
        ORDER BY ps.priority DESC, sc.sort_order`,
      [profileId],
    ),
  ]);

  return {
    ...row,
    hazards: hazards.rows,
    epp: epp.rows,
    exams: exams.rows,
    critical_activities: critical.rows,
    standards: standards.rows,
  };
}

async function getProfileSummary(
  client: PoolClient,
  tenantId: string,
): Promise<ProfileSummaryRow> {
  const query = `
    SELECT p.risk_level::text, p.worker_count, p.applicable_standard_count,
           p.standard_set::text, p.rationale, p.activity_code,
           p.activity_profile_id, p.risk_source,
           p.critical_activity_count, p.site_risk_max::text,
           p.force_full_set_on_critical,
           t.worker_count AS tenant_worker_count,
           t.risk_level::text AS tenant_risk_level
      FROM core.tenants t
      LEFT JOIN sst.tenant_profiles p ON p.tenant_id = t.id
     WHERE t.id = $1 AND t.deleted_at IS NULL
  `;
  let result = await client.query<ProfileSummaryRow>(query, [tenantId]);
  if (!result.rows[0]) {
    throw new AppError('not_found', 'Empresa no encontrada', 404);
  }
  if (!result.rows[0].risk_level) {
    await client.query('SELECT app.recompute_tenant_profile($1)', [tenantId]);
    result = await client.query<ProfileSummaryRow>(query, [tenantId]);
  }
  return result.rows[0]!;
}

async function loadCriticalActivities(
  client: PoolClient,
  tenantId: string,
): Promise<TenantCriticalActivity[]> {
  const result = await client.query<TenantCriticalActivity>(
    `SELECT c.id, c.activity_code, ca.name, ca.measurement_type,
            ca.frequency, ca.unit, c.site_id, s.name AS site_name,
            c.source, c.is_active, c.start_date::text,
            c.end_date::text, c.notes, c.evidence_path
       FROM sst.tenant_critical_activities c
       JOIN sst.critical_activity_catalog ca ON ca.code = c.activity_code
       LEFT JOIN core.sites s ON s.id = c.site_id
      WHERE c.tenant_id = $1 AND c.deleted_at IS NULL
      ORDER BY c.is_active DESC, ca.name`,
    [tenantId],
  );
  return result.rows;
}

async function loadCriticalCatalog(client: PoolClient) {
  const result = await client.query<{
    code: string;
    name: string;
    measurement_type: string | null;
    frequency: string;
    unit: string | null;
    description: string | null;
  }>(
    `SELECT code, name, measurement_type, frequency, unit, description
       FROM sst.critical_activity_catalog
      WHERE is_active
      ORDER BY name`,
  );
  return result.rows;
}

async function buildTenantActivity(
  client: PoolClient,
  tenantId: string,
): Promise<TenantActivityResponse> {
  const settingsResult = await client.query<{
    main_activity_code: string | null;
    use_activity_risk: boolean;
    risk_override: string | null;
    risk_override_reason: string | null;
    force_full_set_on_critical: boolean;
  }>(
    `SELECT main_activity_code, use_activity_risk,
            risk_override::text, risk_override_reason,
            force_full_set_on_critical
       FROM sst.tenant_activity_settings
      WHERE tenant_id = $1`,
    [tenantId],
  );
  const settings = settingsResult.rows[0] ?? {
    main_activity_code: null,
    use_activity_risk: true,
    risk_override: null,
    risk_override_reason: null,
    force_full_set_on_critical: true,
  };

  const [profileRow, mainActivity, secondary, sites, criticalActivities, criticalCatalog] =
    await Promise.all([
      getProfileSummary(client, tenantId),
      settings.main_activity_code
        ? loadActivity(client, settings.main_activity_code)
        : Promise.resolve(null),
      client
        .query<ActivityRow>(
          `${activitySelect()}
             JOIN sst.tenant_secondary_activities ts
               ON ts.activity_code = a.code
            WHERE ts.tenant_id = $1 AND a.is_active
            ORDER BY a.code`,
          [tenantId],
        )
        .then((result) => result.rows),
      client.query<SiteActivity>(
        `SELECT s.id, s.code, s.name, s.is_main,
                (
                  SELECT count(*)::int
                    FROM hr.employees e
                   WHERE e.tenant_id = s.tenant_id
                     AND e.site_id = s.id
                     AND e.deleted_at IS NULL
                     AND e.employment_status NOT IN ('terminated', 'inactive')
                ) AS worker_count,
                s.risk_level::text AS base_risk,
                ss.activity_code,
                a.description AS activity_description,
                a.risk_level::text AS activity_risk,
                COALESCE(ss.risk_override, a.risk_level, s.risk_level, t.risk_level)::text
                  AS effective_risk,
                CASE
                  WHEN ss.risk_override IS NOT NULL THEN 'override'
                  WHEN a.risk_level IS NOT NULL THEN 'activity'
                  WHEN s.risk_level IS NOT NULL THEN 'site'
                  ELSE 'tenant'
                END AS risk_source,
                ss.risk_override::text AS risk_override,
                ss.risk_override_reason
           FROM core.sites s
           JOIN core.tenants t ON t.id = s.tenant_id
           LEFT JOIN sst.site_activity_settings ss ON ss.site_id = s.id
           LEFT JOIN sst.sgrl_activities a
             ON a.code = ss.activity_code AND a.is_active
          WHERE s.tenant_id = $1 AND s.deleted_at IS NULL
          ORDER BY s.is_main DESC, s.name`,
        [tenantId],
      ).then((result) => result.rows),
      loadCriticalActivities(client, tenantId),
      loadCriticalCatalog(client),
    ]);

  const profile = await loadProfile(
    client,
    profileRow.activity_profile_id,
    tenantId,
  );

  return {
    settings: {
      main_activity_code: settings.main_activity_code,
      use_activity_risk: settings.use_activity_risk,
      risk_override: settings.risk_override,
      risk_override_reason: settings.risk_override_reason,
      force_full_set_on_critical: settings.force_full_set_on_critical,
    },
    main_activity: mainActivity,
    secondary_activities: secondary,
    sites,
    risk: {
      level: profileRow.risk_level,
      source: profileRow.risk_source,
      rationale: profileRow.rationale ?? '',
    },
    standard_set: {
      code: profileRow.standard_set,
      count: profileRow.applicable_standard_count,
      label: SET_LABELS[profileRow.standard_set] ?? profileRow.standard_set,
    },
    profile,
    profile_pending: !profile,
    critical_activities: criticalActivities,
    critical_catalog: criticalCatalog,
  };
}

export async function searchActivities(
  pool: Pool,
  actor: EconomicActivityActor,
  filters: ActivitySearchInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const params: unknown[] = [];
      const where = ['a.is_active'];
      let searchParam: string | null = null;

      if (filters.search) {
        params.push(filters.search);
        searchParam = `$${params.length}`;
        where.push(
          `(a.code ILIKE '%' || ${searchParam} || '%'
            OR a.ciiu_class ILIKE '%' || ${searchParam} || '%'
            OR a.description ILIKE '%' || ${searchParam} || '%')`,
        );
      }
      if (filters.risk) {
        params.push(filters.risk);
        where.push(`a.risk_level = $${params.length}::app.risk_level`);
      }
      if (filters.section) {
        params.push(filters.section);
        where.push(`a.section_code = $${params.length}`);
      }
      if (filters.division) {
        params.push(filters.division);
        where.push(`a.division_code = $${params.length}`);
      }

      const countParams = [...params];
      const page = filters.page ?? 1;
      const pageSize = filters.page_size ?? 20;
      params.push(pageSize, (page - 1) * pageSize);
      const limitParam = `$${params.length - 1}`;
      const offsetParam = `$${params.length}`;
      const orderBy = searchParam
        ? `CASE
             WHEN a.code = ${searchParam} THEN 0
             WHEN a.ciiu_class = ${searchParam} THEN 1
             ELSE 2
           END,
           a.code`
        : 'a.code';

      const result = await client.query<ActivityRow>(
        `${activitySelect()}
          WHERE ${where.join(' AND ')}
          ORDER BY ${orderBy}
          LIMIT ${limitParam} OFFSET ${offsetParam}`,
        params,
      );

      const count = await client.query<{ total: string }>(
        `SELECT count(*)::text AS total
           FROM sst.sgrl_activities a
          WHERE ${where.join(' AND ')}`,
        countParams,
      );

      return {
        items: result.rows,
        total: Number(count.rows[0]?.total ?? 0),
        page,
        page_size: pageSize,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getActivity(
  pool: Pool,
  actor: EconomicActivityActor,
  code: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const activity = await loadActivity(client, code);
      if (!activity) {
        throw new AppError('not_found', 'Actividad económica no encontrada', 404);
      }
      const profileId = await client.query<{ profile_id: string | null }>(
        'SELECT app.resolve_activity_profile($1) AS profile_id',
        [code],
      );
      const profile = await loadProfile(
        client,
        profileId.rows[0]?.profile_id ?? null,
        actor.tenantId,
      );
      return { activity, profile, profile_pending: !profile };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function previewActivity(
  pool: Pool,
  actor: EconomicActivityActor,
  code: string,
) {
  return getActivity(pool, actor, code);
}

export async function getTenantActivity(
  pool: Pool,
  actor: EconomicActivityActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      return buildTenantActivity(client, actor.tenantId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertActivities(
  client: PoolClient,
  codes: string[],
): Promise<void> {
  if (codes.length === 0) return;
  const result = await client.query<{ code: string }>(
    `SELECT code FROM sst.sgrl_activities
      WHERE code = ANY($1::text[]) AND is_active`,
    [codes],
  );
  if (result.rows.length !== new Set(codes).size) {
    throw new AppError(
      'bad_request',
      'Una de las actividades seleccionadas no existe o está inactiva',
      400,
    );
  }
}

async function assertSites(
  client: PoolClient,
  tenantId: string,
  siteIds: string[],
): Promise<void> {
  if (siteIds.length === 0) return;
  const result = await client.query<{ id: string }>(
    `SELECT id FROM core.sites
      WHERE tenant_id = $1 AND id = ANY($2::uuid[]) AND deleted_at IS NULL`,
    [tenantId, siteIds],
  );
  if (result.rows.length !== new Set(siteIds).size) {
    throw new AppError(
      'bad_request',
      'Una de las sedes no pertenece a la empresa',
      400,
    );
  }
}

async function preserveSmallSet(
  client: PoolClient,
  tenantId: string,
): Promise<boolean> {
  const result = await client.query<{
    count: number;
    force: boolean | null;
  }>(
    `SELECT p.applicable_standard_count AS count,
            s.force_full_set_on_critical AS force
       FROM sst.tenant_profiles p
       LEFT JOIN sst.tenant_activity_settings s ON s.tenant_id = p.tenant_id
      WHERE p.tenant_id = $1`,
    [tenantId],
  );
  const row = result.rows[0];
  if (!row || Number(row.count) === 60 || row.force !== true) return false;
  await client.query(
    `UPDATE sst.tenant_activity_settings
        SET force_full_set_on_critical = false,
            updated_at = now()
      WHERE tenant_id = $1`,
    [tenantId],
  );
  return true;
}

async function applySites(
  client: PoolClient,
  actor: EconomicActivityActor,
  sites: SiteActivityInput[],
): Promise<void> {
  if (sites.length === 0) return;
  await assertSites(client, actor.tenantId, sites.map((site) => site.site_id));

  for (const site of sites) {
    if (site.activity_code) {
      await assertActivities(client, [site.activity_code]);
    }
    if (!site.activity_code && !site.risk_override) {
      await client.query(
        `DELETE FROM sst.site_activity_settings
          WHERE site_id = $1 AND tenant_id = $2`,
        [site.site_id, actor.tenantId],
      );
      continue;
    }
    await client.query(
      `INSERT INTO sst.site_activity_settings
         (site_id, tenant_id, activity_code, risk_override,
          risk_override_reason, updated_by)
       VALUES ($1, $2, $3, $4::app.risk_level, $5, $6)
       ON CONFLICT (site_id) DO UPDATE SET
         tenant_id = EXCLUDED.tenant_id,
         activity_code = EXCLUDED.activity_code,
         risk_override = EXCLUDED.risk_override,
         risk_override_reason = EXCLUDED.risk_override_reason,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        site.site_id,
        actor.tenantId,
        site.activity_code ?? null,
        site.risk_override ?? null,
        site.risk_override_reason ?? null,
        actor.userId,
      ],
    );
  }
}

async function recompute(client: PoolClient, tenantId: string): Promise<void> {
  try {
    await client.query('SELECT app.recompute_tenant_profile($1)', [tenantId]);
  } catch (error) {
    const message = (error as { message?: string }).message ?? '';
    if (message.includes('plan_upgrade_required')) {
      throw new AppError(
        'plan_upgrade_required',
        message.replace(/^.*plan_upgrade_required:\s*/, ''),
        409,
        { reason: 'plan_upgrade_required' },
      );
    }
    throw error;
  }
}

export async function updateTenantActivity(
  pool: Pool,
  actor: EconomicActivityActor,
  input: UpdateTenantActivityInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);

      if (input.main_activity_code) {
        await assertActivities(client, [input.main_activity_code]);
      }
      await assertActivities(client, input.secondary_activity_codes ?? []);

      await client.query(
        `INSERT INTO sst.tenant_activity_settings
           (tenant_id, main_activity_code, use_activity_risk,
            risk_override, risk_override_reason, force_full_set_on_critical,
            updated_by)
         VALUES ($1, $2, $3, $4::app.risk_level, $5, $6, $7)
         ON CONFLICT (tenant_id) DO UPDATE SET
           main_activity_code = EXCLUDED.main_activity_code,
           use_activity_risk = EXCLUDED.use_activity_risk,
           risk_override = EXCLUDED.risk_override,
           risk_override_reason = EXCLUDED.risk_override_reason,
           force_full_set_on_critical = EXCLUDED.force_full_set_on_critical,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()`,
        [
          actor.tenantId,
          input.main_activity_code ?? null,
          input.use_activity_risk ?? true,
          input.risk_override ?? null,
          input.risk_override_reason ?? null,
          input.force_full_set_on_critical ?? true,
          actor.userId,
        ],
      );

      const secondary = input.secondary_activity_codes ?? [];
      await client.query(
        `DELETE FROM sst.tenant_secondary_activities
          WHERE tenant_id = $1
            AND NOT (activity_code = ANY($2::text[]))`,
        [actor.tenantId, secondary],
      );
      if (secondary.length > 0) {
        await client.query(
          `INSERT INTO sst.tenant_secondary_activities
             (tenant_id, activity_code, created_by)
           SELECT $1, code, $2 FROM unnest($3::text[]) AS code
           ON CONFLICT (tenant_id, activity_code) DO NOTHING`,
          [actor.tenantId, actor.userId, secondary],
        );
      }

      await applySites(client, actor, input.sites ?? []);
      await recompute(client, actor.tenantId);
      return buildTenantActivity(client, actor.tenantId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSiteActivity(
  pool: Pool,
  actor: EconomicActivityActor,
  siteId: string,
  input: UpdateSiteActivityInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await applySites(client, actor, [{ ...input, site_id: siteId }]);
      await recompute(client, actor.tenantId);
      return buildTenantActivity(client, actor.tenantId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getCriticalCatalog(
  pool: Pool,
  actor: EconomicActivityActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const [catalog, registered] = await Promise.all([
        loadCriticalCatalog(client),
        loadCriticalActivities(client, actor.tenantId),
      ]);
      return { catalog, registered };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCriticalActivity(
  pool: Pool,
  actor: EconomicActivityActor,
  input: CriticalActivityInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);

      const catalog = await client.query(
        `SELECT 1 FROM sst.critical_activity_catalog
          WHERE code = $1 AND is_active`,
        [input.activity_code],
      );
      if (!catalog.rowCount) {
        throw new AppError(
          'bad_request',
          'La actividad crítica no existe o está inactiva',
          400,
        );
      }
      if (input.site_id) {
        await assertSites(client, actor.tenantId, [input.site_id]);
      }
      const setPreserved = await preserveSmallSet(client, actor.tenantId);

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.tenant_critical_activities
           (tenant_id, site_id, activity_code, source, is_active,
            start_date, end_date, notes, evidence_path, created_by)
         VALUES ($1, $2, $3, 'manual', true,
                 COALESCE($4::date, current_date), $5::date, $6, $7, $8)
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id ?? null,
          input.activity_code,
          input.start_date ?? null,
          input.end_date ?? null,
          input.notes ?? null,
          input.evidence_path ?? null,
          actor.userId,
        ],
      );

      await recompute(client, actor.tenantId);
      return { id: inserted.rows[0]!.id, set_preserved: setPreserved };
    });
  } catch (error) {
    const pgError = error as { code?: string; constraint?: string };
    if (pgError.code === '23505') {
      throw new AppError(
        'conflict',
        'La actividad crítica ya está registrada y activa para esa sede',
        409,
      );
    }
    throw mapPostgresError(error);
  }
}

export async function applyActivityProfile(
  pool: Pool,
  actor: EconomicActivityActor,
  input: ApplyActivityProfileInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      if (input.site_id) {
        await assertSites(client, actor.tenantId, [input.site_id]);
      }

      const profileResult = await client.query<{
        activity_profile_id: string | null;
        standard_set: string;
        applicable_standard_count: number;
        activity_code: string | null;
      }>(
        `SELECT activity_profile_id, standard_set::text,
                applicable_standard_count, activity_code
           FROM sst.tenant_profiles
          WHERE tenant_id = $1`,
        [actor.tenantId],
      );
      const profile = profileResult.rows[0];
      if (!profile?.activity_profile_id) {
        throw new AppError(
          'sst_profile_missing',
          'La empresa no tiene un perfil sectorial. Configura la actividad económica principal antes de cargar sugerencias.',
          409,
        );
      }

      const [critical, missingEpp, outsideSet] = await Promise.all([
        client.query<{ activity_code: string }>(
          `SELECT activity_code
             FROM sst.activity_profile_critical_activities
            WHERE profile_id = $1
            ORDER BY activity_code`,
          [profile.activity_profile_id],
        ),
        client.query<{ code: string }>(
          `SELECT pe.epp_code AS code
             FROM sst.activity_profile_epp pe
            WHERE pe.profile_id = $1
              AND NOT EXISTS (
                SELECT 1
                  FROM sst.epp_catalog e
                 WHERE e.tenant_id = $2
                   AND e.code = pe.epp_code
                   AND e.deleted_at IS NULL
              )
            ORDER BY pe.epp_code`,
          [profile.activity_profile_id, actor.tenantId],
        ),
        client.query<{ code: string }>(
          `SELECT sc.code
             FROM sst.activity_profile_standards ps
             JOIN sst.standards_catalog sc
               ON sc.code = ps.standard_code AND sc.deleted_at IS NULL
            WHERE ps.profile_id = $1
              AND NOT EXISTS (
                SELECT 1
                  FROM sst.tenant_standards ts
                  JOIN sst.standards_catalog tsc
                    ON tsc.id = ts.standard_id
                 WHERE ts.tenant_id = $2
                   AND ts.is_applicable
                   AND tsc.code = sc.code
              )
            ORDER BY sc.code`,
          [profile.activity_profile_id, actor.tenantId],
        ),
      ]);

      const setPreserved = await preserveSmallSet(client, actor.tenantId);

      let inserted = 0;
      for (const item of critical.rows) {
        const result = await client.query(
          `INSERT INTO sst.tenant_critical_activities
             (tenant_id, site_id, activity_code, source, is_active,
              start_date, created_by)
           SELECT $1, $2, $3, 'profile', true, current_date, $4
            WHERE NOT EXISTS (
              SELECT 1
                FROM sst.tenant_critical_activities
               WHERE tenant_id = $1
                 AND site_id IS NOT DISTINCT FROM $2::uuid
                 AND activity_code = $3
                 AND is_active
                 AND deleted_at IS NULL
            )
           RETURNING id`,
          [
            actor.tenantId,
            input.site_id ?? null,
            item.activity_code,
            actor.userId,
          ],
        );
        inserted += result.rowCount ?? 0;
      }

      if (inserted > 0) {
        await recompute(client, actor.tenantId);
      }

      return {
        inserted,
        skipped: critical.rows.length - inserted,
        total: critical.rows.length,
        site_id: input.site_id ?? null,
        standard_set: profile.standard_set,
        applicable_standard_count: profile.applicable_standard_count,
        outside_set: outsideSet.rows.map((item) => item.code),
        missing_epp: missingEpp.rows.map((item) => item.code),
        set_preserved: setPreserved,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteCriticalActivity(
  pool: Pool,
  actor: EconomicActivityActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const deleted = await client.query<{ id: string }>(
        `UPDATE sst.tenant_critical_activities
            SET is_active = false,
                deleted_at = now(),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          RETURNING id`,
        [id, actor.tenantId],
      );
      if (!deleted.rows[0]) {
        throw new AppError(
          'not_found',
          'Actividad crítica no encontrada',
          404,
        );
      }
      await recompute(client, actor.tenantId);
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
