-- ============================================================================
-- Foto del perfil del colaborador
-- ============================================================================
BEGIN;

ALTER TABLE hr.employees
  ADD COLUMN IF NOT EXISTS photo_path text,
  ADD COLUMN IF NOT EXISTS photo_file_name text;

COMMENT ON COLUMN hr.employees.photo_path IS
  'Ruta de la foto del colaborador en el bucket employee-documents.';
COMMENT ON COLUMN hr.employees.photo_file_name IS
  'Nombre original del archivo de la foto del colaborador.';

COMMIT;
