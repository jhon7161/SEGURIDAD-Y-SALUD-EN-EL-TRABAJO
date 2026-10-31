import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  linkEmployeeAccount,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: comités, elecciones digitales y acta', () => {
  let h: ApiHarness;
  let adminToken: string;
  let areaId: string;
  let positionId: string;
  let committeeId: string;
  let candidateOneId: string;
  let candidateTwoId: string;
  let voterOneToken: string;
  let voterTwoToken: string;
  const employeeIds: string[] = [];
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
  });

  afterAll(async () => {
    await h.close();
  });

  it('crea la estructura y seis colaboradores activos', async () => {
    const area = await expectStatus(h, 'POST', '/v1/tenant/th/areas', 201, {
      token: adminToken,
      body: {
        site_id: h.tenantA.siteId,
        name: `Comités API ${suffix}`,
        code: 'COM',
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
          name: `Representante API ${suffix}`,
          risk_level: 'I',
        },
      },
    );
    positionId = position.body.id;

    for (let index = 0; index < 6; index += 1) {
      const employee = await expectStatus(
        h,
        'POST',
        '/v1/tenant/employees',
        201,
        {
          token: adminToken,
          body: {
            site_id: h.tenantA.siteId,
            first_name: index < 2 ? 'Trabajador' : 'Empleador',
            last_name: `Demo ${index} ${suffix}`,
            document_type: 'CC',
            document_number: `COM${suffix}${index}`,
            area_id: areaId,
            position_id: positionId,
            hire_date: '2026-01-15',
          },
        },
      );
      employeeIds.push(employee.body.id);
    }
    expect(employeeIds).toHaveLength(6);

    const userIdOne = await linkEmployeeAccount(
      h,
      employeeIds[0]!,
      h.tenantA.siteId,
      `com-voter-1-${suffix}`,
    );
    const userIdTwo = await linkEmployeeAccount(
      h,
      employeeIds[1]!,
      h.tenantA.siteId,
      `com-voter-2-${suffix}`,
    );
    voterOneToken = await h.tokenFor({
      userId: userIdOne,
      employeeId: employeeIds[0]!,
      tenantWide: false,
    });
    voterTwoToken = await h.tokenFor({
      userId: userIdTwo,
      employeeId: employeeIds[1]!,
      tenantWide: false,
    });
  });

  it('crea el comité y abre postulaciones', async () => {
    const committee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/committees',
      201,
      {
        token: adminToken,
        body: {
          type: 'copasst',
          year: new Date().getUTCFullYear(),
          force_voluntary: true,
          notes: 'Comité de integración',
        },
      },
    );
    committeeId = committee.body.id;
    expect(committee.body.principals_per_party).toBeGreaterThan(0);
    expect(committee.body.alternates_per_party).toBeGreaterThan(0);

    const opened = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/open-nominations`,
      200,
      { token: adminToken },
    );
    expect(opened.body.status).toBe('nominations');

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/notify`,
      200,
      { token: adminToken, body: { kind: 'nomination' } },
    );
  });

  it('postula y aprueba candidatos de los trabajadores', async () => {
    const first = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/candidates`,
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeIds[0],
          bio: 'Candidato de integración 1',
          motivation: 'Representar a los trabajadores',
        },
      },
    );
    candidateOneId = first.body.candidates.find(
      (candidate: { employee_id: string }) =>
        candidate.employee_id === employeeIds[0],
    ).id;

    const second = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/candidates`,
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeIds[1],
          bio: 'Candidato de integración 2',
          motivation: 'Mejorar las condiciones laborales',
        },
      },
    );
    candidateTwoId = second.body.candidates.find(
      (candidate: { employee_id: string }) =>
        candidate.employee_id === employeeIds[1],
    ).id;

    for (const candidateId of [candidateOneId, candidateTwoId]) {
      await expectStatus(
        h,
        'PATCH',
        `/v1/tenant/committees/${committeeId}/candidates/${candidateId}`,
        200,
        {
          token: adminToken,
          body: { status: 'approved' },
        },
      );
    }
  });

  it('abre votación, registra un voto por trabajador y evita duplicados', async () => {
    const voting = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/open-voting`,
      200,
      { token: adminToken },
    );
    expect(voting.body.status).toBe('voting');

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/notify`,
      200,
      { token: adminToken, body: { kind: 'voting' } },
    );

    await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/vote`,
      200,
      {
        token: voterOneToken,
        body: { candidate_id: candidateTwoId },
      },
    );
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/vote`,
      200,
      {
        token: voterTwoToken,
        body: { candidate_id: candidateOneId },
      },
    );

    const duplicate = await h.call(
      'POST',
      `/v1/tenant/committees/${committeeId}/vote`,
      {
        token: voterOneToken,
        body: { candidate_id: candidateOneId },
      },
    );
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.body.error.code).toBe('committee_vote_already_cast');
  });

  it('cierra votación, conforma el comité y carga el acta', async () => {
    const closed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/close-voting`,
      200,
      { token: adminToken },
    );
    expect(closed.body.status).toBe('closed');
    expect(closed.body.election.results.votes_cast).toBe(2);
    expect(closed.body.election.results.principals).toHaveLength(1);
    expect(closed.body.election.results.alternates).toHaveLength(1);
    expect(closed.body.election.results.integrity_hash).toMatch(/^[a-f0-9]{64}$/);

    const conformed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/conform`,
      200,
      {
        token: adminToken,
        body: {
          employer_members: [
            { employee_id: employeeIds[2], seat: 'principal' },
            { employee_id: employeeIds[3], seat: 'alternate' },
          ],
          president_employee_id: employeeIds[2],
          secretary_employee_id: employeeIds[3],
          act_date: new Date().toISOString().slice(0, 10),
          notes: 'Conformación de prueba',
        },
      },
    );
    expect(conformed.body.status).toBe('conformed');

    const act = await expectStatus(
      h,
      'POST',
      `/v1/tenant/committees/${committeeId}/act`,
      200,
      {
        token: adminToken,
        body: {
          file_path: `${h.tenantA.tenantId}/committees/${committeeId}/acts/acta.pdf`,
          file_name: 'acta.pdf',
        },
      },
    );
    expect(act.body.acts.length).toBeGreaterThan(0);
    expect(act.body.acts[0].file_path).toContain('acta.pdf');
  });

  it('lista el comité con resultados y evidencia de votación', async () => {
    const committees = await expectStatus(
      h,
      'GET',
      `/v1/tenant/committees?year=${new Date().getUTCFullYear()}`,
      200,
      { token: adminToken },
    );
    const committee = committees.body.items.find(
      (item: { id: string }) => item.id === committeeId,
    );
    expect(committee).toBeTruthy();
    expect(committee.status).toBe('conformed');
    expect(committee.voting_evidence.votes_cast).toBe(2);
    expect(committee.voting_evidence.participation).toHaveLength(2);
    expect(committee.election.results.integrity_hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
