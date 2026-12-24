import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const a = '00000000-0000-4000-8000-000000000001',
  b = '00000000-0000-4000-8000-000000000002';
await db.exec(`create role app_backend; create schema sst; create schema app; create schema core;
create table core.tenants(id uuid primary key);
insert into core.tenants values ('${a}'),('${b}');
create table sst.cycles(tenant_id uuid,year int,status text,primary key(tenant_id,year));
insert into sst.cycles values ('${a}',2026,'active'),('${b}',2026,'active'),('${a}',2027,'draft');
create table sst.hazard_catalog(id uuid primary key, code text unique,factor text,name text);
alter table sst.hazard_catalog enable row level security;
create policy shared on sst.hazard_catalog for select using(true);
create function app.current_tenant_id() returns uuid language sql as $$select current_setting('test.tenant')::uuid$$;
create function app.current_user_id() returns uuid language sql as $$select app.current_tenant_id()$$;
create function app.has_permission(text) returns boolean language sql as $$select $1='sst.read' or current_setting('test.write')='yes'$$;
create function app.tenant_write_allowed(uuid) returns boolean language sql as $$select true$$;
grant usage on schema sst,app,core to app_backend;
grant select,update,delete on sst.cycles to app_backend;
grant select on sst.hazard_catalog to app_backend;`);
await db.exec(
  readFileSync(
    'supabase/migrations/20261224000200_sst_revision_anual.sql',
    'utf8',
  ),
);
await db.exec(`set role app_backend; set test.tenant='${a}'; set test.write='yes';
insert into sst.hazard_catalog values ('${a}','LOCAL-${a}','seguridad','Maquinaria','${a}');`);
const insert = (tenant, rev) =>
  db.exec(
    `insert into sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id) values ('${tenant}',2026,'${a}',${rev},'legal','{"verified":true,"evidence":"acta","ends":""}',app.current_user_id())`,
  );
await insert(a, 1);
await insert(a, 2);
await assert.rejects(insert(a, 2));
await assert.rejects(insert(b, 1));
await db.exec(`set test.tenant='${b}';`);
for (const t of ['annual_reviews', 'hazard_catalog'])
  assert.equal((await db.query('select * from sst.' + t)).rows.length, 0);
await db.exec(`set test.write='no'`);
await assert.rejects(insert(b, 1));
await db.exec(
  `set test.tenant='${a}';set test.write='yes';update sst.cycles set status='closed' where year=2026 and tenant_id='${a}'`,
);
await assert.rejects(insert(a, 3));
await assert.rejects(
  db.exec("update sst.cycles set status='active' where status='closed'"),
);
await assert.rejects(db.exec("delete from sst.cycles where status='closed'"));
await assert.rejects(db.exec('delete from sst.annual_reviews'));
const sql = readFileSync(
  'backend/src/modules/tenant/sst/ecosystem-service.ts',
  'utf8',
).match(/INSERT INTO sst.annual_reviews[^`]+/)[0];
await db.query(sql, [a, 2026, a]);
const rows = (
  await db.query('select * from sst.annual_reviews where year=2027')
).rows;
assert.equal(rows.length, 1);
assert.equal(rows[0].payload.verified, false);
assert.equal(rows[0].payload.evidence, '');
console.log('PASS isolation, duplicate revision, read-only, closure, rollover');
await db.close();
