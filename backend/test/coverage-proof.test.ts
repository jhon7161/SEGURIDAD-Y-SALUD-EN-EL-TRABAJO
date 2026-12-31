import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { affiliationsSql, committeesSql, highRiskSql } from '../src/modules/tenant/sst/coverage-proof.js';
import { budgetSupportSql } from '../src/modules/tenant/sst/resource-budget.js';
import { loadAutoEvidence } from '../src/modules/tenant/sst/auto-evidence.js';
import { createFakePool, ok } from './helpers/fake-db.js';

it('no concede cobertura por ausencia de contratos', async () => {
  const fake = createFakePool(sql => sql.includes('AS arl_covered')
    ? ok([{emp_total:0,arl_covered:0}]) : ok());
  const client = await fake.pool.connect();
  const result = await loadAutoEvidence(client,'demo',2020);
  expect(result.get('arl_affiliation')?.status).toBe('non_compliant');
  client.release();
});

it('evalúa empresa, fechas, cobertura individual y soportes al corte anual', async () => {
  const db = new PGlite();
  try {
    const read = async (sql:string) => (await db.query(sql,['demo',2020])).rows[0];
    await db.exec(`
      CREATE SCHEMA sst;
      CREATE SCHEMA app;
      CREATE FUNCTION app.sst_evidence_object_present(int) RETURNS boolean LANGUAGE sql AS 'SELECT true';
      CREATE SCHEMA hr;
      CREATE TABLE sst.committees(id int,tenant_id text,type text,status text DEFAULT 'conformed',
        deleted_at date,period_start date DEFAULT '2020-01-01',period_end date);
      CREATE TABLE sst.committee_acts(committee_id int,tenant_id text,act_type text,act_date date);
      INSERT INTO sst.committees(id,tenant_id,type,period_end) VALUES
        (1,'demo','copasst','2020-12-31'),(2,'demo','copasst','2022-12-31'),
        (3,'demo','convivencia','2020-06-01'),(4,'demo','convivencia','2021-01-01');
      INSERT INTO sst.committee_acts VALUES (1,'demo','conformacion','2020-01-01'),
        (2,'otra','conformacion','2020-01-01'),(3,'demo','conformacion','2020-01-01'),
        (4,'demo','conformacion','2021-01-01');
      CREATE TABLE sst.high_risk_workers(id int,employee_id int,tenant_id text,pension_scheme text,
        critical_activity_code text,start_date date,end_date date,status text DEFAULT 'active',deleted_at date);
      INSERT INTO sst.high_risk_workers VALUES
        (1,1,'demo','Régimen general','IONIZING_RADIATION','2020-01-01','2021-02-01'),
        (2,2,'demo',NULL,'X','2020-01-01',NULL),(3,3,'demo',NULL,'X','2021-01-01',NULL);
      CREATE TABLE sst.special_measurements(worker_id int,tenant_id text,measurement_date date,next_date date,deleted_at date);
      INSERT INTO sst.special_measurements VALUES (1,'demo','2020-03-01','2020-12-31'),
        (2,'demo','2020-03-01','2020-11-01'),(2,'otra','2020-12-01',NULL),(2,'demo','2021-01-01',NULL);
      CREATE TABLE sst.dosimetry_records(employee_id int,tenant_id text,year int,deleted_at date);
      INSERT INTO sst.dosimetry_records VALUES (1,'demo',2019);
      CREATE TABLE hr.social_security_affiliations(employee_id int,tenant_id text,entity_type text,
        start_date date,end_date date,status text DEFAULT 'active',deleted_at date);
      INSERT INTO hr.social_security_affiliations VALUES
        (1,'demo','eps','2019-01-01',NULL),(1,'demo','arl','2019-01-01',NULL),
        (1,'demo','arl','2019-01-01',NULL),(1,'demo','pension','2019-01-01','2020-01-01'),
        (1,'otra','pension','2019-01-01',NULL),(1,'demo','pension','2021-01-01',NULL);
      CREATE TABLE sst.standard_evidence(id int,tenant_id text,standard_code text,year int,signed_date date,
        file_path text,expires_at date,deleted_at date,created_at timestamptz);
      CREATE TABLE sst.management_records(id int,tenant_id text,record_type text,metadata jsonb,status text,deleted_at date,created_at timestamptz);
      INSERT INTO sst.standard_evidence VALUES (1,'demo','1.1.3',2020,'2020-01-01','demo.pdf');
    `);
    expect(await read(committeesSql)).toMatchObject({copasst_conformed:1,copasst_period_end:'2020-12-31',convivencia_conformed:0});
    expect(await read(highRiskSql)).toMatchObject({high_risk_active:2,high_risk_with_measurements:1,
      high_risk_with_pension:1,high_risk_with_dosimetry:0});
    const coverage = 'WITH active AS (SELECT 1 AS id) SELECT (' + affiliationsSql + ') AS n';
    expect(await read(coverage)).toEqual({n:0});
    await db.exec("INSERT INTO hr.social_security_affiliations VALUES (1,'demo','pension','2020-03-01',NULL)");
    expect(await read(coverage)).toEqual({n:1});
    const support = async (year:number) => (await db.query(budgetSupportSql,[1,'demo','2020-01-01',year])).rows;
    expect(await support(2021)).toHaveLength(0);
    expect(await support(2020)).toHaveLength(1);
    await db.exec(`INSERT INTO sst.management_records VALUES
      (1,'demo','archivo','{"source":"document_review","evidence_id":"1"}','in_progress')`);
    expect(await support(2020)).toHaveLength(0);
  } finally {
    await db.close();
  }
},30000);
