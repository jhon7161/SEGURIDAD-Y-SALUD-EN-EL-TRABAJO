-- ============================================================================
-- OPTIMUS · Contratación por Jurídica y habilitación para turnos
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Permiso exclusivo para contratar seleccionados desde Jurídica.
-- ---------------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES (
  'hiring.legal',
  'recruitment',
  'hire',
  'Contratar candidatos seleccionados cargando el contrato firmado',
  'tenant',
  true
)
ON CONFLICT (code) DO UPDATE
  SET module = EXCLUDED.module,
      action = EXCLUDED.action,
      description = EXCLUDED.description,
      scope = EXCLUDED.scope,
      is_system = EXCLUDED.is_system;

DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT user_id
    INTO v_admin_id
    FROM core.platform_admins
   WHERE status = 'active'
   LIMIT 1;
  PERFORM set_config('app.current_user_id', v_admin_id::text, true);

  -- El administrador de empresa conserva la potestad de supervisión.
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
    FROM core.roles r
    CROSS JOIN core.permissions p
   WHERE r.tenant_id IS NULL
     AND r.code = 'company_admin'
     AND p.code = 'hiring.legal'
  ON CONFLICT DO NOTHING;

  -- Jurídica contrata y necesita los permisos operativos mínimos del flujo.
  INSERT INTO core.role_permissions (role_id, permission_code)
  SELECT r.id, p.code
    FROM core.roles r
    CROSS JOIN core.permissions p
   WHERE r.tenant_id IS NULL
     AND r.code = 'jr_manager'
     AND p.code IN (
       'hiring.legal',
       'recruitment.read',
       'recruitment.update',
       'employee.create',
       'contract.create',
       'document.create',
       'site.read',
       'area.read',
       'position.read',
       'job_profile.read'
     )
  ON CONFLICT DO NOTHING;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Vigencia configurable por requisito del perfil de cargo.
--    El cronómetro se configura una vez por perfil y aplica a todos sus
--    colaboradores. La fecha individual sale del documento cargado.
-- ---------------------------------------------------------------------------
ALTER TABLE hr.job_profile_requirements
  ADD COLUMN IF NOT EXISTS validity_months integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'job_profile_requirements_validity_months_check'
       AND conrelid = 'hr.job_profile_requirements'::regclass
  ) THEN
    ALTER TABLE hr.job_profile_requirements
      ADD CONSTRAINT job_profile_requirements_validity_months_check
      CHECK (validity_months IS NULL OR (validity_months BETWEEN 1 AND 120));
  END IF;
END $$;

ALTER TABLE hr.employee_documents
  ADD COLUMN IF NOT EXISTS issued_at date,
  ADD COLUMN IF NOT EXISTS expires_at date;

CREATE INDEX IF NOT EXISTS idx_employee_documents_expiry
  ON hr.employee_documents (tenant_id, employee_id, expires_at)
  WHERE deleted_at IS NULL AND expires_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. Habilitación para el cuadro de turnos.
