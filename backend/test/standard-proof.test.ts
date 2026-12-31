import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { resolveVerifiedStandard } from '../src/modules/tenant/sst/ecosystem-service.js';
import { requiredGroups, standardProofSql } from '../src/modules/tenant/sst/standard-proof.js';

const declared = {declaredStatus:'compliant', weight:2, validCount:1, expiringCount:0};
it.each(['1.1.1','1.1.2','1.1.4','1.1.5','1.1.6','1.1.8','1.1.7','1.2.1','1.2.2','1.2.3','2.1.1','3.1.5'])('un PDF no sustituye la validación de %s', code => {
  for (const autoStatus of ['partial','non_compliant',undefined]) {
    expect(resolveVerifiedStandard({...declared,code,autoStatus})).toMatchObject({
      verifiedScore:0, verifiedStatus:'declared_only', hasValidEvidence:true,
    });
  }
  expect(resolveVerifiedStandard({...declared,code,autoStatus:'compliant'}).verifiedScore).toBe(2);
  expect(resolveVerifiedStandard({...declared,code,autoStatus:'compliant',evidenceRestricted:true}).verifiedScore).toBe(0);
});
it('conserva el criterio documental en otros estándares', () => {
  expect(resolveVerifiedStandard({...declared,code:'5.1.1'}).verifiedScore).toBe(2);
});
it('cuenta los tres destinatarios requeridos sin compensar ausencias con duplicados', () => {
  expect(requiredGroups(2,0,4)).toBe(2);
  expect(requiredGroups(1,1,1)).toBe(3);
});
it('cruza el soporte con el último registro de política y exige entidad y fecha según el estándar', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA sst;
      CREATE SCHEMA app;
      CREATE FUNCTION app.sst_evidence_object_present(int) RETURNS boolean LANGUAGE sql AS 'SELECT true';
      CREATE TABLE sst.standard_evidence(id int,tenant_id text,standard_code text,year int,
        signed_date date,entity_name text,created_at timestamptz,deleted_at timestamptz,file_path text DEFAULT 'demo.pdf',expires_at date);
      CREATE TABLE sst.management_records(id int,tenant_id text,record_type text,metadata jsonb,status text,deleted_at timestamptz,created_at timestamptz);
      CREATE TABLE sst.policy_publications(id int,tenant_id text,standard_code text,policy_date date,signed_by text,published_at timestamptz);
      INSERT INTO sst.standard_evidence(id,tenant_id,standard_code,year,signed_date,entity_name) VALUES
        (1,'demo','1.1.2',2020,NULL,NULL),(2,'demo','3.1.5',2020,'2020-02-01',' '),
        (3,'demo','2.1.1',2020,'2020-02-01',NULL),(4,'otra','1.1.2',2020,'2020-02-01',NULL);
      INSERT INTO sst.policy_publications VALUES
        (1,'otra','2.1.1','2020-02-01','A','2020-02-02'),
        (2,'demo','2.1.1','2020-02-01','A','2021-02-02');`);
    const read = async () => (await db.query(standardProofSql,['demo',2020])).rows[0];
    expect(await read()).toEqual({evidence_1_1_2:0,evidence_2_1_1:0,evidence_3_1_5:0});
    await db.exec(`UPDATE sst.standard_evidence SET signed_date='2020-02-01', entity_name='IPS Demo';
      INSERT INTO sst.policy_publications VALUES (3,'demo','2.1.1','2020-02-01','B','2020-02-02');`);
    expect(await read()).toEqual({evidence_1_1_2:1,evidence_2_1_1:1,evidence_3_1_5:1});
    await db.exec("INSERT INTO sst.policy_publications VALUES (4,'demo','2.1.1','2020-03-01','C','2020-03-02')");
    expect(await read()).toMatchObject({evidence_2_1_1:0});
    await db.exec("UPDATE sst.policy_publications SET signed_by=' ',policy_date='2020-02-01' WHERE id=4");
    expect(await read()).toMatchObject({evidence_2_1_1:0});
  } finally {
    await db.close();
  }
},30000);
