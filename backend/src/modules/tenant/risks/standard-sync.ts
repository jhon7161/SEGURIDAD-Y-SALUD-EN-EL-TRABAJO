import type { PoolClient } from 'pg';

const STANDARD_CODE = '4.1.2';

interface SyncRow {
  id: string;
  status: string;
  payload: Record<string, unknown>;
}

/**
 * Mantiene el registro del estándar 4.1.2 sincronizado con la única matriz
 * GTC 45. No guarda filas de matriz: solo metadatos, participantes y conteos.
 * La matriz vive en sst.risk_assessments / sst.risk_controls.
 */
export async function syncStandard412(
  client: PoolClient,
  tenantId: string,
  userId: string,
): Promise<void> {
  const counts = await client.query<{
    risk_count: number;
    control_count: number;
    participant_names: string[] | null;
    latest_evaluation_date: string | null;
    latest_update_date: string | null;
    area_count: number;
  }>(
    `SELECT
       (
         SELECT count(*)::int
           FROM sst.risk_assessments r
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.status <> 'cerrado'
       ) AS risk_count,
       (
         SELECT count(*)::int
           FROM sst.risk_controls c
           JOIN sst.risk_assessments r ON r.id = c.risk_assessment_id
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.status <> 'cerrado'
       ) AS control_count,
       (
         SELECT max(r.evaluation_date)::text
           FROM sst.risk_assessments r
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.status <> 'cerrado'
       ) AS latest_evaluation_date,
       (
         SELECT max(r.updated_at)::text
           FROM sst.risk_assessments r
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.status <> 'cerrado'
       ) AS latest_update_date,
       (
         SELECT count(DISTINCT r.area_id)::int
           FROM sst.risk_assessments r
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.status <> 'cerrado'
            AND r.area_id IS NOT NULL
       ) AS area_count,
       (
         SELECT COALESCE(array_agg(DISTINCT name ORDER BY name), ARRAY[]::text[])
           FROM (
             SELECT e.first_name || ' ' || COALESCE(e.last_name, '') AS name
               FROM (
                 SELECT cm.employee_id
                   FROM sst.committee_members cm
                   JOIN sst.committees c ON c.id = cm.committee_id
                  WHERE c.tenant_id = $1
                    AND c.deleted_at IS NULL
                    AND cm.is_active = true
                 UNION
                 SELECT sr.employee_id
                   FROM sst.sst_responsibles sr
                  WHERE sr.tenant_id = $1
                    AND sr.is_current = true
                    AND sr.deleted_at IS NULL
                    AND (sr.end_date IS NULL OR sr.end_date >= CURRENT_DATE)
                    AND sr.employee_id IS NOT NULL
               ) source
               JOIN hr.employees e
                 ON e.id = source.employee_id
                AND e.deleted_at IS NULL
           ) participants
       ) AS participant_names`,
    [tenantId],
  );

  const riskCount = counts.rows[0]?.risk_count ?? 0;
  const controlCount = counts.rows[0]?.control_count ?? 0;
  const participants = counts.rows[0]?.participant_names ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const matrixDate =
    counts.rows[0]?.latest_evaluation_date?.slice(0, 10) ?? today;
  const updateDate =
    counts.rows[0]?.latest_update_date?.slice(0, 10) ?? today;
  const areaCount = counts.rows[0]?.area_count ?? 0;
  const participantsText = participants.join(', ');
  const findings = `Matriz GTC 45 con ${riskCount} peligro(s) valorado(s), ${controlCount} control(es) y ${participants.length} participante(s) de comités y responsable SST.`;

  const existing = await client.query<SyncRow>(
    `SELECT id, status, payload
       FROM sst.standard_records
      WHERE tenant_id = $1
        AND standard_code = $2
        AND deleted_at IS NULL`,
    [tenantId, STANDARD_CODE],
  );
  const previous = existing.rows[0] ?? null;
  const previousPayload = previous?.payload ?? {};

  const nextStatus =
    previous?.status === 'verified'
      ? 'verified'
      : riskCount > 0 && participants.length > 0
        ? 'complete'
        : riskCount > 0
          ? 'in_progress'
          : previous?.status === 'complete'
            ? 'complete'
            : 'draft';

  const payload: Record<string, unknown> = {
    ...previousPayload,
    source: 'gtc45',
    risk_count: riskCount,
    control_count: controlCount,
    participants: participantsText,
    participant_list: participants,
    participant_count: participants.length,
    matrix_date: matrixDate,
    update_date: updateDate,
    areas_covered: areaCount,
    findings,
    auto_synced_at: new Date().toISOString(),
  };
  delete payload.matrix_rows;
  delete payload.matrix_columns;

  const summary = findings;

  const changed =
    !previous ||
    previous.status !== nextStatus ||
    previousPayload.risk_count !== riskCount ||
    previousPayload.control_count !== controlCount ||
    JSON.stringify(
      previousPayload.participant_list ?? previousPayload.participants ?? [],
    ) !== JSON.stringify(participants) ||
    previousPayload.matrix_date !== matrixDate ||
    previousPayload.update_date !== updateDate ||
    previousPayload.areas_covered !== areaCount;

  // Evita escrituras y auditoría en cada lectura cuando no cambió nada
  // material. auto_synced_at no se actualiza si el resto sigue igual.
  if (previous && !changed) return;

  const saved = await client.query<{ id: string }>(
    `INSERT INTO sst.standard_records
       (tenant_id, standard_code, status, payload, summary, completed_at,
        created_by, updated_by, updated_at)
     VALUES ($1, $2, $3, $4::jsonb, $5,
             CASE WHEN $3 = 'complete' THEN now() ELSE NULL END,
             $6, $6, now())
     ON CONFLICT (tenant_id, standard_code) DO UPDATE SET
       status = EXCLUDED.status,
       payload = EXCLUDED.payload,
       summary = EXCLUDED.summary,
       completed_at = CASE
         WHEN EXCLUDED.status = 'complete'
           THEN COALESCE(sst.standard_records.completed_at, now())
         WHEN EXCLUDED.status = 'verified'
           THEN sst.standard_records.completed_at
         ELSE NULL
       END,
       updated_by = EXCLUDED.updated_by,
       updated_at = now()
     RETURNING id`,
    [
      tenantId,
      STANDARD_CODE,
      nextStatus,
      JSON.stringify(payload),
      summary,
      userId,
    ],
  );

  if (changed && saved.rows[0]) {
    await client.query(
      `INSERT INTO sst.standard_record_history
         (record_id, tenant_id, standard_code, status, payload, summary,
          changed_by)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
      [
        saved.rows[0].id,
        tenantId,
        STANDARD_CODE,
        nextStatus,
        JSON.stringify(payload),
        summary,
        userId,
      ],
    );
  }
}