--    Un colaborador contratado no queda habilitado automáticamente: debe
--    tener cargo y perfil activos, afiliaciones ARL/EPS/pensión registradas
--    y los documentos obligatorios de su perfil vigentes.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.employee_shift_readiness(
  p_tenant_id uuid,
  p_employee_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp record;
  v_blockers jsonb := '[]'::jsonb;
  v_type text;
  v_req record;
  v_doc record;
  v_expiry date;
  v_label text;
BEGIN
  SELECT e.id,
         e.employment_status::text AS employment_status,
         e.position_id,
         e.job_profile_id,
         p.id AS position_ok,
         jp.id AS profile_ok
    INTO v_emp
    FROM hr.employees e
    LEFT JOIN core.positions p
      ON p.id = e.position_id
     AND p.tenant_id = e.tenant_id
     AND p.deleted_at IS NULL
    LEFT JOIN hr.job_profiles jp
      ON jp.id = e.job_profile_id
     AND jp.tenant_id = e.tenant_id
     AND jp.deleted_at IS NULL
     AND jp.is_active
   WHERE e.id = p_employee_id
     AND e.tenant_id = p_tenant_id
     AND e.deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ready', false,
      'blockers', jsonb_build_array(
        jsonb_build_object('code', 'employee', 'label', 'Colaborador no encontrado')
      )
    );
  END IF;

  IF v_emp.employment_status IN ('terminated', 'inactive') THEN
    v_blockers := v_blockers || jsonb_build_array(
      jsonb_build_object(
        'code', 'employee_status',
        'label', 'El colaborador no está activo'
      )
    );
  END IF;

  IF v_emp.position_id IS NULL OR v_emp.position_ok IS NULL THEN
    v_blockers := v_blockers || jsonb_build_array(
      jsonb_build_object(
        'code', 'position',
        'label', 'Cargo o puesto de trabajo asignado'
      )
    );
  END IF;

  IF v_emp.job_profile_id IS NULL OR v_emp.profile_ok IS NULL THEN
    v_blockers := v_blockers || jsonb_build_array(
      jsonb_build_object(
        'code', 'job_profile',
        'label', 'Perfil de cargo activo asignado'
      )
    );
  END IF;

  FOREACH v_type IN ARRAY ARRAY['arl', 'eps', 'pension']
  LOOP
    IF NOT EXISTS (
      SELECT 1
        FROM hr.social_security_affiliations a
       WHERE a.tenant_id = p_tenant_id
         AND a.employee_id = p_employee_id
         AND a.deleted_at IS NULL
         AND a.entity_type::text = v_type
         AND a.status = 'active'
         AND a.entity_name IS NOT NULL
         AND btrim(a.entity_name) <> ''
         AND (a.start_date IS NULL OR a.start_date <= current_date)
         AND (a.end_date IS NULL OR a.end_date >= current_date)
    ) THEN
      v_label := CASE v_type
        WHEN 'arl' THEN 'Afiliación ARL activa'
        WHEN 'eps' THEN 'Afiliación EPS activa'
        ELSE 'Afiliación a fondo de pensión activa'
      END;
      v_blockers := v_blockers || jsonb_build_array(
        jsonb_build_object(
          'code', 'affiliation_' || v_type,
          'label', v_label
        )
      );
    END IF;
  END LOOP;

  IF v_emp.profile_ok IS NOT NULL THEN
    FOR v_req IN
      SELECT r.id, r.name, r.validity_months
        FROM hr.job_profile_requirements r
       WHERE r.tenant_id = p_tenant_id
         AND r.job_profile_id = v_emp.job_profile_id
         AND r.deleted_at IS NULL
         AND r.is_required
       ORDER BY r.sort_order, r.name
    LOOP
      SELECT d.issued_at, d.expires_at
        INTO v_doc
        FROM hr.employee_documents d
       WHERE d.tenant_id = p_tenant_id
         AND d.employee_id = p_employee_id
         AND d.requirement_id = v_req.id
         AND d.deleted_at IS NULL
       ORDER BY d.created_at DESC
       LIMIT 1;

      IF NOT FOUND THEN
        v_blockers := v_blockers || jsonb_build_array(
          jsonb_build_object(
            'code', 'requirement_missing',
            'label', 'Documento pendiente: ' || v_req.name
          )
        );
      ELSE
        v_expiry := v_doc.expires_at;
        IF v_expiry IS NULL
           AND v_req.validity_months IS NOT NULL
           AND v_doc.issued_at IS NOT NULL THEN
          v_expiry := (
            v_doc.issued_at + make_interval(months => v_req.validity_months)
          )::date;
        END IF;

        IF v_req.validity_months IS NOT NULL
           AND v_doc.issued_at IS NULL
           AND v_expiry IS NULL THEN
          v_blockers := v_blockers || jsonb_build_array(
            jsonb_build_object(
              'code', 'requirement_date',
              'label', 'Fecha del documento pendiente: ' || v_req.name
            )
          );
        ELSIF v_expiry IS NOT NULL AND v_expiry < current_date THEN
          v_blockers := v_blockers || jsonb_build_array(
            jsonb_build_object(
              'code', 'requirement_expired',
              'label', 'Documento vencido: ' || v_req.name ||
                       ' (venció el ' || to_char(v_expiry, 'YYYY-MM-DD') || ')'
            )
          );
        END IF;
      END IF;
    END LOOP;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM hr.document_compliance c
     WHERE c.tenant_id = p_tenant_id
       AND c.employee_id = p_employee_id
       AND c.deleted_at IS NULL
       AND c.blocks_shift
       AND c.status = 'blocked'
  ) THEN
    v_blockers := v_blockers || jsonb_build_array(
      jsonb_build_object(
        'code', 'compliance_documents',
        'label', 'Documentos obligatorios pendientes o vencidos'
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'ready', jsonb_array_length(v_blockers) = 0,
    'blockers', v_blockers
  );
END $$;

GRANT EXECUTE ON FUNCTION app.employee_shift_readiness(uuid, uuid) TO app_backend;

COMMIT;
