-- El colaborador no puede leer toda core.tenant_settings (contiene datos
-- internos), pero sí necesita conocer el alcance del cuadro de turnos.
BEGIN;

CREATE OR REPLACE FUNCTION app.employee_shift_board_scope(p_tenant_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(employee_shift_board_scope, 'own_month')
    FROM core.tenant_settings
   WHERE tenant_id = p_tenant_id;
$$;

GRANT EXECUTE ON FUNCTION app.employee_shift_board_scope(uuid)
  TO app_backend;

COMMIT;
