import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import {
  cleanupTenants,
  loadDbUrls,
  newClient,
  seedTwoTenants,
  type TenantFixture,
} from './helpers.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';

const describeDb = RUN ? describe : describe.skip;

describeDb('integración PostgreSQL real (RLS, triggers, integridad)', () => {
  let superuser: Client;
  let backend: Client;
  let tenantA: TenantFixture;
  let tenantB: TenantFixture;

  beforeAll(async () => {
    const urls = loadDbUrls();
    superuser = newClient(urls.superuser);
    backend = newClient(urls.backend);
    await superuser.connect();
    await backend.connect();

    const seeded = await seedTwoTenants(superuser, { contractedUsers: 2 });
    tenantA = seeded.tenantA;
    tenantB = seeded.tenantB;
  });

  afterAll(async () => {
    await cleanupTenants(superuser, tenantA, tenantB);
    await superuser.end().catch(() => undefined);
    await backend.end().catch(() => undefined);
  });

  it('sin contexto de tenant, app_backend no ve filas de negocio', async () => {
    const r = await backend.query('SELECT count(*)::int AS n FROM core.sites');
    expect(r.rows[0].n).toBe(0);
  });

  it('el contexto de tenant A solo ve las sedes de A', async () => {
    await backend.query('BEGIN');
    try {
      await backend.query('SELECT app.set_tenant_context($1, $2, $3)', [
        tenantA.tenantId,
        tenantA.userId,
        'itest',
      ]);
      const r = await backend.query('SELECT id FROM core.sites ORDER BY id');
      expect(r.rows.map((x) => x.id)).toEqual([tenantA.siteId]);
    } finally {
      await backend.query('ROLLBACK');
    }
  });

  it('el contexto de tenant B solo ve las sedes de B', async () => {
    await backend.query('BEGIN');
    try {
      await backend.query('SELECT app.set_tenant_context($1, $2, $3)', [
        tenantB.tenantId,
        tenantB.userId,
        'itest',
      ]);
      const r = await backend.query('SELECT id FROM core.sites ORDER BY id');
      expect(r.rows.map((x) => x.id)).toEqual([tenantB.siteId]);
    } finally {
      await backend.query('ROLLBACK');
    }
  });

  it('un usuario sin membresía en el tenant no puede establecer contexto', async () => {
    await backend.query('BEGIN');
    try {
      await expect(
        backend.query('SELECT app.set_tenant_context($1, $2, $3)', [
          tenantA.tenantId,
          tenantB.userId,
          'itest',
        ]),
      ).rejects.toThrow();
    } finally {
      await backend.query('ROLLBACK');
    }
  });

  it('rechaza una sede con riesgo superior al plan', async () => {
    await backend.query('BEGIN');
    try {
      await backend.query('SELECT app.set_tenant_context($1, $2, $3)', [
        tenantA.tenantId,
        tenantA.userId,
        'itest',
      ]);
      await expect(
        backend.query(
          `INSERT INTO core.sites (tenant_id, code, name, risk_level)
           VALUES ($1, 'RIESGO', 'Sede Riesgo', 'IV')`,
          [tenantA.tenantId],
        ),
      ).rejects.toThrow(/site_risk_not_allowed/);
    } finally {
      await backend.query('ROLLBACK');
    }
  });

  it('rechaza crear más sedes que licencias contratadas', async () => {
    // tenantA tiene 2 licencias y ya 1 sede; la 2ª pasa, la 3ª debe fallar.
    await backend.query('BEGIN');
    try {
      await backend.query('SELECT app.set_tenant_context($1, $2, $3)', [
        tenantA.tenantId,
        tenantA.userId,
        'itest',
      ]);
      await backend.query(
        `INSERT INTO core.sites (tenant_id, code, name) VALUES ($1, 'NORTE', 'Sede Norte')`,
        [tenantA.tenantId],
      );
      await expect(
        backend.query(
          `INSERT INTO core.sites (tenant_id, code, name) VALUES ($1, 'SUR', 'Sede Sur')`,
          [tenantA.tenantId],
        ),
      ).rejects.toThrow(/site_limit_reached/);
    } finally {
      await backend.query('ROLLBACK');
    }
  });

  it('impide referencias cruzadas de sede en employee_sites (FK compuesta)', async () => {
    const employeeA = crypto.randomUUID();
    await superuser.query(
      `INSERT INTO hr.employees (id, tenant_id, site_id, document_type, document_number, first_name, last_name)
       VALUES ($1, $2, $3, 'CC', '1000000001', 'Emp', 'A')`,
      [employeeA, tenantA.tenantId, tenantA.siteId],
    );

    try {
      await backend.query('BEGIN');
      try {
        await backend.query('SELECT app.set_tenant_context($1, $2, $3)', [
          tenantA.tenantId,
          tenantA.userId,
          'itest',
        ]);
        // employeeA es de tenantA, pero siteB es de tenantB → debe violar la FK compuesta.
        await expect(
          backend.query(
            `INSERT INTO hr.employee_sites (tenant_id, employee_id, site_id)
             VALUES ($1, $2, $3)`,
            [tenantA.tenantId, employeeA, tenantB.siteId],
          ),
        ).rejects.toThrow();
      } finally {
        await backend.query('ROLLBACK');
      }
    } finally {
      await superuser.query('DELETE FROM hr.employees WHERE id = $1', [employeeA]);
    }
  });

  it('solo app_backend puede ejecutar las funciones de límites de plan', async () => {
    const r = await superuser.query(
      `SELECT
         has_function_privilege('anon', 'app.site_plan_limits(uuid)', 'EXECUTE') AS anon_exec,
         has_function_privilege('authenticated', 'app.site_plan_limits(uuid)', 'EXECUTE') AS auth_exec,
         has_function_privilege('app_backend', 'app.site_plan_limits(uuid)', 'EXECUTE') AS backend_exec`,
    );
    expect(r.rows[0]).toEqual({
      anon_exec: false,
      auth_exec: false,
      backend_exec: true,
    });
  });
});
