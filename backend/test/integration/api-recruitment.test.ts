import { colombiaToday } from '../../src/lib/dates.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function dateOffset(days: number): string {
  const now = new Date(colombiaToday() + 'T00:00:00Z');
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

describeDb('integración HTTP: reclutamiento, selección y contratación', () => {
  let h: ApiHarness;
  let adminToken: string;
  let areaId: string;
  let positionId: string;
  let requisitionId: string;
  let vacancyId: string;
  let applicationId: string;
  let interviewId: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const documentNumber = `REC${suffix}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
  });

  afterAll(async () => {
    await h.close();
  });

  it('crea área, cargo y requisición de personal', async () => {
    const area = await expectStatus(h, 'POST', '/v1/tenant/th/areas', 201, {
      token: adminToken,
      body: {
        site_id: h.tenantA.siteId,
        name: `Selección API ${suffix}`,
        code: 'SEL',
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
          name: `Analista de selección ${suffix}`,
          risk_level: 'I',
        },
      },
    );
    positionId = position.body.id;

    const requisition = await expectStatus(
      h,
      'POST',
      '/v1/tenant/recruitment/requisitions',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          area_id: areaId,
          position_id: positionId,
          title: `Analista de selección ${suffix}`,
          positions_requested: 1,
          need_type: 'cargo_nuevo',
          justification: 'Prueba de integración de reclutamiento',
          salary_min: 3_000_000,
          salary_max: 4_500_000,
        },
      },
    );
    requisitionId = requisition.body.id;
    expect(requisitionId).toBeTruthy();

    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/recruitment/requisitions',
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.some(
        (item: { id: string }) => item.id === requisitionId,
      ),
    ).toBe(true);

    const approved = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/requisitions/${requisitionId}/approve`,
      200,
      { token: adminToken },
    );
    expect(approved.body.status).toBeTruthy();
  });

  it('publica la vacante y la expone en el portal público', async () => {
    const vacancy = await expectStatus(
      h,
      'POST',
      '/v1/tenant/recruitment/vacancies',
      201,
      {
        token: adminToken,
        body: {
          requisition_id: requisitionId,
          slug: `analista-${suffix}`,
          title: `Analista de selección ${suffix}`,
          description: 'Vacante de prueba de integración',
          requirements: 'Experiencia en selección',
          benefits: 'Contrato indefinido',
        },
      },
    );
    vacancyId = vacancy.body.id;

    const published = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/vacancies/${vacancyId}/publish`,
      200,
      { token: adminToken },
    );
    expect(published.body.status).toBe('published');

    const publicVacancies = await expectStatus(
      h,
      'GET',
      `/v1/public/tenants/${h.tenantA.slug}/vacancies`,
      200,
    );
    expect(
      publicVacancies.body.items.some(
        (item: { slug: string }) => item.slug === `analista-${suffix}`,
      ),
    ).toBe(true);
  });

  it('recibe postulación pública y la lista en selección', async () => {
    const application = await expectStatus(
      h,
      'POST',
      `/v1/public/tenants/${h.tenantA.slug}/vacancies/analista-${suffix}/apply`,
      201,
      {
        body: {
          document_type: 'CC',
          document_number: documentNumber,
          first_name: 'Laura',
          last_name: `Candidata ${suffix}`,
          email: `laura.${suffix}@example.com`,
          phone: '3001234567',
          references: [
            {
              name: 'Carolina Mejía',
              company: 'Clínica del Norte',
              phone: '3001234567',
              relationship: 'Jefa directa',
            },
            {
              name: 'Andrés Ruiz',
              company: 'Hospital Central',
              phone: '3007654321',
              relationship: 'Coordinador',
            },
          ],
        },
      },
    );
    applicationId = application.body.id;
    expect(applicationId).toBeTruthy();

    const duplicate = await h.call(
      'POST',
      `/v1/public/tenants/${h.tenantA.slug}/vacancies/analista-${suffix}/apply`,
      {
        body: {
          document_type: 'CC',
          document_number: documentNumber,
          first_name: 'Laura',
          last_name: `Candidata ${suffix}`,
          email: `laura.${suffix}@example.com`,
        },
      },
    );
    expect(duplicate.statusCode).toBe(409);

    const applications = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications?vacancy_id=${vacancyId}`,
      200,
      { token: adminToken },
    );
    expect(
      applications.body.items.some(
        (item: { id: string }) => item.id === applicationId,
      ),
    ).toBe(true);
    const applicationRow = applications.body.items.find(
      (item: { id: string }) => item.id === applicationId,
    );
    expect(applicationRow.references).toHaveLength(2);
    expect(applicationRow.references[0]).toMatchObject({
      name: 'Carolina Mejía',
      company: 'Clínica del Norte',
    });
  });

  it('avanza la selección hasta candidato seleccionado', async () => {
    const stage = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      201,
      {
        token: adminToken,
        body: {
          stage_name: 'Entrevista técnica',
          status: 'passed',
          notes: 'Cumple el perfil',
        },
      },
    );
    expect(stage.body.id).toBeTruthy();

    const firstAdvance = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      200,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Avance a screening' },
      },
    );
    expect(firstAdvance.body.status).toBe('screening');

    const blockedAdvance = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      409,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Intento sin completar filtro' },
      },
    );
    expect(blockedAdvance.body.error.details).toMatchObject({
      code: 'stage_required',
      stage_type: 'screening',
    });

    const stagesBefore = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      200,
      { token: adminToken },
    );
    const screeningStage = stagesBefore.body.items.find(
      (stage: { stage_type: string }) => stage.stage_type === 'screening',
    );
    expect(screeningStage).toBeTruthy();
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/selection-stages/${screeningStage.id}`,
      200,
      {
        token: adminToken,
        body: {
          status: 'passed',
          score: 82,
          notes: 'Cumple el perfil y la documentación inicial.',
        },
      },
    );

    const secondAdvance = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      200,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Avance a entrevista' },
      },
    );
    expect(secondAdvance.body.status).toBe('interview');
  });

  it('agenda la entrevista con enlace de reunión y contexto de la vacante', async () => {
    const scheduledAt = new Date(Date.now() + 86_400_000).toISOString();

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/interviews`,
      400,
      {
        token: adminToken,
        body: {
          platform: 'google_meet',
          scheduled_at: scheduledAt,
        },
      },
    );

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/interviews`,
      400,
      {
        token: adminToken,
        body: {
          platform: 'presencial',
          scheduled_at: scheduledAt,
        },
      },
    );

    const interview = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/interviews`,
      201,
      {
        token: adminToken,
        body: {
          interview_type: 'tecnica',
          platform: 'google_meet',
          meeting_url: `https://meet.google.com/test-${suffix}`,
          meeting_code: `COD-${suffix}`,
          scheduled_at: scheduledAt,
          duration_minutes: 60,
          notes: 'Entrevista técnica con el líder del área.',
        },
      },
    );
    interviewId = interview.body.id;
    expect(interviewId).toBeTruthy();

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/interviews?application_id=${applicationId}`,
      200,
      { token: adminToken },
    );
    const row = list.body.items.find(
      (item: { id: string }) => item.id === interviewId,
    );
    expect(row).toMatchObject({
      platform: 'google_meet',
      meeting_url: `https://meet.google.com/test-${suffix}`,
      interviewer_user_id: h.tenantA.userId,
      interviewer_employee_id: null,
      position_name: expect.stringContaining('Analista de selecci'),
      position_risk_level: 'I',
      site_name: 'Sede A',
      area_name: expect.stringContaining('Selecci'),
    });

    const applications = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications?vacancy_id=${vacancyId}`,
      200,
      { token: adminToken },
    );
    const application = applications.body.items.find(
      (item: { id: string }) => item.id === applicationId,
    );
    expect(application.next_interview_url).toBe(
      `https://meet.google.com/test-${suffix}`,
    );
    expect(application.position_risk_level).toBe('I');

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const listB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/recruitment/interviews',
      200,
      { token: tenantBToken },
    );
    expect(listB.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/interviews/${interviewId}`,
      404,
      {
        token: tenantBToken,
        body: { status: 'canceled' },
      },
    );
  });

  it('registra el resultado de la entrevista', async () => {
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/interviews/${interviewId}`,
      200,
      {
        token: adminToken,
        body: {
          status: 'completed',
          candidate_confirmed: true,
          score: 91,
          recommendation: 'advance',
          strengths: 'Buen manejo técnico y comunicación.',
          concerns: 'Validar disponibilidad para turnos.',
          feedback: 'Continúa a pruebas técnicas.',
        },
      },
    );

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/interviews?application_id=${applicationId}`,
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.find((item: { id: string }) => item.id === interviewId),
    ).toMatchObject({
      status: 'completed',
      score: 91,
      recommendation: 'advance',
      candidate_confirmed: true,
    });
  });

  it('evalúa la prueba DISC y exige la lectura psicológica', async () => {
    const disc = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications/${applicationId}/disc`,
      200,
      { token: adminToken },
    );
    expect(disc.body.questions).toHaveLength(20);
    expect(disc.body.assessment).toBeNull();

    const answers = disc.body.questions.map(
      (
        question: {
          id: number;
          options: { value: string }[];
        },
        index: number,
      ) => ({
        question_id: question.id,
        most: question.options[index % 4]!.value,
        least: question.options[(index + 1) % 4]!.value,
      }),
    );
    const submitted = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/disc`,
      201,
      { token: adminToken, body: { answers } },
    );
    expect(submitted.body.profile_code).toHaveLength(2);
    expect(submitted.body.status).toBe('completed');
    expect(submitted.body.scores.percentages).toBeTruthy();

    const interpreted = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/applications/${applicationId}/disc/interpretation`,
      200,
      {
        token: adminToken,
        body: {
          interpretation:
            'Perfil con alta orientación a resultados y buena capacidad de análisis. Se recomienda continuar.',
          strengths: 'Organización, análisis y toma de decisiones.',
          risks: 'Puede requerir apoyo en la comunicación interpersonal.',
          recommendation: 'advance',
          score: 86,
        },
      },
    );
    expect(interpreted.body.status).toBe('reviewed');
    expect(interpreted.body.interpreted_by_name).toBeTruthy();

    const stages = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      200,
      { token: adminToken },
    );
    const testsStage = stages.body.items.find(
      (stage: { stage_type: string }) => stage.stage_type === 'tests',
    );
    expect(testsStage).toMatchObject({ status: 'passed', score: 86 });
    expect(testsStage.metadata.disc_status).toBe('reviewed');
  });

  it('avanza solo con las etapas aprobadas hasta la selección', async () => {
    const toTests = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      200,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Avance a pruebas' },
      },
    );
    expect(toTests.body.status).toBe('tests');

    const toReferences = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      200,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Avance a referencias' },
      },
    );
    expect(toReferences.body.status).toBe('references');

    const stages = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      200,
      { token: adminToken },
    );
    const referencesStage = stages.body.items.find(
      (stage: { stage_type: string }) => stage.stage_type === 'references',
    );
    const offerStage = stages.body.items.find(
      (stage: { stage_type: string }) => stage.stage_type === 'offer',
    );
    expect(referencesStage).toBeTruthy();
    expect(offerStage).toBeTruthy();

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/selection-stages/${referencesStage.id}`,
      200,
      {
        token: adminToken,
        body: {
          status: 'passed',
          score: 90,
          notes: 'Referencias verificadas con jefes anteriores.',
          metadata: {
            reference_name: 'Carolina Mejía',
            reference_company: 'Clínica del Norte',
            reference_phone: '3001234567',
            reference_relationship: 'Jefa directa',
          },
        },
      },
    );

    const blockedByOffer = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      409,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Intento sin propuesta' },
      },
    );
    expect(blockedByOffer.body.error.details).toMatchObject({
      code: 'stage_required',
      stage_type: 'offer',
    });

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/selection-stages/${offerStage.id}`,
      200,
      {
        token: adminToken,
        body: {
          status: 'passed',
          notes: 'Propuesta aceptada por el candidato.',
          metadata: {
            salary: 4800000,
            start_date: '2026-12-01',
          },
        },
      },
    );

    const selected = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/decide`,
      200,
      {
        token: adminToken,
        body: { decision: 'advance', reason: 'Avance a selección' },
      },
    );
    expect(selected.body.status).toBe('selected');
  });

  it('registra etapas específicas con puntaje y evidencia', async () => {
    const scheduledAt = new Date(Date.now() - 86_400_000).toISOString();
    const stage = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      201,
      {
        token: adminToken,
        body: {
          stage_name: 'Verificación de referencias',
          stage_type: 'references',
          status: 'passed',
          score: 88,
          scheduled_at: scheduledAt,
          completed_at: new Date().toISOString(),
          notes: 'Referencias verificadas con jefes anteriores.',
          metadata: {
            reference_name: 'Carolina Ruiz',
            reference_company: 'Clínica del Norte',
            reference_phone: '3001112233',
            reference_relationship: 'Jefa inmediata',
          },
        },
      },
    );
    const stageId = stage.body.id;
    expect(stageId).toBeTruthy();

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      200,
      { token: adminToken },
    );
    const row = list.body.items.find(
      (item: { id: string }) => item.id === stageId,
    );
    expect(row).toMatchObject({
      stage_type: 'references',
      status: 'passed',
      score: 88,
    });
    expect(row.metadata.reference_company).toBe('Clínica del Norte');

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/recruitment/selection-stages/${stageId}`,
      200,
      {
        token: adminToken,
        body: { score: 92, notes: 'Referencias verificadas y aprobadas.' },
      },
    );

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      404,
      { token: tenantBToken },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      404,
      {
        token: tenantBToken,
        body: {
          stage_name: 'Intento de otra empresa',
          stage_type: 'screening',
        },
      },
    );
  });

  it('contrata al candidato y crea el colaborador con contrato', async () => {
    const legalPermission = await h.superuser.query<{
      allowed: boolean;
    }>(
      `SELECT EXISTS (
         SELECT 1
           FROM core.role_permissions rp
           JOIN core.roles r ON r.id = rp.role_id
          WHERE r.tenant_id IS NULL
            AND r.code = 'jr_manager'
            AND rp.permission_code = 'hiring.legal'
       ) AS allowed`,
    );
    expect(legalPermission.rows[0]?.allowed).toBe(true);

    const hireBody = {
      employee: {
        site_id: h.tenantA.siteId,
        area_id: areaId,
        position_id: positionId,
        document_type: 'CC',
        document_number: documentNumber,
        first_name: 'Laura',
        last_name: `Candidata ${suffix}`,
        email: `laura.${suffix}@example.com`,
        phone: '3001234567',
        hire_date: dateOffset(0),
      },
      contract_type: 'indefinido',
      contract_file_path: `${h.tenantA.tenantId}/contracts/contrato-${suffix}.pdf`,
      start_date: dateOffset(0),
      salary: 3_800_000,
    };
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/hire`,
      400,
      {
        token: adminToken,
        body: { ...hireBody, end_date: dateOffset(30) },
      },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/hire`,
      400,
      {
        token: adminToken,
        body: { ...hireBody, contract_type: 'fijo' },
      },
    );

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/hire`,
      409,
      {
        token: adminToken,
        body: {
          ...hireBody,
          employee: { ...hireBody.employee, document_number: 'OTHER' + suffix },
        },
      },
    );
    const hired = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/hire`,
      200,
      {
        token: adminToken,
        body: hireBody,
      },
    );
    expect(hired.body.employee_id).toBeTruthy();
    expect(hired.body.contract_id).toBeTruthy();

    const employees = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees?search=${documentNumber}`,
      200,
      { token: adminToken },
    );
    const created = employees.body.items.find(
      (item: { document_number: string }) =>
        item.document_number === documentNumber,
    );
    expect(created).toBeTruthy();
    expect(created.position_id).toBe(positionId);

    const profile = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/${hired.body.employee_id}/profile`,
      200,
      { token: adminToken },
    );
    expect(profile.body.contracts.length).toBeGreaterThan(0);
    expect(profile.body.disc_assessments).toHaveLength(1);
    expect(profile.body.disc_assessments[0].profile_code).toBeTruthy();
    expect(profile.body.disc_assessments[0].interpretation).toBeTruthy();
    expect(
      profile.body.lifecycle.some(
        (event: { event_type: string }) => event.event_type === 'hire',
      ),
    ).toBe(true);

    const onboarding = await expectStatus(
      h,
      'GET',
      `/v1/tenant/onboarding/${hired.body.employee_id}`,
      200,
      { token: adminToken },
    );
    expect(onboarding.body.employee.id).toBe(hired.body.employee_id);
    expect(onboarding.body.checks.length).toBeGreaterThanOrEqual(8);
    expect(
      onboarding.body.checks.find(
        (item: { key: string }) => item.key === 'contract',
      )?.status,
    ).toBe('complete');
    expect(onboarding.body.related.contracts.length).toBeGreaterThan(0);

    const onboardingList = await expectStatus(
      h,
      'GET',
      `/v1/tenant/onboarding?search=${documentNumber}`,
      200,
      { token: adminToken },
    );
    expect(
      onboardingList.body.items.some(
        (item: { employee: { id: string } }) =>
          item.employee.id === hired.body.employee_id,
      ),
    ).toBe(true);
    expect(onboardingList.body.summary.employees).toBeGreaterThan(0);

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    await expectStatus(
      h,
      'GET',
      `/v1/tenant/onboarding/${hired.body.employee_id}`,
      404,
      { token: tenantBToken },
    );
  });

  it('calcula tiempo de contratación, conversión por etapa y métricas por cargo', async () => {
    const resigning = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          area_id: areaId,
          position_id: positionId,
          document_type: 'CC',
          document_number: `RES${suffix}`,
          first_name: 'Egreso',
          last_name: `Renuncia ${suffix}`,
          email: `egreso.${suffix}@example.com`,
          hire_date: dateOffset(-15),
        },
      },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/employees/${resigning.body.id}/terminate`,
      200,
      {
        token: adminToken,
        body: {
          termination_date: dateOffset(0),
          termination_reason: 'Renuncia voluntaria',
        },
      },
    );

    const metrics = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/metrics?month=${dateOffset(0).slice(0, 7)}`,
      200,
      { token: adminToken },
    );
    expect(metrics.body.summary.applications).toBeGreaterThan(0);
    expect(metrics.body.summary.hired).toBeGreaterThan(0);
    expect(metrics.body.summary.conversion_rate).toBeGreaterThan(0);
    expect(metrics.body.summary.avg_time_to_hire_days).not.toBeNull();
    expect(metrics.body.funnel.length).toBe(8);
    expect(metrics.body.funnel[0].count).toBe(metrics.body.summary.applications);
    expect(metrics.body.funnel[0].pct_of_total).toBe(100);
    expect(metrics.body.funnel[7].count).toBe(metrics.body.summary.hired);
    expect(metrics.body.by_position.length).toBeGreaterThan(0);
    expect(metrics.body.recent_hires.length).toBeGreaterThan(0);
    expect(metrics.body.interviews.scheduled).toBeGreaterThanOrEqual(0);
    expect(metrics.body.monthly_series).toHaveLength(6);
    expect(metrics.body.monthly.month).toBe(dateOffset(0).slice(0, 7));
    expect(metrics.body.monthly.applications).toBeGreaterThan(0);
    expect(metrics.body.monthly.selected).toBeGreaterThan(0);
    expect(metrics.body.monthly.hired).toBeGreaterThan(0);
    expect(metrics.body.monthly.terminated).toBeGreaterThan(0);
    expect(metrics.body.monthly.resignations).toBeGreaterThan(0);
    expect(metrics.body.monthly.contract_end).toBe(0);
    expect(metrics.body.monthly.areas_with_employees).toBeGreaterThan(0);
    expect(metrics.body.monthly.areas_with_resignations).toBeGreaterThan(0);
    expect(metrics.body.monthly.resignation_area_pct).toBeGreaterThan(0);

    const emptyPeriod = await expectStatus(
      h,
      'GET',
      `/v1/tenant/recruitment/metrics?from=${dateOffset(10)}`,
      200,
      { token: adminToken },
    );
    expect(emptyPeriod.body.summary.applications).toBe(0);
    expect(emptyPeriod.body.funnel[0].count).toBe(0);

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const tenantBMetrics = await expectStatus(
      h,
      'GET',
      '/v1/tenant/recruitment/metrics',
      200,
      { token: tenantBToken },
    );
    expect(tenantBMetrics.body.summary.applications).toBe(0);
  });

  it('consolida el mapa operativo de sedes y áreas con responsables y carga', async () => {
    const overview = await expectStatus(
      h,
      'GET',
      '/v1/tenant/th/organization/overview',
      200,
      { token: adminToken },
    );
    expect(
      overview.body.sites.some(
        (site: { id: string }) => site.id === h.tenantA.siteId,
      ),
    ).toBe(true);
    expect(
      overview.body.areas.some((area: { id: string }) => area.id === areaId),
    ).toBe(true);
    expect(overview.body.summary.employees).toBeGreaterThan(0);
    expect(overview.body.summary.areas).toBeGreaterThan(0);
    expect(overview.body.summary.areas_without_manager).toBeGreaterThanOrEqual(
      0,
    );

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const tenantBOverview = await expectStatus(
      h,
      'GET',
      '/v1/tenant/th/organization/overview',
      200,
      { token: tenantBToken },
    );
    expect(
      tenantBOverview.body.sites.some(
        (site: { id: string }) => site.id === h.tenantA.siteId,
      ),
    ).toBe(false);
  });

  it('despublica la vacante y deja de mostrarla al público', async () => {
    const unpublished = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/vacancies/${vacancyId}/unpublish`,
      200,
      { token: adminToken },
    );
    expect(unpublished.body.status).toBe('draft');

    const publicVacancies = await expectStatus(
      h,
      'GET',
      `/v1/public/tenants/${h.tenantA.slug}/vacancies`,
      200,
    );
    expect(
      publicVacancies.body.items.some(
        (item: { slug: string }) => item.slug === `analista-${suffix}`,
      ),
    ).toBe(false);
  });
});
