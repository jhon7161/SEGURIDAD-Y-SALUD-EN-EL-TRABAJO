-- Las alertas de higiene ocupacional se notifican a los usuarios con sst.manage.
-- La política anterior no incluía ese permiso y el INSERT fallaba por RLS.

DROP POLICY IF EXISTS notifications_member_insert ON hr.notifications;
CREATE POLICY notifications_member_insert ON hr.notifications
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('employee_request.create')
      OR app.has_permission('employee_request.review')
      OR app.has_permission('job_profile.manage')
      OR app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
  );
