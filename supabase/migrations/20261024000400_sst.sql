-- ============================================================================
-- VAMOSTIO · Bloque 1 · 04 · Catálogo de estándares y perfil SST
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Catálogo de los 60 estándares mínimos (Resolución 0312 de 2019)
-- ---------------------------------------------------------------------------
CREATE TABLE sst.standards_catalog (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code              text NOT NULL UNIQUE,
  title             text NOT NULL,
  domain            sst.std_domain NOT NULL,
  description       text NOT NULL,
  applicable_to     text[] NOT NULL DEFAULT '{}',
  std_set_small     boolean NOT NULL DEFAULT false,
  std_set_medium    boolean NOT NULL DEFAULT false,
  std_set_large     boolean NOT NULL DEFAULT false,
  evidence_types    text[] NOT NULL DEFAULT '{}',
  severity_default  sst.finding_severity NOT NULL DEFAULT 'mayor',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz
);

CREATE INDEX idx_std_catalog_domain ON sst.standards_catalog (domain) WHERE deleted_at IS NULL;
CREATE INDEX idx_std_catalog_sets ON sst.standards_catalog (std_set_small, std_set_medium, std_set_large)
  WHERE deleted_at IS NULL;

COMMENT ON COLUMN sst.standards_catalog.std_set_small IS
  'Pertenece al set de 7 estándares (1-10 trabajadores, riesgo I-III).';
COMMENT ON COLUMN sst.standards_catalog.std_set_medium IS
  'Pertenece al set de 21 estándares (11-50 trabajadores, riesgo I-III).';
COMMENT ON COLUMN sst.standards_catalog.std_set_large IS
  'Pertenece al set de 60 estándares (más de 50 trabajadores o riesgo IV-V).';

-- ---------------------------------------------------------------------------
-- Perfil SST calculado por empresa
-- ---------------------------------------------------------------------------
CREATE TABLE sst.tenant_profiles (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL UNIQUE REFERENCES core.tenants(id) ON DELETE CASCADE,
  risk_level                app.risk_level NOT NULL,
  worker_count              integer NOT NULL CHECK (worker_count >= 0),
  applicable_standard_count integer NOT NULL CHECK (applicable_standard_count IN (7, 21, 60)),
  standard_set              app.standard_set NOT NULL,
  computed_at               timestamptz NOT NULL DEFAULT now(),
  computed_by               uuid REFERENCES auth.users(id),
  rationale                 text,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE sst.tenant_profiles IS
  'Set legal aplicable según trabajadores activos reales y riesgo de la empresa.';

-- ---------------------------------------------------------------------------
-- Estándares aplicables por empresa (materialización del set legal)
-- ---------------------------------------------------------------------------
CREATE TABLE sst.tenant_standards (
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_id     uuid NOT NULL REFERENCES sst.standards_catalog(id) ON DELETE CASCADE,
  is_applicable   boolean NOT NULL DEFAULT true,
  source          text NOT NULL DEFAULT 'computed'
                  CHECK (source IN ('computed', 'plan', 'manual')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, standard_id)
);

CREATE INDEX idx_tenant_standards_tenant ON sst.tenant_standards (tenant_id);

COMMIT;
