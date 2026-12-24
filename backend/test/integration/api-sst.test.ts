import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function dateOffset(days: number): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

describeDb('integración HTTP: SST, higiene, EPP y autoevaluación', () => {
  let h: ApiHarness;
  let adminToken: string;
  let areaId: string;
  let positionId: string;
  let employeeId: string;
  let examId: string;
  let riskId: string;
  let controlId: string;
  let cascoId: string;
  let arnesId: string;
  let specialItemId: string;
  let documentNumber: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
  });

  afterAll(async () => {
    await h.close();
  });

  it('crea la estructura y el colaborador para el flujo SST', async () => {
    const area = await expectStatus(h, 'POST', '/v1/tenant/th/areas', 201, {
      token: adminToken,
      body: {
        site_id: h.tenantA.siteId,
        name: `Clínica API ${suffix}`,
        code: 'CLIN',
      },
    });
    areaId = area.body.id;

    const position = await expectStatus(
      h,
      'POST',
      '/v1/tenant/th/positions',
      201,
      {
        token: adminToken,
        body: {
          name: `Médico API ${suffix}`,
          risk_level: 'III',
        },
      },
    );
    positionId = position.body.id;

    const employee = await expectStatus(h, 'POST', '/v1/tenant/employees', 201, {
      token: adminToken,
      body: {
        site_id: h.tenantA.siteId,
        first_name: 'Carlos',
        last_name: `SST ${suffix}`,
        document_type: 'CC',
        document_number: `SST${suffix}`,
        area_id: areaId,
        position_id: positionId,
        hire_date: dateOffset(-20),
      },
    });
    employeeId = employee.body.id;
    documentNumber = `SST${suffix}`;
    expect(employee.body.id).toBeTruthy();
  });

  it('gestiona EMO y recomendaciones médicas', async () => {
    const exam = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/occupational-exams',
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          site_id: h.tenantA.siteId,
          area_id: areaId,
          exam_type: 'ingreso',
          status: 'finished',
          performed_date: dateOffset(-5),
          provider_name: 'IPS de prueba',
          concept: 'apto',
          result_summary: 'Apto para el cargo',
          next_exam_date: dateOffset(360),
        },
      },
    );
    examId = exam.body.id;

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-exams?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.some((item: { id: string }) => item.id === examId),
    ).toBe(true);

    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/occupational-exams/${examId}`,
      200,
      {
        token: adminToken,
        body: {
          concept: 'apto_con_restricciones',
          result_summary: 'Apto con restricción de turnos nocturnos',
        },
      },
    );
    expect(updated.body.id).toBe(examId);

    const ipsDocumentPath = `${h.tenantA.tenantId}/employees/${employeeId}/compliance/informe-ips.pdf`;
    const sstRecommendationsPath = `${h.tenantA.tenantId}/employees/${employeeId}/compliance/recomendaciones-sst.pdf`;
    const documents = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/occupational-exams/${examId}`,
      200,
      {
        token: adminToken,
        body: {
          document_path: ipsDocumentPath,
          recommendations_document_path: sstRecommendationsPath,
        },
      },
    );
    expect(documents.body.id).toBe(examId);

    const refreshed = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-exams?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    const refreshedExam = refreshed.body.items.find(
      (item: { id: string }) => item.id === examId,
    );
    expect(refreshedExam?.concept).toBe('apto_con_restricciones');
    expect(refreshedExam?.document_path).toBe(ipsDocumentPath);
    expect(refreshedExam?.recommendations_document_path).toBe(
      sstRecommendationsPath,
    );

    const recommendation = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/occupational-recommendations',
      201,
      {
        token: adminToken,
        body: {
          exam_id: examId,
          employee_id: employeeId,
          kind: 'restriction',
          description: 'No laborar turnos nocturnos por tres meses',
          start_date: dateOffset(-5),
          end_date: dateOffset(90),
        },
      },
    );
    expect(recommendation.body.id).toBeTruthy();

    const recommendations = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-recommendations?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      recommendations.body.items.some(
        (item: { id: string }) => item.id === recommendation.body.id,
      ),
    ).toBe(true);
    const recommendationRow = recommendations.body.items.find(
      (item: { id: string }) => item.id === recommendation.body.id,
    );
    expect(recommendationRow?.ips_document_path).toBe(ipsDocumentPath);
    expect(recommendationRow?.recommendations_document_path).toBe(
      sstRecommendationsPath,
    );

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/occupational-recommendations/${recommendation.body.id}`,
      200,
      {
        token: adminToken,
        body: { status: 'lifted' },
      },
    );
  });

  it('gestiona higiene ocupacional, alertas y dosimetría', async () => {
    const config = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/sst/hygiene/config',
      200,
      {
        token: adminToken,
        body: { enabled: ['noise', 'illumination', 'radiation', 'chemical'] },
      },
    );
    expect(
      config.body.items.some(
        (item: { code: string; enabled: boolean }) =>
          item.code === 'noise' && item.enabled,
      ),
    ).toBe(true);

    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/hygiene/areas/${areaId}/characterization`,
      200,
      {
        token: adminToken,
        body: {
          is_radiation_area: true,
          process_description: 'Atención de pacientes',
          worker_count: 5,
          work_schedule: 'Lunes a viernes 8:00 a 17:00',
          hazards: 'Ruido de equipos y radiación de rayos X',
        },
      },
    );

    const evidence = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/hygiene/areas/${areaId}/evidence`,
      201,
      {
        token: adminToken,
        body: {
          kind: 'photo',
          title: 'Fotografía del área',
          file_path: `${h.tenantA.tenantId}/areas/${areaId}/evidence/foto.jpg`,
          file_name: 'foto.jpg',
          mime_type: 'image/jpeg',
          size_bytes: 4096,
        },
      },
    );
    expect(evidence.body.id).toBeTruthy();

    const measurement = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/hygiene/measurements',
      201,
      {
        token: adminToken,
        body: {
          area_id: areaId,
          factor: 'noise',
          value: 110,
          measured_at: dateOffset(0),
          measurement_point: 'Sala de espera',
          instrument: 'Sonómetro',
          unit: 'dB(A)',
        },
      },
    );
    expect(['warning', 'exceeded']).toContain(measurement.body.result);

    const measurements = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/hygiene/measurements?area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(measurements.body.items.length).toBeGreaterThan(0);

    const alerts = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/hygiene/alerts?area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(alerts.body.items.length).toBeGreaterThan(0);
    const alertId = alerts.body.items[0].id;
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/hygiene/alerts/${alertId}/acknowledge`,
      200,
      {
        token: adminToken,
        body: { corrective_action: 'Aislamiento acústico y EPP auditivo' },
      },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/hygiene/alerts/${alertId}/close`,
      200,
      {
        token: adminToken,
        body: { resolution_notes: 'Se instaló aislamiento y se verificó' },
      },
    );

    const dosimetry = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/hygiene/dosimetry',
      201,
      {
        token: adminToken,
        body: {
          area_id: areaId,
          employee_id: employeeId,
          year: new Date().getUTCFullYear(),
          month: new Date().getUTCMonth() + 1,
          dose_msv: 2.5,
          provider: 'Dosimetría de prueba',
        },
      },
    );
    expect(dosimetry.body.id).toBeTruthy();

    const dosimetryList = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/hygiene/dosimetry?area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(dosimetryList.body.items.length).toBeGreaterThan(0);

    const dashboard = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/hygiene/dashboard?area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(dashboard.body).toBeTruthy();
  });

  it('gestiona matriz GTC 45, controles y profesiograma', async () => {
    const matrix = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/risk-matrix',
      200,
      { token: adminToken },
    );
    const hazard = matrix.body.hazards.find(
      (item: { code: string }) => item.code === 'BIO-M03',
    ) ?? matrix.body.hazards[0];

    const assessment = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/risk-assessments',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          area_id: areaId,
          position_id: positionId,
          hazard_id: hazard.id,
          task: 'Movilización de pacientes',
          probability: 4,
          consequence: 4,
          workers_exposed: 5,
        },
      },
    );
    riskId = assessment.body.id;
    expect(assessment.body.risk_level).toBe('importante');

    const highRiskCandidates = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/high-risk-candidates',
      200,
      { token: adminToken },
    );
    expect(
      highRiskCandidates.body.items.some(
        (item: { employee_id: string }) => item.employee_id === employeeId,
      ),
    ).toBe(true);

    const patchedAssessment = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/risk-assessments/${riskId}`,
      200,
      {
        token: adminToken,
        body: {
          existing_controls: 'Pausas activas y rotación de tareas',
        },
      },
    );
    expect(patchedAssessment.body.id).toBe(riskId);

    const control = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/risk-assessments/${riskId}/controls`,
      201,
      {
        token: adminToken,
        body: {
          control_type: 'ingenieria',
          description: 'Instalar ayuda mecánica para movilización',
          hierarchy_order: 3,
          responsible: 'Coordinador SST',
        },
      },
    );
    controlId = control.body.id;

    const controls = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/risk-assessments/${riskId}/controls`,
      200,
      { token: adminToken },
    );
    expect(controls.body.items).toHaveLength(1);

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/risk-controls/${controlId}`,
      200,
      {
        token: adminToken,
        body: { status: 'verificado' },
      },
    );

    const customExam = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/profesiograms/paraclinicals',
      201,
      {
        token: adminToken,
        body: {
          name: `Examen personalizado ${suffix}`,
          category: 'personalizado',
        },
      },
    );
    expect(customExam.body.id).toBeTruthy();
    expect(customExam.body.tenant_id).toBe(h.tenantA.tenantId);

    const overview = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/profesiograms',
      200,
      { token: adminToken },
    );
    const paraclinical = overview.body.paraclinicals.find(
      (item: { code: string }) => item.code === 'AUDIO',
    );
    expect(
      overview.body.paraclinicals.some(
        (item: { id: string }) => item.id === customExam.body.id,
      ),
    ).toBe(true);

    const profesiogram = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/profesiograms',
      201,
      {
        token: adminToken,
        body: {
          position_id: positionId,
          effective_from: dateOffset(0),
          exams: [
            {
              exam_type: 'ingreso',
              is_required: true,
              paraclinical_ids: [paraclinical.id, customExam.body.id],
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
      },
    );
    expect(profesiogram.body.version).toBe(1);
    expect(profesiogram.body.exams).toHaveLength(2);
    expect(
      profesiogram.body.exams
        .find((exam: { exam_type: string }) => exam.exam_type === 'ingreso')
        .paraclinicals.some(
          (item: { id: string }) => item.id === customExam.body.id,
        ),
    ).toBe(true);
  });

  it('gestiona EPP, inventario, seriales y entrega con comprobante', async () => {
    const overview = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/epp/overview',
      200,
      { token: adminToken },
    );
    expect(overview.body.catalog).toHaveLength(10);
    cascoId = overview.body.catalog.find(
      (item: { code: string }) => item.code === 'EPP-CASCO',
    ).id;
    arnesId = overview.body.catalog.find(
      (item: { code: string }) => item.code === 'EPP-ARNES',
    ).id;

    await expectStatus(h, 'POST', '/v1/tenant/sst/epp/inventory/adjust', 201, {
      token: adminToken,
      body: {
        site_id: h.tenantA.siteId,
        epp_id: cascoId,
        quantity: 5,
        unit_cost: 25000,
        movement_type: 'entrada',
      },
    });
    await expectStatus(h, 'POST', '/v1/tenant/sst/epp/matrix', 201, {
      token: adminToken,
      body: {
        position_id: positionId,
        epp_id: cascoId,
        quantity: 1,
      },
    });
    await expectStatus(h, 'POST', '/v1/tenant/sst/epp/matrix', 201, {
      token: adminToken,
      body: {
        position_id: positionId,
        epp_id: arnesId,
        quantity: 1,
      },
    });

    const special = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/epp/special-items',
      201,
      {
        token: adminToken,
        body: {
          epp_id: arnesId,
          site_id: h.tenantA.siteId,
          serial_number: `ARNES-${suffix}`,
          inspection_frequency_days: 180,
        },
      },
    );
    specialItemId = special.body.id;

    const eppPhotoPath = `${h.tenantA.tenantId}/epp/photos/arnes-${suffix}.png`;
    const eppInspectionPath = `${h.tenantA.tenantId}/epp/inspections/arnes-${suffix}.pdf`;
    const nextControl = dateOffset(200);
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/epp/special-items/${specialItemId}`,
      200,
      {
        token: adminToken,
        body: {
          state: 'operativo',
          photo_path: eppPhotoPath,
          next_inspection_at: nextControl,
          inspection_frequency_days: 200,
        },
      },
    );

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/epp/special-items/${specialItemId}/inspections`,
      201,
      {
        token: adminToken,
        body: {
          inspection_type: 'visual',
          inspector_name: 'Inspector SST',
          result: 'aprobado',
          findings: 'Sin hallazgos',
          evidence_path: eppInspectionPath,
        },
      },
    );

    const history = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/special-items/${specialItemId}/history`,
      200,
      { token: adminToken },
    );
    expect(history.body.item.photo_path).toBe(eppPhotoPath);
    expect(history.body.item.next_inspection_at).toBe(nextControl);
    expect(history.body.inspections).toHaveLength(1);
    expect(history.body.inspections[0].evidence_path).toBe(eppInspectionPath);

    const context = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/delivery-context/${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(context.body.profesiogram.version).toBe(1);
    expect(context.body.epp_items).toHaveLength(2);

    const biometric = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/biometric/identify',
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          device_id: 'TERMINAL-INTEGRACION',
          device_model: 'Lector de prueba',
          provider: 'mock',
        },
      },
    );

    const checklist = context.body.checklist_template.map(
      (item: { code: string }) => ({ item_code: item.code, completed: true }),
    );
    const delivery = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/epp/deliveries',
      201,
      {
        token: adminToken,
        body: {
          idempotency_key: `itest-http-${suffix}`,
          delivery_reason: 'dotacion',
          employee_id: employeeId,
          site_id: h.tenantA.siteId,
          biometric_verification_id: biometric.body.verification_id,
          device_id: 'TERMINAL-INTEGRACION',
          items: [
            { epp_id: cascoId, quantity: 1 },
            { epp_id: arnesId, special_item_id: specialItemId, quantity: 1 },
          ],
          checklist,
        },
      },
    );
    expect(delivery.body.receipt_hash).toMatch(/^[a-f0-9]{64}$/);

    const receipt = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/deliveries/${delivery.body.delivery_id}/receipt`,
      200,
      { token: adminToken },
    );
    expect(receipt.body.receipt_number).toBe(delivery.body.receipt_number);
    expect(receipt.body.receipt_json.delivery_reason).toBe('dotacion');

    const withHistory = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/delivery-context/${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      withHistory.body.delivery_history.some(
        (item: {
          id: string;
          items: Array<{ epp_name: string; quantity: number }> | null;
        }) =>
          item.id === delivery.body.delivery_id &&
          (item.items ?? []).some((line) => line.quantity > 0),
      ),
    ).toBe(true);

    const deliveries = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/epp/deliveries',
      200,
      { token: adminToken },
    );
    const deliveryRow = deliveries.body.items.find(
      (item: { id: string }) => item.id === delivery.body.delivery_id,
    );
    expect(deliveryRow.items).toHaveLength(2);
    expect(
      deliveryRow.items.every(
        (line: { epp_name: string; quantity: number }) =>
          line.epp_name.length > 0 && line.quantity > 0,
      ),
    ).toBe(true);
  });

  it('crea presupuesto y solicitud de compra, y recibe inventario', async () => {
    const year = new Date().getUTCFullYear();
    await expectStatus(h, 'PUT', '/v1/tenant/sst/epp/budget', 200, {
      token: adminToken,
      body: {
        year,
        projected_amount: 2_000_000,
        notes: 'Presupuesto de integración',
      },
    });

    const purchase = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/epp/purchase-requests',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          supplier: 'Proveedor de integración',
          items: [{ epp_id: cascoId, quantity: 3, unit_cost: 24000 }],
        },
      },
    );
    expect(purchase.body.request_number).toMatch(/^SOL-\d{4}-\d{4}$/);

    for (const status of ['cotizado', 'aprobado', 'comprado', 'en_bodega']) {
      await expectStatus(
        h,
        'PATCH',
        `/v1/tenant/sst/epp/purchase-requests/${purchase.body.id}/status`,
        200,
        {
          token: adminToken,
          body: { status, site_id: h.tenantA.siteId },
        },
      );
    }

    const overview = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/epp/overview',
      200,
      { token: adminToken },
    );
    expect(Number(overview.body.budget.executed_amount)).toBeGreaterThan(0);
  });

  it('reubica al colaborador y aplica el cambio de cargo', async () => {
    const destinationArea = await expectStatus(
      h,
      'POST',
      '/v1/tenant/th/areas',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          name: `Administración API ${suffix}`,
          code: 'ADM',
        },
      },
    );
    const destinationPosition = await expectStatus(
      h,
      'POST',
      '/v1/tenant/th/positions',
      201,
      {
        token: adminToken,
        body: {
          name: `Coordinador API ${suffix}`,
          risk_level: 'II',
        },
      },
    );

    const context = await expectStatus(
      h,
      'GET',
      `/v1/tenant/relocations/context?employee_id=${employeeId}&destination_site_id=${h.tenantA.siteId}&destination_area_id=${destinationArea.body.id}&destination_position_id=${destinationPosition.body.id}`,
      200,
      { token: adminToken },
    );
    expect(context.body.compatibility.blocked).toBe(false);

    const relocation = await expectStatus(
      h,
      'POST',
      '/v1/tenant/relocations',
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          destination_site_id: h.tenantA.siteId,
          destination_area_id: destinationArea.body.id,
          destination_position_id: destinationPosition.body.id,
          reason: 'Reubicación de integración',
          effective_date: dateOffset(0),
          compatibility_confirmed: true,
        },
      },
    );

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/relocations/${relocation.body.id}/apply`,
      200,
      { token: adminToken },
    );

    const profile = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees?search=${documentNumber}`,
      200,
      { token: adminToken },
    );
    const relocated = profile.body.items.find(
      (item: { id: string }) => item.id === employeeId,
    );
    expect(relocated.position_id).toBe(destinationPosition.body.id);
    expect(relocated.area_id).toBe(destinationArea.body.id);

    const relocations = await expectStatus(
      h,
      'GET',
      `/v1/tenant/relocations?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      relocations.body.items.some(
        (item: { id: string; status: string }) =>
          item.id === relocation.body.id && item.status === 'applied',
      ),
    ).toBe(true);
  });

  it('consulta, actualiza y finaliza la autoevaluación SST', async () => {
    const year = new Date().getUTCFullYear();
    const assessment = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${year}`,
      200,
      { token: adminToken },
    );
    expect(assessment.body.items.length).toBeGreaterThan(0);
    const assessmentId = assessment.body.assessment.id;
    const pendingItem = assessment.body.items.find(
      (item: { status: string; is_applicable: boolean }) =>
        item.is_applicable && item.status === 'pending',
    );
    if (pendingItem) {
      const updated = await expectStatus(
        h,
        'PATCH',
        `/v1/tenant/sst/self-assessment/items/${pendingItem.id}`,
        200,
        {
          token: adminToken,
          body: {
            status: 'compliant',
            evidence: 'Evidencia de integración',
            responsible: 'Coordinador SST',
          },
        },
      );
      expect(updated.body.assessment.id).toBe(assessmentId);
    }

    const populated = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/self-assessment/population?year=${year}`,
      200,
      {
        token: adminToken,
        body: {
          independent_worker_count: 1,
          cooperative_worker_count: 1,
          student_worker_count: 1,
          mission_worker_count: 1,
          contractor_worker_count: 1,
        },
      },
    );
    expect(populated.body.assessment.external_worker_count).toBe(5);
    expect(populated.body.assessment.total_indicator_worker_count).toBe(
      populated.body.assessment.worker_count + 5,
    );

    const recalculated = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/self-assessment/recalculate',
      200,
      {
        token: adminToken,
        body: { year },
      },
    );
    expect(recalculated.body.assessment.id).toBe(assessmentId);

    await h.superuser.query(
      `UPDATE sst.self_assessment_items
          SET status = 'not_applicable',
              score = 0,
              source = 'manual',
              manual_override = true
        WHERE assessment_id = $1
          AND is_applicable
          AND status = 'pending'`,
      [assessmentId],
    );

    const finalized = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/self-assessment/finalize',
      200,
      {
        token: adminToken,
        body: { year },
      },
    );
    expect(finalized.body.assessment.status).toBe('finalized');
  });

  it('consulta la ficha 360 del cargo con riesgos, controles, EPP y profesiograma', async () => {
    const detail = await expectStatus(
      h,
      'GET',
      `/v1/tenant/th/positions/${positionId}/360`,
      200,
      { token: adminToken },
    );
    expect(detail.body.position.id).toBe(positionId);
    expect(detail.body.summary.risks).toBeGreaterThan(0);
    expect(
      detail.body.risks.some((risk: { id: string }) => risk.id === riskId),
    ).toBe(true);
    expect(detail.body.controls.length).toBeGreaterThan(0);
    expect(detail.body.epp.length).toBeGreaterThan(0);
    expect(detail.body.profesiogram?.version).toBeGreaterThan(0);
    expect(detail.body.standards.length).toBeGreaterThan(0);

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    await expectStatus(
      h,
      'GET',
      `/v1/tenant/th/positions/${positionId}/360`,
      404,
      { token: tenantBToken },
    );
  });

  it('archiva una evaluación de riesgo y la excluye de la matriz', async () => {
    const archived = await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/risk-assessments/${riskId}`,
      200,
      { token: adminToken },
    );
    expect(archived.body.ok).toBe(true);

    const matrix = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/risk-matrix',
      200,
      { token: adminToken },
    );
    expect(
      matrix.body.assessments.some(
        (item: { id: string }) => item.id === riskId,
      ),
    ).toBe(false);
  });

  it('cuenta SOAT, licencias y calamidad en el indicador mensual', async () => {
    const month = dateOffset(0).slice(0, 7);
    for (const requestType of ['soat', 'licencia', 'calamidad']) {
      await h.superuser.query(
        `INSERT INTO hr.employee_requests
           (tenant_id, employee_id, site_id, request_type, subject, start_date,
            end_date, document_path, document_name, document_mime,
            document_size, status)
         VALUES ($1,$2,$3,$4::app.employee_request_type,$5,$6,$6,$7,$8,
                 'application/pdf',10,'approved')`,
        [
          h.tenantA.tenantId,
          employeeId,
          h.tenantA.siteId,
          requestType,
          `Indicador ${requestType}`,
          dateOffset(0),
          `test/${requestType}-${suffix}.pdf`,
          `${requestType}.pdf`,
        ],
      );
    }

    const monthly = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/indicators/monthly-hours?month=${month}`,
      200,
      { token: adminToken },
    );
    expect(monthly.body).toMatchObject({
      soat_cases: 1,
      license_cases: 1,
      calamity_cases: 1,
    });
  });
});
