import { linkRisksSql } from '../src/modules/tenant/profesiograms/risk-links.js';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { exposureCandidatesSql } from '../src/modules/tenant/sst/exposure-candidates.js';

it('cruza todos los ámbitos definidos y separa valoración, clase del cargo y clase de sede', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
 create schema hr;create schema core;create schema sst;
 create table sst.profesiograms(id int,tenant_id int,position_id int,status text,effective_from date,effective_to date,deleted_at timestamp);
 create table sst.profesiogram_exams(profesiogram_id int,tenant_id int,exam_type text,is_required boolean,frequency_months int);
 insert into sst.profesiograms values(1,1,100,'vigente','2020-01-01',null,null),(2,2,100,'vigente','2020-01-01',null,null);
 insert into sst.profesiogram_exams values(1,1,'periodica',true,9),(2,2,'periodica',true,3),(1,1,'ingreso',true,4);
 create table hr.employees(id int,tenant_id int,site_id int,area_id int,position_id int, employment_status text default 'active',first_name text,last_name text,document_number text,deleted_at timestamp);
 create table core.positions(id int,tenant_id int,risk_level text,name text,deleted_at timestamp);
 create table core.areas(id int,tenant_id int,name text,deleted_at timestamp);
 create table core.sites(id int,tenant_id int,risk_level text,deleted_at timestamp);
 create table sst.critical_activity_catalog(code text,name text,is_active boolean);
 create table sst.hazard_catalog(id int,name text,factor text);
 create table sst.risk_assessments(id int,site_id int,area_id int,position_id int,tenant_id int default 1,
 status text default 'activo',evaluation_date date default '2020-01-01',deleted_at timestamp,task text default 'Tarea',
 hazard_id int default 1,risk_level text default 'importante',risk_score int default 12);
 insert into hr.employees(id,tenant_id,site_id,area_id,position_id) values
 (1,1,1,10,100),(2,1,1,10,200),(3,1,1,20,100),(4,1,2,10,100),(5,2,1,10,100),(6,1,1,10,100);
 update hr.employees set employment_status='inactive' where id=6;
 insert into core.positions values(100,1,'V','Operario',null);
 insert into core.sites values(1,1,'IV',null);
 insert into sst.critical_activity_catalog values('NOISE','Ruido',true);
 insert into sst.hazard_catalog values(1,'Ruido','fisico');
 insert into sst.risk_assessments(id,site_id,area_id,position_id) values(1,1,10,100);
 insert into sst.risk_assessments(id,area_id,status,evaluation_date,tenant_id) values
 (2,10,'cerrado','2020-01-01',1),(3,10,'borrador','2020-01-01',1),
 (4,10,'activo','2999-01-01',1),(5,10,'activo','2020-01-01',2);
 `);
    const run = async () =>
      (
        await db.query<{ employee_id: number; arl_class: string }>(
          exposureCandidatesSql,
          [1],
        )
      ).rows;
    expect(await run()).toEqual([
      expect.objectContaining({
        employee_id: 1,
        arl_class: 'V',
        risk_level: 'importante',
        periodic_months: 9,
        assessment_id: 1,
      }),
    ]);
    await db.exec("update sst.profesiograms set effective_to='2020-12-31' where id=1");
    expect((await run())[0]).toMatchObject({ periodic_months: null });
    await db.exec(
      "update sst.risk_assessments set position_id=null,status='revisado' where id=1",
    );
    expect((await run()).map((r) => [r.employee_id, r.arl_class])).toEqual([
      [1, 'V'],
      [2, 'IV'],
    ]);
    await db.exec(
      'update sst.risk_assessments set position_id=100,area_id=null,site_id=null where id=1',
    );
    expect((await run()).map((r) => r.employee_id)).toEqual([1, 3, 4]);
    await db.exec(
      'insert into sst.risk_assessments(id,position_id,risk_score) values(7,100,20)',
    );
    expect(await run()).toHaveLength(3);
    expect((await run())[0]).toMatchObject({ assessment_id: 7 });
  } finally {
    await db.close();
  }
}, 30000);

it('no vincula parcialmente valoraciones de otro cargo, empresa o estado', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema sst;
 create table sst.risk_assessments(id uuid,position_id int,tenant_id int,status text,evaluation_date date default '2020-01-01',deleted_at timestamp);
 create table sst.profesiogram_risks(tenant_id int,profesiogram_id int,risk_assessment_id uuid);
 insert into sst.risk_assessments(id,position_id,tenant_id,status) values
 (md5('1')::uuid,10,1,'activo'),(md5('2')::uuid,null,1,'revisado'),
 (md5('3')::uuid,20,1,'activo'),(md5('4')::uuid,10,2,'activo'),(md5('5')::uuid,10,1,'cerrado');`);
    const ids = (
      await db.query<{ id: string }>(
        'select md5(i::text)::uuid as id from generate_series(1,5) i order by i',
      )
    ).rows.map((row) => row.id);
    for (const id of ids.slice(2))
      await db.query(linkRisksSql, [1, 1, [ids[0], id], 10]);
    expect(
      (await db.query('select * from sst.profesiogram_risks')).rows,
    ).toHaveLength(0);
    await db.query(linkRisksSql, [1, 1, ids.slice(0, 2), 10]);
    expect(
      (await db.query('select * from sst.profesiogram_risks')).rows,
    ).toHaveLength(2);
  } finally {
    await db.close();
  }
}, 30000);
