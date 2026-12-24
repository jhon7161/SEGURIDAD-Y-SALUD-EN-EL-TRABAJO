-- ============================================================================
-- VAMOSTIO · SST · Operación permanente de comités
--
-- Complementa la conformación del COPASST y del Comité de Convivencia
-- Laboral con lo exigido durante el periodo:
--   - reuniones periódicas y sus actas;
--   - asistencia de los integrantes;
--   - capacitación de los integrantes;
--   - participación en inspecciones de seguridad y salud;
--   - evidencias y seguimiento.
--
-- COPASST: Decreto 1072 de 2015 y Resolución 2013 de 1986 (reunión mensual).
-- Convivencia: Resolución 652 de 2012 y Resolución 3461 de 2025.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Reuniones y asistencia
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.committee_meetings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id  uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  act_id        uuid REFERENCES sst.committee_acts(id) ON DELETE SET NULL,
  meeting_date  date NOT NULL,
  start_time    time,
  end_time      time,
  place         text,
  agenda        text NOT NULL,
  topics        text,
  conclusions   text,
  status        text NOT NULL DEFAULT 'scheduled'
                CHECK (status IN ('scheduled', 'held', 'cancelled')),
  created_by    uuid REFERENCES auth.users(id),
  updated_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE INDEX IF NOT EXISTS idx_committee_meetings_committee
  ON sst.committee_meetings (committee_id, meeting_date DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_committee_meetings_tenant
  ON sst.committee_meetings (tenant_id, meeting_date DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.committee_meeting_attendees (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id     uuid NOT NULL REFERENCES sst.committee_meetings(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  attended       boolean NOT NULL DEFAULT true,
  absence_reason text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (meeting_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_committee_meeting_attendees_meeting
  ON sst.committee_meeting_attendees (meeting_id);
CREATE INDEX IF NOT EXISTS idx_committee_meeting_attendees_employee
  ON sst.committee_meeting_attendees (tenant_id, employee_id);

-- ---------------------------------------------------------------------------
-- 2. Capacitación
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.committee_trainings (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id       uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  training_date      date NOT NULL,
  topic              text NOT NULL,
  trainer            text,
  modality           text NOT NULL DEFAULT 'presencial'
                     CHECK (modality IN ('presencial', 'virtual', 'mixta')),
  duration_hours     numeric(6, 2) NOT NULL DEFAULT 0
                     CHECK (duration_hours >= 0 AND duration_hours <= 200),
  participant_count  integer NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  evidence_path      text,
  evidence_file_name text,
  notes              text,
  created_by         uuid REFERENCES auth.users(id),
  updated_by         uuid REFERENCES auth.users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);

CREATE INDEX IF NOT EXISTS idx_committee_trainings_committee
  ON sst.committee_trainings (committee_id, training_date DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_committee_trainings_tenant
  ON sst.committee_trainings (tenant_id, training_date DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 3. Participación en inspecciones
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.committee_inspections (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id       uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  inspection_date    date NOT NULL,
  scope              text NOT NULL,
  inspector_name     text,
  findings           text NOT NULL,
  risks_identified   text,
  recommendations    text,
  follow_up_date     date,
  status             text NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open', 'closed')),
  evidence_path      text,
  evidence_file_name text,
  created_by         uuid REFERENCES auth.users(id),
  updated_by         uuid REFERENCES auth.users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);

CREATE INDEX IF NOT EXISTS idx_committee_inspections_committee
  ON sst.committee_inspections (committee_id, inspection_date DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_committee_inspections_tenant
  ON sst.committee_inspections (tenant_id, inspection_date DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE sst.committee_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_meeting_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_trainings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_inspections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS committee_meetings_member_select ON sst.committee_meetings;
CREATE POLICY committee_meetings_member_select ON sst.committee_meetings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

DROP POLICY IF EXISTS committee_meetings_manager_insert ON sst.committee_meetings;
CREATE POLICY committee_meetings_manager_insert ON sst.committee_meetings
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_meetings_manager_update ON sst.committee_meetings;
CREATE POLICY committee_meetings_manager_update ON sst.committee_meetings
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_meeting_attendees_member_select
  ON sst.committee_meeting_attendees;
CREATE POLICY committee_meeting_attendees_member_select
  ON sst.committee_meeting_attendees
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

DROP POLICY IF EXISTS committee_meeting_attendees_manager_insert
  ON sst.committee_meeting_attendees;
CREATE POLICY committee_meeting_attendees_manager_insert
  ON sst.committee_meeting_attendees
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_meeting_attendees_manager_update
  ON sst.committee_meeting_attendees;
CREATE POLICY committee_meeting_attendees_manager_update
  ON sst.committee_meeting_attendees
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_trainings_member_select ON sst.committee_trainings;
CREATE POLICY committee_trainings_member_select ON sst.committee_trainings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

DROP POLICY IF EXISTS committee_trainings_manager_insert ON sst.committee_trainings;
CREATE POLICY committee_trainings_manager_insert ON sst.committee_trainings
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_trainings_manager_update ON sst.committee_trainings;
CREATE POLICY committee_trainings_manager_update ON sst.committee_trainings
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_inspections_member_select ON sst.committee_inspections;
CREATE POLICY committee_inspections_member_select ON sst.committee_inspections
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

DROP POLICY IF EXISTS committee_inspections_manager_insert ON sst.committee_inspections;
CREATE POLICY committee_inspections_manager_insert ON sst.committee_inspections
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS committee_inspections_manager_update ON sst.committee_inspections;
CREATE POLICY committee_inspections_manager_update ON sst.committee_inspections
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ---------------------------------------------------------------------------
-- 5. Triggers de actualización y auditoría
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_committee_meetings_touch ON sst.committee_meetings;
CREATE TRIGGER trg_committee_meetings_touch
  BEFORE UPDATE ON sst.committee_meetings
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_trainings_touch ON sst.committee_trainings;
CREATE TRIGGER trg_committee_trainings_touch
  BEFORE UPDATE ON sst.committee_trainings
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_inspections_touch ON sst.committee_inspections;
CREATE TRIGGER trg_committee_inspections_touch
  BEFORE UPDATE ON sst.committee_inspections
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_meetings_audit ON sst.committee_meetings;
CREATE TRIGGER trg_committee_meetings_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_meetings
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_committee_trainings_audit ON sst.committee_trainings;
CREATE TRIGGER trg_committee_trainings_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_trainings
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_committee_inspections_audit ON sst.committee_inspections;
CREATE TRIGGER trg_committee_inspections_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_inspections
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
