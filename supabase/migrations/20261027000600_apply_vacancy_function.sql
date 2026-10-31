CREATE OR REPLACE FUNCTION app.apply_to_vacancy(
  p_slug text,
  p_vacancy_slug text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_resume_path text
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
     AND status = 'published' AND deleted_at IS NULL;
  IF v_vacancy_id IS NULL THEN
    RAISE EXCEPTION 'vacancy_not_found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO hr.candidates (tenant_id, full_name, email, phone, resume_path)
  VALUES (v_tenant_id, p_full_name, p_email, p_phone, p_resume_path)
  ON CONFLICT (tenant_id, email) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        phone = COALESCE(EXCLUDED.phone, hr.candidates.phone),
        resume_path = COALESCE(EXCLUDED.resume_path, hr.candidates.resume_path)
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

GRANT EXECUTE ON FUNCTION app.apply_to_vacancy(text,text,text,text,text,text) TO app_backend;
