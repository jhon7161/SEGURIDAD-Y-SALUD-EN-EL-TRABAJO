import { lockEppWorker } from './worker-lock.js';
import { createHash } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { colombiaToday, colombiaYear } from '../../../lib/dates.js';
import type { EppActor } from './service.js';
import type { EppClearanceInput, EppReturnInput } from './schemas.js';

interface EppReturnWorker {
  id: string;
  employee_name: string;
  document_number: string;
  email: string | null;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  employment_status: string;
  termination_date: string | null;
  termination_reason: string | null;
}

interface OutstandingReturnItem {
  epp_id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  delivered_quantity: number;
  returned_quantity: number;
  pending_quantity: number;
  last_delivered_at: Date | null;
}

interface EppReturnHistoryRow {
  id: string;
  returned_at: string;
  notes: string | null;
  received_by_name: string | null;
  items: Array<{
    epp_id: string;
    epp_name: string;
    quantity: number;
    condition: string;
    notes: string | null;
  }>;
}

interface ClearanceRow {
  id: string;
  certificate_number: string;
  certificate_hash: string;
  certificate_html: string | null;
  issued_at: Date;
  observations: string | null;
  status: string;
}

async function ctx(client: PoolClient, actor: EppActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function fetchWorker(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  forWrite = false,
): Promise<EppReturnWorker> {
  const result = await client.query<EppReturnWorker>(
    `SELECT e.id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number, e.email::text AS email,
            e.site_id, s.name AS site_name,
            e.area_id, a.name AS area_name,
            e.position_id, p.name AS position_name,
            e.employment_status::text AS employment_status,
            e.termination_date::text AS termination_date,
            e.termination_reason
       FROM hr.employees e
       JOIN core.sites s ON s.id = e.site_id
       LEFT JOIN core.areas a ON a.id = e.area_id
       LEFT JOIN core.positions p ON p.id = e.position_id
      WHERE e.id = $1 AND e.tenant_id = $2 AND e.deleted_at IS NULL
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
      ${forWrite ? 'FOR SHARE OF e' : ''}`,
    [employeeId, tenantId],
  );
  const worker = result.rows[0];
  if (!worker) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  return worker;
}

async function fetchOutstanding(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  activeOnly = false,
): Promise<OutstandingReturnItem[]> {
  const result = await client.query<OutstandingReturnItem>(
    `WITH delivered AS (
       SELECT di.epp_id,
              sum(di.quantity)::int AS delivered_quantity,
              max(d.delivered_at) AS last_delivered_at
         FROM sst.epp_delivery_items di
         JOIN sst.epp_deliveries d ON d.id = di.delivery_id AND d.tenant_id = di.tenant_id
        WHERE d.tenant_id = $1
          AND d.employee_id = $2
          AND d.status::text IN ('completada', 'pendiente_aceptacion')
        GROUP BY di.epp_id
     ),
     returned AS (
       SELECT ri.epp_id, sum(ri.quantity)::int AS returned_quantity
         FROM sst.epp_return_items ri
         JOIN sst.epp_returns r ON r.id = ri.return_id AND r.tenant_id = ri.tenant_id
        WHERE r.tenant_id = $1
          AND r.employee_id = $2
        GROUP BY ri.epp_id
     )
     SELECT e.id AS epp_id, e.code, e.name,
            e.category::text AS category, e.unit,
            d.delivered_quantity,
            coalesce(r.returned_quantity, 0)::int AS returned_quantity,
            (d.delivered_quantity - coalesce(r.returned_quantity, 0))::int
              AS pending_quantity,
            d.last_delivered_at
       FROM delivered d
       JOIN sst.epp_catalog e ON e.id = d.epp_id AND e.tenant_id = $1
       LEFT JOIN returned r ON r.epp_id = d.epp_id
      WHERE e.is_returnable AND (NOT $3::boolean OR e.deleted_at IS NULL)
        AND d.delivered_quantity - coalesce(r.returned_quantity, 0) > 0
      ORDER BY e.name`,
    [tenantId, employeeId, activeOnly],
  );
  return result.rows;
}

export async function getEppReturnContext(
  pool: Pool,
  actor: EppActor,
  employeeId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const worker = await fetchWorker(client, actor.tenantId, employeeId);
      const outstanding = await fetchOutstanding(
        client,
        actor.tenantId,
        employeeId,
      );
      const returns = await client.query<EppReturnHistoryRow>(
        `SELECT r.id, r.returned_at::text AS returned_at, r.notes,
                m.full_name AS received_by_name,
                coalesce(
                  jsonb_agg(
                    jsonb_build_object(
                      'epp_id', c.id,
                      'epp_name', c.name,
                      'quantity', ri.quantity,
                      'condition', ri.condition,
                      'notes', ri.notes
                    ) ORDER BY c.name
                  ) FILTER (WHERE ri.id IS NOT NULL),
                  '[]'::jsonb
                ) AS items
           FROM sst.epp_returns r
           LEFT JOIN sst.epp_return_items ri
             ON ri.return_id = r.id AND ri.tenant_id = r.tenant_id
           LEFT JOIN sst.epp_catalog c ON c.id = ri.epp_id AND c.tenant_id = ri.tenant_id
           LEFT JOIN core.memberships m
             ON m.user_id = r.received_by
            AND m.tenant_id = r.tenant_id
            AND m.deleted_at IS NULL
          WHERE r.tenant_id = $1 AND r.employee_id = $2
          GROUP BY r.id, r.returned_at, r.notes, r.created_at, m.full_name
          ORDER BY r.returned_at DESC, r.created_at DESC
          LIMIT 25`,
        [actor.tenantId, employeeId],
      );
      const clearance = await client.query<ClearanceRow>(
        `SELECT id, certificate_number, certificate_hash, certificate_html,
                issued_at, observations, status
           FROM sst.sst_clearances
          WHERE tenant_id = $1
            AND employee_id = $2
            AND status = 'issued'
            AND issued_at >= ($3::date::timestamp AT TIME ZONE 'America/Bogota')
          ORDER BY issued_at DESC
          LIMIT 1`,
        [actor.tenantId, employeeId, worker.termination_date],
      );
      return {
        worker,
        outstanding: outstanding.map((item) => ({
          ...item,
          last_delivered_at: item.last_delivered_at?.toISOString() ?? null,
        })),
        returns: returns.rows,
        clearance: clearance.rows[0] ?? null,
        can_issue_clearance:
          worker.employment_status === 'terminated' && !!worker.termination_date &&
          worker.termination_date <= colombiaToday() &&
          !clearance.rows[0] && outstanding.length === 0,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function registerEppReturn(
  pool: Pool,
  actor: EppActor,
  input: EppReturnInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await lockEppWorker(client, actor.tenantId, input.employee_id);
      await fetchWorker(client, actor.tenantId, input.employee_id, true);

      const quantities = new Map<string, { quantity: number; condition: string; notes: string | null }>();
      for (const item of input.items) {
        const current = quantities.get(item.epp_id);
        if (current) {
          if (current.condition !== item.condition || current.notes !== (item.notes ?? null)) {
            throw new AppError('bad_request',
              'Registra por separado las devoluciones del mismo EPP con distinto estado u observaciones.', 400);
          }
          current.quantity += item.quantity;
        } else {
          quantities.set(item.epp_id, {
            quantity: item.quantity,
            condition: item.condition,
            notes: item.notes ?? null,
          });
        }
      }

      const outstanding = await fetchOutstanding(client, actor.tenantId, input.employee_id, true);
      const balances = new Map(outstanding.map(item => [item.epp_id, item]));
      for (const [id, item] of quantities) {
        const balance = balances.get(id);
        if (!balance || item.quantity > balance.pending_quantity) {
          throw new AppError('conflict', balance
            ? `La devolución de ${balance.name} supera lo pendiente (${balance.pending_quantity}).`
            : 'El EPP ya no tiene saldo retornable. Actualiza las devoluciones.', 409);
        }
      }

      const header = await client.query<{ id: string }>(
        `INSERT INTO sst.epp_returns (
           tenant_id, employee_id, returned_at, received_by, notes
         ) VALUES ($1, $2, COALESCE($3::date, (now() AT TIME ZONE 'America/Bogota')::date), $4, $5)
         RETURNING id`,
        [
          actor.tenantId,
          input.employee_id,
          input.returned_at ?? null,
          actor.userId,
          input.notes ?? null,
        ],
      );
      const returnId = header.rows[0]!.id;

      const values: unknown[] = [actor.tenantId, returnId];
      const tuples = Array.from(quantities, ([id, item]) => {
        const n = values.length;
        values.push(id, item.quantity, item.condition, item.notes);
        return `($1, $2, $${n + 1}, $${n + 2}, $${n + 3}, $${n + 4})`;
      });
      await client.query(
        `INSERT INTO sst.epp_return_items
           (tenant_id, return_id, epp_id, quantity, condition, notes)
         VALUES ${tuples.join(', ')}`,
        values,
      );

      return { id: returnId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

const CLEARANCE_REASON_LABELS: Record<string, string> = {
  bueno: 'Bueno',
  regular: 'Regular',
  malo: 'Malo',
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clearanceHtml(payload: {
  certificate_number: string;
  company_name: string;
  employee_name: string;
  document_number: string;
  site_name: string;
  area_name: string | null;
  position_name: string | null;
  termination_date: string | null;
  returned_items: Array<{
    epp_name: string;
    quantity: number;
    condition: string;
  }>;
  observations: string | null;
  issued_at: string;
  certificate_hash: string;
}) {
  const rows = payload.returned_items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.epp_name)}</td><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(CLEARANCE_REASON_LABELS[item.condition] ?? item.condition)}</td></tr>`,
    )
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(payload.certificate_number)}</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;padding:32px;color:#111;line-height:1.5}h1{font-size:22px}table{border-collapse:collapse;width:100%;margin:16px 0}th,td{border:1px solid #999;padding:7px;font-size:12px;text-align:left}th{background:#eee}.muted{color:#555;font-size:12px}.hash{font-family:monospace;font-size:10px;word-break:break-all}.signatures{display:flex;gap:40px;margin-top:48px}.signatures div{flex:1;border-top:1px solid #333;padding-top:6px;font-size:12px}</style></head><body>
  <h1>PAZ Y SALVO SST</h1>
  <p><strong>${escapeHtml(payload.company_name)}</strong><br>
  Certificado ${escapeHtml(payload.certificate_number)} · ${escapeHtml(payload.issued_at)}</p>
  <p>El Sistema de Gestión de Seguridad y Salud en el Trabajo hace constar que:</p>
  <p><strong>${escapeHtml(payload.employee_name)}</strong>, identificado con documento ${escapeHtml(payload.document_number)}, quien se desempeñó en ${escapeHtml(payload.position_name)} del área ${escapeHtml(payload.area_name)} en la sede ${escapeHtml(payload.site_name)}, finalizó su relación laboral el ${escapeHtml(payload.termination_date)}, y devolvió los EPP/uniformes de la empresa relacionados a continuación.</p>
  <p>No presenta saldos pendientes por devolución de EPP uniforme o dotación retornable con el SG-SST.</p>
  <table><thead><tr><th>EPP / uniforme</th><th>Cantidad</th><th>Condición</th></tr></thead><tbody>${rows || '<tr><td colspan="3">Sin EPP retornables registrados.</td></tr>'}</tbody></table>
  <p><strong>Observaciones:</strong> ${escapeHtml(payload.observations ?? 'Sin observaciones.')}</p>
  <p class="muted">Huella SHA-256 del certificado:</p><p class="hash">${escapeHtml(payload.certificate_hash)}</p>
  <div class="signatures"><div>Responsable SST</div><div>Trabajador</div></div>
  </body></html>`;
}

export async function issueSstClearance(
  pool: Pool,
  actor: EppActor,
  employeeId: string,
  input: EppClearanceInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await lockEppWorker(client, actor.tenantId, employeeId);
      const worker = await fetchWorker(client, actor.tenantId, employeeId, true);
      if (worker.employment_status !== 'terminated') {
        throw new AppError(
          'conflict',
          'El paz y salvo SST se emite cuando el colaborador ha finalizado su relación laboral.',
          409,
        );
      }
      const outstanding = await fetchOutstanding(
        client,
        actor.tenantId,
        employeeId,
      );
      if (outstanding.length > 0) {
        const detail = outstanding
          .map((item) => `${item.name} (${item.pending_quantity})`)
          .join(', ');
        throw new AppError(
          'conflict',
          `Aún hay EPP uniforme pendiente de devolución: ${detail}.`,
          409,
        );
      }

      // Un solo instante para el corte local, el consecutivo y el certificado persistido.
      const instant = new Date();
      const issuedAt = instant.toISOString();
      const issueYear = colombiaYear(instant);
      if (!worker.termination_date || worker.termination_date > colombiaToday(instant)) {
        throw new AppError('conflict', 'La fecha de egreso debe existir y no ser futura.', 409);
      }
      const company = await client.query<{
        company_name: string;
        hire_date: string | null;
        termination_date: string | null;
      }>(
        `SELECT t.display_name AS company_name, e.hire_date::text AS hire_date,
                e.termination_date::text AS termination_date
           FROM core.tenants t
           JOIN hr.employees e ON e.tenant_id = t.id
          WHERE t.id = $1 AND e.id = $2`,
        [actor.tenantId, employeeId],
      );
      const companyRow = company.rows[0];
      if (!companyRow) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }

      const returned = await client.query<{
        epp_name: string;
        quantity: number;
        condition: string;
      }>(
        `SELECT c.name AS epp_name,
                sum(ri.quantity)::int AS quantity,
                case
                  when bool_or(ri.condition = 'malo') then 'malo'
                  when bool_or(ri.condition = 'regular') then 'regular'
                  else 'bueno'
                end AS condition
           FROM sst.epp_return_items ri
           JOIN sst.epp_returns r ON r.id = ri.return_id AND r.tenant_id = ri.tenant_id
           JOIN sst.epp_catalog c ON c.id = ri.epp_id AND c.tenant_id = ri.tenant_id
          WHERE r.tenant_id = $1 AND r.employee_id = $2
            AND ($3::date IS NULL OR r.returned_at >= $3::date)
          GROUP BY c.id, c.name
          ORDER BY c.name, c.id`,
        [actor.tenantId, employeeId, companyRow.hire_date],
      );

      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), 0)', [
        `sst_clearance:${actor.tenantId}:${issueYear}`,
      ]);
      const previous = await client.query(
        `SELECT 1 FROM sst.sst_clearances WHERE tenant_id=$1 AND employee_id=$2
         AND status='issued' AND issued_at>=($3::date::timestamp AT TIME ZONE 'America/Bogota') LIMIT 1`,
        [actor.tenantId, employeeId, worker.termination_date],
      );
      if (previous.rowCount) {
        throw new AppError('conflict', 'Verifica la fecha de egreso y el paz y salvo ya emitido.', 409);
      }
      const count = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM sst.sst_clearances
          WHERE tenant_id = $1 AND certificate_number LIKE $2`,
        [actor.tenantId, `PYS-${issueYear}-%`],
      );
      const certificateNumber = `PYS-${issueYear}-${String(
        (count.rows[0]?.count ?? 0) + 1,
      ).padStart(5, '0')}`;
      const certificateJson = {
        tenant_id: actor.tenantId,
        certificate_number: certificateNumber,
        company_name: companyRow.company_name,
        employee_id: worker.id,
        employee_name: worker.employee_name,
        document_number: worker.document_number,
        site_name: worker.site_name,
        area_name: worker.area_name,
        position_name: worker.position_name,
        termination_date: companyRow.termination_date,
        termination_reason: worker.termination_reason,
        returned_items: returned.rows,
        observations: input.observations ?? null,
        issued_by: actor.userId,
        issued_at: issuedAt,
      };
      const certificateHash = createHash('sha256')
        .update(JSON.stringify(certificateJson))
        .digest('hex');
      const html = clearanceHtml({
        certificate_number: certificateNumber,
        company_name: companyRow.company_name,
        employee_name: worker.employee_name,
        document_number: worker.document_number,
        site_name: worker.site_name,
        area_name: worker.area_name,
        position_name: worker.position_name,
        termination_date: companyRow.termination_date,
        returned_items: returned.rows,
        observations: input.observations ?? null,
        issued_at: issuedAt,
        certificate_hash: certificateHash,
      });
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.sst_clearances (
           tenant_id, employee_id, certificate_number, certificate_hash,
           certificate_html, issued_by, observations, returned_items, issued_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz)
         RETURNING id`,
        [
          actor.tenantId,
          employeeId,
          certificateNumber,
          certificateHash,
          html,
          actor.userId,
          input.observations ?? null,
          JSON.stringify(returned.rows),
          issuedAt,
        ],
      );
      return {
        id: inserted.rows[0]!.id,
        certificate_number: certificateNumber,
        certificate_hash: certificateHash,
        certificate_html: html,
        issued_at: issuedAt,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
