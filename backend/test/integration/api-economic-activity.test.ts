import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: actividad económica SST', () => {
  let h: ApiHarness;
  let token: string;
  let otherToken: string;

  beforeAll(async () => {
    h = await createApiHarness({ planCode: 'premium' });
    token = await h.tokenFor();
    otherToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
  });

  afterAll(async () => {
    await h.close();
  });

  it('busca el catálogo oficial y resuelve el perfil', async () => {
    const search = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activities?search=8610&page_size=5',
      200,
      { token },
    );
    expect(search.body.total).toBeGreaterThan(0);
    expect(
      search.body.items.some(
        (item: { code: string }) => item.code === '5861001',
      ),
    ).toBe(true);

    const detail = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activities/5861001',
      200,
      { token },
    );
    expect(detail.body.activity.risk_level).toBe('V');
    expect(detail.body.profile.profile_key).toBe('Q_HEALTH');
    expect(detail.body.profile.hazards.length).toBeGreaterThan(0);

    const riskFilter = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activities?risk=V&page_size=5',
      200,
      { token },
    );
    expect(
      riskFilter.body.items.every(
        (item: { risk_level: string }) => item.risk_level === 'V',
      ),
    ).toBe(true);

    const missing = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activities/5999999',
      404,
      { token },
    );
    expect(missing.body.error.code).toBe('not_found');
  });

  it('configura actividad principal, secundaria y recalcula el set', async () => {
    const initial = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activity',
      200,
      { token },
    );
    expect(initial.body.settings.main_activity_code).toBeNull();
    expect(initial.body.profile_pending).toBe(true);

    const updated = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity',
      200,
      {
        token,
        body: {
          main_activity_code: '5861001',
          use_activity_risk: true,
          force_full_set_on_critical: true,
          secondary_activity_codes: ['2862101'],
          sites: [],
        },
      },
    );
    expect(updated.body.main_activity.code).toBe('5861001');
    expect(updated.body.risk.level).toBe('V');
    expect(updated.body.risk.source).toBe('activity');
    expect(updated.body.standard_set.count).toBe(60);
    expect(updated.body.profile.profile_key).toBe('Q_HEALTH');
    expect(
      updated.body.secondary_activities.some(
        (item: { code: string }) => item.code === '2862101',
      ),
    ).toBe(true);

    const preview = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activity/preview/4492301',
      200,
      { token },
    );
    expect(preview.body.activity.risk_level).toBe('IV');
    expect(preview.body.profile).toBeTruthy();
  });

  it('registra y retira actividades críticas', async () => {
    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/critical-activities',
      201,
      {
        token,
        body: {
          activity_code: 'IONIZING_RADIATION',
          notes: 'Dosimetría de prueba',
        },
      },
    );
    expect(created.body.id).toBeTruthy();

    const current = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activity',
      200,
      { token },
    );
    expect(
      current.body.critical_activities.some(
        (item: { activity_code: string; is_active: boolean }) =>
          item.activity_code === 'IONIZING_RADIATION' && item.is_active,
      ),
    ).toBe(true);
    expect(current.body.standard_set.count).toBe(60);

    const removed = await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/critical-activities/${created.body.id}`,
      200,
      { token },
    );
    expect(removed.body.ok).toBe(true);
  });

  it('resuelve el riesgo de la sede y permite ajuste justificado', async () => {
    const site = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/economic-activity/sites/${h.tenantA.siteId}`,
      200,
      {
        token,
        body: {
          activity_code: '4492301',
          risk_override: null,
          risk_override_reason: null,
        },
      },
    );
    const siteRow = site.body.sites.find(
      (item: { id: string }) => item.id === h.tenantA.siteId,
    );
    expect(siteRow.effective_risk).toBe('IV');
    expect(siteRow.risk_source).toBe('activity');

    const invalidOverride = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity/sites/' + h.tenantA.siteId,
      400,
      {
        token,
        body: { activity_code: '4492301', risk_override: 'II' },
      },
    );
    expect(invalidOverride.body.error.code).toBe('bad_request');

    const clearedSite = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/economic-activity/sites/${h.tenantA.siteId}`,
      200,
      {
        token,
        body: {
          activity_code: null,
          risk_override: null,
          risk_override_reason: null,
        },
      },
    );
    const clearedRow = clearedSite.body.sites.find(
      (item: { id: string }) => item.id === h.tenantA.siteId,
    );
    expect(clearedRow.effective_risk).toBe('V');

    const adjusted = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity',
      200,
      {
        token,
        body: {
          main_activity_code: '5861001',
          use_activity_risk: true,
          risk_override: 'II',
          risk_override_reason:
            'Clasificación de la ARL para la prueba de integración',
          force_full_set_on_critical: true,
          secondary_activity_codes: ['2862101'],
          sites: [],
        },
      },
    );
    expect(adjusted.body.risk.level).toBe('II');
    expect(adjusted.body.risk.source).toBe('override');
    expect(adjusted.body.standard_set.count).toBe(7);

    const invalid = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity',
      400,
      {
        token,
        body: {
          main_activity_code: '5861001',
          risk_override: 'II',
        },
      },
    );
    expect(invalid.body.error.code).toBe('bad_request');

    const restored = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity',
      200,
      {
        token,
        body: {
          main_activity_code: '5861001',
          use_activity_risk: true,
          risk_override: null,
          risk_override_reason: null,
          force_full_set_on_critical: true,
          secondary_activity_codes: ['2862101'],
          sites: [],
        },
      },
    );
    expect(restored.body.risk.level).toBe('V');
    expect(restored.body.standard_set.count).toBe(60);
  });

  it('aísla la configuración entre empresas', async () => {
    const other = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activity',
      200,
      { token: otherToken },
    );
    expect(other.body.settings.main_activity_code).toBeNull();

    const forbiddenSite = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/economic-activity/sites/${h.tenantA.siteId}`,
      400,
      {
        token: otherToken,
        body: { activity_code: '2862101' },
      },
    );
    expect(forbiddenSite.body.error.code).toBe('bad_request');
  });

  it('adapta una empresa de servicios de tecnología', async () => {
    const office = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity',
      200,
      {
        token: otherToken,
        body: {
          main_activity_code: '1620201',
          use_activity_risk: true,
          force_full_set_on_critical: true,
          secondary_activity_codes: [],
          sites: [],
        },
      },
    );
    expect(office.body.risk.level).toBe('I');
    expect(office.body.profile.profile_key).toBe('J_IT');
    expect(office.body.standard_set.count).toBe(7);
    expect(
      office.body.profile.hazards.some(
        (hazard: { code: string }) => hazard.code === 'PSI-01',
      ),
    ).toBe(true);

    const critical = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/critical-activities',
      201,
      {
        token: otherToken,
        body: { activity_code: 'ERGONOMIC' },
      },
    );
    expect(critical.body.set_preserved).toBe(true);
    const afterCritical = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activity',
      200,
      { token: otherToken },
    );
    expect(afterCritical.body.standard_set.count).toBe(7);
    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/critical-activities/${critical.body.id}`,
      200,
      { token: otherToken },
    );
  });
});

describeDb('techo de plan en actividad económica', () => {
  let h: ApiHarness;
  let token: string;

  beforeAll(async () => {
    h = await createApiHarness({ planCode: 'basic' });
    token = await h.tokenFor();
  });

  afterAll(async () => {
    await h.close();
  });

  it('rechaza una actividad de riesgo V y no deja cambios parciales', async () => {
    const rejected = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/economic-activity',
      409,
      {
        token,
        body: {
          main_activity_code: '5861001',
          use_activity_risk: true,
          force_full_set_on_critical: true,
          secondary_activity_codes: [],
          sites: [],
        },
      },
    );
    expect(rejected.body.error.code).toBe('plan_upgrade_required');

    const current = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/economic-activity',
      200,
      { token },
    );
    expect(current.body.settings.main_activity_code).toBeNull();
  });
});
