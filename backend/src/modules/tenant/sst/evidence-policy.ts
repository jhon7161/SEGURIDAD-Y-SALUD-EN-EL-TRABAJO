// Consultas con alias e. La vigencia contable puede diferir de la fecha de firma.
export const evidenceYearSql = `COALESCE(e.year,
  EXTRACT(YEAR FROM COALESCE(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int)`;
export const bogotaDateSql = "(now() AT TIME ZONE 'America/Bogota')::date";

// Un documento sin control de versiones mantiene la regla de soporte directo.
// Una revisión iniciada requiere aprobación. Se conserva la última aprobada
// hasta que se apruebe otra de la misma serie, empresa, estándar y vigencia.
export const evidenceBlockSql = `CASE
  WHEN NULLIF(btrim(e.file_path),'') IS NULL OR NOT app.sst_evidence_object_present(e.id) THEN 'missing_file'
  WHEN e.signed_date > ${bogotaDateSql} THEN 'future'
  WHEN e.expires_at < ${bogotaDateSql} THEN 'expired'
  ELSE (
    SELECT CASE
      WHEN dr.status = 'cancelled' THEN 'returned'
      WHEN dr.status IS DISTINCT FROM 'verified' THEN 'pending'
      WHEN EXISTS (
        SELECT 1 FROM sst.management_records newer
        JOIN sst.standard_evidence next_file
          ON next_file.tenant_id = newer.tenant_id
         AND next_file.id::text = newer.metadata->>'evidence_id'
         AND next_file.standard_code = e.standard_code AND next_file.deleted_at IS NULL
         AND app.sst_evidence_object_present(next_file.id)
         AND COALESCE(next_file.year, EXTRACT(YEAR FROM COALESCE(next_file.signed_date,
            (next_file.created_at AT TIME ZONE 'America/Bogota')::date))::int) = ${evidenceYearSql}
        WHERE newer.tenant_id = dr.tenant_id AND newer.deleted_at IS NULL
          AND newer.record_type = 'archivo' AND newer.status = 'verified'
          AND newer.metadata->>'source' = 'document_review'
          AND newer.metadata->>'code' = dr.metadata->>'code'
          AND newer.metadata->>'standard' = dr.metadata->>'standard'
          AND jsonb_typeof(newer.metadata->'version') = 'number'
          AND newer.metadata->'version' > dr.metadata->'version'
          AND (next_file.signed_date IS NULL OR next_file.signed_date <= ${bogotaDateSql})
      ) THEN 'superseded'
    END
    FROM sst.management_records dr
    WHERE dr.tenant_id = e.tenant_id AND dr.deleted_at IS NULL
      AND dr.record_type = 'archivo' AND dr.metadata->>'source' = 'document_review'
      AND dr.metadata->>'evidence_id' = e.id::text
    ORDER BY dr.created_at DESC, dr.id DESC LIMIT 1
  )
END`;
