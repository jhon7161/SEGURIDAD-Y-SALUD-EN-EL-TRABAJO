-- Endurece la función de estado de cuenta: solo dentro del tenant actual
-- y con permiso de lectura de colaboradores.

CREATE OR REPLACE FUNCTION app.employee_membership_status(
  p_tenant_id   uuid,
  p_employee_id uuid
) RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
BEGIN
  IF p_tenant_id IS DISTINCT FROM app.current_tenant_id()
     OR NOT app.has_permission('employee.read') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT m.status::text
    INTO v_status
    FROM hr.employees e
    JOIN core.memberships m
      ON m.user_id = e.user_id
     AND m.tenant_id = e.tenant_id
     AND m.deleted_at IS NULL
   WHERE e.id = p_employee_id
     AND e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL
   ORDER BY m.created_at DESC
   LIMIT 1;

  RETURN v_status;
END $$;

GRANT EXECUTE ON FUNCTION app.employee_membership_status(uuid, uuid)
  TO app_backend;
