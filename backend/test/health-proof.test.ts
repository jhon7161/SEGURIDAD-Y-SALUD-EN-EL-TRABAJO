import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import {
  healthProofSql,
  activityResult,
} from '../src/modules/tenant/sst/health-proof.js';

it('solo acredita el último examen y la restricción vinculada al corte', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema hr; create schema sst;
 create table sst.occupational_exams(id serial,tenant_id text default 'demo',employee_id int default 1,
 exam_type text default 'periodico',concept text default 'apto',document_path text default 'doc',
 next_exam_date date default '2022-01-01',performed_date date,created_at timestamp default now(),deleted_at timestamp,status text default 'finished');
 create table sst.occupational_recommendations(id int,employee_id int,start_date date,end_date date,
 kind text default 'restriction',tenant_id text default 'demo',status text default 'active', deleted_at timestamp);
 create table hr.job_relocations(employee_id int,tenant_id text,effective_date date,restriction_snapshot jsonb,
 status text default 'applied',deleted_at timestamp);
 insert into sst.occupational_exams(performed_date,concept,tenant_id) values
 ('2020-01-01','apto','demo'),('2020-05-01','no_apto','demo'),('2021-01-01','apto','demo'),('2020-06-01','apto','otra');
 insert into sst.occupational_recommendations(id,employee_id,start_date,end_date) values
 (1,1,'2020-02-01',null),(2,1,null,null),(3,1,'2021-01-01',null),(4,1,null,'2020-12-30');
 insert into hr.job_relocations(employee_id,tenant_id,effective_date,restriction_snapshot) values
 (1,'demo','2020-03-01','[{"id":1}]'),(1,'otra','2020-03-01','[{"id":2}]'),
 (2,'demo','2020-03-01','[{"id":2}]'),(1,'demo','2021-03-01','[{"id":2}]');`);
    const query = async () =>
      (
        await db.query(
          `WITH active AS (SELECT 1 AS id) SELECT health.* FROM (${healthProofSql}) health`,
          ['demo', 2020],
        )
      ).rows[0];
    expect(await query()).toEqual({
      emo_covered: 0,
      restriction_total: 2,
      restriction_covered: 1,
    });
    await db.exec(
      "update sst.occupational_exams set concept='apto_con_restricciones' where id=2",
    );
    expect(await query()).toMatchObject({ emo_covered: 1 });
    for (const change of [
      "exam_type='egreso'",
      "exam_type='periodico',document_path=' '",
      "document_path='doc',next_exam_date=null",
      "next_exam_date='2020-12-30'",
    ]) {
      await db.exec(
        'update sst.occupational_exams set ' + change + ' where id=2',
      );
      expect(await query()).toMatchObject({ emo_covered: 0 });
    }
  } finally {
    await db.close();
  }
}, 30000);

it('valida ejecución, fecha, participantes y soporte del programa', () => {
  const cells = {
    activity: 'Jornada',
    target_population: 'Planta',
    responsible: 'SST',
    status: 'Ejecutada',
    activity_date: '2020-02-29',
    participants: 2,
    evidence: 'Acta',
  };
  const status = (patch: object, supported = true) =>
    activityResult(
      {
        standard_code: '3.1.2',
        status: 'complete',
        supported,
        activities: [{ cells: { ...cells, ...patch } }],
        population: '',
        diagnosis_year: '',
        findings: false,
      },
      2020,
      '2020-03-01',
    ).status;
  expect(status({})).toBe('compliant');
  expect(status({}, false)).toBe('partial');
  expect(status({ status: 'Programada' })).toBe('non_compliant');
  for (const patch of [
    { participants: 0 },
    { activity_date: '2020-02-30' },
    { activity_date: '2020-04-01' },
    { activity_date: '2019-01-01' },
    { responsible: ' ' },
  ])
    expect(status(patch)).toBe('partial');
});
