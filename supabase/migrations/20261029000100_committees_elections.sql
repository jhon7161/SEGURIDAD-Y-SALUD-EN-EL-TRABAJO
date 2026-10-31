-- ============================================================================
-- VAMOSTIO · SST · Comités, elecciones y actas
--
-- COPASST: Resolución 2013 de 1986 / Decreto 1072 de 2015.
-- Comité de Convivencia Laboral: Resolución 3461 de 2025.
--
-- Flujo: borrador -> postulación -> votación -> cierre -> conformación.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE sst.committee_type AS ENUM ('copasst', 'convivencia');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.committee_status AS ENUM (
    'draft', 'nominations', 'voting', 'closed', 'conformed', 'cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.committee_party AS ENUM ('employer', 'worker');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.committee_seat AS ENUM ('principal', 'alternate');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.committee_role AS ENUM ('president', 'secretary', 'member', 'alternate');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.committee_candidate_status AS ENUM (
    'nominated', 'approved', 'rejected', 'withdrawn'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.committee_act_type AS ENUM ('conformacion', 'reunion');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- 2. Helper de autoservicio: colaborador del usuario autenticado
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.current_employee_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT e.id
    FROM hr.employees e
   WHERE e.tenant_id = app.current_tenant_id()
     AND e.user_id = app.current_user_id()
     AND e.deleted_at IS NULL
   ORDER BY e.created_at
   LIMIT 1;
$$;

COMMENT ON FUNCTION app.current_employee_id() IS
  'Colaborador vinculado al usuario autenticado en la empresa actual.';

-- ---------------------------------------------------------------------------
-- 3. Comités y elecciones
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.committees (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  type                  sst.committee_type NOT NULL,
  year                  integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  period_start          date NOT NULL,
  period_end            date NOT NULL,
  status                sst.committee_status NOT NULL DEFAULT 'draft',
  worker_count          integer NOT NULL CHECK (worker_count >= 0),
  principals_per_party  integer NOT NULL CHECK (principals_per_party >= 0),
  alternates_per_party  integer NOT NULL CHECK (alternates_per_party >= 0),
  legal_mode            text NOT NULL DEFAULT 'legal'
                        CHECK (legal_mode IN ('legal', 'voluntary', 'vigia')),
  notes                 text,
  created_by            uuid REFERENCES auth.users(id),
  updated_by            uuid REFERENCES auth.users(id),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  UNIQUE (tenant_id, type, year),
  CHECK (period_end > period_start)
);

CREATE INDEX IF NOT EXISTS idx_committees_tenant_year
  ON sst.committees (tenant_id, year DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_committees_tenant_type
  ON sst.committees (tenant_id, type) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.committee_elections (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id          uuid NOT NULL UNIQUE REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id             uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  nominations_open_at   timestamptz,
  nominations_close_at  timestamptz,
  voting_open_at        timestamptz,
  voting_close_at       timestamptz,
  voter_roll_count      integer NOT NULL DEFAULT 0 CHECK (voter_roll_count >= 0),
  votes_cast            integer NOT NULL DEFAULT 0 CHECK (votes_cast >= 0),
  results               jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_committee_elections_tenant
  ON sst.committee_elections (tenant_id);

CREATE TABLE IF NOT EXISTS sst.committee_candidates (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id      uuid NOT NULL REFERENCES sst.committee_elections(id) ON DELETE CASCADE,
  committee_id     uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id        uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id      uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  party            sst.committee_party NOT NULL DEFAULT 'worker',
  status           sst.committee_candidate_status NOT NULL DEFAULT 'nominated',
  photo_path       text,
  photo_file_name  text,
  bio              text,
  motivation       text,
  votes_count      integer NOT NULL DEFAULT 0 CHECK (votes_count >= 0),
  nominated_by     uuid REFERENCES auth.users(id),
  approved_by      uuid REFERENCES auth.users(id),
  approved_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  UNIQUE (election_id, employee_id),
  UNIQUE (id, election_id)
);

CREATE INDEX IF NOT EXISTS idx_committee_candidates_election
  ON sst.committee_candidates (election_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_committee_candidates_employee
  ON sst.committee_candidates (tenant_id, employee_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sst.committee_votes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id       uuid NOT NULL REFERENCES sst.committee_elections(id) ON DELETE CASCADE,
  committee_id      uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  voter_employee_id uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  candidate_id      uuid NOT NULL,
  voted_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (election_id, voter_employee_id),
  FOREIGN KEY (candidate_id, election_id)
    REFERENCES sst.committee_candidates(id, election_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_committee_votes_election
  ON sst.committee_votes (election_id);
CREATE INDEX IF NOT EXISTS idx_committee_votes_candidate
  ON sst.committee_votes (candidate_id);

CREATE TABLE IF NOT EXISTS sst.committee_members (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id  uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id   uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  party         sst.committee_party NOT NULL,
  seat          sst.committee_seat NOT NULL,
  role          sst.committee_role NOT NULL DEFAULT 'member',
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (committee_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_committee_members_committee
  ON sst.committee_members (committee_id);

CREATE TABLE IF NOT EXISTS sst.committee_acts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id  uuid NOT NULL REFERENCES sst.committees(id) ON DELETE CASCADE,
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  act_number    text NOT NULL,
  act_type      sst.committee_act_type NOT NULL DEFAULT 'conformacion',
  act_date      date NOT NULL,
  title         text NOT NULL,
  content       text NOT NULL,
  file_path     text,
  file_name     text,
  created_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (committee_id, act_number)
);

CREATE INDEX IF NOT EXISTS idx_committee_acts_committee
  ON sst.committee_acts (committee_id);

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE sst.committees ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.committee_acts ENABLE ROW LEVEL SECURITY;

CREATE POLICY committees_member_select ON sst.committees
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

CREATE POLICY committees_manager_insert ON sst.committees
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY committees_manager_update ON sst.committees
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

CREATE POLICY committee_elections_member_select ON sst.committee_elections
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

CREATE POLICY committee_elections_manager_insert ON sst.committee_elections
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY committee_elections_manager_update ON sst.committee_elections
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

CREATE POLICY committee_candidates_member_select ON sst.committee_candidates
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND deleted_at IS NULL
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

CREATE POLICY committee_candidates_manager_insert ON sst.committee_candidates
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY committee_candidates_manager_update ON sst.committee_candidates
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

CREATE POLICY committee_candidates_self_insert ON sst.committee_candidates
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND party = 'worker'
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1
        FROM sst.committees c
       WHERE c.id = committee_id
         AND c.tenant_id = app.current_tenant_id()
         AND c.status = 'nominations'
         AND c.deleted_at IS NULL
    )
  );

CREATE POLICY committee_votes_self_select ON sst.committee_votes
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.manage')
      OR voter_employee_id = app.current_employee_id()
    )
  );

CREATE POLICY committee_votes_self_insert ON sst.committee_votes
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND voter_employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1
        FROM sst.committees c
       WHERE c.id = committee_id
         AND c.tenant_id = app.current_tenant_id()
         AND c.status = 'voting'
         AND c.deleted_at IS NULL
    )
    AND EXISTS (
      SELECT 1
        FROM sst.committee_candidates cand
       WHERE cand.id = candidate_id
         AND cand.election_id = election_id
         AND cand.tenant_id = app.current_tenant_id()
         AND cand.party = 'worker'
         AND cand.status = 'approved'
         AND cand.deleted_at IS NULL
    )
  );

CREATE POLICY committee_members_member_select ON sst.committee_members
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

CREATE POLICY committee_members_manager_insert ON sst.committee_members
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY committee_members_manager_update ON sst.committee_members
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

CREATE POLICY committee_acts_member_select ON sst.committee_acts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR app.current_employee_id() IS NOT NULL
    )
  );

