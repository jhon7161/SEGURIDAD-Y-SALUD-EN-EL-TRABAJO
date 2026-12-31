-- Datos ficticios del escenario de operación, sobre la empresa temporal de CI.
INSERT INTO sst.standard_records_annual(tenant_id, standard_code, year, status, payload, summary)
SELECT t.id, r.standard_code, 2026, r.status, r.payload, r.summary
FROM core.tenants t JOIN sst.standard_records r ON r.tenant_id=t.id
WHERE t.slug='demo-integral' AND r.standard_code='4.1.3';

INSERT INTO sst.responsibility_assignments(tenant_id, employee_id, audience, responsibility, signed_date)
SELECT t.id, e.id, 'other', 'Participar en la identificación de peligros del área.', '2026-01-02'
FROM core.tenants t JOIN hr.employees e ON e.tenant_id=t.id
WHERE t.slug='demo-integral' AND e.email='empleado@demo-integral.com';

WITH plan AS (
  INSERT INTO sst.emergency_plans(tenant_id,site_id,title,status,effective_date)
  SELECT t.id,e.site_id,'Plan anual de emergencias','active','2026-01-02'
  FROM core.tenants t JOIN hr.employees e ON t.id=e.tenant_id
  WHERE t.slug='demo-integral' AND e.email='empleado@demo-integral.com'
  RETURNING id,tenant_id,site_id
), brigade AS (
  INSERT INTO sst.emergency_brigades(tenant_id,site_id,plan_id,name,brigade_type,status,formed_at)
  SELECT tenant_id,site_id,id,'Brigada de evacuación','evacuacion','active','2026-01-03' FROM plan
  RETURNING id,tenant_id
)
INSERT INTO sst.emergency_brigade_members(tenant_id,brigade_id,employee_id,role,start_date)
SELECT b.tenant_id,b.id,e.id,'jefe_brigada','2026-01-03'
FROM brigade b JOIN hr.employees e ON e.tenant_id=b.tenant_id AND e.email='empleado@demo-integral.com';

INSERT INTO sst.management_records(tenant_id, record_type, standard_codes, title, start_date, metadata)
SELECT id,'procedimiento',ARRAY['4.2.3'],'Inspección de herramientas','2026-01-10',
       '{"pon_code":"PON-CI-01","document_type":"Procedimiento","year":2026}'
FROM core.tenants WHERE slug='demo-integral';

-- Siete trabajadores al mes. Asignar dos jornadas por trabajador y una
-- tercera a dos de ellos, para un total de 16 jornadas mensuales.
WITH workers AS (
  SELECT t.id AS tenant_id, e.id, e.site_id, row_number() OVER (ORDER BY e.document_number) AS n
  FROM hr.employees e JOIN core.tenants t ON t.id=e.tenant_id
  WHERE t.slug='demo-integral' AND e.employment_status='active' AND e.deleted_at IS NULL
  ORDER BY e.document_number LIMIT 7
), shifts AS (
  SELECT w.*, make_date(2026,m,d) AS day,
    CASE WHEN n=1 AND m=11 AND d=10 THEN 'eps' WHEN n=2 AND m=8 AND d=10 THEN 'arl' END AS origin
  FROM workers w CROSS JOIN generate_series(1,12) m CROSS JOIN generate_series(10,12) d
  WHERE d < 12 OR n<=2
), requests AS (
  INSERT INTO hr.employee_requests(tenant_id,employee_id,site_id,request_type,subject,description,
                                   start_date,end_date,status,incapacity_origin,reviewed_at)
  SELECT tenant_id,id,site_id,'incapacidad','Incapacidad de prueba','Novedad para el cuadro de turnos',
         day,day,'approved',origin,now()
  FROM shifts WHERE origin IS NOT NULL
  RETURNING id,tenant_id,employee_id,start_date
)
INSERT INTO nm.shift_assignments(tenant_id,employee_id,site_id,shift_date,start_time,end_time,status,
                                 hours,break_minutes,shift_kind,absence_request_id,absence_type)
SELECT s.tenant_id,s.id,s.site_id,s.day,'08:00','17:00',
       CASE WHEN r.id IS NULL THEN 'scheduled' ELSE 'incapacidad' END,
       8,60,'administrativo',r.id,CASE WHEN r.id IS NOT NULL THEN 'incapacidad' END
FROM shifts s LEFT JOIN requests r ON r.tenant_id=s.tenant_id AND r.employee_id=s.id AND r.start_date=s.day;

-- El comparativo debe distinguir 1 de 6 actividades cumplidas de 2 de 6.
INSERT INTO sst.standard_records_annual(tenant_id, standard_code, year, status, payload)
SELECT t.id, '2.4.1', y, 'in_progress', jsonb_build_object('matrix_rows',
  jsonb_agg(jsonb_build_object('id', 'plan-'||y||'-'||n, 'cells', jsonb_build_object(
    'activity', 'Inspección '||n, 'status', CASE WHEN n<=y-2024 THEN 'Cumplida' ELSE 'Pendiente' END
  )) ORDER BY n))
FROM core.tenants t CROSS JOIN generate_series(2025,2026) y CROSS JOIN generate_series(1,6) n
WHERE t.slug='demo-integral' GROUP BY t.id,y;
