import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: matrices flexibles SST', () => {
  let h: ApiHarness;
  let adminToken: string;
  let otherToken: string;
  let matrixId = '';

  beforeAll(async () => {
    h = await createApiHarness({ planCode: 'premium' });
    adminToken = await h.tokenFor();
    otherToken = await h.tokenFor({
      userId: h.tenantB.userId,
      tenantId: h.tenantB.tenantId,
    });
    await h.superuser.query(
      `INSERT INTO hr.employees
         (tenant_id, site_id, document_type, document_number, first_name,
          last_name, employment_status, hire_date)
       VALUES ($1, $2, 'CC', 'MATRIX-001', 'Matriz', 'Uno', 'active', '2026-01-10'),
              ($1, $2, 'CC', 'MATRIX-002', 'Matriz', 'Dos', 'active', '2026-02-10')`,
      [h.tenantA.tenantId, h.tenantA.siteId],
    );
  });

  afterAll(async () => {
    await h.close();
  });

  it('lista las fuentes disponibles con sus campos y conteos', async () => {
    const sources = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/matrices/sources',
      200,
      { token: adminToken },
    );
    expect(sources.body.sources).toHaveLength(4);
    const employees = sources.body.sources.find(
      (source: { key: string }) => source.key === 'employees',
    );
    expect(employees.count).toBeGreaterThanOrEqual(2);
    expect(
      employees.fields.some(
        (field: { key: string; default_selected: boolean }) =>
          field.key === 'document_number' && field.default_selected,
      ),
    ).toBe(true);
  });

  it('previsualiza colaboradores y arma una matriz con columnas propias', async () => {
    const preview = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/matrices/preview',
      200,
      {
        token: adminToken,
        body: {
          source_key: 'employees',
          fields: ['full_name', 'document_number'],
          search: 'MATRIX-001',
          limit: 10,
        },
      },
    );
    expect(preview.body.total).toBe(1);
    expect(preview.body.columns).toHaveLength(2);
    expect(preview.body.rows[0].cells.document_number).toBe('MATRIX-001');

    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/matrices',
      201,
      {
        token: adminToken,
        body: {
          name: 'Matriz de prueba flexible',
          description: 'Creada por la suite de integración.',
          source_key: 'employees',
          source_label: 'Colaboradores',
          columns: [
            ...preview.body.columns,
            {
              key: 'exposicion',
              label: 'Nivel de exposición',
              type: 'select',
              options: ['Alto', 'Medio', 'Bajo'],
              width: 150,
            },
            {
              key: 'puntaje',
              label: 'Puntaje',
              type: 'formula',
              formula: '{exposicion}',
            },
          ],
          rows: preview.body.rows.map(
            (row: { id: string; cells: Record<string, unknown> }) => ({
              ...row,
              cells: { ...row.cells, exposicion: 'Alto' },
            }),
          ),
        },
      },
    );
    matrixId = created.body.id;
    expect(created.body.name).toBe('Matriz de prueba flexible');
    expect(created.body.columns).toHaveLength(4);
    expect(created.body.rows[0].cells.exposicion).toBe('Alto');

    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/matrices',
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.some(
        (item: { id: string; column_count: number }) =>
          item.id === matrixId && item.column_count === 4,
      ),
    ).toBe(true);

    const isolated = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/matrices/${matrixId}`,
      404,
      { token: otherToken },
    );
    expect(isolated.body.error.code).toBe('not_found');
  });

  it('actualiza las filas y elimina la matriz con borrado lógico', async () => {
    const detail = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/matrices/${matrixId}`,
      200,
      { token: adminToken },
    );
    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/matrices/${matrixId}`,
      200,
      {
        token: adminToken,
        body: {
          name: 'Matriz flexible actualizada',
          rows: detail.body.rows.map(
            (row: { cells: Record<string, unknown> }) => ({
              ...row,
              cells: { ...row.cells, exposicion: 'Medio' },
            }),
          ),
        },
      },
    );
    expect(updated.body.name).toBe('Matriz flexible actualizada');
    expect(updated.body.rows[0].cells.exposicion).toBe('Medio');

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/matrices/${matrixId}`,
      200,
      { token: adminToken },
    );
    await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/matrices/${matrixId}`,
      404,
      { token: adminToken },
    );
  });
});
