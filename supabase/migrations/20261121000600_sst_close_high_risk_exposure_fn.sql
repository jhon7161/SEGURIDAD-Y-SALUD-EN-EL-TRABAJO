-- Cierra la exposición de alto riesgo cuando el colaborador se desvincula.
-- Se ejecuta como SECURITY DEFINER para que funcione aunque el usuario de TH no
-- tenga permiso sst.manage. El registro y sus mediciones se conservan.
BEGIN;

CREATE OR REPLACE FUNCTION app.close_high_risk_exposure(
  p_tenant_id uuid,
  p_employee_id uuid,
  p_end_date date,
  p_reason text,
  p_notes text,
  p_actor_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE sst.standard_records
     SET payload = jsonb_set(
           payload,
           '{workers}',
           (
             SELECT coalesce(
               jsonb_agg(
                 CASE
                   WHEN worker->>'employee_id' = p_employee_id::text
                     AND coalesce(worker->>'end_date', '') = ''
                   THEN worker || jsonb_build_object(
                     'end_date', p_end_date::text,
                     'closure_reason', p_reason,
                     'closure_notes', p_notes
                   )
                   ELSE worker
                 END
               ),
               '[]'::jsonb
             )
               FROM jsonb_array_elements(
                 coalesce(payload->'workers', '[]'::jsonb)
               ) AS worker
           ),
           true
         ),
         updated_by = coalesce(p_actor_id, updated_by),
         updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND standard_code = '1.1.5'
     AND deleted_at IS NULL
     AND jsonb_typeof(payload->'workers') = 'array';

  UPDATE sst.high_risk_workers
     SET end_date = p_end_date,
         status = 'inactive',
         closure_reason = p_reason,
         closure_notes = p_notes,
         updated_at = now()
   WHERE tenant_id = p_tenant_id
     AND employee_id = p_employee_id
     AND deleted_at IS NULL
     AND end_date IS NULL;
END;
$function$;

REVOKE ALL ON FUNCTION app.close_high_risk_exposure(uuid, uuid, date, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.close_high_risk_exposure(uuid, uuid, date, text, text, uuid) TO app_backend;

COMMIT;
