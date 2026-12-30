import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { it, expect } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import { getMinistryPackage, getStandardWorkspace, overrideStandardStatus, saveStandardRecord } from '../src/modules/tenant/sst/workspace-service.js';

const migrations = new URL('../../supabase/migrations/', import.meta.url);
const sqlFile = (suffix: string) => readFileSync(new URL(
  readdirSync(migrations).find(name => name.endsWith(suffix))!, migrations,
), 'utf8');
const tenant = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const actor = { tenantId:tenant, userId:tenant, requestId:'annual' };

it('aísla registros, ajustes, historial y cierres por empresa y año', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE app_backend; CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE SCHEMA app; CREATE SCHEMA core; CREATE SCHEMA sst; CREATE SCHEMA auth; CREATE SCHEMA hr;
      CREATE TABLE core.tenants(id uuid PRIMARY KEY);
      INSERT INTO core.tenants VALUES ('${tenant}'), ('${other}');
      CREATE TABLE auth.users(id uuid PRIMARY KEY);
      INSERT INTO auth.users VALUES ('${tenant}');
      CREATE TABLE hr.employees(id uuid PRIMARY KEY);
      CREATE TABLE core.memberships(tenant_id uuid, user_id uuid, full_name text, email text, created_at timestamptz, deleted_at timestamptz);
      CREATE TABLE sst.standard_workspace_definitions(standard_code text PRIMARY KEY);
      INSERT INTO sst.standard_workspace_definitions VALUES ('5.1.2');
      CREATE TABLE sst.cycles(tenant_id uuid, year int, status text, closed_at timestamptz);
      INSERT INTO sst.cycles VALUES ('${tenant}',2026,'active',null), ('${tenant}',2027,'draft',null);
      CREATE FUNCTION app.current_tenant_id() RETURNS uuid LANGUAGE sql AS $$SELECT current_setting('test.company')::uuid$$;
      CREATE FUNCTION app.has_permission(text) RETURNS boolean LANGUAGE sql AS $$SELECT true$$;
      CREATE FUNCTION app.tenant_write_allowed(uuid) RETURNS boolean LANGUAGE sql AS $$SELECT true$$;
      CREATE FUNCTION app.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN NEW.updated_at=now(); RETURN NEW; END$$;
      CREATE FUNCTION app.audit_row_change() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;
      GRANT USAGE ON SCHEMA sst,core,app TO app_backend;
      GRANT SELECT,UPDATE ON sst.cycles TO app_backend;
      GRANT SELECT ON core.memberships TO app_backend;
    `);
    const original = sqlFile('_sst_standard_workspaces.sql');
    await db.exec(original.slice(original.indexOf('CREATE TABLE IF NOT EXISTS sst.standard_records ('),original.indexOf('CREATE INDEX IF NOT EXISTS idx_standard_record_history_record')));
    await db.exec(sqlFile('_sst_annual_standard_records.sql'));
    await db.exec(`
      INSERT INTO sst.standard_records(tenant_id,standard_code,status,payload)
      VALUES ('${tenant}','5.1.2','complete','{"legacy":true}');
      GRANT SELECT ON sst.standard_records,sst.standard_record_history TO app_backend;
      SET test.company='${tenant}'; SET ROLE app_backend;`);
    const {pool} = createFakePool(async (sql, params) => {
      if (sql.includes('FROM sst.standard_workspace_definitions')) return ok([{code:'5.1.2',required_fields:[]}]);
      if (/sst\.(standard_record|cycles)/.test(sql)) {
        return ok((await db.query(sql,params)).rows as Record<string,unknown>[]);
      }
      return ok();
    });
    const read = (year:number) => getStandardWorkspace(pool,actor,'5.1.2',year);
    const save = (year:number) => saveStandardRecord(pool,actor,'5.1.2',{
      payload:{matrix_rows:[{cells:{year}}]}, status:'complete', summary:String(year),
    },year);
    expect(await read(2026)).toMatchObject({record:null,unassigned_record:{payload:{legacy:true}}});
    expect((await getMinistryPackage(pool,actor,'5.1.2',2026)).unassigned_record).toBeNull();
    const first = await save(2026);
    expect((await read(2027)).record).toBeNull();
    await save(2027);
    await overrideStandardStatus(pool,actor,'5.1.2',{year:2027,status:'partial',reason:'Falta verificación documental'});
    const older = await read(2026);
    expect(older.record).toEqual(first.record);
    expect(older.history).toHaveLength(1);
    expect((await read(2027)).history).toHaveLength(2);
    expect((await read(2027)).effective_status).toBe('partial');
    await db.exec(`SET test.company='${other}'`);
    expect((await db.query('SELECT * FROM sst.standard_records_annual')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM sst.standard_record_history_annual')).rows).toHaveLength(0);
    await db.exec(`SET test.company='${tenant}'; RESET ROLE; UPDATE sst.cycles SET status='closed', closed_at=now() WHERE year=2026; SET ROLE app_backend`);
    await expect(save(2026)).rejects.toThrow(/cerrada/);
    await expect(db.exec("UPDATE sst.standard_records_annual SET summary='x' WHERE year=2026")).rejects.toThrow(/vigencia/);
    await expect(db.exec('UPDATE sst.standard_records_annual SET year=2028 WHERE year=2027')).rejects.toThrow(/trasladar/);
    await save(2027);
    expect((await read(2026)).record).toEqual(first.record);
  } finally {
    await db.close();
  }
},30000);
