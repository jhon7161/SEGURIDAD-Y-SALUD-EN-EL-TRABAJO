import console from 'node:console';
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const sql = readFileSync(
  'supabase/migrations/20261224214719_sst_integridad_controles_anuales.sql',
  'utf8',
);
const db = new PGlite();
try {
  await db.exec(`
    CREATE SCHEMA sst;
    CREATE ROLE app_backend;
    CREATE TABLE sst.hazard_catalog (id int PRIMARY KEY, owner_tenant_id int);
    CREATE TABLE sst.risk_assessments (id int PRIMARY KEY, tenant_id int NOT NULL,
      hazard_id int NOT NULL REFERENCES sst.hazard_catalog, evaluation_date date, deleted_at timestamptz);
    CREATE TABLE sst.risk_controls (id int PRIMARY KEY, tenant_id int NOT NULL,
      risk_assessment_id int NOT NULL REFERENCES sst.risk_assessments ON DELETE CASCADE);
    CREATE TABLE sst.epp_deliveries (id int PRIMARY KEY, tenant_id int, delivered_at timestamptz);
    CREATE FUNCTION sst.resolve_risk_level() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;
    INSERT INTO sst.hazard_catalog VALUES (1,NULL),(2,10),(3,20);
    INSERT INTO sst.risk_assessments(id,tenant_id,hazard_id) VALUES (1,10,2),(2,20,3);
    INSERT INTO sst.risk_controls VALUES (1,10,1),(2,20,2);
    GRANT USAGE ON SCHEMA sst TO app_backend;
    GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA sst TO app_backend;
  `);
  await db.exec('BEGIN;\n' + sql + '\nCOMMIT;');
  await db.exec('SET ROLE app_backend');
  const reject = (stmt) => assert.rejects(db.exec(stmt), { code: '23503' });
  await db.exec(
    'INSERT INTO sst.risk_assessments(id,tenant_id,hazard_id) VALUES(3,10,1),(4,20,1),(5,10,2)',
  );
  await reject(
    'INSERT INTO sst.risk_assessments(id,tenant_id,hazard_id) VALUES(6,20,2)',
  );
  await reject('UPDATE sst.risk_assessments SET hazard_id=3 WHERE id=3');
  await reject('UPDATE sst.risk_assessments SET tenant_id=20 WHERE id=5');
  await reject('INSERT INTO sst.risk_controls VALUES(3,20,1)');
  await reject('UPDATE sst.risk_controls SET risk_assessment_id=2 WHERE id=1');
  await reject('UPDATE sst.risk_controls SET tenant_id=20 WHERE id=1');
  await db.exec('INSERT INTO sst.risk_controls VALUES(3,10,3)');
  await db.exec('DELETE FROM sst.risk_assessments WHERE id=3');
  assert.deepEqual(
    (await db.query('SELECT id FROM sst.risk_controls ORDER BY id')).rows,
    [{ id: 1 }, { id: 2 }],
  );
  console.log(
    'PASS empresas simuladas, peligros compartidos y locales, asignación y actualización de controles, integridad al eliminar',
  );
} finally {
  await db.close();
}
