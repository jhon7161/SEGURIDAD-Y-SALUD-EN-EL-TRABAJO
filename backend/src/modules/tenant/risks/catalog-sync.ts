import type { PoolClient } from 'pg';
import type { RiskActor } from './service.js';
import { AppError } from '../../../lib/errors.js';
import type { CreateRiskAssessmentInput } from './schemas.js';

type Link = NonNullable<CreateRiskAssessmentInput['catalog_link']>;
const labels = [
  'Eliminación',
  'Sustitución',
  'Ingeniería',
  'Administrativos',
  'EPP',
];
export function proposalText(metadata: Record<string, unknown>) {
  const values = metadata.controls;
  if (
    Array.isArray(values) &&
    values.length === 5 &&
    values.every((v) => typeof v === 'string' && v.trim())
  ) {
    return values
      .map((v, i) => labels[i] + ': ' + v.trim().replace(/\n+/g, ' · '))
      .join('\n');
  }
  return typeof metadata.steps === 'string' ? metadata.steps.trim() : '';
}
export async function recordProposal(
  client: PoolClient,
  actor: RiskActor,
  id: string,
  hazard: string,
  link: Link,
  before: string | null,
  notes: string | null,
) {
  const { rows } = await client.query<{
    item_code: string;
    metadata: Record<string, unknown>;
    code: string;
  }>(
    `
 SELECT i.item_code,i.metadata,h.code FROM sst.sg_catalog_items i
 JOIN sst.hazard_catalog h ON h.id=$3 AND (h.owner_tenant_id IS NULL OR h.owner_tenant_id=$1)
 WHERE i.tenant_id=$1 AND i.id=$2 AND i.catalog_code='CAT-004' AND i.is_active AND i.deleted_at IS NULL FOR SHARE OF i`,
    [actor.tenantId, link.id, hazard],
  );
  const item = rows[0];
  if (
    !item ||
    !/^(PREV-|CUOC-)/.test(item.item_code) ||
    (item.item_code.startsWith('PREV-') &&
      item.item_code.slice(5).split(':')[0] !== item.code) ||
    proposalText(item.metadata) !== link.proposal ||
    (item.metadata.base && item.metadata.base !== item.code) ||
    before !== link.expected_notes
  )
    throw new AppError(
      'conflict',
      'La valoración o la ficha cambió. Actualiza y revisa las propuestas.',
      409,
    );
  const previous = await client.query<{ revision: number; item_id: string }>(
    `SELECT revision,item_id FROM sst.risk_catalog_revisions WHERE tenant_id=$1 AND assessment_id=$2 ORDER BY revision DESC LIMIT 1`,
    [actor.tenantId, id],
  );
  const last = previous.rows[0];
  if (
    (last?.revision ?? 0) !== link.revision ||
    (last && last.item_id !== link.id)
  )
    throw new AppError(
      'conflict',
      'La versión ya cambió. Actualiza antes de continuar.',
      409,
    );
  await client.query(
    `INSERT INTO sst.risk_catalog_revisions(tenant_id,assessment_id,revision,item_id,item_code,proposal,previous_notes,accepted_notes,author_id)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      actor.tenantId,
      id,
      link.revision + 1,
      link.id,
      item.item_code,
      link.proposal,
      before,
      notes,
      actor.userId,
    ],
  );
}
