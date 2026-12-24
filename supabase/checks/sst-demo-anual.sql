-- Prueba transaccional de la demo. No crea empresas ni usuarios.
-- Prueba de integridad con rol de mantenimiento. Las políticas RLS se prueban
-- por separado con credenciales del rol de aplicación en una base aislada.
-- La excepción controlada revierte las operaciones incluso con autocommit.
DO $demo$
DECLARE
  company uuid;
  editor uuid;
  viewer uuid;
  area uuid;
  site uuid;
  hazard uuid := gen_random_uuid();
  risk uuid := gen_random_uuid();
  control uuid := gen_random_uuid();
  item uuid := gen_random_uuid();
  open_year int;
  closed_year int;
  score int;
  band text;
  completed boolean := false;
BEGIN
  SELECT id INTO STRICT company FROM core.tenants
    WHERE slug = 'demo-integral' AND status = 'active' AND deleted_at IS NULL;
  SELECT max(year) FILTER (WHERE status = 'active'),
         max(year) FILTER (WHERE status = 'closed')
    INTO open_year, closed_year FROM sst.cycles WHERE tenant_id = company;
  IF open_year IS NULL OR closed_year IS NULL THEN
    RAISE EXCEPTION 'La demo necesita una vigencia activa y una cerrada';
  END IF;
  WITH members AS (
    SELECT m.user_id, bool_or(rp.permission_code = 'sst.manage' AND mr.site_id IS NULL) AS manage_all,
           bool_or(rp.permission_code = 'sst.manage') AS manage,
           bool_or(rp.permission_code = 'sst.read') AS can_read
      FROM core.memberships m JOIN core.membership_roles mr ON mr.membership_id = m.id
      JOIN core.role_permissions rp ON rp.role_id = mr.role_id
     WHERE m.tenant_id = company AND m.status = 'active' AND m.deleted_at IS NULL
     GROUP BY m.user_id
  )
  SELECT (SELECT user_id FROM members WHERE manage_all AND can_read LIMIT 1),
         (SELECT user_id FROM members WHERE can_read AND NOT manage LIMIT 1)
    INTO editor, viewer;
  SELECT id,site_id INTO area,site FROM core.areas
    WHERE tenant_id=company AND status='active' AND deleted_at IS NULL LIMIT 1;
  IF editor IS NULL OR viewer IS NULL OR area IS NULL THEN
    RAISE EXCEPTION 'Faltan perfiles o áreas de prueba en demo-integral';
  END IF;

  BEGIN
    SET LOCAL lock_timeout = '2s';
    PERFORM app.set_tenant_context(company, editor, 'test-sst-demo');
    IF app.current_tenant_id() IS DISTINCT FROM company
       OR NOT app.has_permission('sst.manage') OR NOT app.tenant_write_allowed(company) THEN
      RAISE EXCEPTION 'Contexto no autorizado en demo-integral';
    END IF;
    INSERT INTO sst.hazard_catalog(id,owner_tenant_id,code,name,factor,description)
      VALUES (hazard,company,'LOCAL-'||hazard,'Prueba transaccional '||hazard,
              'seguridad','Simulación de peligro local');
    INSERT INTO sst.risk_assessments(id,tenant_id,hazard_id,area_id,site_id,task,
       probability,consequence,workers_exposed,evaluation_date,status,evaluated_by)
      VALUES(risk,company,hazard,area,site,'Evaluación de prueba',3,4,1,
             make_date(open_year,1,15),'activo',editor)
      RETURNING risk_score,risk_level::text INTO score,band;
    IF score IS DISTINCT FROM 12 OR band IS NULL THEN RAISE EXCEPTION 'Nivel de riesgo inicial incorrecto'; END IF;
    INSERT INTO sst.risk_controls(id,tenant_id,risk_assessment_id,control_type,
       description,hierarchy_order,status)
      VALUES(control,company,risk,'ingenieria','Control de prueba',3,'pendiente');
    UPDATE sst.risk_controls SET status='verificado',verified_at=now()
      WHERE tenant_id=company AND risk_assessment_id=risk AND id=control;
    IF NOT FOUND THEN RAISE EXCEPTION 'Control no actualizado'; END IF;
    UPDATE sst.risk_assessments SET probability=1
      WHERE tenant_id=company AND id=risk
      RETURNING risk_score,risk_level::text INTO score,band;
    IF score IS DISTINCT FROM 4 OR band IS NULL THEN RAISE EXCEPTION 'Recálculo de riesgo incorrecto'; END IF;
    INSERT INTO sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id)
      VALUES (company,open_year,item,1,'legal','{"title":"Simulación","standard":"4.1.2, 5.1.1","scope":"pending","verified":false}',editor);
    INSERT INTO sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id)
      VALUES (company,open_year,item,2,'legal','{"title":"Simulación","standard":"4.1.2","scope":"applies","verified":true,"evidence":"Prueba temporal"}',editor);
    BEGIN
      INSERT INTO sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id)
        VALUES (company,open_year,item,2,'legal','{}',editor);
      RAISE EXCEPTION 'Se aceptó una versión duplicada';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
      INSERT INTO sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id)
        VALUES (company,closed_year,item,1,'legal','{}',editor);
      RAISE EXCEPTION 'Se aceptó un registro en un ciclo cerrado';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    PERFORM app.set_tenant_context(company,viewer,'test-sst-demo-read');
    IF (SELECT count(*) FROM sst.annual_reviews
      WHERE tenant_id=company AND year=open_year AND entry_id=item) <> 2
       OR app.has_permission('sst.manage') THEN RAISE EXCEPTION 'Error de acceso de consulta'; END IF;
    PERFORM app.set_tenant_context(company,editor,'test-sst-demo-cleanup');
    DELETE FROM sst.risk_controls WHERE tenant_id=company AND id=control AND risk_assessment_id=risk;
    IF NOT FOUND THEN RAISE EXCEPTION 'No se eliminó el control temporal'; END IF;
    DELETE FROM sst.risk_assessments WHERE tenant_id=company AND id=risk AND hazard_id=hazard;
    IF NOT FOUND THEN RAISE EXCEPTION 'No se eliminó la valoración temporal'; END IF;
    completed := true;
    RAISE EXCEPTION 'Revertir prueba de demo' USING ERRCODE='Z9101';
  EXCEPTION WHEN SQLSTATE 'Z9101' THEN
    IF NOT completed THEN RAISE; END IF;
  END;
  IF NOT completed OR EXISTS (SELECT FROM sst.hazard_catalog WHERE owner_tenant_id=company AND id=hazard)
    OR EXISTS (SELECT FROM sst.risk_assessments WHERE tenant_id=company AND id=risk)
    OR EXISTS (SELECT FROM sst.risk_controls WHERE tenant_id=company AND id=control)
    OR EXISTS (SELECT FROM sst.annual_reviews WHERE tenant_id=company AND entry_id=item) THEN
    RAISE EXCEPTION 'No se pudo confirmar la reversión';
  END IF;
END;
$demo$;
SELECT 'demo-integral' AS empresa, 'OK' AS prueba, true AS revertida;
