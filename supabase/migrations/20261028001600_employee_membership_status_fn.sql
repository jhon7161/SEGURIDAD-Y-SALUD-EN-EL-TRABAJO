-- Estado de la cuenta del colaborador sin exponer toda la membresía.
-- Necesario para que roles con employee.read (pero sin membership.read)
-- vean correctamente si la cuenta está activa o suspendida.

CREATE OR REPLACE FUNCTION app.employee_membership_status(
  p_tenant_id   uuid,
  p_employee_id uuid
) RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.status::text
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
$$;

GRANT EXECUTE ON FUNCTION app.employee_membership_status(uuid, uuid)
  TO app_backend;
