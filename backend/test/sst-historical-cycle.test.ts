import { syncManagementRecordToPlan } from '../src/modules/tenant/sst/plan-sync.js';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { getStandardWorkspace } from '../src/modules/tenant/sst/workspace-service.js';
import {
  getEcosystemCoverage, getEcosystemOverview, getEcosystemStandard,
} from '../src/modules/tenant/sst/ecosystem-service.js';
import { createFakePool, ok } from './helpers/fake-db.js';

const actor = { tenantId:'demo', userId:'admin', requestId:'test' };

describe('histórico anual SG-SST', () => {
  it('respeta el resumen y las brechas archivadas sin sustituir el desglose con el catálogo actual', async () => {
    const closure = {
      summary: { verifiedPct: 62 }, gaps:[{code:'1.1.5', title:'Faltante archivado'}], carryover:1,
    };
    const { pool, queries } = createFakePool(sql =>
      sql.includes('FROM sst.cycles') ? ok([{
        id:'cycle', year:2026, status:'closed', closed_at:'2026-12-30T23:00:00Z', design:{},
        standard_set:'large_60', worker_count:90, risk_level:'V', closure,
      }]) : ok());
    const result = await getEcosystemOverview(pool, actor, 2026);
    expect(result.summary).toEqual(closure.summary);
    expect(result.phases).toEqual([]);
    expect(result.closureInfo).toMatchObject({missingStandards:true, missingActions:true, gaps:closure.gaps});
    expect(result.alerts).toContainEqual(expect.objectContaining({ id:'historical-criteria' }));
    await expect(getEcosystemCoverage(pool, actor, 2026)).rejects.toThrow(/no conserva una matriz/);
    await expect(getEcosystemStandard(pool, actor, '1.1.5', 2026)).rejects.toThrow(/no conserva el detalle/);
    expect(queries.some(q => /FROM sst\.(standards_catalog|standard_evidence|management_records)\b/.test(q.sql))).toBe(false);
  });

  it('aísla la ficha de 2026 tras editar 2027, sin mezclar evidencias ni otra empresa', async () => {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE SCHEMA sst;
        CREATE SCHEMA core;
        CREATE TABLE core.memberships(user_id text, tenant_id text, full_name text, email text, deleted_at timestamptz, created_at timestamptz);
        CREATE TABLE sst.cycles(tenant_id text, year int, status text, closed_at timestamptz);
        INSERT INTO sst.cycles VALUES ('demo',2026,'closed','2026-12-29 19:00:00+00');
        CREATE TABLE sst.standard_records(id text,tenant_id text,standard_code text,status text,payload jsonb,summary text,
          responsible_user_id text,responsible_employee_id text,due_date date,completed_at timestamptz,manual_override boolean,
          override_status text,override_reason text,override_by text,override_at timestamptz,created_at timestamptz,updated_at timestamptz,deleted_at timestamptz);
        INSERT INTO sst.standard_records(id,tenant_id,standard_code,status,payload,updated_at)
          VALUES ('r','demo','1.1.1','complete','{"year":2026}','2026-12-28');
        CREATE TABLE sst.standard_record_history(id text,record_id text,tenant_id text,standard_code text,status text,
          payload jsonb,summary text,changed_by text,created_at timestamptz);
        INSERT INTO sst.standard_record_history VALUES
          ('1','r','demo','1.1.1','complete','{"year":2026}',null,null,'2026-12-28'),
          ('2','s','other','1.1.1','complete','{}',null,null,'2026-12-29');
        CREATE TABLE sst.standard_evidence(id text,tenant_id text,standard_code text,title text,entity_name text,file_path text,file_name text,
          signed_date date,expires_at date,year int,retention_until date,related_standard_codes text[],source_type text,
          source_id text,notes text,created_at timestamptz,updated_at timestamptz,deleted_at timestamptz);
        INSERT INTO sst.standard_evidence(id,tenant_id,standard_code,year,created_at,updated_at,expires_at) VALUES
          ('yes','demo','1.1.1',2026,'2026-11-01','2026-11-01','2027-01-03'),
          ('no','demo','1.1.1',2026,'2027-01-05','2027-01-05',null),
          ('no','demo','1.1.1',2027,'2026-12-10','2026-12-10',null);`);
      const {pool} = createFakePool(async (sql,params) => {
        if (/FROM sst\.(cycles|standard_records|standard_record_history|standard_evidence)\b/.test(sql)) {
          return ok((await db.query(sql,params)).rows as Record<string,unknown>[]);
        }
        if (sql.includes('FROM sst.standard_workspace_definitions')) return ok([{code:'1.1.1',auto_rule:'responsible'}]);
        return ok();
      });
      const read = () => getStandardWorkspace(pool,actor,'1.1.1',2026);
      const before = await read();
      expect(before.historical_source).toBe('record');
      await db.exec(`
        UPDATE sst.standard_records SET payload='{"year":2027}',updated_at='2027-01-05';
        INSERT INTO sst.standard_record_history VALUES ('3','r','demo','1.1.1','draft','{"year":2027}',null,null,'2027-01-05');`);
      const after = await read();
      expect(after.record?.payload).toEqual({year:2026});
      expect(after.record?.payload).toEqual(before.record?.payload);
      expect(after.history).toHaveLength(1);
      expect(after.evidence).toMatchObject([{id:'yes',validity:'expiring'}]);
      expect(after).toMatchObject({ can_edit:false, auto_evidence:null, historical_source:'history' });
      await db.exec("DELETE FROM sst.standard_record_history WHERE id='1'");
      expect(await read()).toMatchObject({record:null, historical_source:'unavailable'});
    } finally {
      await db.close();
    }
  }, 30000);

  it('solo sincroniza AT/EL y reevaluaciones con planes activos o en borrador', async () => {
    const db = new PGlite();
    const id = '00000000-0000-4000-8000-000000000001';
    try {
      await db.exec(`
        CREATE SCHEMA sst;
        CREATE TABLE sst.cycles (tenant_id text, year int, status text, design jsonb);
        INSERT INTO sst.cycles (tenant_id,year,status) VALUES
          ('demo',2024,'closed'), ('demo',2025,'closing'), ('demo',2026,'active'),
          ('demo',2027,'draft'), ('otra',2028,'active');`);
      await db.query('UPDATE sst.cycles SET design=$1::jsonb', [JSON.stringify({
        plan: [{ id: 'item', source: 'atel', source_ref: id, status: 'planned' }],
      })]);
      let metadata: Record<string, unknown> = {};
      const writes: number[] = [];
      const { pool } = createFakePool(async (sql, params) => {
        if (sql.includes('FROM sst.management_records')) {
          return ok([{ id, record_type: 'atel', status: 'cancelled', metadata }]);
        }
        if (sql.includes('FROM sst.cycles')) {
          return ok((await db.query(sql, params)).rows as Record<string, unknown>[]);
        }
        if (sql.includes('UPDATE sst.cycles')) writes.push(Number(params?.[1]));
        return ok();
      });
      const client = await pool.connect();
      await syncManagementRecordToPlan(client, 'demo', id);
      expect(writes).toEqual([2026, 2027]);
      writes.length = 0;
      for (const cycle_year of [2024, 2025, 2026, 2027, 2028]) {
        metadata = { source: 'execution_review', cycle_year, plan_kind: 'plan', item_id: 'item' };
        await syncManagementRecordToPlan(client, 'demo', id);
      }
      expect(writes).toEqual([2026, 2027]);
      client.release();
    } finally {
      await db.close();
    }
  }, 30000);
});
