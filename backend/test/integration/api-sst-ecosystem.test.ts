import { evidenceFiles } from './storage-fixture.js';
import { colombiaToday, colombiaYear } from '../../src/lib/dates.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';
import { PLATFORM_ADMIN_ID } from './helpers.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function dateOffset(days: number): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + days);
  return colombiaToday(now);
}

const YEAR = colombiaYear();
const FULL_DESIGN = {
  context: {
    scope: 'Clínica ambulatoria de integración con dos sedes y laboratorio.',
    sites: ['Sede principal'],
    processes: ['Consulta externa', 'Laboratorio clínico'],
    worker_count: 25,
    risk_level: 'V',
    standard_set: 'large_60',
    responsible_name: 'Coordinación SST',
    notes: 'Diseño de prueba de integración.',
  },
  direction: {
    policy:
      'Proteger la seguridad y salud de los trabajadores mediante controles y mejora continua.',
    policy_date: `${YEAR}-01-15`,
    responsible_name: 'Coordinación SST',
    budget_cop: 25000000,
    resources_notes: 'Presupuesto aprobado por la gerencia.',
    objectives: [
      {
        id: 'obj-it-1',
        title: 'Reducir la accidentalidad laboral',
        indicator: 'Frecuencia de accidentalidad',
        target: '< 2%',
        responsible: 'Coordinación SST',
        due_date: `${YEAR}-12-31`,
      },
    ],
  },
  plan: [
    {
      id: 'plan-it-1',
      activity: 'Actualizar la matriz de peligros con participación de los trabajadores',
      standards: ['4.1.2'],
      responsible: 'Coordinación SST',
      resource: 'Equipo SST',
      months: [3, 6],
      status: 'planned',
      progress: 0,
    },
  ],
  training: [
    {
      id: 'training-it-1',
      topic: 'Uso y cuidado de los EPP',
      population: 'Todos los trabajadores',
      standards: ['4.2.6'],
      facilitator: 'Coordinación SST',
      months: [4],
      status: 'planned',
    },
  ],
  raci: {
    'Plan de trabajo anual': {
      employer: 'A/R',
      sst_responsible: 'R',
      copasst: 'C',
      workers: 'I',
    },
  },
  sector_packages: ['salud_clinicas'],
};

