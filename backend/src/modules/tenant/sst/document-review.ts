import { evidenceYearSql } from './evidence-policy.js';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { AppError } from '../../../lib/errors.js';
import { validateDeadlineAccounts } from './deadline-accounts.js';

export const reviewInput = z.discriminatedUnion('decision', [
  z.object({
    decision: z.literal('submit'),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9._-]{1,39}$/),
    owner: z.string().uuid().optional(),
  }),
  z.object({
    decision: z.enum(['approve', 'return']),
    note: z.string().trim().min(5).max(500),
  }),
]);
type Input = z.infer<typeof reviewInput>;
type Evidence = { id: string; standard_code: string; year: number; expired: boolean };
export async function applyDocumentReview(
  client: PoolClient,
  tenant: string,
  actor: string,
  file: Evidence,
  input: Input,
) {
  const args = [tenant, file.id];
  const existing = await client.query(
    `SELECT id,status,metadata FROM sst.management_records
 WHERE tenant_id=$1 AND deleted_at IS NULL AND record_type='archivo'
 AND metadata->>'source'='document_review' AND metadata->>'evidence_id'=$2 FOR UPDATE`,
    args,
  );
  const prior = existing.rows[0];
  if (input.decision === 'submit') {
    if (prior)
      throw new AppError('conflict', 'El archivo ya tiene versión.', 409);
    const owner = input.owner ?? actor;
    await validateDeadlineAccounts(client, tenant, [owner]);
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
      tenant + ':document:' + file.standard_code + ':' + input.code,
    ]);
    const series = await client.query(
      `SELECT count(*)::int AS n,bool_or(status='in_progress' AND EXISTS (
   SELECT 1 FROM sst.standard_evidence e WHERE e.tenant_id=$1 AND e.deleted_at IS NULL
   AND e.id::text=dr.metadata->>'evidence_id' AND ${evidenceYearSql}=$4
 )) AS pending
 FROM sst.management_records dr WHERE tenant_id=$1 AND record_type='archivo' AND deleted_at IS NULL
 AND metadata->>'source'='document_review' AND metadata->>'standard'=$2 AND metadata->>'code'=$3`,
      [tenant, file.standard_code, input.code, file.year],
    );
    if (series.rows[0].pending)
      throw new AppError(
        'conflict',
        'Resuelve primero la versión en revisión de este código.',
        409,
      );
    const metadata = {
      source: 'document_review',
      standard: file.standard_code,
      code: input.code,
      version: series.rows[0].n + 1,
      evidence_id: file.id,
    };
    await client.query(
      `INSERT INTO sst.management_records(tenant_id,record_type,title,standard_codes,status,progress,responsible_user_id,metadata,created_by)
 VALUES($1,'archivo','Control documental','{}'::text[],'in_progress',0,$2,$3::jsonb,$4)`,
      [tenant, owner, JSON.stringify(metadata), actor],
    );
  } else {
    if (!prior || prior.status !== 'in_progress')
      throw new AppError(
        'conflict',
        'Esta versión no está pendiente de revisión.',
        409,
      );
    if (input.decision === 'approve' && file.expired)
      throw new AppError(
        'bad_request',
        'No se puede aprobar una evidencia vencida.',
        400,
      );
    await client.query(
      `UPDATE sst.management_records SET status=$3,progress=100,updated_at=now(),
 metadata=metadata||jsonb_build_object('reviewer',$4::text,'note',$5::text,'decided_at',now())
 WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL`,
      [
        tenant,
        prior.id,
        input.decision === 'approve' ? 'verified' : 'cancelled',
        actor,
        input.note,
      ],
    );
  }
  return { ok: true };
}
