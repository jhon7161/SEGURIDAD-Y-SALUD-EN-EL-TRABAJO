-- ============================================================================
-- Las afiliaciones completas no deben duplicarse como documentos pendientes
-- ============================================================================
BEGIN;

UPDATE hr.document_compliance c
   SET deleted_at = now(),
       updated_at = now()
  FROM hr.social_security_affiliations a
 WHERE c.tenant_id = a.tenant_id
   AND c.employee_id = a.employee_id
   AND c.document_type::text = a.entity_type::text
   AND c.deleted_at IS NULL
   AND a.deleted_at IS NULL
   AND a.status IN ('active', 'scheduled')
   AND a.entity_name IS NOT NULL
   AND btrim(a.entity_name) <> ''
   AND a.start_date IS NOT NULL;

COMMIT;
