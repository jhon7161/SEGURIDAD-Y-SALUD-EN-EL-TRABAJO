-- Documentos de vinculación obligatorios y límite de desbloqueos.

ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'arl';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'eps';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'pension';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'compensation_fund';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'induction';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'certificate';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'diploma';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'acta_compromiso';

DO $$ BEGIN
  CREATE TYPE app.compliance_area AS ENUM ('th','sst','nm','jr');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE hr.document_compliance
  ADD COLUMN IF NOT EXISTS responsible_area app.compliance_area NOT NULL DEFAULT 'th',
  ADD COLUMN IF NOT EXISTS is_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS unlock_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS commitment_file_path text;

CREATE OR REPLACE FUNCTION app.refresh_compliance_statuses(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE hr.document_compliance c
     SET status = CASE
       WHEN c.status = 'waived' THEN 'waived'
       WHEN c.is_required AND c.file_path IS NULL THEN 'blocked'
       WHEN c.expires_at IS NULL THEN 'valid'
       WHEN c.expires_at > current_date + 30 THEN 'valid'
       WHEN c.expires_at >= current_date THEN 'expiring'
       WHEN c.grace_ends_at IS NOT NULL AND c.grace_ends_at >= current_date THEN 'grace'
       ELSE 'blocked'
     END,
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

CREATE OR REPLACE FUNCTION app.employee_has_blocked_documents(
  p_tenant_id uuid,
  p_employee_id uuid
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM hr.document_compliance c
     WHERE c.tenant_id = p_tenant_id
       AND c.employee_id = p_employee_id
       AND c.deleted_at IS NULL
       AND c.status = 'blocked'
  );
$$;

CREATE OR REPLACE FUNCTION app.employee_onboarding_complete(
  p_tenant_id uuid,
  p_employee_id uuid
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT NOT EXISTS (
    SELECT 1
      FROM hr.document_compliance c
     WHERE c.tenant_id = p_tenant_id
       AND c.employee_id = p_employee_id
       AND c.deleted_at IS NULL
       AND c.is_required
       AND (c.file_path IS NULL OR c.status = 'blocked')
  );
$$;

GRANT EXECUTE ON FUNCTION app.employee_onboarding_complete(uuid, uuid) TO app_backend;
