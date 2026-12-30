import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { Pool } from 'pg';
import {
  cleanupTenants,
  loadDbUrls,
  newClient,
  seedTwoTenants,
  type TenantFixture,
} from './helpers.js';
import {
  createRiskAssessment,
  createRiskControl,
  listRiskMatrix,
} from '../../src/modules/tenant/risks/service.js';
import {
  getProfesiogramOverview,
  saveProfesiogram,
} from '../../src/modules/tenant/profesiograms/service.js';
import {
  acceptEppDelivery,
  adjustEppInventory,
  createEppDelivery,
  createPurchaseRequest,
  createSpecialItem,
  getEppDeliveryContext,
  getEppReceipt,
  identifyBiometric,
  listEppDeliveries,
  listEppOverview,
  listMyEppDeliveries,
  searchEppWorkers,
  updatePurchaseStatus,
  upsertEppBudget,
  upsertEppMatrix,
} from '../../src/modules/tenant/epp/service.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración: flujo SST GTC 45, profesiograma y entrega de EPP', () => {
  let superuser: Client;
  let pool: Pool;
  let tenant: TenantFixture;
  let tenantB: TenantFixture;
  let areaId: string;
  let positionId: string;
  let employeeId: string;
  let hazardId: string;
  let eppCascoId: string;
  let eppArnesId: string;
  let paraclinicalId: string;

  beforeAll(async () => {
    const urls = loadDbUrls();
    superuser = newClient(urls.superuser);
    await superuser.connect();
    pool = new Pool({ connectionString: urls.backend, max: 2 });

    const seeded = await seedTwoTenants(superuser);
    tenant = seeded.tenantA;
    tenantB = seeded.tenantB;

    areaId = crypto.randomUUID();
    positionId = crypto.randomUUID();
    employeeId = crypto.randomUUID();

    await superuser.query(
      `INSERT INTO core.areas (id, tenant_id, name, status)
       VALUES ($1, $2, 'Producción', 'active')`,
      [areaId, tenant.tenantId],
    );
    await superuser.query(
      `INSERT INTO core.positions (id, tenant_id, name, status, risk_level)
       VALUES ($1, $2, 'Operario de producción', 'active', 'III')`,
      [positionId, tenant.tenantId],
    );
    await superuser.query(
      `INSERT INTO hr.employees
         (id, tenant_id, user_id, site_id, area_id, position_id, document_type,
          document_number, first_name, last_name, employment_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'CC', $7, 'Ana', 'Pérez', 'active')`,
      [
        employeeId,
        tenant.tenantId,
        tenant.userId,
        tenant.siteId,
        areaId,
        positionId,
        `IT-${Date.now()}`,
      ],
    );

    const hazard = await superuser.query<{ id: string }>(
      `SELECT id FROM sst.hazard_catalog WHERE code = 'BIO-M03'`,
    );
    hazardId = hazard.rows[0]!.id;

    const epp = await superuser.query<{ id: string; code: string }>(
      `SELECT id, code FROM sst.epp_catalog
        WHERE tenant_id = $1 AND code IN ('EPP-CASCO', 'EPP-ARNES')`,
      [tenant.tenantId],
    );
    eppCascoId = epp.rows.find((row) => row.code === 'EPP-CASCO')!.id;
    eppArnesId = epp.rows.find((row) => row.code === 'EPP-ARNES')!.id;

    const paraclinical = await superuser.query<{ id: string }>(
      `SELECT id FROM sst.paraclinical_catalog WHERE code = 'AUDIO'`,
    );
    paraclinicalId = paraclinical.rows[0]!.id;
  });

  afterAll(async () => {
    await pool.end().catch(() => undefined);
    if (tenant) {
      await cleanupTenants(superuser, tenant, tenantB);
    }
    await superuser.end().catch(() => undefined);
  });

  it('crea la matriz de riesgo y resuelve el nivel GTC 45', async () => {
    const assessment = await createRiskAssessment(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-risk',
      },
      {
        site_id: tenant.siteId,
        area_id: areaId,
        position_id: positionId,
        hazard_id: hazardId,
        task: 'Levantamiento manual de cargas en línea de empaque',
        probability: 4,
        consequence: 4,
        workers_exposed: 6,
      },
    );

    expect(assessment.risk_score).toBe(16);
    expect(assessment.risk_level).toBe('importante');
    expect(assessment.hazard_code).toBe('BIO-M03');

    await createRiskControl(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-control',
      },
      assessment.id,
      {
        control_type: 'ingenieria',
        description: 'Instalar mesa elevadora para eliminar el levantamiento manual',
        hierarchy_order: 3,
        responsible: 'Coordinador SST',
      },
    );

    const matrix = await listRiskMatrix(pool, {
      tenantId: tenant.tenantId,
      userId: tenant.userId,
      requestId: 'itest-matrix',
    });
    expect(matrix.levels).toHaveLength(5);
    expect(matrix.hazards.length).toBeGreaterThanOrEqual(38);
    expect(matrix.assessments[0]?.control_count).toBe(1);
    expect(matrix.summary.total).toBe(1);
  });

  it('publica el profesiograma con exámenes, paraclínicos y riesgos', async () => {
    const matrix = await listRiskMatrix(pool, {
      tenantId: tenant.tenantId,
      userId: tenant.userId,
      requestId: 'itest-prof-risk',
    });
    const riskId = matrix.assessments[0]!.id;

    const profesiogram = await saveProfesiogram(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-prof',
      },
      {
        position_id: positionId,
        effective_from: '2026-10-01',
        notes: 'Versión inicial de prueba',
        exams: [
          {
            exam_type: 'ingreso',
            is_required: true,
            paraclinical_ids: [paraclinicalId],
          },
          {
            exam_type: 'periodica',
            frequency_months: 12,
            is_required: true,
            paraclinical_ids: [],
          },
        ],
        risk_ids: [riskId],
      },
    );

    expect(profesiogram?.version).toBe(1);
    expect(profesiogram?.exams).toHaveLength(2);
    expect(profesiogram?.risks).toHaveLength(1);

    const overview = await getProfesiogramOverview(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-prof-overview',
      },
      positionId,
    );
    expect(overview.profesiograms).toHaveLength(1);
    expect(overview.compliance[0]?.exam_status).toBe('sin_examen');
  });

  it('gestiona inventario, compras y presupuesto sin doble recepción', async () => {
    const overview = await listEppOverview(pool, {
      tenantId: tenant.tenantId,
      userId: tenant.userId,
      requestId: 'itest-epp',
      employeeId: null,
    });
    expect(overview.catalog).toHaveLength(10);

    await adjustEppInventory(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-stock',
        employeeId: null,
      },
      {
        site_id: tenant.siteId,
        epp_id: eppCascoId,
        quantity: 10,
        unit_cost: 25000,
        movement_type: 'entrada',
      },
    );

    const year = new Date().getFullYear();
    await upsertEppBudget(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-budget',
        employeeId: null,
      },
      year,
      1_000_000,
      'Presupuesto de prueba',
    );

    const purchase = await createPurchaseRequest(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-purchase',
        employeeId: null,
      },
      {
        site_id: tenant.siteId,
        supplier: 'Proveedor SST',
        items: [
          {
            epp_id: eppCascoId,
            quantity: 5,
            unit_cost: 26000,
          },
        ],
      },
    );
    expect(purchase.request_number).toMatch(/^SOL-\d{4}-\d{4}$/);
    expect(purchase.year).toBe(year);
    expect(purchase.budget_id).toBeTruthy();

    for (const status of ['cotizado', 'aprobado', 'comprado', 'en_bodega']) {
      await updatePurchaseStatus(
        pool,
        {
          tenantId: tenant.tenantId,
          userId: tenant.userId,
          requestId: `itest-purchase-${status}`,
          employeeId: null,
        },
        purchase.id,
        status,
        tenant.siteId,
      );
    }

    // Repetir la recepción no debe duplicar stock ni presupuesto ejecutado.
    await updatePurchaseStatus(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-purchase-repeat',
        employeeId: null,
      },
      purchase.id,
      'en_bodega',
      tenant.siteId,
    );

    // Una solicitud recibida en bodega queda bloqueada en su estado final.
    await expect(
      updatePurchaseStatus(
        pool,
        {
          tenantId: tenant.tenantId,
          userId: tenant.userId,
          requestId: 'itest-purchase-locked',
          employeeId: null,
        },
        purchase.id,
        'cancelado',
        tenant.siteId,
      ),
    ).rejects.toMatchObject({ code: 'conflict' });

    const afterPurchase = await listEppOverview(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-epp-after',
        employeeId: null,
      },
      tenant.siteId,
    );
    const stock = afterPurchase.inventory.find(
      (item) => item.epp_id === eppCascoId,
    );
    expect(stock?.quantity_on_hand).toBe(15);
    expect(Number(afterPurchase.budget?.executed_amount)).toBe(130000);
  });

  it('identifica biométricamente y entrega EPP con comprobante idempotente', async () => {
    const year = new Date().getFullYear();
    await upsertEppMatrix(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-matrix-casco',
        employeeId: null,
      },
      {
        position_id: positionId,
        epp_id: eppCascoId,
        quantity: 1,
        is_required: true,
      },
    );
    await upsertEppMatrix(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-matrix-arnes',
        employeeId: null,
      },
      {
        position_id: positionId,
        epp_id: eppArnesId,
        quantity: 1,
        is_required: true,
      },
    );

    const special = await createSpecialItem(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-special',
        employeeId: null,
      },
      {
        epp_id: eppArnesId,
        site_id: tenant.siteId,
        serial_number: `ARNES-${Date.now()}`,
        inspection_frequency_days: 180,
      },
    );

    const context = await getEppDeliveryContext(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-delivery-context',
        employeeId: null,
      },
      employeeId,
    );
    expect(context.profesiogram?.version).toBe(1);
    expect(context.epp_items).toHaveLength(2);
    expect(context.checklist_template).toHaveLength(5);

    const workers = await searchEppWorkers(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-worker-search',
        employeeId: null,
      },
      'Ana',
    );
    expect(workers.items[0]).toMatchObject({
      id: employeeId,
      employee_name: 'Ana Pérez',
    });

    const biometric = await identifyBiometric(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-biometric',
        employeeId: null,
      },
      {
        employee_id: employeeId,
        device_id: 'ITEST-TERMINAL',
        device_model: 'Lector de prueba',
        provider: 'mock',
      },
    );
    expect(biometric.employee.id).toBe(employeeId);

    const idempotencyKey = `itest-delivery-${Date.now()}`;
    const checklist = context.checklist_template.map((item) => ({
      item_code: item.code,
      completed: true,
    }));

    await expect(
      createEppDelivery(
        pool,
        {
          tenantId: tenant.tenantId,
          userId: tenant.userId,
          requestId: 'itest-delivery-no-emo',
          employeeId: null,
        },
        {
          idempotency_key: `${idempotencyKey}-noemo`,
          acceptance_mode: 'immediate',
          delivery_reason: 'dotacion',
          employee_id: employeeId,
          site_id: tenant.siteId,
          biometric_verification_id: biometric.verification_id,
          emo_acknowledged: false,
          items: [{ epp_id: eppCascoId, quantity: 1 }],
          checklist,
        },
      ),
    ).rejects.toMatchObject({ code: 'conflict' });

    await expect(
      createEppDelivery(
        pool,
        {
          tenantId: tenant.tenantId,
          userId: tenant.userId,
          requestId: 'itest-delivery-no-checklist',
          employeeId: null,
        },
        {
          idempotency_key: `${idempotencyKey}-nocheck`,
          acceptance_mode: 'immediate',
          delivery_reason: 'dotacion',
          employee_id: employeeId,
          site_id: tenant.siteId,
          biometric_verification_id: biometric.verification_id,
          emo_acknowledged: true,
          items: [{ epp_id: eppCascoId, quantity: 1 }],
          checklist: checklist.slice(0, 2),
        },
      ),
    ).rejects.toMatchObject({ code: 'epp_checklist_incomplete' });

    const receipt = await createEppDelivery(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-delivery',
        employeeId: null,
      },
      {
        idempotency_key: idempotencyKey,
        acceptance_mode: 'immediate',
        delivery_reason: 'dotacion',
        employee_id: employeeId,
        site_id: tenant.siteId,
        biometric_verification_id: biometric.verification_id,
        emo_acknowledged: true,
        device_id: 'ITEST-TERMINAL',
        items: [
          { epp_id: eppCascoId, quantity: 1 },
          {
            epp_id: eppArnesId,
            special_item_id: special.id,
            quantity: 1,
          },
        ],
        checklist,
      },
    );

    expect(receipt.receipt_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(receipt.receipt_number).toMatch(/^EPP-\d{4}-\d{5}$/);
    expect(receipt.receipt_json?.delivery_reason).toBe('dotacion');

    const deliveryPage = await listEppDeliveries(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-deliveries-page',
        employeeId: null,
      },
      { employeeId, year, search: 'Ana', page: 1, pageSize: 1 },
    );
    expect(deliveryPage.total).toBeGreaterThanOrEqual(1);
    expect(deliveryPage.items).toHaveLength(1);
    expect(deliveryPage).toMatchObject({
      page: 1,
      page_size: 1,
      has_more: false,
    });

    const afterDelivery = await listEppOverview(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-epp-delivery',
        employeeId: null,
      },
      tenant.siteId,
    );
    const casco = afterDelivery.inventory.find(
      (item) => item.epp_id === eppCascoId,
    );
    expect(casco?.quantity_on_hand).toBe(14);

    // La misma llave de idempotencia devuelve el comprobante y no descuenta dos veces.
    const repeated = await createEppDelivery(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-delivery-repeat',
        employeeId: null,
      },
      {
        idempotency_key: idempotencyKey,
        acceptance_mode: 'immediate',
        delivery_reason: 'dotacion',
        employee_id: employeeId,
        site_id: tenant.siteId,
        biometric_verification_id: biometric.verification_id,
        emo_acknowledged: true,
        items: [{ epp_id: eppCascoId, quantity: 1 }],
        checklist,
      },
    );
    expect(repeated.receipt_number).toBe(receipt.receipt_number);

    const stored = await getEppReceipt(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-receipt',
        employeeId: null,
      },
      receipt.delivery_id,
    );
    expect(stored.receipt_hash).toBe(receipt.receipt_hash);
  });

  it('registra una entrega remota y el trabajador la acepta desde su perfil', async () => {
    const context = await getEppDeliveryContext(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-remote-context',
        employeeId: null,
      },
      employeeId,
    );
    expect(context.worker.has_user_account).toBe(true);
    const checklist = context.checklist_template.map((item) => ({
      item_code: item.code,
      completed: true,
    }));

    const pending = await createEppDelivery(
      pool,
      {
        tenantId: tenant.tenantId,
        userId: tenant.userId,
        requestId: 'itest-remote-delivery',
        employeeId: null,
      },
      {
        idempotency_key: `itest-remote-${Date.now()}`,
        acceptance_mode: 'remote',
        delivery_reason: 'dotacion',
        employee_id: employeeId,
        site_id: tenant.siteId,
        emo_acknowledged: true,
        items: [{ epp_id: eppCascoId, quantity: 1 }],
        checklist,
      },
    );
    expect('status' in pending ? pending.status : null).toBe(
      'pendiente_aceptacion',
    );
    expect(pending.receipt_number).toBeNull();

    const workerActor = {
      tenantId: tenant.tenantId,
      userId: tenant.userId,
      requestId: 'itest-remote-worker',
      employeeId,
    };
    const mine = await listMyEppDeliveries(pool, workerActor);
    expect(
      mine.items.some(
        (delivery) =>
          delivery.id === pending.delivery_id &&
          delivery.status === 'pendiente_aceptacion',
      ),
    ).toBe(true);

    const accepted = await acceptEppDelivery(
      pool,
      workerActor,
      pending.delivery_id,
    );
    expect(
      'worker_acceptance_method' in accepted
        ? accepted.worker_acceptance_method
        : null,
    ).toBe('profile');
    expect(accepted.receipt_number).toMatch(/^EPP-\d{4}-\d{5}$/);

    const afterAcceptance = await listMyEppDeliveries(pool, workerActor);
    const completed = afterAcceptance.items.find(
      (delivery) => delivery.id === pending.delivery_id,
    );
    expect(completed?.status).toBe('completada');
    expect(completed?.worker_acceptance_method).toBe('profile');
    expect(completed?.receipt_number).toBe(accepted.receipt_number);
  });
});
