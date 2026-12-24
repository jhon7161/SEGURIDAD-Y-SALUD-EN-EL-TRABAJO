import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: ARL de la empresa', () => {
  let h: ApiHarness;
  let token: string;
  let otherToken: string;

  beforeAll(async () => {
    h = await createApiHarness();
    token = await h.tokenFor();
    otherToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
  });

  afterAll(async () => {
    await h.close();
  });

  it('asigna la ARL de la empresa y conserva el historial', async () => {
    const empty = await expectStatus<{
      current: unknown;
      items: unknown[];
    }>(h, 'GET', '/v1/tenant/affiliations/company-arl', 200, { token });
    expect(empty.body.current).toBeNull();
    expect(empty.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'POST',
      '/v1/tenant/affiliations/company-arl',
      201,
      {
        token,
        body: {
          provider_name: 'ARL Sura',
          contract_number: 'CT-EMPRESA-001',
          start_date: '2026-01-01',
          notes: 'Contrato inicial de prueba',
        },
      },
    );

    const first = await expectStatus<{
      current: {
        provider_name: string;
        contract_number: string;
        status: string;
      } | null;
      items: Array<{ status: string }>;
    }>(h, 'GET', '/v1/tenant/affiliations/company-arl', 200, { token });
    expect(first.body.current?.provider_name).toBe('ARL Sura');
    expect(first.body.current?.contract_number).toBe('CT-EMPRESA-001');
    expect(first.body.items).toHaveLength(1);

    await expectStatus(
      h,
      'POST',
      '/v1/tenant/affiliations/company-arl',
      201,
      {
        token,
        body: {
          provider_name: 'ARL Positiva',
          contract_number: 'CT-EMPRESA-002',
          start_date: '2026-02-01',
        },
      },
    );

    const after = await expectStatus<{
      current: {
        provider_name: string;
        contract_number: string;
      } | null;
      items: Array<{
        provider_name: string;
        contract_number: string;
        status: string;
        end_date: string | null;
      }>;
    }>(h, 'GET', '/v1/tenant/affiliations/company-arl', 200, { token });
    expect(after.body.current?.provider_name).toBe('ARL Positiva');
    expect(after.body.current?.contract_number).toBe('CT-EMPRESA-002');
    expect(after.body.items).toHaveLength(2);
    const previous = after.body.items.find(
      (item) => item.contract_number === 'CT-EMPRESA-001',
    );
    expect(previous?.status).toBe('retired');
    expect(previous?.end_date).not.toBeNull();
  });

  it('aísla la ARL de la empresa entre empresas', async () => {
    const other = await expectStatus<{
      current: unknown;
      items: unknown[];
    }>(h, 'GET', '/v1/tenant/affiliations/company-arl', 200, {
      token: otherToken,
    });
    expect(other.body.current).toBeNull();
    expect(other.body.items).toHaveLength(0);
  });
});
