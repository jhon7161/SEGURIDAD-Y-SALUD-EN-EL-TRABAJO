import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { trainingProofSql, trainingResults, type TrainingProof } from '../src/modules/tenant/sst/training-proof.js';

const cells = {activity:'Taller',status:'Ejecutada',scheduled_date:'2020-02-12',
  responsible:'SST',audience:'Planta',evidence:'Acta'};
const stats = {committee_sessions:1,certified:1,assigned:1,qualified:1,program_file:true,program_rows:[{cells}]};
function status(code:string, row:TrainingProof=stats, employees=1) {
  return trainingResults(row,employees,2020,'2020-06-01').get('management_record:'+code)?.status;
}
it.each(['1.1.7','1.2.1','1.2.2','1.2.3'])('reconoce la evidencia específica de %s', code => {
  expect(status(code)).toBe('compliant');
});
it.each([{status:'Programada'},{status:'Reprogramada'},{status:'Cancelada'},
  {scheduled_date:'2019-02-12'},{scheduled_date:'2020-12-01'},{scheduled_date:'2020-02-31'},
  {audience:''},{responsible:''},{evidence:' '}])('rechaza filas sin ejecución acreditable %j', change => {
  expect(status('1.2.1',{...stats,program_rows:[{cells:{...cells,...change}}]})).not.toBe('compliant');
});
it('no sustituye el soporte anual con texto ni acredita una cobertura parcial', () => {
  expect(status('1.2.1',{...stats,program_file:false})).toBe('partial');
  expect(status('1.2.2',stats,2)).toBe('partial');
  expect(status('1.2.2',{...stats,certified:0},0)).toBe('non_compliant');
  expect(status('1.2.3',{...stats,assigned:2})).toBe('partial');
});
it('cruza participantes, intentos y aprobaciones por empresa y vigencia', async () => {
  const db=new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA hr;
      CREATE SCHEMA sst;
      CREATE SCHEMA app;
      CREATE FUNCTION app.sst_evidence_object_present(int) RETURNS boolean LANGUAGE sql AS 'SELECT true';
      CREATE TABLE sst.responsibility_assignments(id int,employee_id int,tenant_id text,audience text,status text,deleted_at date);
      CREATE TABLE sst.sst_responsibles(id int,tenant_id text,course_file_path text,course_date date,course_expires_at date);
      CREATE TABLE sst.course_evidences(id int,employee_id int,tenant_id text,course_code text,status text,hours int,file_path text,issued_at date,expires_at date);
      CREATE TABLE sst.committees(id int,tenant_id text,type text,status text,period_start date,period_end date,deleted_at date);
      CREATE TABLE sst.committee_trainings(committee_id int,tenant_id text,training_date date,duration_hours int,participant_count int,evidence_path text,deleted_at date);
      CREATE TABLE hr.induction_attempts(id int,employee_id int,course_id int,tenant_id text,passed boolean,score int,completed_at timestamptz);
      CREATE TABLE hr.induction_certificates(employee_id int,course_id int,tenant_id text,attempt_id int,score int,issued_at date,expires_at date,certificate_number text);
      CREATE TABLE sst.standard_records_annual(tenant_id text,standard_code text,year int,payload jsonb,deleted_at date,updated_at timestamptz);
      CREATE TABLE sst.standard_evidence(id int,tenant_id text,standard_code text,year int,signed_date date,expires_at date,file_path text,deleted_at date,created_at timestamptz);
      CREATE TABLE sst.management_records(id int,tenant_id text,record_type text,metadata jsonb,status text,deleted_at date,created_at timestamptz);
      INSERT INTO sst.responsibility_assignments VALUES (1,1,'demo','sst_responsible','active');
      INSERT INTO sst.sst_responsibles VALUES (1,'demo','old.pdf','2019-01-01','2021-01-01');
      INSERT INTO sst.course_evidences VALUES (1,1,'demo','1.2.3','rejected',50,'new.pdf','2020-01-01','2021-01-01');
      INSERT INTO sst.committees VALUES (1,'demo','copasst','conformed','2019-01-01','2021-01-01');
      INSERT INTO sst.committee_trainings VALUES (1,'demo','2020-02-01',2,0,'acta'),(1,'otra','2020-02-01',2,5,'acta');
      INSERT INTO hr.induction_attempts VALUES (1,1,1,'demo',false,85,'2020-01-01');
      INSERT INTO hr.induction_certificates VALUES (1,1,'demo',1,85,'2020-01-01',NULL,'A'),(1,1,'demo',1,85,'2020-01-01',NULL,'B');
    `);
    const read=async () => (await db.query('WITH active AS (SELECT 1 AS id) SELECT training.* FROM ('+trainingProofSql+') training',['demo',2020])).rows[0];
    expect(await read()).toMatchObject({assigned:1,qualified:0,committee_sessions:0,certified:0});
    await db.exec("UPDATE hr.induction_attempts SET passed=true; UPDATE sst.course_evidences SET status='approved'; UPDATE sst.committee_trainings SET participant_count=4");
    expect(await read()).toMatchObject({assigned:1,qualified:1,committee_sessions:1,certified:1});
    await db.exec("UPDATE hr.induction_certificates SET expires_at='2020-06-01'; UPDATE sst.course_evidences SET hours=20");
    expect(await read()).toMatchObject({qualified:0,certified:0});
  } finally { await db.close(); }
},30000);
