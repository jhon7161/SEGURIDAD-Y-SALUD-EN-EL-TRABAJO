-- Endurecimiento de reclutamiento: vacantes vencidas y validación de CV.

CREATE OR REPLACE VIEW public.vacancies AS
SELECT v.id, v.slug, v.title, v.description, v.requirements, v.benefits,
       v.published_at, v.closes_at, t.display_name, t.slug AS tenant_slug,
       t.logo_url, t.primary_color, t.city, t.department
  FROM hr.vacancies v
  JOIN core.tenants t ON t.id = v.tenant_id
 WHERE v.status = 'published'
   AND v.deleted_at IS NULL
   AND (v.closes_at IS NULL OR v.closes_at > now())
   AND t.status IN ('onboarding','active')
   AND t.deleted_at IS NULL;

ALTER VIEW public.vacancies SET (security_invoker = false);
GRANT SELECT ON public.vacancies TO anon, authenticated, app_backend;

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
     AND status = 'published' AND deleted_at IS NULL
     AND (closes_at IS NULL OR closes_at > now());
  IF v_vacancy_id IS NULL THEN
    RAISE EXCEPTION 'vacancy_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF p_resume_path IS NOT NULL
     AND p_resume_path NOT LIKE 'resumes/' || p_slug || '/%' THEN
    RAISE EXCEPTION 'invalid_resume_path' USING ERRCODE = '22023';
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
