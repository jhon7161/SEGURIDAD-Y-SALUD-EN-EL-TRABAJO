import type { Pool } from 'pg';
import { setPlatformContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  ComplianceTemplateInput,
  ComplianceTemplateUpdateInput,
} from '../../tenant/compliance-annual/schemas.js';

export interface PlatformActor {
  userId: string;
  requestId: string;
}

const TEMPLATE_COLUMNS = `
  id, code, area, category, title, description, legal_norm, legal_article,
  legal_url, source_type, source_key, responsible_role, default_due_month,
  default_due_day, recurrence, evidence_hint, action_path, steps, active,
  sort_order, created_at, updated_at
`;

export async function listComplianceTemplates(
  pool: Pool,
  actor: PlatformActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      const result = await client.query(
        `SELECT ${TEMPLATE_COLUMNS}
           FROM compliance.templates
          ORDER BY active DESC, sort_order ASC, code ASC`,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createComplianceTemplate(
  pool: Pool,
  actor: PlatformActor,
  input: ComplianceTemplateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      const result = await client.query(
        `INSERT INTO compliance.templates
           (code, area, category, title, description, legal_norm, legal_article,
            legal_url, source_type, source_key, responsible_role,
            default_due_month, default_due_day, recurrence, evidence_hint,
            action_path, steps, active, sort_order, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18,$19,$20)
         RETURNING ${TEMPLATE_COLUMNS}`,
        [
          input.code,
          input.area,
          input.category ?? null,
          input.title,
          input.description ?? null,
          input.legal_norm ?? null,
          input.legal_article ?? null,
          input.legal_url ?? null,
          input.source_type,
          input.source_key ?? null,
          input.responsible_role ?? null,
          input.default_due_month ?? null,
          input.default_due_day ?? null,
          input.recurrence,
          input.evidence_hint ?? null,
          input.action_path ?? null,
          JSON.stringify(input.steps ?? []),
          input.active,
          input.sort_order,
          actor.userId,
        ],
      );
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateComplianceTemplate(
  pool: Pool,
  actor: PlatformActor,
  id: string,
  input: ComplianceTemplateUpdateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);
      const fields: string[] = [];
      const values: unknown[] = [];
      const push = (column: string, value: unknown, cast = '') => {
        values.push(value);
        fields.push(`${column} = $${values.length}${cast}`);
      };
      const entries: Array<[keyof ComplianceTemplateUpdateInput, string, string?]> = [
        ['code', 'code'],
        ['area', 'area'],
        ['category', 'category'],
        ['title', 'title'],
        ['description', 'description'],
        ['legal_norm', 'legal_norm'],
        ['legal_article', 'legal_article'],
        ['legal_url', 'legal_url'],
        ['source_type', 'source_type'],
        ['source_key', 'source_key'],
        ['responsible_role', 'responsible_role'],
        ['default_due_month', 'default_due_month'],
        ['default_due_day', 'default_due_day'],
        ['recurrence', 'recurrence'],
        ['evidence_hint', 'evidence_hint'],
        ['action_path', 'action_path'],
        ['steps', 'steps', '::jsonb'],
        ['active', 'active'],
        ['sort_order', 'sort_order'],
      ];
      for (const [key, column, cast] of entries) {
        if (input[key] === undefined) continue;
        const value = key === 'steps' ? JSON.stringify(input[key]) : input[key];
        push(column, value, cast);
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Envía al menos un campo', 400);
      }
      values.push(actor.userId);
      const userParam = `$${values.length}`;
      fields.push(`updated_by = ${userParam}`, 'updated_at = now()');
      values.push(id);
      const result = await client.query(
        `UPDATE compliance.templates
            SET ${fields.join(', ')}
          WHERE id = $${values.length}
          RETURNING ${TEMPLATE_COLUMNS}`,
        values,
      );
      if (!result.rows[0]) {
        throw new AppError('not_found', 'Plantilla no encontrada', 404);
      }
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
