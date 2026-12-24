-- Unifica la navegación de los 60 estándares con la página de componente
-- dedicado. Antes había rutas legadas que perdían el código del estándar.
BEGIN;

UPDATE sst.standards_catalog
   SET action_path = '/app/sst/cumplimiento/estandares/' || code,
       action_label = 'Abrir estándar',
       updated_at = now()
 WHERE deleted_at IS NULL;

UPDATE sst.standard_workspace_definitions
   SET module_path = '/app/sst/cumplimiento/estandares/' || standard_code,
       updated_at = now()
 WHERE is_active;

COMMIT;
