-- Corrige el estado de membresía usado al desactivar el acceso de un
-- colaborador desvinculado. app.membership_status usa 'suspended', no 'inactive'.

CREATE OR REPLACE FUNCTION app.set_employee_membership_status(
  p_tenant_id   uuid,
  p_employee_id uuid,
  p_status      text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF p_status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Estado de membresía no permitido' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    app.has_permission('employee.update')
    OR app.has_permission('hiring.manage')
    OR app.has_permission('employee.terminate')
  ) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT e.user_id
    INTO v_user_id
    FROM hr.employees e
   WHERE e.id = p_employee_id
     AND e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL;

  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE core.memberships
     SET status = p_status::app.membership_status,
         updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND user_id = v_user_id
     AND deleted_at IS NULL
     AND status <> 'revoked';

  RETURN FOUND;
END $$;

GRANT EXECUTE ON FUNCTION app.set_employee_membership_status(uuid, uuid, text)
  TO app_backend;