describeDb('integración HTTP: ecosistema SG-SST por ciclo anual', () => {
  let h: ApiHarness;
  const files = evidenceFiles();
  let adminToken: string;
  let supervisorToken: string;
  let closedCycleYear: number;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
    await h.superuser.query(
      `UPDATE billing.subscriptions SET plan_code = 'premium'
        WHERE tenant_id = $1`,
      [h.tenantA.tenantId],
    );
    await h.superuser.query(
      `UPDATE sst.tenant_profiles
          SET risk_level = 'V', worker_count = 25,
              standard_set = 'large_60', applicable_standard_count = 60,
              rationale = 'Fixture de integración del ecosistema'
        WHERE tenant_id = $1`,
      [h.tenantA.tenantId],
    );
    await h.superuser.query('SELECT app.refresh_tenant_standards($1)', [
      h.tenantA.tenantId,
    ]);

    // Usuario con rol supervisor: tiene sst.read pero no sst.manage ni
    // sst.medical.read. Los permisos efectivos se resuelven contra la base.
    const supervisorUserId = crypto.randomUUID();
    const supervisorEmail = `supervisor-${crypto.randomUUID()}@example.com`;
    await h.superuser.query(
      `INSERT INTO auth.users (id, email, encrypted_password)
       VALUES ($1, $2, '')`,
      [supervisorUserId, supervisorEmail],
    );
    const membership = await h.superuser.query<{ id: string }>(
      `INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status)
       VALUES ($1, $2, $3, 'Supervisor SST', 'active')
       RETURNING id`,
      [h.tenantA.tenantId, supervisorUserId, supervisorEmail],
    );
    const supervisorRole = await h.superuser.query<{ id: string }>(
      `SELECT id FROM core.roles
        WHERE code = 'supervisor' AND tenant_id IS NULL AND deleted_at IS NULL
        LIMIT 1`,
    );
    await h.superuser.query('BEGIN');
    await h.superuser.query('SELECT app.set_platform_context($1, $2)', [
      PLATFORM_ADMIN_ID,
      'itest-ecosystem-supervisor',
    ]);
    try {
      await h.superuser.query(
        `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
         VALUES ($1, $2, $3, $4)`,
        [
          h.tenantA.tenantId,
          membership.rows[0]!.id,
          supervisorRole.rows[0]!.id,
          h.tenantA.siteId,
        ],
      );
    } finally {
      await h.superuser.query('COMMIT');
    }
    supervisorToken = await h.tokenFor({
      userId: supervisorUserId,
      tenantId: h.tenantA.tenantId,
      permissions: [],
    });

    await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${YEAR}`,
      200,
      { token: adminToken },
    );
  });

  afterAll(async () => {
    try { await files.cleanup(); } finally { await h.close(); }
  });

  it('abre el ciclo en borrador sin diseño y bloquea publicar o cerrar sin diseño', async () => {
    const overview = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    expect(overview.body.year).toBe(YEAR);
    expect(overview.body.cycle.exists).toBe(false);
    expect(overview.body.cycle.status).toBe('draft');
    expect(overview.body.designProgress.pct).toBe(0);
    expect(overview.body.alerts.some((a: { id: string }) => a.id === 'cycle-missing')).toBe(
      true,
    );
    expect(overview.body.closureInfo.canClose).toBe(false);

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/publish`,
      409,
      { token: adminToken },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/close`,
      409,
      { token: adminToken },
    );
  });

  it('exige sst.manage para guardar el diseño o publicar el ciclo', async () => {
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/design`,
      403,
      { token: supervisorToken, body: { context: { scope: 'Sin permiso' } } },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/publish`,
      403,
      { token: supervisorToken },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/close`,
      403,
      { token: supervisorToken },
    );
  });

  it('guarda el diseño parcial como borrador y valida los requisitos al publicar', async () => {
    const saved = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/design`,
      200,
      {
        token: adminToken,
        body: {
          context: {
            scope: 'Alcance inicial del ciclo',
            sites: ['Sede principal'],
            worker_count: 25,
            risk_level: 'V',
            standard_set: 'large_60',
          },
        },
      },
    );
    expect(saved.body.cycle.exists).toBe(true);
    expect(saved.body.cycle.status).toBe('draft');
    expect(saved.body.design.context.scope).toBe('Alcance inicial del ciclo');
    expect(saved.body.designProgress.pct).toBeLessThan(100);

    const rejected = await h.call(
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/publish`,
      { token: adminToken },
    );
    expect(rejected.statusCode).toBe(422);
    expect(rejected.raw).toContain('incompleto');
  });

  it('publica el ciclo con el diseño completo y conserva el borrador editable', async () => {
    const saved = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/design`,
      200,
      { token: adminToken, body: FULL_DESIGN },
    );
    expect(saved.body.designProgress.pct).toBe(100);
    expect(saved.body.design.plan).toHaveLength(1);
    expect(saved.body.design.training).toHaveLength(1);
    expect(saved.body.design.direction.objectives).toHaveLength(1);
    expect(saved.body.design.raci['Plan de trabajo anual'].employer).toBe('A/R');
    expect(saved.body.design.raci['Plan de trabajo anual'].sst_responsible).toBe('R');
    expect(saved.body.design.sector_packages).toEqual(['salud_clinicas']);

    const published = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/publish`,
      200,
      { token: adminToken },
    );
    expect(published.body.cycle.status).toBe('active');
    expect(published.body.cycle.published_at).toBeTruthy();
    expect(published.body.closureInfo.canClose).toBe(true);

    const edited = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/design`,
      200,
      {
        token: adminToken,
        body: {
          context: { notes: 'Nota editada con el ciclo activo.' },
        },
      },
    );
    expect(edited.body.cycle.status).toBe('active');
    expect(edited.body.design.context.notes).toBe('Nota editada con el ciclo activo.');
    // El reemplazo parcial conserva plan, capacitación y política.
    expect(edited.body.design.plan).toHaveLength(1);
    expect(edited.body.design.training).toHaveLength(1);
    expect(edited.body.design.direction.policy).toBe(FULL_DESIGN.direction.policy);
  });

  it('calcula el puntaje verificado con evidencia vigente, por vencer y faltante', async () => {
    const assessment = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    // Casos documentales y un caso estructurado. El orden del catálogo puede cambiar.
    const [first, second, third, structured] = ['3.1.8', '3.1.9', '3.2.1', '2.4.1'].map(code => {
      const item = assessment.body.items.find((entry: { code: string }) => entry.code === code);
      expect(item, code).toBeDefined();
      return item as { id: string; code: string };
    });
    for (const item of [first!, second!, third!, structured!]) {
      await expectStatus(
        h,
        'PATCH',
        `/v1/tenant/sst/self-assessment/items/${item.id}`,
        200,
        {
          token: adminToken,
          body: {
            status: 'compliant',
            evidence: 'Soporte declarado en la integración',
            responsible: 'Coordinación SST',
          },
        },
      );
    }

    await expectStatus(h, 'POST', '/v1/tenant/sst/standard-evidence', 201, {
      token: adminToken,
      body: {
        year: YEAR,
        standard_code: first!.code,
        title: 'Evidencia vigente con vencimiento futuro',
        file_path: await files.upload(`${h.tenantA.tenantId}/standards/${first!.code}-vigente.pdf`),
        file_name: 'evidencia-vigente.pdf',
        signed_date: dateOffset(0),
        expires_at: dateOffset(120),
      },
    });
    await expectStatus(h, 'POST', '/v1/tenant/sst/standard-evidence', 201, {
      token: adminToken,
      body: {
        year: YEAR,
        standard_code: second!.code,
        title: 'Evidencia por vencer en diez días',
        file_path: await files.upload(`${h.tenantA.tenantId}/standards/${second!.code}-por-vencer.pdf`),
        file_name: 'evidencia-por-vencer.pdf',
        signed_date: dateOffset(-300),
        expires_at: dateOffset(10),
      },
    });

    await expectStatus(h, 'POST', '/v1/tenant/sst/standard-evidence', 201, {
      token: adminToken,
      body: {
        year: YEAR,
        standard_code: structured!.code,
        title: 'Soporte sin actividades ni aprobación',
        file_path: await files.upload(`${h.tenantA.tenantId}/standards/plan.pdf`),
        signed_date: dateOffset(0),
      },
    });

    const overview = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    expect(overview.body.summary.declaredPct).toBeGreaterThan(
      overview.body.summary.verifiedPct,
    );
    expect(overview.body.summary.verifiedCount).toBeGreaterThanOrEqual(2);
    expect(overview.body.summary.declaredOnlyCount).toBeGreaterThanOrEqual(1);
    expect(overview.body.summary.missingEvidenceCount).toBeGreaterThanOrEqual(1);
    expect(overview.body.summary.evidenceValid).toBeGreaterThanOrEqual(1);
    expect(overview.body.summary.evidenceExpiring).toBeGreaterThanOrEqual(1);

    const items = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/standards?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    const firstItem = items.body.items.find(
      (item: { code: string }) => item.code === first!.code,
    );
    const secondItem = items.body.items.find(
      (item: { code: string }) => item.code === second!.code,
    );
    const thirdItem = items.body.items.find(
      (item: { code: string }) => item.code === third!.code,
    );
    expect(items.body.items.find((item: { code: string }) => item.code === structured!.code))
      .toMatchObject({ verifiedStatus: 'declared_only', verifiedScore: 0, evidenceValid: 1 });
    expect(firstItem).toMatchObject({
      verifiedStatus: 'verified',
      evidenceValid: 1,
      evidenceExpiring: 0,
      missingEvidence: false,
    });
    expect(secondItem).toMatchObject({
      verifiedStatus: 'verified',
      evidenceValid: 0,
      evidenceExpiring: 1,
      missingEvidence: false,
    });
    expect(thirdItem).toMatchObject({
      verifiedStatus: 'declared_only',
      verifiedScore: 0,
      missingEvidence: true,
    });
    expect(
      overview.body.alerts.some((alert: { id: string }) => alert.id === 'missing-evidence'),
    ).toBe(true);
  });

  it('conecta el estándar con otros estándares y respeta la privacidad clínica', async () => {
    const detail = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/standards/4.1.2?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    expect(detail.body.item.code).toBe('4.1.2');
    expect(Array.isArray(detail.body.connections.receivesFrom)).toBe(true);
    expect(Array.isArray(detail.body.connections.feedsTo)).toBe(true);
    expect(
      detail.body.connections.receivesFrom.length +
        detail.body.connections.feedsTo.length,
    ).toBeGreaterThan(0);
    expect(detail.body.designMentions.plan).toHaveLength(1);

    // El admin tiene sst.medical.read: ve la evidencia clínica si existe.
    const clinicalAdmin = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/standards/3.1.1?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    expect(clinicalAdmin.body.evidenceRestricted).toBe(false);

    // Sin sst.medical.read la evidencia clínica queda restringida y oculta.
    const clinicalRestricted = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/standards/3.1.1?year=${YEAR}`,
      200,
      { token: supervisorToken },
    );
    expect(clinicalRestricted.body.evidenceRestricted).toBe(true);
    expect(clinicalRestricted.body.evidence).toEqual([]);
    expect(clinicalRestricted.body.item.evidenceTotal).toBe(0);

    const missingStandard = await h.call(
      'GET',
      `/v1/tenant/sst/ecosystem/standards/9.9.9?year=${YEAR}`,
      { token: adminToken },
    );
    expect(missingStandard.statusCode).toBe(404);
  });

  it('cierra el ciclo, guarda el snapshot y crea el siguiente con las brechas abiertas', async () => {
    const before = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    const gapsBefore = before.body.closureInfo.gaps.length;
    expect(gapsBefore).toBeGreaterThan(0);

    const closed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/close`,
      200,
      { token: adminToken },
    );
    closedCycleYear = YEAR;
    expect(closed.body.closedYear).toBe(YEAR);
    expect(closed.body.nextYear).toBe(YEAR + 1);
    expect(closed.body.closedCycle.cycle.status).toBe('closed');
    expect(closed.body.closedCycle.cycle.closed_at).toBeTruthy();
    expect(closed.body.closure.summary.verifiedPct).toBe(
      before.body.summary.verifiedPct,
    );
    expect(closed.body.closure.gaps).toHaveLength(gapsBefore);

    expect(closed.body.nextCycle.cycle.exists).toBe(true);
    expect(closed.body.nextCycle.cycle.status).toBe('draft');
    expect(closed.body.nextCycle.design.plan).toHaveLength(gapsBefore);
    expect(closed.body.nextCycle.design.plan[0].activity).toContain('Cerrar brecha del estándar');
    expect(closed.body.nextCycle.design.training).toEqual([]);
    expect(closed.body.nextCycle.design.context.scope).toBe(
      before.body.design.context.scope,
    );
    expect(closed.body.nextCycle.design.direction.policy).toBe(
      before.body.design.direction.policy,
    );
    expect(closed.body.nextCycle.design.raci['Plan de trabajo anual'].sst_responsible).toBe(
      'R',
    );

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/close`,
      409,
      { token: adminToken },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/publish`,
      409,
      { token: adminToken },
    );
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/ecosystem/cycles/${YEAR}/design`,
      409,
      { token: adminToken, body: { context: { notes: 'No debe guardar' } } },
    );

    const closedOverview = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${YEAR}`,
      200,
      { token: adminToken },
    );
    expect(closedOverview.body.cycle.status).toBe('closed');
    expect(closedOverview.body.closureInfo.alreadyClosed).toBe(true);
    expect(closedOverview.body.closureInfo.canClose).toBe(false);

    const nextOverview = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${YEAR + 1}`,
      200,
      { token: adminToken },
    );
    expect(nextOverview.body.cycle.exists).toBe(true);
    expect(nextOverview.body.cycle.status).toBe('draft');
    expect(nextOverview.body.availableYears).toContain(YEAR);
    expect(nextOverview.body.availableYears).toContain(YEAR + 1);
  });

  it('aísla los ciclos, estándares y acciones entre empresas', async () => {
    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const overviewB = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${closedCycleYear}`,
      200,
      { token: tenantBToken },
    );
    expect(overviewB.body.cycle.exists).toBe(false);
    expect(overviewB.body.summary.verifiedCount).toBe(0);
    expect(
      overviewB.body.summary.evidenceValid +
        overviewB.body.summary.evidenceExpiring +
        overviewB.body.summary.evidenceExpired,
    ).toBe(0);
    expect(overviewB.body.summary.declaredOnlyCount).toBe(0);
    expect(overviewB.body.closureInfo.gaps.every(
      (gap: { verifiedStatus: string }) => gap.verifiedStatus !== 'verified',
    )).toBe(true);

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/ecosystem/cycles/${closedCycleYear}/close`,
      409,
      { token: tenantBToken },
    );

    // Tenant B puede crear su propio ciclo del mismo año sin tocar el cerrado de A.
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/ecosystem/cycles/${closedCycleYear}/design`,
      200,
      {
        token: tenantBToken,
        body: { context: { scope: 'Ciclo propio de la empresa B' } },
      },
    );
    const ownB = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${closedCycleYear}`,
      200,
      { token: tenantBToken },
    );
    expect(ownB.body.cycle.status).toBe('draft');
    expect(ownB.body.design.context.scope).toBe('Ciclo propio de la empresa B');

    const stillClosedA = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/ecosystem/overview?year=${closedCycleYear}`,
      200,
      { token: adminToken },
    );
    expect(stillClosedA.body.cycle.status).toBe('closed');
  });
});
