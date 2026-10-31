-- Corrige el tipo de retorno del CASE al actualizar hr.document_compliance.
-- La versión anterior asignaba text a una columna del enum app.compliance_status
-- y hacía fallar cualquier refresco de vencimientos (EMO, recomendaciones, etc.).

CREATE OR REPLACE FUNCTION app.refresh_compliance_statuses(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE hr.document_compliance c
     SET status = (CASE
       WHEN c.status = 'waived' THEN 'waived'
       WHEN c.is_required AND c.file_path IS NULL THEN 'blocked'
       WHEN c.expires_at IS NULL THEN 'valid'
       WHEN c.expires_at > current_date + 30 THEN 'valid'
       WHEN c.expires_at >= current_date THEN 'expiring'
       WHEN c.grace_ends_at IS NOT NULL AND c.grace_ends_at >= current_date THEN 'grace'
       ELSE 'blocked'
     END)::app.compliance_status,
     updated_at = now()
   WHERE c.tenant_id = p_tenant_id
     AND c.deleted_at IS NULL;

  INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
  SELECT c.tenant_id, e.user_id,
         'compliance.' || c.status,
         CASE c.status
           WHEN 'blocked' THEN 'Documento obligatorio pendiente o vencido'
           WHEN 'grace' THEN 'Documento en periodo de gracia'
           ELSE 'Documento próximo a vencer'
         END,
         c.title || CASE WHEN c.expires_at IS NOT NULL THEN ' vence el ' || c.expires_at::text ELSE ' pendiente' END,
         'document_compliance', c.id
    FROM hr.document_compliance c
    JOIN hr.employees e ON e.id = c.employee_id
   WHERE c.tenant_id = p_tenant_id
     AND c.deleted_at IS NULL
     AND c.status IN ('expiring','grace','blocked')
     AND e.user_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM hr.notifications n
        WHERE n.entity_id = c.id
          AND n.kind = 'compliance.' || c.status
          AND n.created_at::date = current_date
     );
END $$;