CREATE POLICY committee_acts_manager_insert ON sst.committee_acts
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY committee_acts_manager_update ON sst.committee_acts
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
DROP TRIGGER IF EXISTS trg_committees_touch ON sst.committees;
CREATE TRIGGER trg_committees_touch
  BEFORE UPDATE ON sst.committees
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_elections_touch ON sst.committee_elections;
CREATE TRIGGER trg_committee_elections_touch
  BEFORE UPDATE ON sst.committee_elections
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_candidates_touch ON sst.committee_candidates;
CREATE TRIGGER trg_committee_candidates_touch
  BEFORE UPDATE ON sst.committee_candidates
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_members_touch ON sst.committee_members;
CREATE TRIGGER trg_committee_members_touch
  BEFORE UPDATE ON sst.committee_members
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committee_acts_touch ON sst.committee_acts;
CREATE TRIGGER trg_committee_acts_touch
  BEFORE UPDATE ON sst.committee_acts
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_committees_audit ON sst.committees;
CREATE TRIGGER trg_committees_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committees
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_committee_elections_audit ON sst.committee_elections;
CREATE TRIGGER trg_committee_elections_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_elections
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_committee_candidates_audit ON sst.committee_candidates;
CREATE TRIGGER trg_committee_candidates_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_candidates
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_committee_members_audit ON sst.committee_members;
CREATE TRIGGER trg_committee_members_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_members
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_committee_acts_audit ON sst.committee_acts;
CREATE TRIGGER trg_committee_acts_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.committee_acts
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
