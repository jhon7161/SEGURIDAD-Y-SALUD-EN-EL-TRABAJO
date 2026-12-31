import { STANDARD_DEFINITIONS } from '../../../frontend/src/features/tenant/sst/standardDefinitions.generated.js';
import { canonicalAppPath } from '../../../frontend/src/lib/canonicalAppPath.js';
import { colombiaYear } from '../../src/lib/dates.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: componentes dedicados de los 60 estándares', () => {
  let h: ApiHarness;
  let adminToken: string;
  const year = colombiaYear();

  beforeAll(async () => {
    h = await createApiHarness({ planCode: 'premium' });
    adminToken = await h.tokenFor();
    await h.superuser.query(
      `UPDATE sst.tenant_profiles
          SET risk_level = 'V', worker_count = 25,
              standard_set = 'large_60', applicable_standard_count = 60,
              rationale = 'Fixture de componentes dedicados'
        WHERE tenant_id = $1`,
      [h.tenantA.tenantId],
    );
    await h.superuser.query('SELECT app.refresh_tenant_standards($1)', [
      h.tenantA.tenantId,
    ]);
    // Garantiza la autoevaluación y sus 60 ítems para el año en curso.
    await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${year}`,
      200,
      { token: adminToken },
    );
  });

  afterAll(async () => {
    await h.close();
  });

  it('tiene 60 definiciones y resuelve los tres componentes especiales', async () => {
    const definitions = await h.superuser.query<{
      total: number;
      components: number;
      records: number;
      responsible: number;
      resources: number;
      high_risk: number;
    }>(
      `SELECT count(*)::int AS total,
              count(DISTINCT component_key)::int AS components,
              count(*) FILTER (WHERE workspace_type = 'record')::int AS records,
              count(*) FILTER (WHERE workspace_type = 'responsible')::int AS responsible,
              count(*) FILTER (WHERE workspace_type = 'resources')::int AS resources,
              count(*) FILTER (WHERE workspace_type = 'high_risk')::int AS high_risk
         FROM sst.standard_workspace_definitions
        WHERE is_active`,
    );
    expect(definitions.rows[0]).toMatchObject({
      total: 60,
      components: 60,
      records: 57,
      responsible: 1,
      resources: 1,
      high_risk: 1,
    });

    for (const [code, type] of [
      ['1.1.1', 'responsible'],
      ['1.1.3', 'resources'],
      ['1.1.5', 'high_risk'],
      ['1.1.2', 'record'],
    ] as const) {
      const workspace = await expectStatus(
        h,
        'GET',
        `/v1/tenant/sst/standards/${code}/workspace?year=${year}`,
        200,
        { token: adminToken },
      );
      expect(workspace.body.standard.code).toBe(code);
      expect(workspace.body.standard.workspace_type).toBe(type);
      expect(workspace.body.standard.component_key).toBeTruthy();
    }
  });

  it('sincroniza las 60 fichas de la interfaz con las respuestas reales de Supabase y la API', async () => {
    expect(STANDARD_DEFINITIONS).toHaveLength(60);
    expect(new Set(STANDARD_DEFINITIONS.map(item => item.code)).size).toBe(60);
    let weight = 0;
    for (const ui of STANDARD_DEFINITIONS) {
      const code = ui.code;
      const { body } = await expectStatus(
        h, 'GET', `/v1/tenant/sst/standards/${code}/workspace?year=${year}`,
        200, { token: adminToken },
      );
      const { standard, definition } = body;
      expect(body.year, code).toBe(year);
      expect(definition, code).toBeTruthy();
      expect({ ...definition, modulePath: canonicalAppPath(definition.modulePath) }, code).toEqual(ui);
      expect(standard, code).toMatchObject({
        code, title: ui.title, component_key: ui.componentKey, workspace_type: ui.workspaceType,
        phase: ui.phase,
      });
      expect(standard.field_schema, code).toEqual(ui.fields);
      // Las matrices flexibles validan su contenido en vez de exigir campos de una ficha plana.
      if (standard.required_fields.length) expect(standard.required_fields, code).toEqual(ui.requiredFields);
      if (ui.autoRule) expect(standard.auto_rule, code).toBe(ui.autoRule);
      expect(canonicalAppPath(standard.module_path), code).toBe(ui.modulePath);
      const url = new URL(standard.module_path, 'http://localhost');
      url.searchParams.set('year', String(year));
      const destination = new URL(canonicalAppPath(url.pathname + url.search), 'http://localhost');
      expect(destination.searchParams.get('year'), code).toBe(String(year));
      expect(destination.searchParams.get('estandar'), code).toBe(code);
      weight += standard.weight;
    }
    expect(weight).toBeCloseTo(100, 2);
  }, 60_000);

  it('guarda el registro, conserva historial y sincroniza la autoevaluación', async () => {
    const payload = {
      levels: 'Gerencia, jefaturas y todos los procesos',
      responsibilities:
        'La gerencia aprueba recursos; los jefes implementan controles; los trabajadores reportan peligros.',
      approval_date: '2026-01-15',
      communication_date: '2026-01-20',
    };
    const saved = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/standards/1.1.2/record?year=${year}`,
      200,
      {
        token: adminToken,
        body: {
          payload,
          status: 'complete',
          summary: 'Matriz de responsabilidades aprobada y divulgada.',
        },
      },
    );
    expect(saved.body.record).toMatchObject({
      status: 'complete',
      summary: 'Matriz de responsabilidades aprobada y divulgada.',
    });
    expect(saved.body.record.payload).toMatchObject(payload);
    expect(saved.body.effective_status).toBe('compliant');
    expect(saved.body.history.length).toBeGreaterThanOrEqual(1);

    const assessment = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${year}`,
      200,
      { token: adminToken },
    );
    const item = assessment.body.items.find(
      (entry: { code: string }) => entry.code === '1.1.2',
    );
    expect(item).toMatchObject({ status: 'compliant' });
  });

  it('rechaza marcar completo un estándar sin sus campos obligatorios', async () => {
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/standards/1.1.4/record?year=${year}`,
      400,
      {
        token: adminToken,
        body: { payload: {}, status: 'complete' },
      },
    );
  });

  it('audita el ajuste manual y lo incluye en el paquete Ministerio', async () => {
    const overridden = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/standards/1.1.2/override',
      200,
      {
        token: adminToken,
        body: {
          status: 'partial',
          reason: 'Interpretación jurídica pendiente de validar con la ARL.',
          year,
        },
      },
    );
    expect(overridden.body.record.manual_override).toBe(true);
    expect(overridden.body.record.override_status).toBe('partial');
    expect(overridden.body.effective_status).toBe('partial');

    const packageResponse = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/standards/1.1.2/ministry-package?year=${year}`,
      200,
      { token: adminToken },
    );
    expect(packageResponse.body.generated_at).toBeTruthy();
    expect(packageResponse.body.standard.code).toBe('1.1.2');
    expect(packageResponse.body.record.override_reason).toContain(
      'Interpretación jurídica',
    );

    const savedAgain = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/standards/1.1.2/record?year=${year}`,
      200,
      {
        token: adminToken,
        body: {
          payload: {
            levels: 'Gerencia, jefaturas y todos los procesos',
            responsibilities:
              'La gerencia aprueba recursos; los jefes implementan controles; los trabajadores reportan peligros.',
            approval_date: '2026-01-15',
            communication_date: '2026-01-20',
          },
          status: 'complete',
          summary: 'Matriz de responsabilidades aprobada y divulgada.',
        },
      },
    );
    expect(savedAgain.body.record.manual_override).toBe(false);
    expect(savedAgain.body.effective_status).toBe('compliant');
  });

  it('exige justificación reforzada para marcar un estándar como No aplica', async () => {
    await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/standards/1.1.2/override',
      422,
      {
        token: adminToken,
        body: {
          status: 'not_applicable',
          reason: 'No aplica según análisis.',
          year,
        },
      },
    );
  });

  it('imputa compromisos EPP a la vigencia solicitada, aunque se creen en el año anterior', async () => {
    const read = async (y: number) => {
      const workspace = await expectStatus(h, 'GET',
        `/v1/tenant/sst/standards/1.1.3/workspace?year=${y}`, 200, { token: adminToken });
      return workspace.body.resource_budget.epp_committed as number;
    };
    const before = await read(year);
    const next = await read(year + 1);
    const result = await h.superuser.query(
      `INSERT INTO sst.purchase_requests
        (tenant_id, site_id, request_number, status, total, year, created_at)
        VALUES ($1, $2, $3, 'aprobado', 124500, $4, make_date($5, 6, 15)) RETURNING id`,
      [h.tenantA.tenantId, h.tenantA.siteId, 'CI-' + Date.now(), year + 1, year],
    );
    try {
      expect(await read(year)).toBe(before);
      expect(await read(year + 1)).toBe(next + 124500);
    } finally {
      await h.superuser.query('DELETE FROM sst.purchase_requests WHERE tenant_id=$1 AND id=$2',
        [h.tenantA.tenantId, result.rows[0].id]);
    }
  });

  it('guarda el presupuesto simplificado de 1.1.3 y calcula saldo y proyección', async () => {
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/standards/1.1.3/record?year=${year}`,
      200,
      {
        token: adminToken,
        body: {
          payload: {
            budget: {
              approved_total: 50000000,
              approved_date: `${year}-01-15`,
              responsible_name: 'Gerencia',
              evidence_path: '',
              notes: '',
            },
            expenses: [
              {
                id: 'g1',
                date: `${year}-02-01`,
                category: 'EPP',
                description: 'Botas mensajero',
                amount: 100000,
                provider: 'Proveedor EPP',
                support_path: '',
                notes: '',
              },
              {
                id: 'g2',
                date: `${year}-02-05`,
                category: 'Extintores',
                description: 'Recarga de extintores',
                amount: 250000,
                provider: '',
                support_path: '',
                notes: '',
              },
            ],
            next_year: { base: 'approved', adjustment_pct: 5 },
          },
          status: 'complete',
        },
      },
    );

    const workspace = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/standards/1.1.3/workspace?year=${year}`,
      200,
      { token: adminToken },
    );
    expect(workspace.body.resource_budget).toMatchObject({
      mode: 'simple',
      approved_total: 50000000,
      executed_total: 350000,
      remaining_total: 49650000,
    });
    expect(workspace.body.resource_budget.next_year).toMatchObject({
      base: 'approved',
      adjustment_pct: 5,
      projected_total: 52500000,
    });
    expect(workspace.body.effective_status).toBe('compliant');
    expect(workspace.body.record.status).toBe('complete');
  });

  it('abre una sola autoevaluación concurrente y conserva la población por vigencia', async () => {
    const route = '/v1/tenant/sst/self-assessment';
    const get = (y: number) => expectStatus(h, 'GET', `${route}?year=${y}`, 200, { token: adminToken });
    const previous = year - 1;
    const [first, second] = await Promise.all([get(previous), get(previous)]);
    expect(first.body.assessment.id).toBe(second.body.assessment.id);
    expect(first.body.assessment).toMatchObject({ year: previous, cycle_locked: false });
    const current = (await get(year)).body.assessment;
    const body = {
      independent_worker_count: 2, cooperative_worker_count: 1, student_worker_count: 5,
      mission_worker_count: 0, contractor_worker_count: 4,
    };
    const updated = await expectStatus(h, 'PUT', `${route}/population?year=${previous}`, 200, {
      token: adminToken, body,
    });
    expect(updated.body.assessment).toMatchObject({
      ...body, year: previous, external_worker_count: 12,
      total_indicator_worker_count: first.body.assessment.worker_count + 12,
    });
    await expect(h.superuser.query(
      'UPDATE sst.self_assessments SET student_worker_count = 1000001 WHERE id = $1',
      [first.body.assessment.id],
    )).rejects.toMatchObject({ code: '23514', constraint: 'sst_additional_population_limit' });
    expect((await get(previous)).body.assessment.student_worker_count).toBe(5);
    expect((await get(year)).body.assessment.external_worker_count).toBe(current.external_worker_count);
  });

  it('impide modificar el estándar y adjuntar PDFs tras finalizar la autoevaluación', async () => {
    const frozen = year - 2;
    const root = '/v1/tenant/sst';
    const { body } = await expectStatus(h, 'GET', `${root}/self-assessment?year=${frozen}`, 200, {
      token: adminToken,
    });
    await h.superuser.query(
      `UPDATE sst.self_assessments SET status = 'finalized', finalized_at = now(), finalized_by = $2
        WHERE id = $1 AND tenant_id = $3`,
      [body.assessment.id, h.tenantA.userId, h.tenantA.tenantId],
    );
    const standard = `${root}/standards/1.1.2`;
    const read = await expectStatus(h, 'GET', `${standard}/workspace?year=${frozen}`, 200, { token: adminToken });
    expect(read.body).toMatchObject({ can_edit: false, assessment_finalized: true });
    await expectStatus(h, 'PUT', `${standard}/record?year=${frozen}`, 409, {
      token: adminToken, body: { payload: {}, status: 'draft' },
    });
    await expectStatus(h, 'POST', `${standard}/override`, 409, {
      token: adminToken, body: { year: frozen, status: 'partial', reason: 'Ajuste posterior al cierre de prueba.' },
    });
    await expectStatus(h, 'POST', `${root}/standard-evidence`, 409, {
      token: adminToken, body: {
        standard_code: '1.1.2', year: frozen, title: 'Prueba de cierre',
        file_path: `${h.tenantA.tenantId}/standards/test.pdf`,
      },
    });
  });

  it('aísla registros y evidencias entre empresas', async () => {
    const tokenB = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const workspaceB = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/standards/1.1.2/workspace?year=${year}`,
      200,
      { token: tokenB },
    );
    expect(workspaceB.body.record).toBeNull();
    expect(workspaceB.body.evidence).toHaveLength(0);
    expect(workspaceB.body.effective_status).toBe('non_compliant');
  });
});
