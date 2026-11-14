import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CommunicationChannelInput,
  CommunicationReportInput,
  UpdateCommunicationChannelInput,
  UpdateCommunicationReportInput,
} from './communication-schemas.js';

export interface CommunicationActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId?: string | null;
}

const CHANNEL_COLUMNS = `
  id, kind, label, value, description, is_default, is_active, sort_order,
  created_at::text, updated_at::text
`;

export async function listCommunicationChannels(
  pool: Pool,
  actor: CommunicationActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query(
        `SELECT ${CHANNEL_COLUMNS}
           FROM sst.communication_channels
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY is_default DESC, sort_order, label`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCommunicationChannel(
  pool: Pool,
  actor: CommunicationActor,
  input: CommunicationChannelInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query(
        `INSERT INTO sst.communication_channels
           (tenant_id, kind, label, value, description, sort_order, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING ${CHANNEL_COLUMNS}`,
        [
          actor.tenantId,
          input.kind,
          input.label,
          input.value,
          input.description ?? null,
          input.sort_order ?? 0,
          actor.userId,
        ],
      );
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCommunicationChannel(
  pool: Pool,
  actor: CommunicationActor,
  id: string,
  input: UpdateCommunicationChannelInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      for (const key of [
        'kind',
        'label',
        'value',
        'description',
        'sort_order',
        'is_active',
      ] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${index++}`);
          values.push(input[key]);
        }
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos', 400);
      }
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE sst.communication_channels
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index}
            AND deleted_at IS NULL
          RETURNING ${CHANNEL_COLUMNS}`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Canal no encontrado', 404);
      }
      return result.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteCommunicationChannel(
  pool: Pool,
  actor: CommunicationActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const channel = await client.query<{ is_default: boolean }>(
        `SELECT is_default
           FROM sst.communication_channels
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (channel.rowCount === 0) {
        throw new AppError('not_found', 'Canal no encontrado', 404);
      }
      if (channel.rows[0]!.is_default) {
        throw new AppError(
          'bad_request',
          'El canal interno por defecto no se puede eliminar; puedes desactivarlo o cambiar su nombre.',
          400,
        );
      }
      await client.query(
        `UPDATE sst.communication_channels
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

const REPORT_SELECT = `
  SELECT r.id, r.channel_id, c.label AS channel_label, c.kind AS channel_kind,
         r.employee_id,
         trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
         e.document_number,
         r.site_id, s.name AS site_name,
         r.subject, r.description, r.status, r.response,
         r.created_at::text, r.updated_at::text,
         r.responded_at::text, r.closed_at::text
    FROM sst.communication_reports r
    LEFT JOIN sst.communication_channels c
      ON c.id = r.channel_id AND c.tenant_id = r.tenant_id
    JOIN hr.employees e ON e.id = r.employee_id
    LEFT JOIN core.sites s ON s.id = r.site_id
`;

export async function listMyCommunicationReports(
  pool: Pool,
  actor: CommunicationActor,
) {
  if (!actor.employeeId) {
    throw new AppError(
      'bad_request',
      'Tu usuario no está vinculado a un colaborador.',
      400,
    );
  }
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query(
        `${REPORT_SELECT}
          WHERE r.tenant_id = $1 AND r.employee_id = $2
            AND r.deleted_at IS NULL
          ORDER BY r.created_at DESC`,
        [actor.tenantId, actor.employeeId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createCommunicationReport(
  pool: Pool,
  actor: CommunicationActor,
  input: CommunicationReportInput,
) {
  if (!actor.employeeId) {
    throw new AppError(
      'bad_request',
      'Tu usuario no está vinculado a un colaborador.',
      400,
    );
  }
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      let channelId = input.channel_id ?? null;
      if (channelId) {
        const channel = await client.query<{ id: string }>(
          `SELECT id FROM sst.communication_channels
            WHERE id = $1 AND tenant_id = $2 AND is_active AND deleted_at IS NULL`,
          [channelId, actor.tenantId],
        );
        if (channel.rowCount === 0) {
          throw new AppError('bad_request', 'Canal no disponible', 400);
        }
      } else {
        const channel = await client.query<{ id: string }>(
          `SELECT id FROM sst.communication_channels
            WHERE tenant_id = $1 AND is_default AND is_active
              AND deleted_at IS NULL
            ORDER BY sort_order, created_at
            LIMIT 1`,
          [actor.tenantId],
        );
        if (channel.rowCount === 0) {
          throw new AppError(
            'bad_request',
            'No hay un canal interno configurado.',
            400,
          );
        }
        channelId = channel.rows[0]!.id;
      }

      const employee = await client.query<{ site_id: string | null }>(
        `SELECT site_id FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [actor.employeeId, actor.tenantId],
      );
      if (employee.rowCount === 0) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.communication_reports
           (tenant_id, channel_id, employee_id, site_id, subject, description,
            status, reported_by)
         VALUES ($1,$2,$3,$4,$5,$6,'open',$7)
         RETURNING id`,
        [
          actor.tenantId,
          channelId,
          actor.employeeId,
          employee.rows[0]!.site_id,
          input.subject,
          input.description,
          actor.userId,
        ],
      );
      const report = await client.query(
        `${REPORT_SELECT}
          WHERE r.id = $1 AND r.tenant_id = $2`,
        [result.rows[0]!.id, actor.tenantId],
      );
      return report.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listCommunicationReports(
  pool: Pool,
  actor: CommunicationActor,
  status?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const params: unknown[] = [actor.tenantId];
      let where = 'r.tenant_id = $1 AND r.deleted_at IS NULL';
      if (status) {
        params.push(status);
        where += ` AND r.status = $${params.length}`;
      }
      const result = await client.query(
        `${REPORT_SELECT}
          WHERE ${where}
          ORDER BY
            CASE r.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
            r.created_at DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateCommunicationReport(
  pool: Pool,
  actor: CommunicationActor,
  id: string,
  input: UpdateCommunicationReportInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      if (input.status !== undefined) {
        fields.push(`status = $${index++}`);
        values.push(input.status);
        if (input.status === 'closed') {
          fields.push('closed_at = now()');
        } else {
          fields.push('closed_at = NULL');
        }
      }
      if (input.response !== undefined) {
        fields.push(`response = $${index++}`);
        values.push(input.response);
        fields.push(`responded_by = $${index++}`);
        values.push(actor.userId);
        fields.push('responded_at = now()');
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos', 400);
      }
      values.push(id, actor.tenantId);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.communication_reports
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index}
            AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Reporte no encontrado', 404);
      }
      const report = await client.query(
        `${REPORT_SELECT}
          WHERE r.id = $1 AND r.tenant_id = $2`,
        [id, actor.tenantId],
      );
      return report.rows[0];
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
