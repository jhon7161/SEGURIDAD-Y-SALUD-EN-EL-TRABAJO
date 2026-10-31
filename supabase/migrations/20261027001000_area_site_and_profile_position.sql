-- Relación área → sede y perfil de cargo → cargo.

-- Asignar la sede principal al área existente sin sede.
UPDATE core.areas a
   SET site_id = (
     SELECT s.id FROM core.sites s
      WHERE s.tenant_id = a.tenant_id AND s.is_main AND s.deleted_at IS NULL
      LIMIT 1
   )
 WHERE a.site_id IS NULL AND a.deleted_at IS NULL;

-- Un perfil de cargo puede estar vinculado a un cargo de la estructura.
ALTER TABLE hr.job_profiles
  ADD COLUMN IF NOT EXISTS position_id uuid REFERENCES core.positions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_job_profiles_position
  ON hr.job_profiles(position_id) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_job_profiles_position
  ON hr.job_profiles(tenant_id, position_id)
  WHERE position_id IS NOT NULL AND deleted_at IS NULL;
