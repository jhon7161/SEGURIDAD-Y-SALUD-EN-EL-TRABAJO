-- Datos de identidad capturados en la postulación para autocompletar la contratación.

ALTER TABLE hr.candidates
  ADD COLUMN IF NOT EXISTS document_type app.document_type,
  ADD COLUMN IF NOT EXISTS document_number text,
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text;

DROP FUNCTION IF EXISTS app.apply_to_vacancy(text,text,text,text,text,text);

CREATE OR REPLACE FUNCTION app.apply_to_vacancy(
  p_slug text,
  p_vacancy_slug text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_resume_path text,
  p_document_type app.document_type DEFAULT NULL,
  p_document_number text DEFAULT NULL,
  p_first_name text DEFAULT NULL,
  p_last_name text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id uuid;
  v_vacancy_id uuid;
  v_candidate_id uuid;
  v_app_id uuid;
BEGIN
  SELECT id INTO v_tenant_id FROM core.tenants WHERE slug = p_slug AND deleted_at IS NULL;
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'tenant_not_found' USING ERRCODE = 'P0002';
  END IF;

  SELECT id INTO v_vacancy_id FROM hr.vacancies
   WHERE tenant_id = v_tenant_id AND slug = p_vacancy_slug
     AND status = 'published' AND deleted_at IS NULL
     AND (closes_at IS NULL OR closes_at > now());
  IF v_vacancy_id IS NULL THEN
    RAISE EXCEPTION 'vacancy_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF p_resume_path IS NOT NULL
     AND p_resume_path NOT LIKE 'resumes/' || p_slug || '/%' THEN
    RAISE EXCEPTION 'invalid_resume_path' USING ERRCODE = '22023';
  END IF;

  INSERT INTO hr.candidates (
    tenant_id, full_name, email, phone, resume_path,
    document_type, document_number, first_name, last_name
  ) VALUES (
    v_tenant_id, p_full_name, p_email, p_phone, p_resume_path,
    p_document_type, p_document_number, p_first_name, p_last_name
  )
  ON CONFLICT (tenant_id, email) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        phone = COALESCE(EXCLUDED.phone, hr.candidates.phone),
        resume_path = COALESCE(EXCLUDED.resume_path, hr.candidates.resume_path),
        document_type = COALESCE(EXCLUDED.document_type, hr.candidates.document_type),
        document_number = COALESCE(EXCLUDED.document_number, hr.candidates.document_number),
        first_name = COALESCE(EXCLUDED.first_name, hr.candidates.first_name),
        last_name = COALESCE(EXCLUDED.last_name, hr.candidates.last_name)
  RETURNING id INTO v_candidate_id;

  INSERT INTO hr.applications (tenant_id, vacancy_id, candidate_id)
  VALUES (v_tenant_id, v_vacancy_id, v_candidate_id)
  ON CONFLICT (vacancy_id, candidate_id) DO NOTHING
  RETURNING id INTO v_app_id;

  IF v_app_id IS NULL THEN
    RAISE EXCEPTION 'duplicate_application' USING ERRCODE = '23505';
  END IF;

  RETURN v_app_id;
END $$;

GRANT EXECUTE ON FUNCTION app.apply_to_vacancy(text,text,text,text,text,text,app.document_type,text,text,text) TO app_backend;
