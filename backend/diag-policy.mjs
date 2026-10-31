import { Client } from 'pg';
import { loadDbUrls, newClient } from './test/integration/helpers.ts';

const urls = loadDbUrls();
const superuser = newClient(urls.superuser);
await superuser.connect();

const r = await superuser.query(
  `SELECT polname, polcmd, pg_get_expr(polwithcheck, polrelid) AS with_check
   FROM pg_policy
   WHERE polrelid = 'hr.employee_documents'::regclass
   ORDER BY polname`,
);
for (const row of r.rows) {
  console.log(`\n=== ${row.polname} (${row.polcmd}) ===`);
  console.log(row.with_check);
}
await superuser.end();
