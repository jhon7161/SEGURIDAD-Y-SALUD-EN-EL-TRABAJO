-- Run only in a disposable empty PostgreSQL database.
BEGIN;
CREATE SCHEMA hr;
CREATE SCHEMA sst;
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE TABLE hr.employees (id int, tenant_id int, hire_date date);
CREATE TABLE sst.occupational_exams (
  id int PRIMARY KEY, tenant_id int, employee_id int, exam_type text DEFAULT 'egreso',
  status text DEFAULT 'scheduled', scheduled_date date, performed_date date,
  created_at timestamptz DEFAULT '2026-05-01', deleted_at timestamptz
);
INSERT INTO hr.employees VALUES (1,1,'2026-01-01'),(1,2,'2026-01-01');
INSERT INTO sst.occupational_exams(id,tenant_id,employee_id) VALUES(1,1,1);
\ir ../../supabase/migrations/20261229172143_sst_unique_exit_exam_per_hire.sql
DO $$
BEGIN
  BEGIN
    INSERT INTO sst.occupational_exams(id,tenant_id,employee_id) VALUES(2,1,1);
    RAISE EXCEPTION 'legacy duplicate accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  UPDATE sst.occupational_exams SET status='cancelled' WHERE id=1;
  INSERT INTO sst.occupational_exams(id,tenant_id,employee_id) VALUES(2,1,1),(3,2,1);
  BEGIN
    INSERT INTO sst.occupational_exams(id,tenant_id,employee_id) VALUES(4,1,1);
    RAISE EXCEPTION 'duplicate accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  UPDATE sst.occupational_exams SET status='finished' WHERE id=2;
  UPDATE hr.employees SET hire_date='2026-08-01' WHERE tenant_id=1;
  INSERT INTO sst.occupational_exams(id,tenant_id,employee_id,scheduled_date) VALUES(5,1,1,'2026-12-01');
  UPDATE sst.occupational_exams SET deleted_at=now() WHERE id=5;
  INSERT INTO sst.occupational_exams(id,tenant_id,employee_id,scheduled_date) VALUES(6,1,1,'2026-12-01');
  BEGIN
    UPDATE sst.occupational_exams SET deleted_at=NULL WHERE id=5;
    RAISE EXCEPTION 'restore accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  INSERT INTO sst.occupational_exams(id,tenant_id,employee_id,exam_type) VALUES(7,1,1,'ingreso');
END $$;
ROLLBACK;
