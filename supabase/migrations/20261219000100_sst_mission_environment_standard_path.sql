-- La misión mensual de entorno saludable ahora abre el estándar 3.1.8
-- en lugar de la página retirada /app/sst/entorno-saludable.
UPDATE sst.mission_templates
   SET action_path = '/app/sst/cumplimiento/estandares/3.1.8?tab=registro&from=ruta&fase=hacer',
       updated_at = now()
 WHERE code = 'monthly.environment';
