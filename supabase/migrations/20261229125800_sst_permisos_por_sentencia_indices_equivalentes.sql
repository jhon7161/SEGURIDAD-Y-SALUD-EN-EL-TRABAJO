-- Abortamos si hubo un cambio concurrente de permisos o de índices.
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';

LOCK TABLE sst.management_records IN ACCESS EXCLUSIVE MODE;
DO $guard$
BEGIN
  IF (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'sst' AND tablename = 'management_records' AND (
    (policyname = 'management_records_read' AND cmd = 'SELECT'
     AND qual = $expected$((tenant_id = app.current_tenant_id()) AND (app.has_permission('sst.read'::text) OR (app.has_permission('pesv.manage'::text) AND (record_type = 'otro'::text) AND ((metadata ->> 'conditional_requirement'::text) = 'pesv'::text))))$expected$
     AND with_check IS NULL) OR
    (policyname = 'management_records_write' AND cmd = 'ALL'
     AND qual = $expected$((tenant_id = app.current_tenant_id()) AND app.tenant_write_allowed(tenant_id) AND (app.has_permission('sst.manage'::text) OR (app.has_permission('pesv.manage'::text) AND (record_type = 'otro'::text) AND ((metadata ->> 'conditional_requirement'::text) = 'pesv'::text))))$expected$
     AND with_check = $expected$((tenant_id = app.current_tenant_id()) AND app.tenant_write_allowed(tenant_id) AND (app.has_permission('sst.manage'::text) OR (app.has_permission('pesv.manage'::text) AND (record_type = 'otro'::text) AND ((metadata ->> 'conditional_requirement'::text) = 'pesv'::text))))$expected$)
      )) <> 2 THEN
    RAISE EXCEPTION 'Las políticas de gestión cambiaron. Revisar antes de aplicar.';
  END IF;
END
$guard$;

-- El contexto de empresa y los permisos son constantes durante la sentencia.
-- La suscripción y el alcance PESV se siguen comprobando sobre la fila.
ALTER POLICY management_records_read ON sst.management_records
USING (
  tenant_id = (SELECT app.current_tenant_id())
  AND (
    (SELECT app.has_permission('sst.read'))
    OR (
      (SELECT app.has_permission('pesv.manage'))
      AND record_type = 'otro'
      AND metadata->>'conditional_requirement' = 'pesv'
    )
  )
);

ALTER POLICY management_records_write ON sst.management_records
USING (
  tenant_id = (SELECT app.current_tenant_id())
  AND app.tenant_write_allowed(tenant_id)
  AND (
    (SELECT app.has_permission('sst.manage'))
    OR (
      (SELECT app.has_permission('pesv.manage'))
      AND record_type = 'otro'
      AND metadata->>'conditional_requirement' = 'pesv'
    )
  )
)
WITH CHECK (
  tenant_id = (SELECT app.current_tenant_id())
  AND app.tenant_write_allowed(tenant_id)
  AND (
    (SELECT app.has_permission('sst.manage'))
    OR (
      (SELECT app.has_permission('pesv.manage'))
      AND record_type = 'otro'
      AND metadata->>'conditional_requirement' = 'pesv'
    )
  )
);

-- Solo retirar copias no únicas si la restricción equivalente sigue operativa.
DO $cleanup$
DECLARE
  pair record;
BEGIN
  FOR pair IN SELECT * FROM (VALUES
    ('nm.idx_payroll_settings_tenant', 'nm.payroll_settings_tenant_id_year_key'),
    ('nm.idx_payroll_items_period', 'nm.payroll_items_period_id_employee_id_key'),
    ('sst.idx_sst_activity_schedules_activity', 'sst.activity_schedules_activity_id_year_month_key')
  ) AS pairs(redundant, retained)
  LOOP
    IF to_regclass(pair.redundant) IS NULL THEN CONTINUE; END IF;
    IF NOT EXISTS (
      SELECT 1
        FROM pg_index d
        JOIN pg_index u ON u.indrelid = d.indrelid
        JOIN pg_class di ON di.oid = d.indexrelid
        JOIN pg_class ui ON ui.oid = u.indexrelid
       WHERE d.indexrelid = to_regclass(pair.redundant)
         AND u.indexrelid = to_regclass(pair.retained)
         AND NOT d.indisunique AND NOT d.indisclustered AND NOT d.indisreplident
         AND u.indisunique AND u.indisvalid AND u.indisready AND u.indislive
         AND di.relam = ui.relam AND d.indkey = u.indkey
         AND d.indcollation = u.indcollation AND d.indclass = u.indclass
         AND d.indoption = u.indoption AND d.indnkeyatts = u.indnkeyatts
         AND d.indpred IS NULL AND u.indpred IS NULL
         AND d.indexprs IS NULL AND u.indexprs IS NULL
         AND NOT EXISTS (
           SELECT 1 FROM pg_depend
            WHERE refclassid = 'pg_class'::regclass AND refobjid = d.indexrelid
         )
    ) THEN
      RAISE EXCEPTION 'No se pudo confirmar la equivalencia de %', pair.redundant;
    END IF;
    EXECUTE format('DROP INDEX %s RESTRICT', to_regclass(pair.redundant));
  END LOOP;
END
$cleanup$;
