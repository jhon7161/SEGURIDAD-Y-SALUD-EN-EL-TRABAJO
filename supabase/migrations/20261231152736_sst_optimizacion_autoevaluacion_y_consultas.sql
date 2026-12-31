-- OPTIMUS · Optimización de autoevaluación, registros anuales y entregas.
-- Uso transaccional. Si hay contención, abortar en lugar de bloquear las escrituras.
SET LOCAL lock_timeout = '1500ms';
SET LOCAL statement_timeout = '15s';

-- Comprobar que las cuatro expresiones conservan la forma original.
-- Cada bloqueo dura como máximo hasta el final de la transacción.
LOCK TABLE sst.self_assessments, sst.self_assessment_items IN ACCESS EXCLUSIVE MODE;
DO $guard$
DECLARE
  head_expr text := $a$((tenant_id = app.current_tenant_id()) AND ((app.has_permission('sst.manage'::text) AND app.tenant_write_allowed(tenant_id)) OR (COALESCE(current_setting('app.self_assessment_system'::text, true), ''::text) = 'true'::text)))$a$;
  item_expr text := $b$((tenant_id = app.current_tenant_id()) AND (EXISTS ( SELECT 1 FROM sst.self_assessments a WHERE ((a.id = self_assessment_items.assessment_id) AND (a.tenant_id = app.current_tenant_id())))) AND ((app.has_permission('sst.manage'::text) AND app.tenant_write_allowed(tenant_id)) OR (COALESCE(current_setting('app.self_assessment_system'::text, true), ''::text) = 'true'::text)))$b$;
BEGIN
  IF (SELECT count(*) FROM pg_policies p
      CROSS JOIN LATERAL (SELECT CASE p.tablename WHEN 'self_assessments' THEN head_expr ELSE item_expr END AS expected) e
      WHERE p.schemaname='sst' AND p.tablename IN ('self_assessments','self_assessment_items')
        AND p.cmd IN ('INSERT','UPDATE') AND p.policyname=p.tablename||'_member_'||lower(p.cmd)
        AND regexp_replace(p.with_check,'[[:space:]]+',' ','g')=e.expected
        AND ((p.cmd='INSERT' AND p.qual IS NULL) OR (p.cmd='UPDATE' AND p.qual=p.with_check))) <> 4 THEN
    RAISE EXCEPTION 'Las políticas de autoevaluación cambiaron. Revisar antes de aplicar.';
  END IF;
END;
$guard$;

-- El indicador es único por sentencia. Se conservan los predicados de cada fila.
ALTER POLICY self_assessments_member_insert ON sst.self_assessments
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce((SELECT current_setting('app.self_assessment_system', true)), '') = 'true'
    )
  );

ALTER POLICY self_assessments_member_update ON sst.self_assessments
  USING (
    tenant_id = app.current_tenant_id()
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce((SELECT current_setting('app.self_assessment_system', true)), '') = 'true'
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce((SELECT current_setting('app.self_assessment_system', true)), '') = 'true'
    )
  );

ALTER POLICY self_assessment_items_member_insert ON sst.self_assessment_items
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce((SELECT current_setting('app.self_assessment_system', true)), '') = 'true'
    )
  );

ALTER POLICY self_assessment_items_member_update ON sst.self_assessment_items
  USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce((SELECT current_setting('app.self_assessment_system', true)), '') = 'true'
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce((SELECT current_setting('app.self_assessment_system', true)), '') = 'true'
    )
  );

-- Las claves de entrega y elemento se consultan también de forma independiente.
CREATE INDEX idx_opt_epp_items_delivery ON sst.epp_delivery_items (delivery_id);
CREATE INDEX idx_opt_epp_items_equipment ON sst.epp_delivery_items (epp_id, tenant_id);
-- Complementa el índice único en el orden opuesto para la referencia al catálogo.
CREATE INDEX idx_opt_items_standard ON sst.self_assessment_items (standard_id, assessment_id);
-- Expresión de vigencia idéntica a la del módulo de gestión del backend.
CREATE INDEX idx_opt_management_tenant_year ON sst.management_records
  (tenant_id, (COALESCE(
  CASE WHEN (metadata->>'year') ~ '^(20[2-9][0-9]|2100)$' THEN (metadata->>'year')::int
       WHEN (metadata->>'sve_year') ~ '^(20[2-9][0-9]|2100)$' THEN (metadata->>'sve_year')::int END,
  EXTRACT(YEAR FROM COALESCE(
    CASE WHEN metadata->>'sve'='true' OR nullif(metadata->>'sve_program','') IS NOT NULL
      THEN start_date END,
    due_date, start_date, (created_at AT TIME ZONE 'America/Bogota')::date))::int
)));
