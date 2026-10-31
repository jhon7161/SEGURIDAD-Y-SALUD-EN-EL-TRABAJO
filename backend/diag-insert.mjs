import { Client } from 'pg';
import { loadDbUrls, newClient } from './test/integration/helpers.ts';

const urls = loadDbUrls();
const superuser = newClient(urls.superuser);
const backend = newClient(urls.backend);
await superuser.connect();
await backend.connect();

const runId = `diag${Date.now()}`;
const tenantId = crypto.randomUUID();
const userId = crypto.randomUUID();
const siteId = crypto.randomUUID();
const employeeId = crypto.randomUUID();
const membershipId = crypto.randomUUID();

await superuser.query('SET search_path = public, extensions');
await superuser.query(
  `INSERT INTO auth.users (id, email, encrypted_password) VALUES ($1, $2, '')`,
  [userId, `${runId}@example.com`],
);
await superuser.query(
  `INSERT INTO core.tenants (id, slug, legal_name, display_name, tax_id, status, risk_level)
   VALUES ($1, $2, 'Diag', 'Diag', '900', 'active', 'I')`,
  [tenantId, runId],
);
await superuser.query(
  `INSERT INTO billing.subscriptions (tenant_id, plan_code, contracted_users, status)
   VALUES ($1, 'basic', 2, 'active')`,
  [tenantId],
);
await superuser.query(
  `INSERT INTO core.sites (id, tenant_id, code, name, is_main) VALUES ($1, $2, 'P', 'S', true)`,
  [siteId, tenantId],
);
await superuser.query(
  `INSERT INTO core.memberships (id, tenant_id, user_id, email, full_name, status)
   VALUES ($1, $2, $3, $4, 'U', 'active')`,
  [membershipId, tenantId, userId, `${runId}@example.com`],
);
await superuser.query(
  `INSERT INTO hr.employees (id, tenant_id, site_id, document_type, document_number, first_name, last_name)
   VALUES ($1, $2, $3, 'CC', '1000', 'E', 'E')`,
  [employeeId, tenantId, siteId],
);

await superuser.query('BEGIN');
await superuser.query('SELECT app.set_platform_context($1, $2)', [
  'f0fe6c4d-c1eb-40cc-b225-d8689139e725',
  'diag',
]);
const role = await superuser.query(
  `INSERT INTO core.roles (tenant_id, code, name, scope, is_system)
   VALUES ($1, 'solo_cargar', 'Solo Cargar', 'tenant', false) RETURNING id`,
  [tenantId],
);
await superuser.query(
  `INSERT INTO core.role_permissions (role_id, permission_code)
   VALUES ($1, 'document.create'), ($1, 'employee.read')`,
  [role.rows[0].id],
);
await superuser.query(
  `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
   VALUES ($1, $2, $3, NULL)`,
  [tenantId, membershipId, role.rows[0].id],
);
await superuser.query('COMMIT');

await backend.query('BEGIN');
await backend.query('SELECT app.set_tenant_context($1, $2, $3)', [tenantId, userId, 'diag']);

// Evaluar la política pieza por pieza EXACTAMENTE como la evalúa PostgreSQL,
// incluyendo la correlación con la fila nueva vía CTE que imita employee_documents.
const probe = await backend.query(
  `WITH new_row AS (
     SELECT $1::uuid AS tenant_id, $2::uuid AS employee_id, $3::uuid AS site_id
   )
   SELECT
     (SELECT tenant_id = app.current_tenant_id() FROM new_row) AS c1_tenant,
     app.has_permission('document.create') AS c2_perm,
     (SELECT app.tenant_write_allowed(tenant_id) FROM new_row) AS c3_write,
     EXISTS (
       SELECT 1 FROM hr.employees e, new_row
       WHERE e.tenant_id = new_row.tenant_id
         AND e.id = new_row.employee_id
         AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
     ) AS c4_employee`,
  [tenantId, employeeId, siteId],
);
console.log('PROBE:', JSON.stringify(probe.rows[0], null, 2));
await backend.query('ROLLBACK');

await superuser.query('DELETE FROM auth.users WHERE id = $1', [userId]);
await superuser.query('DELETE FROM core.tenants WHERE id = $1', [tenantId]);
await superuser.end();
await backend.end();
