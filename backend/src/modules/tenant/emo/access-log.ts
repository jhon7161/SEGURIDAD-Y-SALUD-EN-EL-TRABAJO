import type { PoolClient } from 'pg';

export interface MedicalAccessActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export type MedicalAccessKind = 'list' | 'exam_detail' | 'document';

export interface MedicalAccessEvent {
  accessKind: MedicalAccessKind;
  employeeId?: string | null;
  examId?: string | null;
  documentKind?: 'ips' | 'recommendations' | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Registra una consulta al detalle clínico o una descarga de PDF de EMO.
 * Se escribe dentro de la misma transacción que autorizó el acceso.
 */
export async function logMedicalAccess(
  client: PoolClient,
  actor: MedicalAccessActor,
  event: MedicalAccessEvent,
): Promise<void> {
  await client.query(
    `INSERT INTO sst.medical_access_log
       (tenant_id, user_id, membership_id, employee_id, exam_id,
        access_kind, document_kind, metadata, request_id)
     VALUES ($1, $2, app.current_membership_id(), $3, $4, $5, $6, $7::jsonb, $8)`,
    [
      actor.tenantId,
      actor.userId,
      event.employeeId ?? null,
      event.examId ?? null,
      event.accessKind,
      event.documentKind ?? null,
      event.metadata ? JSON.stringify(event.metadata) : null,
      actor.requestId,
    ],
  );
}
