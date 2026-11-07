import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  linkEmployeeAccount,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: inducción y reinducción', () => {
  let h: ApiHarness;
  let adminToken: string;
  let employeeToken: string;
  let courseId = '';
  let employeeId = '';
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
    const employee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          first_name: 'Inducción',
          last_name: `Prueba ${suffix}`,
          document_type: 'CC',
          document_number: `IND${suffix}`,
          email: `induccion.${suffix}@example.com`,
          hire_date: new Date().toISOString().slice(0, 10),
        },
      },
    );
    const userId = await linkEmployeeAccount(
      h,
      employee.body.id,
      h.tenantA.siteId,
      `induccion-${suffix}`,
    );
    employeeId = employee.body.id;
    employeeToken = await h.tokenFor({
      userId,
      employeeId: employee.body.id,
      tenantWide: false,
    });
  });

  afterAll(async () => {
    await h.close();
  });

  it('deja un documento pendiente cuando no aprueba la inducción', async () => {
    const course = await expectStatus(
      h,
      'POST',
      '/v1/tenant/induction/courses',
      201,
      {
        token: adminToken,
        body: {
          title: `Inducción pendiente ${suffix}`,
          kind: 'induccion',
          passing_score: 80,
          validity_months: 12,
          questions: [
            {
              question: '¿Cuál es el conducto regular?',
              options: ['Jefe inmediato', 'Redes sociales', 'Nadie', 'Otro'],
              correct_index: 0,
            },
          ],
        },
      },
    );
    const myCourses = await expectStatus(
      h,
      'GET',
      '/v1/tenant/induction/my-courses',
      200,
      { token: employeeToken },
    );
    const assigned = myCourses.body.items.find(
      (item: { id: string }) => item.id === course.body.id,
    );
    const attempt = await expectStatus(
      h,
      'POST',
      `/v1/tenant/induction/my-courses/${course.body.id}/attempts`,
      201,
      {
        token: employeeToken,
        body: {
          answers: [
            {
              question_id: assigned.questions[0].id,
              selected_index: 1,
            },
          ],
        },
      },
    );
    expect(attempt.body.passed).toBe(false);
    expect(attempt.body.certificate).toBeNull();

    const compliance = await h.superuser.query<{
      title: string;
      status: string;
      is_required: boolean;
      blocks_shift: boolean;
      source_type: string;
    }>(
      `SELECT title, status::text, is_required, blocks_shift, source_type
         FROM hr.document_compliance
        WHERE tenant_id = $1 AND employee_id = $2
          AND document_type::text = 'induction'
          AND deleted_at IS NULL
        ORDER BY created_at DESC
        LIMIT 1`,
      [h.tenantA.tenantId, employeeId],
    );
    expect(compliance.rows[0]).toMatchObject({
      status: 'blocked',
      is_required: true,
      blocks_shift: true,
      source_type: 'induction_course',
    });
  });

  it('crea el curso, presenta la prueba y guarda el certificado', async () => {
    const course = await expectStatus(
      h,
      'POST',
      '/v1/tenant/induction/courses',
      201,
      {
        token: adminToken,
        body: {
          title: `Inducción de prueba ${suffix}`,
          kind: 'induccion',
          passing_score: 80,
          validity_months: 12,
          questions: [
            {
              question: '¿Cuál es el conducto regular?',
              options: ['Jefe inmediato', 'Redes sociales', 'Nadie', 'Otro'],
              correct_index: 0,
            },
            {
              question: '¿Cada cuánto se revisa la reinducción?',
              options: ['Nunca', 'Anualmente', 'Cada día', 'Cada hora'],
              correct_index: 1,
            },
          ],
        },
      },
    );
    courseId = course.body.id;
    expect(courseId).toBeTruthy();

    const myCourses = await expectStatus(
      h,
      'GET',
      '/v1/tenant/induction/my-courses',
      200,
      { token: employeeToken },
    );
    const assigned = myCourses.body.items.find(
      (item: { id: string }) => item.id === courseId,
    );
    expect(assigned).toBeTruthy();
    expect(assigned.questions).toHaveLength(2);
    expect(assigned.questions[0].correct_index).toBeUndefined();

    const answers = assigned.questions.map(
      (question: { id: string }, index: number) => ({
        question_id: question.id,
        selected_index: index === 0 ? 0 : 1,
      }),
    );
    const attempt = await expectStatus(
      h,
      'POST',
      `/v1/tenant/induction/my-courses/${courseId}/attempts`,
      201,
      {
        token: employeeToken,
        body: { answers },
      },
    );
    expect(attempt.body.passed).toBe(true);
    expect(attempt.body.score).toBe(100);
    expect(attempt.body.certificate?.certificate_number).toBeTruthy();

    const certificates = await expectStatus(
      h,
      'GET',
      '/v1/tenant/induction/my-certificates',
      200,
      { token: employeeToken },
    );
    expect(certificates.body.items).toHaveLength(1);
    expect(certificates.body.items[0].course_id).toBe(courseId);

    const courses = await expectStatus(
      h,
      'GET',
      '/v1/tenant/induction/courses',
      200,
      { token: adminToken },
    );
    expect(
      courses.body.items.find((item: { id: string }) => item.id === courseId)
        .certificates_count,
    ).toBe(1);
  });
});
