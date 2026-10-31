-- ============================================================================
-- VAMOSTIO · Bloque 1 · 03 · Colaboradores y contratos
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Colaboradores
-- ---------------------------------------------------------------------------
CREATE TABLE hr.employees (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id                   uuid NOT NULL REFERENCES core.sites(id) ON DELETE RESTRICT,
  area_id                   uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  position_id               uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  external_code             text,
  document_type             app.document_type NOT NULL,
  document_number           text NOT NULL,
  first_name                text NOT NULL,
  middle_name               text,
  last_name                 text,
  birth_date                date,
  gender                    text CHECK (gender IN ('M', 'F', 'OTHER', 'UNSPECIFIED')),
  email                     citext,
  phone                     text,
  emergency_contact_name    text,
  emergency_contact_phone   text,
  home_address              text,
  city                      text,
  department                text,
  employment_status         app.employment_status NOT NULL DEFAULT 'active',
  hire_date                 date,
  termination_date          date,
  termination_reason        text,
  user_id                   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  created_by                uuid REFERENCES auth.users(id),
  updated_by                uuid REFERENCES auth.users(id),
  deleted_at                timestamptz,
  CONSTRAINT employees_termination_dates
    CHECK (termination_date IS NULL OR hire_date IS NULL OR termination_date >= hire_date)
);

CREATE UNIQUE INDEX uq_employees_tenant_document
  ON hr.employees (tenant_id, document_type, document_number) WHERE deleted_at IS NULL;
CREATE INDEX idx_employees_tenant_status
  ON hr.employees (tenant_id, employment_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_employees_site
  ON hr.employees (tenant_id, site_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_employees_user
  ON hr.employees (user_id) WHERE user_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_employees_email
  ON hr.employees (tenant_id, email) WHERE email IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_employees_name_trgm
  ON hr.employees USING gin ((first_name || ' ' || last_name) gin_trgm_ops);

COMMENT ON COLUMN hr.employees.site_id IS
  'Sede principal del colaborador. Las sedes adicionales viven en hr.employee_sites.';
COMMENT ON COLUMN hr.employees.user_id IS
  'Usuario de Supabase Auth asociado, si el colaborador tiene acceso a la plataforma.';

-- ---------------------------------------------------------------------------
-- Sedes adicionales / asignaciones multi-sede
-- ---------------------------------------------------------------------------
CREATE TABLE hr.employee_sites (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  site_id         uuid NOT NULL REFERENCES core.sites(id) ON DELETE CASCADE,
  is_primary      boolean NOT NULL DEFAULT false,
  start_date      date,
  end_date        date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  CONSTRAINT employee_sites_dates
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX uq_employee_sites
  ON hr.employee_sites (employee_id, site_id);
CREATE UNIQUE INDEX uq_employee_primary_site
  ON hr.employee_sites (employee_id) WHERE is_primary;
CREATE INDEX idx_employee_sites_site
  ON hr.employee_sites (tenant_id, site_id);

-- ---------------------------------------------------------------------------
-- Contratos (vigencias laborales)
-- ---------------------------------------------------------------------------
CREATE TABLE hr.contracts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  site_id         uuid NOT NULL REFERENCES core.sites(id) ON DELETE RESTRICT,
  contract_number text,
  contract_type   app.contract_type NOT NULL,
  start_date      date NOT NULL,
  end_date        date,
  base_salary_cop numeric(14,2) CHECK (base_salary_cop IS NULL OR base_salary_cop >= 0),
  salary_period   text NOT NULL DEFAULT 'monthly'
                  CHECK (salary_period IN ('monthly', 'biweekly', 'weekly', 'hourly')),
  work_mode       text NOT NULL DEFAULT 'onsite'
                  CHECK (work_mode IN ('onsite', 'remote', 'hybrid')),
  status          app.contract_status NOT NULL DEFAULT 'draft',
  signed_at       timestamptz,
  document_path   text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz,
  CONSTRAINT contracts_dates
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX uq_contracts_number
  ON hr.contracts (tenant_id, contract_number)
  WHERE contract_number IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX uq_contracts_active_employee
  ON hr.contracts (employee_id)
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX idx_contracts_tenant_status
  ON hr.contracts (tenant_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_contracts_employee
  ON hr.contracts (employee_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_contracts_site
  ON hr.contracts (tenant_id, site_id) WHERE deleted_at IS NULL;

COMMENT ON TABLE hr.contracts IS
  'Vigencias contractuales. Un colaborador solo puede tener un contrato activo a la vez.';
COMMENT ON COLUMN hr.contracts.status IS
  'Solo los contratos activos y vigentes cuentan para licencias y estándares.';

-- ---------------------------------------------------------------------------
-- Documentos laborales (metadatos; el binario vive en Storage)
-- ---------------------------------------------------------------------------
CREATE TABLE hr.employee_documents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  document_type   text NOT NULL,
  file_name       text NOT NULL,
  storage_path    text NOT NULL,
  mime_type       text,
  size_bytes      bigint CHECK (size_bytes IS NULL OR size_bytes >= 0),
  uploaded_by     uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX idx_employee_documents_employee
  ON hr.employee_documents (tenant_id, employee_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_employee_documents_path
  ON hr.employee_documents (storage_path) WHERE deleted_at IS NULL;

COMMIT;
