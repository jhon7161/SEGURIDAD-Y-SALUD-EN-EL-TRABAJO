-- No inferir acuses ni modificar las evaluaciones históricas.
-- NOT VALID conserva los acuses previos y exige la publicación desde esta versión.
ALTER TABLE sst.policy_acknowledgements
  ADD CONSTRAINT policy_acknowledgements_publication_fk
  FOREIGN KEY (tenant_id, standard_code, policy_version)
  REFERENCES sst.policy_publications (tenant_id, standard_code, version)
  NOT VALID;

-- Fastify usa el contexto transaccional de la empresa. El rol de aplicación
-- no recibe SELECT sobre Storage, rutas de terceros ni contenido de archivos.
CREATE OR REPLACE FUNCTION app.sst_evidence_object_present(p_evidence uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1 FROM sst.standard_evidence e
    JOIN storage.objects o ON o.bucket_id = 'sst-evidence' AND o.name = e.file_path
    WHERE e.id = p_evidence AND e.tenant_id = app.current_tenant_id()
      AND app.current_user_id() IS NOT NULL
      AND (auth.uid() IS NULL OR auth.uid() = app.current_user_id())
      AND app.has_permission('sst.read')
      AND e.deleted_at IS NULL
      AND split_part(e.file_path, '/', 1) = e.tenant_id::text
  )
$$;
REVOKE ALL ON FUNCTION app.sst_evidence_object_present(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app.sst_evidence_object_present(uuid) TO app_backend;

-- Fijar la vigencia al crear un registro. Una reprogramación futura no lo
-- mueve por sí sola al plan del año siguiente. No se reescribe el histórico.
CREATE OR REPLACE FUNCTION app.sst_new_management_year()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $$
BEGIN
  IF nullif(NEW.metadata->>'year','') IS NULL THEN
    NEW.metadata := coalesce(NEW.metadata, '{}'::jsonb) || jsonb_build_object(
      'year', CASE WHEN NEW.metadata->>'sve_year' ~ '^(20[2-9][0-9]|2100)$'
        THEN (NEW.metadata->>'sve_year')::int
        ELSE extract(year FROM coalesce(NEW.due_date, NEW.start_date,
           (NEW.created_at AT TIME ZONE 'America/Bogota')::date))::int END);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.sst_new_management_year() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sst_new_management_year BEFORE INSERT ON sst.management_records
  FOR EACH ROW EXECUTE FUNCTION app.sst_new_management_year();
-- Recuperar únicamente la publicación anterior de la demo que ya constaba
-- íntegra en el historial antes del primer acuse. No crear o cambiar acuses.
WITH missing AS (
  SELECT a.tenant_id, a.standard_code, a.policy_version, min(a.acknowledged_at) AS first_ack
  FROM sst.policy_acknowledgements a
  JOIN core.tenants t ON t.id=a.tenant_id AND t.slug='demo-integral'
  WHERE a.standard_code='2.1.1' AND NOT EXISTS (
    SELECT 1 FROM sst.policy_publications p WHERE p.tenant_id=a.tenant_id
      AND p.standard_code=a.standard_code AND p.version=a.policy_version)
  GROUP BY 1,2,3
), source AS (
  SELECT h.*, m.policy_version, (h.payload->>'published_at')::timestamptz AS published,
         count(*) OVER (PARTITION BY h.tenant_id,h.standard_code,m.policy_version) AS matches
  FROM missing m JOIN sst.standard_record_history h ON h.tenant_id=m.tenant_id
     AND h.standard_code=m.standard_code AND h.payload->>'policy_version'=m.policy_version
  WHERE h.created_at <= m.first_ack AND h.status='complete' AND h.changed_by IS NOT NULL
    AND h.payload->>'published_at' IS NOT NULL AND h.payload->>'policy_date' IS NOT NULL
    AND nullif(btrim(h.payload->>'signed_by'),'') IS NOT NULL
    AND nullif(btrim(h.payload->>'policy_summary'),'') IS NOT NULL
    AND (h.payload->>'published_at')::timestamptz <= m.first_ack
)
INSERT INTO sst.policy_publications
 (tenant_id,standard_code,version,summary,policy_date,signed_by,published_at,published_by,payload)
SELECT h.tenant_id,h.standard_code,h.policy_version,h.payload->>'policy_summary',
       (h.payload->>'policy_date')::date,h.payload->>'signed_by',h.published,h.changed_by,h.payload
FROM source h
WHERE h.matches=1 AND abs(extract(epoch FROM (h.published-h.created_at)))<2
  AND EXISTS (SELECT 1 FROM sst.policy_publications p
    WHERE p.tenant_id=h.tenant_id AND p.standard_code=h.standard_code AND p.published_at>h.published)
ON CONFLICT (tenant_id,standard_code,version) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM sst.policy_acknowledgements a WHERE NOT EXISTS (
      SELECT FROM sst.policy_publications p WHERE p.tenant_id=a.tenant_id
      AND p.standard_code=a.standard_code AND p.version=a.policy_version)
  ) THEN
    ALTER TABLE sst.policy_acknowledgements VALIDATE CONSTRAINT policy_acknowledgements_publication_fk;
  END IF;
END $$;
