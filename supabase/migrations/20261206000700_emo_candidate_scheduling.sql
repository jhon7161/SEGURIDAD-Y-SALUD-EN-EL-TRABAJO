-- ---------------------------------------------------------------------------
-- EMO para candidatos en proceso de selección
--
-- El terminal de EMO debe buscar por nombre o documento sin cargar la lista
-- completa de colaboradores. Además, una persona que todavía no tiene cuenta
-- ni ficha de colaborador puede necesitar su EMO de ingreso mientras avanza el
-- proceso de selección.
--
-- Estas funciones son SECURITY DEFINER porque el rol de SST no tiene permiso
-- sobre el módulo de reclutamiento. Solo exponen la identidad mínima necesaria
-- para programar el examen y respetan la sede accesible del usuario.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.emo_candidate_info(
  p_candidate_id uuid,
  p_tenant_id uuid
) RETURNS TABLE (
  candidate_id uuid,
  candidate_name text,
  document_type text,
  document_number text,
  site_id uuid,
  area_id uuid,
  position_id uuid,
  risk_level text,
  vacancy_title text,
  application_status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.id,
         COALESCE(
           NULLIF(trim(c.full_name), ''),
           NULLIF(
             trim(COALESCE(c.first_name, '') || ' ' || COALESCE(c.last_name, '')),
             ''
           ),
           'Candidato sin nombre'
         ),
         c.document_type::text,
         c.document_number,
         rq.site_id,
         rq.area_id,
         rq.position_id,
         p.risk_level::text,
         v.title,
         a.status::text
    FROM hr.candidates c
    JOIN LATERAL (
      SELECT a.id, a.status, a.vacancy_id
        FROM hr.applications a
       WHERE a.tenant_id = c.tenant_id
         AND a.candidate_id = c.id
         AND a.deleted_at IS NULL
       ORDER BY
         CASE WHEN a.status NOT IN ('rejected', 'hired') THEN 0 ELSE 1 END,
         a.applied_at DESC
       LIMIT 1
    ) a ON true
    JOIN hr.vacancies v
      ON v.id = a.vacancy_id
     AND v.tenant_id = c.tenant_id
     AND v.deleted_at IS NULL
    LEFT JOIN hr.job_requisitions rq
      ON rq.id = v.requisition_id
     AND rq.tenant_id = c.tenant_id
     AND rq.deleted_at IS NULL
    LEFT JOIN core.positions p
      ON p.id = rq.position_id
     AND p.tenant_id = c.tenant_id
     AND p.deleted_at IS NULL
   WHERE c.id = p_candidate_id
     AND c.tenant_id = p_tenant_id
     AND p_tenant_id = app.current_tenant_id()
     AND c.deleted_at IS NULL;
$$;

GRANT EXECUTE ON FUNCTION app.emo_candidate_info(uuid, uuid) TO app_backend;

-- Vincula los EMO programados durante la selección con la ficha creada al
-- contratar. Se ejecuta como dueña del esquema para que funcione aunque el
-- usuario que contrata no tenga el permiso sst.manage.
CREATE OR REPLACE FUNCTION app.link_candidate_exams_to_employee(
  p_tenant_id uuid,
  p_candidate_id uuid,
  p_employee_id uuid
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_tenant_id IS DISTINCT FROM app.current_tenant_id() THEN
    RAISE EXCEPTION 'tenant_mismatch' USING ERRCODE = '42501';
  END IF;
  IF NOT (
    app.has_permission('sst.manage') OR app.has_permission('hiring.legal')
  ) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM hr.employees e
     WHERE e.id = p_employee_id
       AND e.tenant_id = p_tenant_id
       AND e.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'employee_not_found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE sst.occupational_exams
     SET employee_id = p_employee_id, updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND candidate_id = p_candidate_id
     AND employee_id IS NULL
     AND deleted_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION app.link_candidate_exams_to_employee(uuid, uuid, uuid)
  TO app_backend;

CREATE OR REPLACE FUNCTION app.search_emo_people(
  p_tenant_id uuid,
  p_search text,
  p_limit integer DEFAULT 20
) RETURNS TABLE (
  id uuid,
  kind text,
  name text,
  document_type text,
  document_number text,
  site_id uuid,
  site_name text,
  position_id uuid,
  position_name text,
  employment_status text,
  has_active_user boolean,
  vacancy_title text,
  application_status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH term AS (
    SELECT trim(COALESCE(p_search, '')) AS value
  ),
  employees AS (
    SELECT e.id,
           'employee'::text AS kind,
           trim(e.first_name || ' ' || COALESCE(e.last_name, '')) AS name,
           e.document_type::text AS document_type,
           e.document_number,
           e.site_id,
           s.name AS site_name,
           e.position_id,
           p.name AS position_name,
           e.employment_status::text AS employment_status,
           EXISTS (
             SELECT 1
               FROM core.memberships m
              WHERE m.tenant_id = e.tenant_id
                AND m.user_id = e.user_id
                AND m.status = 'active'
                AND m.deleted_at IS NULL
           ) AS has_active_user,
           NULL::text AS vacancy_title,
           NULL::text AS application_status,
           0 AS sort_kind
      FROM hr.employees e
      JOIN core.sites s
        ON s.id = e.site_id
       AND s.deleted_at IS NULL
      LEFT JOIN core.positions p
        ON p.id = e.position_id
       AND p.deleted_at IS NULL
     WHERE e.tenant_id = p_tenant_id
       AND e.deleted_at IS NULL
       AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
       AND (SELECT length(value) FROM term) >= 2
       AND (
         e.first_name ILIKE '%' || (SELECT value FROM term) || '%'
         OR COALESCE(e.last_name, '') ILIKE '%' || (SELECT value FROM term) || '%'
         OR COALESCE(e.document_number, '') ILIKE '%' || (SELECT value FROM term) || '%'
       )
  ),
  candidates AS (
    SELECT DISTINCT ON (c.id)
           c.id,
           'candidate'::text AS kind,
           COALESCE(
             NULLIF(trim(c.full_name), ''),
             NULLIF(
               trim(COALESCE(c.first_name, '') || ' ' || COALESCE(c.last_name, '')),
               ''
             ),
             'Candidato sin nombre'
           ) AS name,
           c.document_type::text AS document_type,
           c.document_number,
           rq.site_id,
           s.name AS site_name,
           rq.position_id,
           p.name AS position_name,
           'candidate'::text AS employment_status,
           false AS has_active_user,
           v.title AS vacancy_title,
           a.status::text AS application_status,
           1 AS sort_kind
      FROM hr.candidates c
      JOIN hr.applications a
        ON a.candidate_id = c.id
       AND a.tenant_id = c.tenant_id
       AND a.deleted_at IS NULL
      JOIN hr.vacancies v
        ON v.id = a.vacancy_id
       AND v.tenant_id = c.tenant_id
       AND v.deleted_at IS NULL
      LEFT JOIN hr.job_requisitions rq
        ON rq.id = v.requisition_id
       AND rq.tenant_id = c.tenant_id
       AND rq.deleted_at IS NULL
      LEFT JOIN core.sites s
        ON s.id = rq.site_id
       AND s.deleted_at IS NULL
      LEFT JOIN core.positions p
        ON p.id = rq.position_id
       AND p.tenant_id = c.tenant_id
       AND p.deleted_at IS NULL
     WHERE c.tenant_id = p_tenant_id
       AND c.deleted_at IS NULL
       AND a.status NOT IN ('rejected', 'hired')
       AND (
         rq.site_id IS NULL
         OR app.has_tenant_wide_access()
         OR app.is_site_accessible(rq.site_id)
       )
       AND (SELECT length(value) FROM term) >= 2
       AND (
         c.full_name ILIKE '%' || (SELECT value FROM term) || '%'
         OR COALESCE(c.first_name, '') ILIKE '%' || (SELECT value FROM term) || '%'
         OR COALESCE(c.last_name, '') ILIKE '%' || (SELECT value FROM term) || '%'
         OR COALESCE(c.document_number, '') ILIKE '%' || (SELECT value FROM term) || '%'
       )
     ORDER BY c.id, a.applied_at DESC
  )
  SELECT people.id, people.kind, people.name, people.document_type,
         people.document_number, people.site_id, people.site_name,
         people.position_id, people.position_name, people.employment_status,
         people.has_active_user, people.vacancy_title,
         people.application_status
    FROM (
      SELECT * FROM employees
      UNION ALL
      SELECT * FROM candidates
    ) people
   WHERE app.has_permission('sst.manage')
     AND p_tenant_id = app.current_tenant_id()
   ORDER BY people.sort_kind, people.name
   LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
$$;

GRANT EXECUTE ON FUNCTION app.search_emo_people(uuid, text, integer) TO app_backend;
