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

describeDb('integración HTTP: búsqueda de personas y EMO de candidatos', () => {
  let h: ApiHarness;
  let adminToken: string;
  let candidateId: string;
  let applicationId: string;
  let examId: string;
  let documentNumber: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();

    const position = await expectStatus(
      h,
      'POST',
      '/v1/tenant/th/positions',
      201,
      {
        token: adminToken,
        body: {
          name: `Médico EMO ${suffix}`,
          risk_level: 'II',
        },
      },
    );

    const requisition = await h.superuser.query<{ id: string }>(
      `INSERT INTO hr.job_requisitions
         (tenant_id, site_id, position_id, title, status)
       VALUES ($1, $2, $3, $4, 'published')
       RETURNING id`,
      [
        h.tenantA.tenantId,
        h.tenantA.siteId,
        position.body.id,
        `Requisición EMO ${suffix}`,
      ],
    );

    const vacancy = await h.superuser.query<{ id: string }>(
      `INSERT INTO hr.vacancies
         (tenant_id, requisition_id, slug, title, status)
       VALUES ($1, $2, $3, $4, 'published')
       RETURNING id`,
      [
        h.tenantA.tenantId,
        requisition.rows[0]!.id,
        `vacante-emo-${suffix}`.toLowerCase(),
        'Médico de urgencias EMO',
      ],
    );

    documentNumber = `EMO${suffix}`;
    const candidate = await h.superuser.query<{ id: string }>(
      `INSERT INTO hr.candidates
         (tenant_id, full_name, email, document_type, document_number,
          first_name, last_name)
       VALUES ($1, $2, $3, 'CC', $4, 'Ana', 'Candidata')
       RETURNING id`,
      [
        h.tenantA.tenantId,
        'Ana Candidata',
        `ana.emo.${suffix}@example.com`,
        documentNumber,
      ],
    );
    candidateId = candidate.rows[0]!.id;

    const application = await h.superuser.query<{ id: string }>(
      `INSERT INTO hr.applications
         (tenant_id, vacancy_id, candidate_id, status)
       VALUES ($1, $2, $3, 'interview')
       RETURNING id`,
      [h.tenantA.tenantId, vacancy.rows[0]!.id, candidateId],
    );
    applicationId = application.rows[0]!.id;
  });

  afterAll(async () => {
    await h.close();
  });

  it('busca candidatos por documento sin cargar la lista completa', async () => {
    const result = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-exams/people?search=${documentNumber}`,
      200,
      { token: adminToken },
    );
    expect(result.body.items).toHaveLength(1);
    expect(result.body.items[0]).toMatchObject({
      id: candidateId,
      kind: 'candidate',
      name: 'Ana Candidata',
      document_number: documentNumber,
      vacancy_title: 'Médico de urgencias EMO',
      application_status: 'interview',
      has_active_user: false,
    });
  });

  it('programa y lista un EMO para el candidato', async () => {
    const exam = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/occupational-exams',
      201,
      {
        token: adminToken,
        body: {
          candidate_id: candidateId,
          exam_type: 'ingreso',
          status: 'scheduled',
          scheduled_date: dateOffset(5),
          notes: 'EMO de ingreso durante selección',
        },
      },
    );
    examId = exam.body.id;

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-exams?employee_search=${documentNumber}`,
      200,
      { token: adminToken },
    );
    const row = list.body.items.find(
      (item: { id: string }) => item.id === exam.body.id,
    );
    expect(row).toMatchObject({
      employee_id: null,
      candidate_id: candidateId,
      person_kind: 'candidate',
      employee_name: 'Ana Candidata',
      document_number: documentNumber,
      vacancy_title: 'Médico de urgencias EMO',
    });
  });

  it('al contratar vincula el EMO del candidato a la ficha del colaborador', async () => {
    await h.superuser.query(
      `UPDATE hr.applications SET status = 'selected' WHERE id = $1`,
      [applicationId],
    );

    const hired = await expectStatus(
      h,
      'POST',
      `/v1/tenant/recruitment/applications/${applicationId}/hire`,
      200,
      {
        token: adminToken,
        body: {
          employee: {
            site_id: h.tenantA.siteId,
            document_type: 'CC',
            document_number: documentNumber,
            first_name: 'Ana',
            last_name: 'Candidata',
            email: `ana.emo.${suffix}@example.com`,
            hire_date: dateOffset(0),
          },
          contract_type: 'indefinido',
          contract_file_path: `${h.tenantA.tenantId}/contracts/emo-${suffix}.pdf`,
          start_date: dateOffset(0),
        },
      },
    );

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-exams?employee_id=${hired.body.employee_id}`,
      200,
      { token: adminToken },
    );
    const row = list.body.items.find(
      (item: { id: string }) => item.id === examId,
    );
    expect(row).toMatchObject({
      employee_id: hired.body.employee_id,
      candidate_id: candidateId,
      person_kind: 'employee',
    });

    const people = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/occupational-exams/people?search=${documentNumber}`,
      200,
      { token: adminToken },
    );
    expect(
      people.body.items.some(
        (item: { kind: string; id: string }) =>
          item.kind === 'candidate' && item.id === candidateId,
      ),
    ).toBe(false);
    expect(
      people.body.items.some(
        (item: { kind: string; id: string }) =>
          item.kind === 'employee' && item.id === hired.body.employee_id,
      ),
    ).toBe(true);
  });
});
