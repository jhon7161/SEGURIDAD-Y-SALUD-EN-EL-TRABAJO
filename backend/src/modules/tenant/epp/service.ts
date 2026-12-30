import { readEppReconciliation } from './reconciliation.js';
import { lockEppWorker } from './worker-lock.js';
import type { Pool, PoolClient } from 'pg';
import { createHash } from 'node:crypto';
import { env } from '../../../config/env.js';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import { colombiaYear } from '../../../lib/dates.js';
import { assertCycleEditable, isCycleLocked, resolveSstYear } from '../sst/year.js';
import type {
  BiometricIdentifyInput,
  DeliveryInput,
  EppCatalogInput,
  EppMatrixInput,
  InspectionInput,
  InventoryAdjustInput,
  PurchaseRequestInput,
  SpecialItemInput,
  SpecialItemUpdateInput,
  WorkerAcceptanceVerifyInput,
} from './schemas.js';

export interface EppActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId: string | null;
}

const CHECKLIST_TEMPLATE = [
  {
    code: 'uso',
    description: 'Conoce y aplica el uso correcto del EPP entregado.',
  },
  {
    code: 'mantenimiento',
    description: 'Conoce el mantenimiento, limpieza y almacenamiento del EPP.',
  },
  {
    code: 'limitaciones',
    description: 'Conoce las limitaciones y la vida útil del EPP.',
  },
  {
    code: 'disposicion_final',
    description: 'Conoce la disposición final del EPP al terminar su vida útil.',
  },
  {
    code: 'responsabilidad',
    description: 'Acepta la responsabilidad del cuidado y uso del EPP.',
  },
];

const REQUIRED_CHECKLIST = new Set(CHECKLIST_TEMPLATE.map((item) => item.code));

async function ctx(client: PoolClient, actor: EppActor): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function assertSite(
  client: PoolClient,
  tenantId: string,
  siteId: string,
): Promise<void> {
  const result = await client.query<{ id: string }>(
    `SELECT id FROM core.sites
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))`,
    [siteId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'La sede no pertenece a la empresa', 400);
  }
}

async function assertEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  forWrite = false,
) {
  const result = await client.query<{
    id: string;
    user_id: string | null;
    site_id: string;
    area_id: string | null;
    position_id: string | null;
    employee_name: string;
    document_number: string;
    employment_status: string;
    area_name: string | null;
    position_name: string | null;
  }>(
    `SELECT e.id, e.user_id, e.site_id, e.area_id, e.position_id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number, e.employment_status::text,
            a.name AS area_name, p.name AS position_name
       FROM hr.employees e
       LEFT JOIN core.areas a ON a.id = e.area_id
       LEFT JOIN core.positions p ON p.id = e.position_id
      WHERE e.id = $1 AND e.tenant_id = $2 AND e.deleted_at IS NULL
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
      ${forWrite ? 'FOR SHARE OF e' : ''}`,
    [employeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  if (['terminated', 'inactive'].includes(row.employment_status)) {
    throw new AppError('conflict', 'El colaborador no está activo', 409);
  }
  return row;
}

async function assertBiometricVerification(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  verificationId: string | null | undefined,
): Promise<void> {
  if (!verificationId) {
    throw new AppError(
      'epp_biometric_required',
      'Debes capturar la huella o confirmar la identidad del trabajador.',
      400,
    );
  }
  const verification = await client.query<{
    employee_id: string | null;
    result: string;
  }>(
    `SELECT employee_id, result::text
       FROM sst.biometric_verifications
      WHERE id = $1 AND tenant_id = $2`,
    [verificationId, tenantId],
  );
  const row = verification.rows[0];
  if (!row) {
    throw new AppError(
      'epp_biometric_required',
      'La verificación biométrica no existe',
      400,
    );
  }
  if (row.employee_id !== employeeId) {
    throw new AppError(
      'epp_biometric_required',
      'La verificación biométrica no corresponde al colaborador',
      400,
    );
  }
  if (!['coincide', 'fallback'].includes(row.result)) {
    throw new AppError(
      'epp_biometric_required',
      'La identificación biométrica no fue exitosa',
      400,
    );
  }
}

async function getWorkerAcceptanceIdentity(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
) {
  const result = await client.query<{
    id: string;
    user_id: string | null;
    email: string | null;
    document_number: string;
    employee_name: string;
  }>(
    `SELECT e.id, e.user_id, e.email, e.document_number,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name
       FROM hr.employees e
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL
        AND e.employment_status NOT IN ('terminated', 'inactive')`,
    [employeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  if (!row.user_id || !row.email) {
    throw new AppError(
      'conflict',
      'El colaborador no tiene usuario y correo registrados para aceptar la entrega. Usa la confirmación con huella.',
      409,
    );
  }
  return row;
}

async function verifyWorkerPassword(
  identity: {
    user_id: string | null;
    email: string | null;
    document_number: string;
    employee_name: string;
  },
  identifier: string,
  password: string,
): Promise<void> {
  if (!identity.user_id || !identity.email) {
    throw new AppError(
      'conflict',
      'El colaborador no tiene usuario y correo registrados para aceptar la entrega.',
      409,
    );
  }
  if (!env.SUPABASE_ANON_KEY) {
    throw new AppError(
      'internal_error',
      'La verificación de contraseña no está configurada en el servidor.',
      500,
    );
  }
  const normalized = identifier.trim().toLowerCase();
  const matchesIdentifier =
    normalized === identity.email.toLowerCase() ||
    normalized === identity.document_number.trim().toLowerCase();
  if (!matchesIdentifier) {
    throw new AppError(
      'forbidden',
      'El usuario o documento no corresponde al trabajador de la entrega.',
      403,
    );
  }
  const response = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: identity.email,
        password,
      }),
    },
  );
  if (!response.ok) {
    throw new AppError(
      'forbidden',
      'Usuario o contraseña del trabajador incorrectos.',
      403,
    );
  }
  const data = (await response.json()) as {
    user?: { id?: string };
  };
  if (!data.user?.id || data.user.id !== identity.user_id) {
    throw new AppError(
      'forbidden',
      'El usuario autenticado no corresponde al colaborador de la entrega.',
      403,
    );
  }
}

export async function verifyEppWorkerAcceptance(
  pool: Pool,
  actor: EppActor,
  input: WorkerAcceptanceVerifyInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await assertEmployee(client, actor.tenantId, input.employee_id);
      const identity = await getWorkerAcceptanceIdentity(
        client,
        actor.tenantId,
        employee.id,
      );
      await verifyWorkerPassword(identity, input.identifier, input.password);
      return {
        employee_id: identity.id,
        employee_name: identity.employee_name,
        document_number: identity.document_number,
        method: 'password' as const,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertEpp(
  client: PoolClient,
  tenantId: string,
  eppId: string,
) {
  const result = await client.query<{
    id: string;
    code: string;
    name: string;
    category: string;
    is_special: boolean;
    is_returnable: boolean;
    requires_serial: boolean;
    requires_inspection: boolean;
  }>(
    `SELECT id, code, name, category::text, is_special, is_returnable,
            requires_serial, requires_inspection
       FROM sst.epp_catalog
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [eppId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('epp_item_not_found', 'Elemento de EPP no encontrado', 404);
  }
  return row;
}

async function latestExam(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
) {
  const result = await client.query<{
    id: string;
    exam_type: string;
    status: string;
    concept: string | null;
    performed_date: string | null;
    next_exam_date: string | null;
  }>(
    `SELECT id, exam_type::text, status::text, concept::text,
            performed_date::text, next_exam_date::text
       FROM sst.occupational_exams
      WHERE employee_id = $1
        AND tenant_id = $2
        AND deleted_at IS NULL
        AND status = 'finished'
      ORDER BY performed_date DESC NULLS LAST, created_at DESC
      LIMIT 1`,
    [employeeId, tenantId],
  );
  return result.rows[0] ?? null;
}

async function activeRestrictions(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
) {
  const result = await client.query<{
    id: string;
    description: string;
    max_risk_level: string | null;
    end_date: string | null;
  }>(
    `SELECT id, description, max_risk_level::text, end_date::text
       FROM sst.occupational_recommendations
      WHERE employee_id = $1
        AND tenant_id = $2
        AND kind = 'restriction'
        AND status = 'active'
        AND deleted_at IS NULL
        AND (end_date IS NULL OR end_date >= current_date)
      ORDER BY created_at DESC`,
    [employeeId, tenantId],
  );
  return result.rows;
}

async function getInventoryForUpdate(
  client: PoolClient,
  tenantId: string,
  siteId: string,
  eppId: string,
) {
  const result = await client.query<{
    id: string;
    quantity_on_hand: number;
    unit_cost: string;
  }>(
    `SELECT id, quantity_on_hand, unit_cost::text
       FROM sst.epp_inventory
      WHERE tenant_id = $1 AND site_id = $2 AND epp_id = $3 AND batch = 'GENERAL'
      FOR UPDATE`,
    [tenantId, siteId, eppId],
  );
  return result.rows[0] ?? null;
}

export async function listEppOverview(
  pool: Pool,
  actor: EppActor,
  siteId?: string,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const selectedYear = await resolveSstYear(client, actor.tenantId, year);

      const catalog = await client.query(
        `SELECT id, code, name, category::text, unit, is_special,
                is_returnable, requires_serial, requires_inspection,
                inspection_frequency_days, useful_life_days, min_stock,
                reorder_point, reference_unit_cost::text, notes
           FROM sst.epp_catalog
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY category, name`,
        [actor.tenantId],
      );

      const matrix = await client.query(
        `SELECT m.id, m.position_id, m.area_id, m.epp_id, m.quantity,
                m.is_required, m.replacement_frequency_days,
                m.risk_assessment_id, m.notes,
                p.name AS position_name, a.name AS area_name,
                e.code AS epp_code, e.name AS epp_name, e.category::text AS epp_category,
                e.is_special
           FROM sst.epp_position_matrix m
           JOIN core.positions p ON p.id = m.position_id
           LEFT JOIN core.areas a ON a.id = m.area_id
           JOIN sst.epp_catalog e ON e.id = m.epp_id
          WHERE m.tenant_id = $1
          ORDER BY p.name, e.name`,
        [actor.tenantId],
      );

      const inventory = await client.query(
        `SELECT coalesce(i.id::text, e.id::text || ':' || s.id::text) AS id,
                s.id AS site_id, e.id AS epp_id, e.is_returnable,
                coalesce(i.batch, 'GENERAL') AS batch,
                coalesce(i.quantity_on_hand, 0) AS quantity_on_hand,
                coalesce(i.quantity_reserved, 0) AS quantity_reserved,
                coalesce(i.min_stock, e.min_stock) AS min_stock,
                coalesce(i.reorder_point, e.reorder_point) AS reorder_point,
                coalesce(i.unit_cost, e.reference_unit_cost)::text AS unit_cost,
                i.last_movement_at,
                e.code AS epp_code, e.name AS epp_name,
                s.name AS site_name,
                CASE
                  WHEN coalesce(i.quantity_on_hand, 0) <= coalesce(i.min_stock, e.min_stock)
                    THEN 'critico'
                  WHEN coalesce(i.quantity_on_hand, 0) <= coalesce(i.reorder_point, e.reorder_point)
                    THEN 'reorden'
                  ELSE 'ok'
                END AS alert_level
           FROM sst.epp_catalog e
           JOIN core.sites s
             ON s.tenant_id = e.tenant_id
            AND s.deleted_at IS NULL
           LEFT JOIN sst.epp_inventory i
             ON i.tenant_id = e.tenant_id
            AND i.epp_id = e.id
            AND i.site_id = s.id
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND ($2::uuid IS NULL OR s.id = $2)
          ORDER BY alert_level DESC, e.name`,
        [actor.tenantId, siteId ?? null],
      );

      const specialItems = await client.query(
        `SELECT si.id, si.epp_id, si.site_id, si.serial_number, si.asset_tag,
                si.manufacture_date::text, si.expiration_date::text,
                si.inspection_frequency_days, si.last_inspection_at::text,
                si.next_inspection_at::text, si.state::text,
                si.assigned_employee_id, si.certificate_path, si.photo_path,
                si.notes,
                e.code AS epp_code, e.name AS epp_name,
                s.name AS site_name,
                trim(emp.first_name || ' ' || coalesce(emp.last_name, '')) AS assigned_employee_name,
                CASE
                  WHEN si.state = 'retirado' THEN 'retirado'
                  WHEN si.expiration_date IS NOT NULL AND si.expiration_date < current_date THEN 'vencido'
                  WHEN si.next_inspection_at IS NOT NULL AND si.next_inspection_at < current_date THEN 'inspeccion_vencida'
                  WHEN si.next_inspection_at IS NOT NULL AND si.next_inspection_at <= current_date + 30 THEN 'inspeccion_por_vencer'
                  ELSE 'vigente'
                END AS inspection_status
           FROM sst.epp_special_items si
           JOIN sst.epp_catalog e ON e.id = si.epp_id
           JOIN core.sites s ON s.id = si.site_id
           LEFT JOIN hr.employees emp ON emp.id = si.assigned_employee_id
          WHERE si.tenant_id = $1
            AND ($2::uuid IS NULL OR si.site_id = $2)
          ORDER BY inspection_status, e.name, si.serial_number`,
        [actor.tenantId, siteId ?? null],
      );

      const purchases = await client.query(
        `SELECT pr.id, pr.request_number, pr.status::text, pr.site_id,
                pr.supplier, pr.quote_number, pr.expected_delivery::text,
                pr.total::text, pr.notes, pr.created_at, pr.year,
                pr.budget_id, pr.budget_applied_at,
                s.name AS site_name
           FROM sst.purchase_requests pr
           LEFT JOIN core.sites s ON s.id = pr.site_id
          WHERE pr.tenant_id = $1 AND pr.year = $2
          ORDER BY pr.created_at DESC`,
        [actor.tenantId, selectedYear],
      );

      const purchaseItems = await client.query(
        `SELECT pi.id, pi.request_id, pi.epp_id, pi.quantity,
                pi.unit_cost::text, pi.received_quantity,
                e.code AS epp_code, e.name AS epp_name
           FROM sst.purchase_request_items pi
           JOIN sst.epp_catalog e ON e.id = pi.epp_id
           JOIN sst.purchase_requests pr ON pr.id = pi.request_id
          WHERE pi.tenant_id = $1 AND pr.year = $2
          ORDER BY e.name`,
        [actor.tenantId, selectedYear],
      );

      const budget = await client.query(
        `SELECT id, year, category, projected_amount::text,
                executed_amount::text, currency, notes
           FROM sst.epp_budgets
          WHERE tenant_id = $1 AND year = $2 AND category = 'epp'
          LIMIT 1`,
        [actor.tenantId, selectedYear],
      );

      const itemsByRequest = new Map<string, unknown[]>();
      for (const item of purchaseItems.rows) {
        const list = itemsByRequest.get(item.request_id) ?? [];
        list.push(item);
        itemsByRequest.set(item.request_id, list);
      }

      return {
        year: selectedYear,
        cycle_closed: await isCycleLocked(client, actor.tenantId, selectedYear),
        catalog: catalog.rows,
        matrix: matrix.rows,
        inventory: inventory.rows,
        special_items: specialItems.rows,
        purchases: purchases.rows.map((purchase) => ({
          ...purchase,
          items: itemsByRequest.get(purchase.id) ?? [],
        })),
        budget: budget.rows[0] ?? null,
        reconciliation: await readEppReconciliation(client, actor.tenantId, selectedYear),
        checklist_template: CHECKLIST_TEMPLATE,
        alerts: {
          stock: inventory.rows.filter((row) => row.alert_level !== 'ok'),
          inspections: specialItems.rows.filter((row) =>
            ['inspeccion_vencida', 'inspeccion_por_vencer', 'vencido'].includes(
              row.inspection_status,
            ),
          ),
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEppCatalogItem(
  pool: Pool,
  actor: EppActor,
  input: EppCatalogInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.epp_catalog (
           tenant_id, code, name, category, unit, is_special, is_returnable,
           requires_serial, requires_inspection, inspection_frequency_days,
           useful_life_days, min_stock, reorder_point, reference_unit_cost, notes
         ) VALUES ($1, $2, $3, $4::sst.epp_category, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING id`,
        [
          actor.tenantId,
          input.code,
          input.name,
          input.category,
          input.unit,
          input.is_special,
          input.is_returnable,
          input.requires_serial,
          input.requires_inspection,
          input.inspection_frequency_days ?? null,
          input.useful_life_days ?? null,
          input.min_stock,
          input.reorder_point,
          input.reference_unit_cost,
          input.notes ?? null,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function setEppCatalogReturnable(
  pool: Pool,
  actor: EppActor,
  eppId: string,
  isReturnable: boolean,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.epp_catalog
            SET is_returnable = $1, updated_at = now()
          WHERE id = $2 AND tenant_id = $3 AND deleted_at IS NULL
          RETURNING id`,
        [isReturnable, eppId, actor.tenantId],
      );
      if (!result.rows[0]) {
        throw new AppError('not_found', 'EPP no encontrado', 404);
      }
      return { id: result.rows[0].id, is_returnable: isReturnable };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function upsertEppMatrix(
  pool: Pool,
  actor: EppActor,
  input: EppMatrixInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertEpp(client, actor.tenantId, input.epp_id);
      const position = await client.query<{ id: string }>(
        `SELECT id FROM core.positions
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.position_id, actor.tenantId],
      );
      if (position.rowCount === 0) {
        throw new AppError('bad_request', 'El cargo no pertenece a la empresa', 400);
      }
      if (input.area_id) {
        const area = await client.query<{ id: string }>(
          `SELECT id FROM core.areas
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.area_id, actor.tenantId],
        );
        if (area.rowCount === 0) {
          throw new AppError('bad_request', 'El área no pertenece a la empresa', 400);
        }
      }

      const existing = await client.query<{ id: string }>(
        `SELECT id FROM sst.epp_position_matrix
          WHERE tenant_id = $1
            AND position_id = $2
            AND area_id IS NOT DISTINCT FROM $3::uuid
            AND epp_id = $4`,
        [actor.tenantId, input.position_id, input.area_id ?? null, input.epp_id],
      );

      if (existing.rows[0]) {
        await client.query(
          `UPDATE sst.epp_position_matrix
              SET quantity = $2, is_required = $3,
                  replacement_frequency_days = $4,
                  risk_assessment_id = $5, notes = $6, updated_at = now()
            WHERE id = $1 AND tenant_id = $7`,
          [
            existing.rows[0].id,
            input.quantity,
            input.is_required,
            input.replacement_frequency_days ?? null,
            input.risk_assessment_id ?? null,
            input.notes ?? null,
            actor.tenantId,
          ],
        );
        return { id: existing.rows[0].id };
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.epp_position_matrix (
           tenant_id, position_id, area_id, epp_id, quantity, is_required,
           replacement_frequency_days, risk_assessment_id, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          actor.tenantId,
          input.position_id,
          input.area_id ?? null,
          input.epp_id,
          input.quantity,
          input.is_required,
          input.replacement_frequency_days ?? null,
          input.risk_assessment_id ?? null,
          input.notes ?? null,
        ],
      );
      return { id: inserted.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function adjustEppInventory(
  pool: Pool,
  actor: EppActor,
  input: InventoryAdjustInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertSite(client, actor.tenantId, input.site_id);
      await assertEpp(client, actor.tenantId, input.epp_id);

      const existing = await client.query<{ id: string; quantity_on_hand: number }>(
        `SELECT id, quantity_on_hand
           FROM sst.epp_inventory
          WHERE tenant_id = $1 AND site_id = $2 AND epp_id = $3 AND batch = 'GENERAL'
          FOR UPDATE`,
        [actor.tenantId, input.site_id, input.epp_id],
      );

      let inventoryId: string;
      if (existing.rows[0]) {
        const nextQuantity = existing.rows[0].quantity_on_hand + input.quantity;
        if (nextQuantity < 0) {
          throw new AppError(
            'epp_stock_insufficient',
            'El ajuste dejaría el inventario en negativo',
            409,
          );
        }
        await client.query(
          `UPDATE sst.epp_inventory
              SET quantity_on_hand = $2,
                  unit_cost = CASE WHEN $3 > 0 THEN $3 ELSE unit_cost END,
                  last_movement_at = now()
            WHERE id = $1`,
          [existing.rows[0].id, nextQuantity, input.unit_cost],
        );
        inventoryId = existing.rows[0].id;
      } else {
        if (input.quantity < 0) {
          throw new AppError(
            'epp_stock_insufficient',
            'No existe inventario previo para descontar',
            409,
          );
        }
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO sst.epp_inventory (
             tenant_id, site_id, epp_id, batch, quantity_on_hand,
             min_stock, reorder_point, unit_cost, last_movement_at
           )
           SELECT $1, $2, $3, 'GENERAL', $4, e.min_stock, e.reorder_point, $5, now()
             FROM sst.epp_catalog e
            WHERE e.id = $3 AND e.tenant_id = $1
           RETURNING id`,
          [actor.tenantId, input.site_id, input.epp_id, input.quantity, input.unit_cost],
        );
        inventoryId = inserted.rows[0]!.id;
      }

      await client.query(
        `INSERT INTO sst.inventory_movements (
           tenant_id, site_id, epp_id, movement_type, quantity, unit_cost,
           reference_type, created_by, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, 'ajuste', $7, $8)`,
        [
          actor.tenantId,
          input.site_id,
          input.epp_id,
          input.movement_type ?? 'entrada',
          input.quantity,
          input.unit_cost,
          actor.userId,
          input.notes ?? null,
        ],
      );

      return { id: inventoryId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createSpecialItem(
  pool: Pool,
  actor: EppActor,
  input: SpecialItemInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertSite(client, actor.tenantId, input.site_id);
      assertTenantStoragePath(actor.tenantId, input.photo_path);
      assertTenantStoragePath(actor.tenantId, input.certificate_path);
      const epp = await assertEpp(client, actor.tenantId, input.epp_id);
      if (!epp.is_special && !epp.requires_serial) {
        throw new AppError(
          'bad_request',
          'El EPP no está marcado como especial o serializado',
          400,
        );
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.epp_special_items (
           tenant_id, epp_id, site_id, serial_number, asset_tag,
           manufacture_date, expiration_date, inspection_frequency_days,
           next_inspection_at, state, certificate_path, photo_path, notes
         ) VALUES (
           $1, $2, $3, $4, $5, $6::date, $7::date, $8,
           COALESCE($11::date, current_date + $8::int), 'operativo', $9, $10, $12
         ) RETURNING id`,
        [
          actor.tenantId,
          input.epp_id,
          input.site_id,
          input.serial_number,
          input.asset_tag ?? null,
          input.manufacture_date ?? null,
          input.expiration_date ?? null,
          input.inspection_frequency_days,
          input.certificate_path ?? null,
          input.photo_path ?? null,
          input.next_inspection_at ?? null,
          input.notes ?? null,
        ],
      );

      await client.query(
        `INSERT INTO sst.inventory_movements (
           tenant_id, site_id, epp_id, special_item_id, movement_type,
           quantity, unit_cost, reference_type, reference_id, created_by, notes
         )
         SELECT $1, $2, $3, $4, 'entrada', 1, e.reference_unit_cost,
                'special_item', $4, $5, 'Alta de EPP especial'
           FROM sst.epp_catalog e
          WHERE e.id = $3 AND e.tenant_id = $1`,
        [actor.tenantId, input.site_id, input.epp_id, result.rows[0]!.id, actor.userId],
      );

      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSpecialItem(
  pool: Pool,
  actor: EppActor,
  id: string,
  input: SpecialItemUpdateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.photo_path);
      assertTenantStoragePath(actor.tenantId, input.certificate_path);
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const simple: (keyof SpecialItemUpdateInput)[] = [
        'state',
        'assigned_employee_id',
        'serial_number',
        'asset_tag',
        'manufacture_date',
        'expiration_date',
        'inspection_frequency_days',
        'next_inspection_at',
        'certificate_path',
        'photo_path',
        'notes',
      ];
      for (const key of simple) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${index++}`);
          values.push(input[key]);
        }
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      values.push(id, actor.tenantId);
      const result = await client.query<{ id: string }>(
        `UPDATE sst.epp_special_items
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index}
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'EPP especial no encontrado', 404);
      }
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEppInspection(
  pool: Pool,
  actor: EppActor,
  specialItemId: string,
  input: InspectionInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      assertTenantStoragePath(actor.tenantId, input.evidence_path);
      const item = await client.query<{
        id: string;
        next_inspection_at: string | null;
        inspection_frequency_days: number;
      }>(
        `SELECT id, next_inspection_at::text, inspection_frequency_days
           FROM sst.epp_special_items
          WHERE id = $1 AND tenant_id = $2
          FOR UPDATE`,
        [specialItemId, actor.tenantId],
      );
      if (item.rowCount === 0) {
        throw new AppError('not_found', 'EPP especial no encontrado', 404);
      }
      const inspectedAt = input.inspected_at ?? new Date().toISOString().slice(0, 10);
      const nextInspection =
        input.next_inspection_at ??
        new Date(
          new Date(`${inspectedAt}T12:00:00`).getTime() +
            (item.rows[0]?.inspection_frequency_days ?? 180) * 86400000,
        )
          .toISOString()
          .slice(0, 10);
      await client.query(
        `INSERT INTO sst.epp_inspections (
           tenant_id, special_item_id, inspection_type, inspected_at,
           inspector_name, result, findings, next_inspection_at,
           evidence_path, certificate_number
         ) VALUES ($1, $2, $3::sst.inspection_type, $4::date, $5,
                   $6::sst.inspection_result, $7, $8::date, $9, $10)`,
        [
          actor.tenantId,
          specialItemId,
          input.inspection_type,
          inspectedAt,
          input.inspector_name,
          input.result,
          input.findings ?? null,
          nextInspection,
          input.evidence_path ?? null,
          input.certificate_number ?? null,
        ],
      );
      await client.query(
        `UPDATE sst.epp_special_items
            SET last_inspection_at = $2::date,
                next_inspection_at = $3::date,
                state = (CASE WHEN $4 = 'rechazado' THEN 'retirado' ELSE 'operativo' END)::sst.epp_state,
                updated_at = now()
          WHERE id = $1`,
        [specialItemId, inspectedAt, nextInspection, input.result],
      );
      return { id: specialItemId, next_inspection_at: nextInspection };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getSpecialItemHistory(
  pool: Pool,
  actor: EppActor,
  specialItemId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const item = await client.query(
        `SELECT si.id, si.epp_id, si.site_id, si.serial_number, si.asset_tag,
                si.manufacture_date::text, si.expiration_date::text,
                si.inspection_frequency_days, si.last_inspection_at::text,
                si.next_inspection_at::text, si.state::text,
                si.assigned_employee_id, si.certificate_path, si.photo_path,
                si.notes,
                e.code AS epp_code, e.name AS epp_name,
                s.name AS site_name,
                trim(emp.first_name || ' ' || coalesce(emp.last_name, '')) AS assigned_employee_name
           FROM sst.epp_special_items si
           JOIN sst.epp_catalog e ON e.id = si.epp_id
           JOIN core.sites s ON s.id = si.site_id
           LEFT JOIN hr.employees emp ON emp.id = si.assigned_employee_id
          WHERE si.id = $1 AND si.tenant_id = $2`,
        [specialItemId, actor.tenantId],
      );
      if (item.rowCount === 0) {
        throw new AppError('not_found', 'EPP especial no encontrado', 404);
      }

      const inspections = await client.query(
        `SELECT id, inspection_type::text, inspected_at::text, inspector_name,
                result::text, findings, next_inspection_at::text,
                evidence_path, certificate_number, created_at
           FROM sst.epp_inspections
          WHERE tenant_id = $1 AND special_item_id = $2
          ORDER BY inspected_at DESC, created_at DESC`,
        [actor.tenantId, specialItemId],
      );

      const deliveries = await client.query(
        `SELECT d.id AS delivery_id, d.delivered_at, d.status::text,
                trim(emp.first_name || ' ' || coalesce(emp.last_name, '')) AS employee_name,
                emp.document_number, r.receipt_number, di.condition, di.notes
           FROM sst.epp_delivery_items di
           JOIN sst.epp_deliveries d ON d.id = di.delivery_id
           JOIN hr.employees emp ON emp.id = d.employee_id
           LEFT JOIN sst.epp_receipts r ON r.delivery_id = d.id
          WHERE di.tenant_id = $1 AND di.special_item_id = $2
          ORDER BY d.delivered_at DESC`,
        [actor.tenantId, specialItemId],
      );

      return {
        item: item.rows[0],
        inspections: inspections.rows,
        deliveries: deliveries.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createPurchaseRequest(
  pool: Pool,
  actor: EppActor,
  input: PurchaseRequestInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.site_id) await assertSite(client, actor.tenantId, input.site_id);
      for (const item of input.items) {
        await assertEpp(client, actor.tenantId, item.epp_id);
      }

      let budgetId = input.budget_id ?? null;
      let budgetYear: number | null = null;
      if (budgetId) {
        const budget = await client.query<{ id: string; year: number }>(
          `SELECT id, year FROM sst.epp_budgets
            WHERE id = $1 AND tenant_id = $2 AND category = 'epp'
            FOR SHARE`,
          [budgetId, actor.tenantId],
        );
        if (!budget.rows[0]) {
          throw new AppError(
            'bad_request',
            'El presupuesto indicado no existe para la empresa',
            400,
          );
        }
        budgetYear = budget.rows[0].year;
      }
      const year =
        budgetYear ??
        input.year ??
        (input.expected_delivery
          ? Number(input.expected_delivery.slice(0, 4))
          : await resolveSstYear(client, actor.tenantId));
      if (budgetYear !== null && input.year && input.year !== budgetYear) {
        throw new AppError(
          'bad_request',
          'El presupuesto pertenece a otra vigencia.',
          400,
        );
      }
      await assertCycleEditable(client, actor.tenantId, year);
      if (!budgetId) {
        const currentBudget = await client.query<{ id: string }>(
          `SELECT id FROM sst.epp_budgets
            WHERE tenant_id = $1 AND category = 'epp' AND year = $2
            FOR SHARE`,
          [actor.tenantId, year],
        );
        budgetId = currentBudget.rows[0]?.id ?? null;
      }
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `epp-purchase:${actor.tenantId}:${year}`,
      ]);
      const next = await client.query<{ next: number }>(
        `SELECT coalesce(
           max(substring(request_number from '([0-9]+)$')::int), 0
         )::int + 1 AS next
           FROM sst.purchase_requests
          WHERE tenant_id = $1 AND year = $2
            AND request_number ~ ('^SOL-' || $2 || '-[0-9]+$')`,
        [actor.tenantId, year],
      );
      const requestNumber = `SOL-${year}-${String(
        next.rows[0]?.next ?? 1,
      ).padStart(4, '0')}`;
      const total = input.items.reduce(
        (sum, item) => sum + item.quantity * item.unit_cost,
        0,
      );

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.purchase_requests (
           tenant_id, request_number, site_id, status, requested_by,
           budget_id, supplier, quote_number, expected_delivery, total, notes,
           year
         ) VALUES ($1, $2, $3, 'solicitado', $4, $5, $6, $7, $8::date, $9, $10, $11)
         RETURNING id`,
        [
          actor.tenantId,
          requestNumber,
          input.site_id ?? null,
          actor.userId,
          budgetId,
          input.supplier ?? null,
          input.quote_number ?? null,
          input.expected_delivery ?? null,
          total,
          input.notes ?? null,
          year,
        ],
      );
      const requestId = inserted.rows[0]!.id;
      for (const item of input.items) {
        await client.query(
          `INSERT INTO sst.purchase_request_items (
             tenant_id, request_id, epp_id, quantity, unit_cost
           ) VALUES ($1, $2, $3, $4, $5)`,
          [actor.tenantId, requestId, item.epp_id, item.quantity, item.unit_cost],
        );
      }
      return { id: requestId, request_number: requestNumber, total, year, budget_id: budgetId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updatePurchaseStatus(
  pool: Pool,
  actor: EppActor,
  requestId: string,
  status: string,
  inputSiteId?: string | null,
  notes?: string | null,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const request = await client.query<{
        id: string;
        status: string;
        total: string;
        site_id: string | null;
        budget_id: string | null;
        year: number;
        budget_applied_at: string | null;
      }>(
        `SELECT id, status::text, total::text, site_id, budget_id, year,
                budget_applied_at::text AS budget_applied_at
           FROM sst.purchase_requests
          WHERE id = $1 AND tenant_id = $2
          FOR UPDATE`,
        [requestId, actor.tenantId],
      );
      const row = request.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Solicitud de compra no encontrada', 404);
      }
      if (row.status === 'cancelado') {
        throw new AppError(
          'conflict',
          'La solicitud está cancelada y no puede modificarse',
          409,
        );
      }
      if (row.status === status) {
        return { id: requestId, status };
      }
      if (row.status === 'en_bodega') {
        throw new AppError(
          'conflict',
          'La solicitud ya ingresó a bodega y no puede cambiar de estado.',
          409,
        );
      }
      await assertCycleEditable(client, actor.tenantId, row.year);
      const order = ['solicitado', 'cotizado', 'aprobado', 'comprado', 'en_bodega'];
      const currentIndex = order.indexOf(row.status);
      const nextIndex = order.indexOf(status);
      if (
        status !== 'cancelado' &&
        nextIndex >= 0 &&
        currentIndex >= 0 &&
        nextIndex < currentIndex
      ) {
        throw new AppError(
          'conflict',
          'No se puede retroceder el estado de la solicitud',
          409,
        );
      }

      if (status === 'en_bodega') {
        const siteId = inputSiteId ?? row.site_id;
        if (!siteId) {
          throw new AppError(
            'bad_request',
            'Indica la sede para recibir el inventario',
            400,
          );
        }
        await assertSite(client, actor.tenantId, siteId);
        // El cargo y el movimiento de inventario se confirman juntos. No se
        // reimputan recepciones históricas que ya están en bodega.
        if (!row.budget_applied_at && Number(row.total) > 0) {
          const charged = await client.query<{ id: string }>(
            `UPDATE sst.epp_budgets
                SET executed_amount = executed_amount + $1::numeric
              WHERE tenant_id = $2 AND year = $3 AND category = 'epp'
                AND ($4::uuid IS NULL OR id = $4::uuid)
              RETURNING id`,
            [row.total, actor.tenantId, row.year, row.budget_id],
          );
          const budget = charged.rows[0];
          if (!budget || charged.rowCount !== 1) {
            throw new AppError(
              'conflict',
              `Define el presupuesto de EPP de ${row.year} antes de recibir la compra. No se modificó el inventario.`,
              409,
            );
          }
          await client.query(
            `UPDATE sst.purchase_requests
                SET budget_id = $2, budget_applied_at = now()
              WHERE id = $1 AND tenant_id = $3`,
            [requestId, budget.id, actor.tenantId],
          );
        }
        const items = await client.query<{
          epp_id: string;
          quantity: number;
          unit_cost: string;
        }>(
          `SELECT epp_id, quantity, unit_cost::text
             FROM sst.purchase_request_items
            WHERE request_id = $1 AND tenant_id = $2`,
          [requestId, actor.tenantId],
        );
        for (const item of items.rows) {
          const inventory = await client.query<{ id: string }>(
            `SELECT id FROM sst.epp_inventory
              WHERE tenant_id = $1 AND site_id = $2 AND epp_id = $3 AND batch = 'GENERAL'
              FOR UPDATE`,
            [actor.tenantId, siteId, item.epp_id],
          );
          if (inventory.rows[0]) {
            await client.query(
              `UPDATE sst.epp_inventory
                  SET quantity_on_hand = quantity_on_hand + $2,
                      unit_cost = $3,
                      last_movement_at = now()
                WHERE id = $1`,
              [inventory.rows[0].id, item.quantity, item.unit_cost],
            );
          } else {
            await client.query(
              `INSERT INTO sst.epp_inventory (
                 tenant_id, site_id, epp_id, batch, quantity_on_hand,
                 min_stock, reorder_point, unit_cost, last_movement_at
               )
               SELECT $1, $2, $3, 'GENERAL', $4, e.min_stock, e.reorder_point, $5, now()
                 FROM sst.epp_catalog e
                WHERE e.id = $3 AND e.tenant_id = $1`,
              [actor.tenantId, siteId, item.epp_id, item.quantity, item.unit_cost],
            );
          }
          await client.query(
            `INSERT INTO sst.inventory_movements (
               tenant_id, site_id, epp_id, movement_type, quantity,
               unit_cost, reference_type, reference_id, created_by, notes
             ) VALUES ($1, $2, $3, 'entrada', $4, $5, 'purchase_request', $6, $7, $8)`,
            [
              actor.tenantId,
              siteId,
              item.epp_id,
              item.quantity,
              item.unit_cost,
              requestId,
              actor.userId,
              notes ?? null,
            ],
          );
        }
        await client.query(
          `UPDATE sst.purchase_request_items
              SET received_quantity = quantity
            WHERE request_id = $1 AND tenant_id = $2`,
          [requestId, actor.tenantId],
        );
      }

      await client.query(
        `UPDATE sst.purchase_requests
            SET status = $2::sst.purchase_status,
                approved_by = CASE WHEN $2 = 'aprobado' THEN $3 ELSE approved_by END,
                site_id = COALESCE($4, site_id),
                notes = COALESCE($5, notes),
                updated_at = now()
          WHERE id = $1`,
        [requestId, status, actor.userId, inputSiteId ?? null, notes ?? null],
      );
      return { id: requestId, status };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function upsertEppBudget(
  pool: Pool,
  actor: EppActor,
  year: number,
  projectedAmount: number,
  notes?: string | null,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertCycleEditable(client, actor.tenantId, year);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.epp_budgets (
           tenant_id, year, category, projected_amount, notes
         ) VALUES ($1, $2, 'epp', $3, $4)
         ON CONFLICT (tenant_id, year, category)
         DO UPDATE SET projected_amount = EXCLUDED.projected_amount,
                       notes = EXCLUDED.notes
         RETURNING id`,
        [actor.tenantId, year, projectedAmount, notes ?? null],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function searchEppWorkers(
  pool: Pool,
  actor: EppActor,
  search: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (search.trim().length < 2) {
        return { items: [] };
      }
      const result = await client.query(
        `SELECT id, employee_name, document_type, document_number,
                site_id, site_name, area_name, position_name, employment_status
           FROM app.search_epp_workers($1)`,
        [search.trim()],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEppDeliveryContext(
  pool: Pool,
  actor: EppActor,
  employeeId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await assertEmployee(client, actor.tenantId, employeeId);
      const site = await client.query<{ id: string; name: string }>(
        `SELECT id, name FROM core.sites WHERE id = $1 AND tenant_id = $2`,
        [employee.site_id, actor.tenantId],
      );
      const area = employee.area_id
        ? await client.query<{ id: string; name: string }>(
            `SELECT id, name FROM core.areas WHERE id = $1 AND tenant_id = $2`,
            [employee.area_id, actor.tenantId],
          )
        : { rows: [] as Array<{ id: string; name: string }> };
      const position = employee.position_id
        ? await client.query<{ id: string; name: string }>(
            `SELECT id, name FROM core.positions WHERE id = $1 AND tenant_id = $2`,
            [employee.position_id, actor.tenantId],
          )
        : { rows: [] as Array<{ id: string; name: string }> };

      const exam = await latestExam(client, actor.tenantId, employeeId);
      const restrictions = await activeRestrictions(client, actor.tenantId, employeeId);
      const sizeProfile = await client.query<{
        gender: string | null;
        shirt_size: string | null;
        pants_size: string | null;
        boot_size: string | null;
      }>(
        `SELECT gender, shirt_size, pants_size, boot_size
           FROM app.employee_size_profile($1)`,
        [employeeId],
      );
      const profesiogram = employee.position_id
        ? await client.query<{ id: string; version: number }>(
            `SELECT id, version FROM sst.profesiograms
              WHERE tenant_id = $1 AND position_id = $2
                AND status = 'vigente' AND deleted_at IS NULL
              ORDER BY version DESC LIMIT 1`,
            [actor.tenantId, employee.position_id],
          )
        : { rows: [] as Array<{ id: string; version: number }> };

      const matrix = employee.position_id
        ? await client.query<{
            epp_id: string;
            code: string;
            name: string;
            category: string;
            is_special: boolean;
            is_returnable: boolean;
            requires_serial: boolean;
            requires_inspection: boolean;
            quantity: number;
            is_required: boolean;
            replacement_frequency_days: number | null;
            notes: string | null;
            stock: number;
            site_stock: number;
          }>(
            `SELECT epp_id, code, name, category, is_special, is_returnable,
                    requires_serial, requires_inspection, quantity, is_required,
                    replacement_frequency_days, notes, stock, site_stock
               FROM (
                 SELECT DISTINCT ON (m.epp_id)
                        m.epp_id, e.code, e.name, e.category::text AS category,
                        e.is_special, e.is_returnable, e.requires_serial,
                        e.requires_inspection,
                        m.quantity, m.is_required, m.replacement_frequency_days,
                        m.notes,
                        coalesce(i.quantity_on_hand, 0) AS stock,
                        coalesce(i.quantity_on_hand, 0) AS site_stock,
                        (m.area_id IS NOT NULL) AS area_specific
                   FROM sst.epp_position_matrix m
                   JOIN sst.epp_catalog e ON e.id = m.epp_id
                   LEFT JOIN sst.epp_inventory i
                     ON i.tenant_id = m.tenant_id
                    AND i.site_id = $2
                    AND i.epp_id = m.epp_id
                    AND i.batch = 'GENERAL'
                  WHERE m.tenant_id = $1
                    AND m.position_id = $3
                    AND (m.area_id = $4 OR m.area_id IS NULL)
                  ORDER BY m.epp_id, area_specific DESC
               ) q
              ORDER BY name`,
            [actor.tenantId, employee.site_id, employee.position_id, employee.area_id],
          )
        : { rows: [] as Array<Record<string, unknown>> };

      const specialItems = await client.query<{
        id: string;
        epp_id: string;
        serial_number: string;
        expiration_date: string | null;
        next_inspection_at: string | null;
        state: string;
      }>(
        `SELECT id, epp_id, serial_number, expiration_date::text,
                next_inspection_at::text, state::text
           FROM sst.epp_special_items
          WHERE tenant_id = $1
            AND site_id = $2
            AND state = 'operativo'
            AND (assigned_employee_id IS NULL OR assigned_employee_id = $3)
            AND (expiration_date IS NULL OR expiration_date >= current_date)
            AND (next_inspection_at IS NULL OR next_inspection_at >= current_date)
          ORDER BY epp_id, serial_number`,
        [actor.tenantId, employee.site_id, employeeId],
      );

      const deliveryHistory = await client.query<{
        id: string;
        delivered_at: Date;
        status: string;
        delivery_reason: string | null;
        receipt_number: string | null;
        worker_acceptance_method: string | null;
        items: Array<{
          epp_id: string;
          epp_name: string;
          quantity: number;
          serial_number: string | null;
        }> | null;
      }>(
        `SELECT d.id, d.delivered_at, d.status::text AS status,
                d.delivery_reason, r.receipt_number,
                d.worker_acceptance_method,
                (
                  SELECT json_agg(json_build_object(
                    'epp_id', c.id,
                    'epp_name', c.name,
                    'quantity', di.quantity,
                    'serial_number', di.serial_number
                  ) ORDER BY c.name)
                    FROM sst.epp_delivery_items di
                    JOIN sst.epp_catalog c ON c.id = di.epp_id
                   WHERE di.tenant_id = d.tenant_id
                     AND di.delivery_id = d.id
                ) AS items
           FROM sst.epp_deliveries d
           LEFT JOIN sst.epp_receipts r
             ON r.delivery_id = d.id AND r.tenant_id = d.tenant_id
          WHERE d.tenant_id = $1
            AND d.employee_id = $2
            AND d.status::text IN ('completada', 'pendiente_aceptacion')
          ORDER BY d.delivered_at DESC
          LIMIT 10`,
        [actor.tenantId, employeeId],
      );

      const warnings: string[] = [];
      if (!exam) {
        warnings.push('El colaborador no tiene EMO finalizado registrado.');
      } else if (exam.concept === 'no_apto') {
        warnings.push('El último EMO tiene concepto NO APTO. No se debe entregar EPP sin revisión SST.');
      } else if (exam.next_exam_date && exam.next_exam_date < new Date().toISOString().slice(0, 10)) {
        warnings.push('El EMO del colaborador está vencido.');
      }
      if (restrictions.length > 0) {
        warnings.push('El colaborador tiene restricciones médicas activas. Revisa compatibilidad del EPP.');
      }
      if (!profesiogram.rows[0]) {
        warnings.push('El cargo no tiene profesiograma vigente.');
      }
      if (matrix.rows.length === 0) {
        warnings.push('El cargo no tiene matriz de EPP configurada.');
      }
      if (
        !sizeProfile.rows[0]?.shirt_size ||
        !sizeProfile.rows[0]?.pants_size ||
        !sizeProfile.rows[0]?.boot_size
      ) {
        warnings.push(
          'El colaborador no tiene tallas completas de camisa, pantalón y botas.',
        );
      }

      return {
        worker: {
          id: employee.id,
          employee_name: employee.employee_name,
          document_number: employee.document_number,
          has_user_account: Boolean(employee.user_id),
          site_id: employee.site_id,
          site_name: site.rows[0]?.name ?? null,
          area_id: employee.area_id,
          area_name: area.rows[0]?.name ?? null,
          position_id: employee.position_id,
          position_name: position.rows[0]?.name ?? null,
          employment_status: employee.employment_status,
          gender: sizeProfile.rows[0]?.gender ?? null,
          shirt_size: sizeProfile.rows[0]?.shirt_size ?? null,
          pants_size: sizeProfile.rows[0]?.pants_size ?? null,
          boot_size: sizeProfile.rows[0]?.boot_size ?? null,
        },
        exam,
        restrictions,
        profesiogram: profesiogram.rows[0] ?? null,
        epp_items: matrix.rows.map((item) => ({
          ...item,
          special_items: specialItems.rows.filter(
            (special) => special.epp_id === item.epp_id,
          ),
        })),
        delivery_history: deliveryHistory.rows,
        checklist_template: CHECKLIST_TEMPLATE,
        warnings,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function identifyBiometric(
  pool: Pool,
  actor: EppActor,
  input: BiometricIdentifyInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await client.query<{
        id: string;
        employee_name: string;
        document_number: string;
        site_id: string;
      }>(
        `SELECT e.id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number, e.site_id
           FROM hr.employees e
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
            AND (
              ($2::uuid IS NOT NULL AND e.id = $2)
              OR ($3::text IS NOT NULL AND e.document_number = $3)
            )
          LIMIT 1`,
        [actor.tenantId, input.employee_id ?? null, input.document_number ?? null],
      );
      const row = employee.rows[0];
      if (!row) {
        throw new AppError(
          'not_found',
          'No se encontró un colaborador activo con ese documento',
          404,
        );
      }

      const verification = await client.query<{ id: string }>(
        `INSERT INTO sst.biometric_verifications (
           tenant_id, employee_id, purpose, result, match_score,
           device_id, device_model, app_version, provider, metadata
         ) VALUES ($1, $2, 'epp_delivery', 'coincide', 100,
                   $3, $4, $5, 'mock', $6)
         RETURNING id`,
        [
          actor.tenantId,
          row.id,
          input.device_id,
          input.device_model ?? null,
          input.app_version ?? null,
          JSON.stringify({
            simulated: true,
            source: 'terminal_demo',
            ...(input.metadata ?? {}),
          }),
        ],
      );

      return {
        verification_id: verification.rows[0]!.id,
        employee: row,
        provider: 'mock',
        simulated: true,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function lockEppReceiptSequence(
  client: PoolClient,
  tenantId: string,
): Promise<void> {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1), 0)', [
    `epp_receipt:${tenantId}:${colombiaYear()}`,
  ]);
}

function buildReceiptNumber(count: number): string {
  const year = colombiaYear();
  return `EPP-${year}-${String(count + 1).padStart(5, '0')}`;
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EPP_DELIVERY_REASON_LABELS: Record<string, string> = {
  ingreso: 'Ingreso / vinculación',
  dotacion: 'Dotación periódica',
  reposicion: 'Reposición por desgaste',
  cambio: 'Cambio por daño o pérdida',
  vencimiento: 'Vencimiento del EPP',
  otro: 'Otro motivo',
};

function eppDeliveryReasonLabel(value: string | null | undefined): string {
  if (!value) return 'Sin registrar';
  return EPP_DELIVERY_REASON_LABELS[value] ?? value;
}

function receiptHtml(payload: {
  receipt_number: string;
  employee_name: string;
  document_number: string;
  position_name: string | null;
  area_name: string | null;
  delivery_reason: string | null;
  items: Array<{
    epp_name: string;
    quantity: number;
    serial_number: string | null;
    expiration_date: string | null;
  }>;
  checklist: Array<{ item_code: string; completed: boolean }>;
  receipt_hash: string;
  signed_at: string;
  worker_acceptance_method?: string | null;
  worker_accepted_at?: string | null;
}): string {
  const rows = payload.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.epp_name)}</td><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(item.serial_number)}</td><td>${escapeHtml(item.expiration_date)}</td></tr>`,
    )
    .join('');
  const checks = payload.checklist
    .map(
      (item) =>
        `<li>${item.completed ? '✓' : '✗'} ${escapeHtml(item.item_code)}</li>`,
    )
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(payload.receipt_number)}</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;padding:32px;color:#111;line-height:1.45}h1{font-size:20px}table{border-collapse:collapse;width:100%;margin:16px 0}th,td{border:1px solid #999;padding:6px;font-size:12px;text-align:left}th{background:#eee}.hash{font-family:monospace;font-size:10px;word-break:break-all}.muted{color:#555;font-size:12px}</style></head><body>
  <h1>Comprobante de entrega de EPP</h1>
  <p><strong>${escapeHtml(payload.receipt_number)}</strong> · ${escapeHtml(payload.signed_at)}</p>
  <p><strong>Trabajador:</strong> ${escapeHtml(payload.employee_name)} · ${escapeHtml(payload.document_number)}<br>
  <strong>Cargo:</strong> ${escapeHtml(payload.position_name)} · <strong>Área:</strong> ${escapeHtml(payload.area_name)}<br>
  <strong>Motivo de la entrega:</strong> ${escapeHtml(eppDeliveryReasonLabel(payload.delivery_reason))}<br>
  <strong>Aceptación del trabajador:</strong> ${escapeHtml(
    payload.worker_acceptance_method === 'password'
      ? 'Confirmada con usuario y contraseña en el teléfono de SST'
      : payload.worker_acceptance_method === 'biometric'
        ? 'Confirmada con huella en el teléfono de SST'
        : payload.worker_acceptance_method === 'profile'
          ? 'Confirmada por el trabajador desde su perfil'
          : 'Confirmación asistida por SST',
  )} · ${escapeHtml(payload.worker_accepted_at)}</p>
  <table><thead><tr><th>EPP</th><th>Cantidad</th><th>Serial</th><th>Vencimiento</th></tr></thead><tbody>${rows}</tbody></table>
  <h2>Capacitación</h2><ul>${checks}</ul>
  <p class="muted">Huella SHA-256 del comprobante:</p><p class="hash">${escapeHtml(payload.receipt_hash)}</p>
  <p class="muted">La verificación biométrica y el hash quedaron registrados en VAMOSTIO. Este comprobante puede imprimirse como soporte; no requiere conteo manual.</p>
  <p>_______________________________<br>Firma del trabajador</p>
  <p>_______________________________<br>Responsable SST</p>
  </body></html>`;
}

interface AcceptedDeliveryInfo {
  method: 'password' | 'biometric' | 'profile' | 'sst_assisted';
  acceptedBy: string | null;
  acceptedAt: string;
  reference: string | null;
  biometricVerificationId: string | null;
}

async function buildReceiptForDelivery(
  client: PoolClient,
  actor: EppActor,
  deliveryId: string,
  acceptance: AcceptedDeliveryInfo,
) {
  const deliveryResult = await client.query<{
    id: string;
    employee_id: string;
    site_id: string;
    area_id: string | null;
    position_id: string | null;
    employee_name: string;
    document_number: string;
    site_name: string;
    area_name: string | null;
    position_name: string | null;
    delivery_reason: string | null;
  }>(
    `SELECT d.id, d.employee_id, d.site_id,
            coalesce(d.area_id, e.area_id) AS area_id,
            coalesce(d.position_id, e.position_id) AS position_id,
            d.delivery_reason,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number, s.name AS site_name,
            a.name AS area_name, p.name AS position_name
       FROM sst.epp_deliveries d
       JOIN hr.employees e ON e.id = d.employee_id
       JOIN core.sites s ON s.id = d.site_id
       LEFT JOIN core.areas a ON a.id = coalesce(d.area_id, e.area_id)
       LEFT JOIN core.positions p ON p.id = coalesce(d.position_id, e.position_id)
      WHERE d.id = $1 AND d.tenant_id = $2`,
    [deliveryId, actor.tenantId],
  );
  const delivery = deliveryResult.rows[0];
  if (!delivery) {
    throw new AppError('not_found', 'Entrega de EPP no encontrada', 404);
  }

  const itemResult = await client.query<{
    epp_name: string;
    quantity: number;
    serial_number: string | null;
    expiration_date: string | null;
  }>(
    `SELECT c.name AS epp_name, i.quantity, i.serial_number,
            i.expiration_date::text
       FROM sst.epp_delivery_items i
       JOIN sst.epp_catalog c ON c.id = i.epp_id
      WHERE i.tenant_id = $1 AND i.delivery_id = $2
      ORDER BY c.name`,
    [actor.tenantId, deliveryId],
  );
  const checklistResult = await client.query<{
    item_code: string;
    completed: boolean;
  }>(
    `SELECT item_code, completed
       FROM sst.epp_delivery_checklist
      WHERE tenant_id = $1 AND delivery_id = $2
      ORDER BY item_code`,
    [actor.tenantId, deliveryId],
  );

  await lockEppReceiptSequence(client, actor.tenantId);
  const receiptCount = await client.query<{ count: number }>(
    `SELECT count(*)::int AS count
       FROM sst.epp_receipts
      WHERE tenant_id = $1 AND receipt_number LIKE $2`,
    [actor.tenantId, `EPP-${colombiaYear()}-%`],
  );
  const receiptNumber = buildReceiptNumber(receiptCount.rows[0]?.count ?? 0);
  const receiptJson = {
    tenant_id: actor.tenantId,
    delivery_id: deliveryId,
    receipt_number: receiptNumber,
    employee_id: delivery.employee_id,
    employee_name: delivery.employee_name,
    document_number: delivery.document_number,
    site_id: delivery.site_id,
    area_id: delivery.area_id,
    position_id: delivery.position_id,
    area_name: delivery.area_name,
    position_name: delivery.position_name,
    delivery_reason: delivery.delivery_reason,
    items: itemResult.rows,
    checklist: checklistResult.rows,
    biometric_verification_id: acceptance.biometricVerificationId,
    worker_acceptance: {
      method: acceptance.method,
      accepted_by: acceptance.acceptedBy,
      accepted_at: acceptance.acceptedAt,
      reference: acceptance.reference,
    },
    device_id: 'perfil-trabajador',
    signed_by: actor.userId,
    signed_at: acceptance.acceptedAt,
  };
  const receiptHash = createHash('sha256')
    .update(JSON.stringify(receiptJson))
    .digest('hex');
  const html = receiptHtml({
    receipt_number: receiptNumber,
    employee_name: delivery.employee_name,
    document_number: delivery.document_number,
    position_name: delivery.position_name,
    area_name: delivery.area_name,
    delivery_reason: delivery.delivery_reason,
    items: itemResult.rows,
    checklist: checklistResult.rows,
    receipt_hash: receiptHash,
    signed_at: acceptance.acceptedAt,
    worker_acceptance_method: acceptance.method,
    worker_accepted_at: acceptance.acceptedAt,
  });

  await client.query(
    `INSERT INTO sst.epp_receipts (
       tenant_id, delivery_id, verification_id, receipt_number,
       receipt_hash, signature_algorithm, signature_value,
       receipt_json, receipt_html
     ) VALUES ($1, $2, $3, $4, $5, 'SHA-256', $5, $6::jsonb, $7)`,
    [
      actor.tenantId,
      deliveryId,
      acceptance.biometricVerificationId,
      receiptNumber,
      receiptHash,
      JSON.stringify(receiptJson),
      html,
    ],
  );

  return {
    delivery_id: deliveryId,
    status: 'completada',
    receipt_number: receiptNumber,
    receipt_hash: receiptHash,
    receipt_json: receiptJson,
    receipt_html: html,
    worker_accepted_at: acceptance.acceptedAt,
    worker_acceptance_method: acceptance.method,
  };
}

export async function createEppDelivery(
  pool: Pool,
  actor: EppActor,
  input: DeliveryInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);

      await lockEppWorker(client, actor.tenantId, input.employee_id);
      await assertSite(client, actor.tenantId, input.site_id);
      const existing = await client.query<{ id: string; status: string; matches: boolean }>(
        `SELECT id, status::text AS status,
                (employee_id = $3 AND site_id = $4 AND
                 (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))) AS matches
           FROM sst.epp_deliveries
          WHERE tenant_id = $1 AND idempotency_key = $2`,
        [actor.tenantId, input.idempotency_key, input.employee_id, input.site_id],
      );
      if (existing.rows[0]) {
        if (!existing.rows[0].matches) {
          throw new AppError('conflict', 'La solicitud ya corresponde a otra entrega de EPP.', 409);
        }
        if (existing.rows[0].status === 'pendiente_aceptacion') {
          return {
            delivery_id: existing.rows[0].id,
            status: 'pendiente_aceptacion',
            receipt_number: null,
            receipt_hash: null,
            receipt_json: null,
            receipt_html: null,
            worker_accepted_at: null,
            worker_acceptance_method: null,
          };
        }
        return getEppReceiptForDelivery(client, actor.tenantId, existing.rows[0].id);
      }

      const employee = await assertEmployee(client, actor.tenantId, input.employee_id, true);
      const remoteAcceptance = input.acceptance_mode === 'remote';
      if (remoteAcceptance && !employee.user_id) {
        throw new AppError(
          'conflict',
          'El colaborador no tiene usuario para aceptar desde Mi perfil. Crea su acceso o usa la aceptación inmediata en el terminal.',
          409,
        );
      }

      let biometricVerificationId = input.biometric_verification_id ?? null;
      let workerAcceptedBy: string | null = null;
      let acceptanceMethod: 'password' | 'biometric' | null = null;
      let acceptanceReference: string | null = null;

      if (!remoteAcceptance) {
        if (input.worker_acceptance?.method === 'password') {
          const identity = await getWorkerAcceptanceIdentity(
            client,
            actor.tenantId,
            employee.id,
          );
          await verifyWorkerPassword(
            identity,
            input.worker_acceptance.identifier ?? '',
            input.worker_acceptance.password ?? '',
          );
          workerAcceptedBy = identity.user_id;
          acceptanceMethod = 'password';
          acceptanceReference = `password:${identity.user_id ?? identity.id}`;
        } else {
          const verificationId =
            input.worker_acceptance?.method === 'biometric'
              ? (input.worker_acceptance.biometric_verification_id ??
                biometricVerificationId)
              : biometricVerificationId;
          await assertBiometricVerification(
            client,
            actor.tenantId,
            employee.id,
            verificationId,
          );
          biometricVerificationId = verificationId;
          acceptanceMethod = 'biometric';
          acceptanceReference = verificationId;
          const identity = await client.query<{ user_id: string | null }>(
            `SELECT user_id FROM hr.employees
              WHERE id = $1 AND tenant_id = $2`,
            [employee.id, actor.tenantId],
          );
          workerAcceptedBy = identity.rows[0]?.user_id ?? null;
        }
      }

      const exam = await latestExam(client, actor.tenantId, employee.id);
      if (exam?.concept === 'no_apto') {
        throw new AppError(
          'conflict',
          'El colaborador tiene concepto NO APTO. No se puede entregar EPP sin autorización SST.',
          409,
        );
      }
      const today = new Date().toISOString().slice(0, 10);
      if ((!exam || (exam.next_exam_date && exam.next_exam_date < today)) && !input.emo_acknowledged) {
        throw new AppError(
          'conflict',
          'El colaborador no tiene EMO vigente. Marca la autorización expresa para continuar.',
          409,
        );
      }

      const checklist = input.checklist.filter((item) => item.completed);
      const completedCodes = new Set(checklist.map((item) => item.item_code));
      if ([...REQUIRED_CHECKLIST].some((code) => !completedCodes.has(code))) {
        throw new AppError(
          'epp_checklist_incomplete',
          'Debes completar el checklist de capacitación en uso, mantenimiento y disposición final.',
          400,
        );
      }

      const workerAcceptedAt = remoteAcceptance
        ? null
        : new Date().toISOString();
      const deliveryStatus = remoteAcceptance
        ? 'pendiente_aceptacion'
        : 'completada';
      const delivery = await client.query<{ id: string }>(
        `INSERT INTO sst.epp_deliveries (
           tenant_id, employee_id, site_id, area_id, position_id, delivered_by,
           biometric_verification_id, status, idempotency_key, checklist_completed,
           device_id, app_version, emo_acknowledged, notes, delivery_reason,
           worker_accepted_at, worker_accepted_by, worker_acceptance_method,
           worker_acceptance_reference
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::sst.delivery_status, $9, true,
                   $10, $11, $12, $13, $14, $15, $16, $17, $18)
         RETURNING id`,
        [
          actor.tenantId,
          employee.id,
          input.site_id,
          input.area_id ?? employee.area_id,
          input.position_id ?? employee.position_id,
          actor.userId,
          biometricVerificationId,
          deliveryStatus,
          input.idempotency_key,
          input.device_id ?? null,
          input.app_version ?? null,
          input.emo_acknowledged,
          input.notes ?? null,
          input.delivery_reason,
          workerAcceptedAt,
          workerAcceptedBy,
          acceptanceMethod,
          acceptanceReference,
        ],
      );
      const deliveryId = delivery.rows[0]!.id;

      const receiptItems: Array<{
        epp_name: string;
        quantity: number;
        serial_number: string | null;
        expiration_date: string | null;
      }> = [];

      for (const item of input.items) {
        const epp = await assertEpp(client, actor.tenantId, item.epp_id);
        if (item.quantity < 1) {
          throw new AppError('bad_request', 'La cantidad debe ser mayor a cero', 400);
        }

        if (epp.is_special || epp.requires_serial) {
          if (!item.special_item_id) {
            throw new AppError(
              'bad_request',
              `Selecciona el serial del EPP especial ${epp.name}`,
              400,
            );
          }
          if (item.quantity !== 1) {
            throw new AppError(
              'bad_request',
              'Los EPP serializados se entregan de a una unidad',
              400,
            );
          }
          const special = await client.query<{
            id: string;
            serial_number: string;
            expiration_date: string | null;
            next_inspection_at: string | null;
            state: string;
            assigned_employee_id: string | null;
          }>(
            `SELECT id, serial_number, expiration_date::text,
                    next_inspection_at::text, state::text, assigned_employee_id
               FROM sst.epp_special_items
              WHERE id = $1
                AND tenant_id = $2
                AND epp_id = $3
                AND site_id = $4
              FOR UPDATE`,
            [item.special_item_id, actor.tenantId, epp.id, input.site_id],
          );
          const specialRow = special.rows[0];
          if (!specialRow) {
            throw new AppError(
              'epp_special_item_unavailable',
              `El EPP especial ${epp.name} no está disponible en la sede`,
              409,
            );
          }
          if (specialRow.state !== 'operativo') {
            throw new AppError(
              'epp_special_item_unavailable',
              `El EPP ${specialRow.serial_number} no está operativo`,
              409,
            );
          }
          if (specialRow.expiration_date && specialRow.expiration_date < today) {
            throw new AppError(
              'epp_special_item_unavailable',
              `El EPP ${specialRow.serial_number} está vencido`,
              409,
            );
          }
          if (specialRow.next_inspection_at && specialRow.next_inspection_at < today) {
            throw new AppError(
              'epp_special_item_unavailable',
              `El EPP ${specialRow.serial_number} tiene la inspección vencida`,
              409,
            );
          }
          if (
            specialRow.assigned_employee_id &&
            specialRow.assigned_employee_id !== employee.id
          ) {
            throw new AppError(
              'epp_special_item_unavailable',
              `El EPP ${specialRow.serial_number} está asignado a otro colaborador`,
              409,
            );
          }

          await client.query(
            `UPDATE sst.epp_special_items
                SET assigned_employee_id = $2, updated_at = now()
              WHERE id = $1`,
            [specialRow.id, employee.id],
          );
          await client.query(
            `INSERT INTO sst.inventory_movements (
               tenant_id, site_id, epp_id, special_item_id, movement_type,
               quantity, unit_cost, reference_type, reference_id, created_by, notes
             ) VALUES ($1, $2, $3, $4, 'salida', -1, 0,
                       'epp_delivery', $5, $6, $7)`,
            [
              actor.tenantId,
              input.site_id,
              epp.id,
              specialRow.id,
              deliveryId,
              actor.userId,
              `Entrega ${epp.name} serial ${specialRow.serial_number}`,
            ],
          );
          await client.query(
            `INSERT INTO sst.epp_delivery_items (
               tenant_id, delivery_id, epp_id, special_item_id, quantity,
               unit_cost, serial_number, expiration_date
             ) VALUES ($1, $2, $3, $4, 1, $5, $6, $7::date)`,
            [
              actor.tenantId,
              deliveryId,
              epp.id,
              specialRow.id,
              0,
              specialRow.serial_number,
              specialRow.expiration_date,
            ],
          );
          receiptItems.push({
            epp_name: epp.name,
            quantity: 1,
            serial_number: specialRow.serial_number,
            expiration_date: specialRow.expiration_date,
          });
        } else {
          const inventory = await getInventoryForUpdate(
            client,
            actor.tenantId,
            input.site_id,
            epp.id,
          );
          if (!inventory) {
            throw new AppError(
              'epp_stock_insufficient',
              `No hay inventario de ${epp.name} en la sede`,
              409,
            );
          }
          if (inventory.quantity_on_hand < item.quantity) {
            throw new AppError(
              'epp_stock_insufficient',
              `Stock insuficiente de ${epp.name}. Disponible: ${inventory.quantity_on_hand}`,
              409,
            );
          }
          await client.query(
            `UPDATE sst.epp_inventory
                SET quantity_on_hand = quantity_on_hand - $2,
                    last_movement_at = now()
              WHERE id = $1`,
            [inventory.id, item.quantity],
          );
          await client.query(
            `INSERT INTO sst.inventory_movements (
               tenant_id, site_id, epp_id, movement_type, quantity,
               unit_cost, reference_type, reference_id, created_by, notes
             ) VALUES ($1, $2, $3, 'salida', $4, $5, 'epp_delivery', $6, $7, $8)`,
            [
              actor.tenantId,
              input.site_id,
              epp.id,
              -item.quantity,
              inventory.unit_cost,
              deliveryId,
              actor.userId,
              `Entrega ${epp.name}`,
            ],
          );
          await client.query(
            `INSERT INTO sst.epp_delivery_items (
               tenant_id, delivery_id, epp_id, quantity, unit_cost
             ) VALUES ($1, $2, $3, $4, $5)`,
            [actor.tenantId, deliveryId, epp.id, item.quantity, inventory.unit_cost],
          );
          receiptItems.push({
            epp_name: epp.name,
            quantity: item.quantity,
            serial_number: null,
            expiration_date: null,
          });
        }
      }

      for (const item of checklist) {
        await client.query(
          `INSERT INTO sst.epp_delivery_checklist (
             tenant_id, delivery_id, item_code, description, completed
           ) VALUES ($1, $2, $3, $4, true)`,
          [
            actor.tenantId,
            deliveryId,
            item.item_code,
            CHECKLIST_TEMPLATE.find((template) => template.code === item.item_code)
              ?.description ?? item.item_code,
          ],
        );
      }

      if (remoteAcceptance) {
        return {
          delivery_id: deliveryId,
          status: 'pendiente_aceptacion',
          receipt_number: null,
          receipt_hash: null,
          receipt_json: null,
          receipt_html: null,
          worker_accepted_at: null,
          worker_acceptance_method: null,
        };
      }

      await lockEppReceiptSequence(client, actor.tenantId);
      const receiptCount = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM sst.epp_receipts
          WHERE tenant_id = $1 AND receipt_number LIKE $2`,
        [actor.tenantId, `EPP-${colombiaYear()}-%`],
      );
      const receiptNumber = buildReceiptNumber(receiptCount.rows[0]?.count ?? 0);
      const signedAt = new Date().toISOString();
      const receiptJson = {
        tenant_id: actor.tenantId,
        delivery_id: deliveryId,
        receipt_number: receiptNumber,
        employee_id: employee.id,
        employee_name: employee.employee_name,
        document_number: employee.document_number,
        site_id: input.site_id,
        area_id: input.area_id ?? employee.area_id,
        position_id: input.position_id ?? employee.position_id,
        area_name: employee.area_name,
        position_name: employee.position_name,
        delivery_reason: input.delivery_reason,
        items: receiptItems,
        checklist: checklist.map((item) => ({
          item_code: item.item_code,
          completed: item.completed,
        })),
        biometric_verification_id: biometricVerificationId,
        worker_acceptance: {
          method: acceptanceMethod,
          accepted_by: workerAcceptedBy,
          accepted_at: workerAcceptedAt,
          reference: acceptanceReference,
        },
        device_id: input.device_id ?? null,
        signed_by: actor.userId,
        signed_at: signedAt,
      };
      const receiptHash = createHash('sha256')
        .update(JSON.stringify(receiptJson))
        .digest('hex');
      const html = receiptHtml({
        receipt_number: receiptNumber,
        employee_name: employee.employee_name,
        document_number: employee.document_number,
        position_name: employee.position_name,
        area_name: employee.area_name,
        delivery_reason: input.delivery_reason,
        items: receiptItems,
        checklist: checklist.map((item) => ({
          item_code: item.item_code,
          completed: item.completed,
        })),
        receipt_hash: receiptHash,
        signed_at: signedAt,
        worker_acceptance_method: acceptanceMethod,
        worker_accepted_at: workerAcceptedAt,
      });

      await client.query(
        `INSERT INTO sst.epp_receipts (
           tenant_id, delivery_id, verification_id, receipt_number,
           receipt_hash, signature_algorithm, signature_value,
           receipt_json, receipt_html
         ) VALUES ($1, $2, $3, $4, $5, 'SHA-256', $5, $6::jsonb, $7)`,
        [
          actor.tenantId,
          deliveryId,
          biometricVerificationId,
          receiptNumber,
          receiptHash,
          JSON.stringify(receiptJson),
          html,
        ],
      );

      return {
        delivery_id: deliveryId,
        receipt_number: receiptNumber,
        receipt_hash: receiptHash,
        receipt_json: receiptJson,
        receipt_html: html,
        worker_accepted_at: workerAcceptedAt,
        worker_acceptance_method: acceptanceMethod,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function getEppReceiptForDelivery(
  client: PoolClient,
  tenantId: string,
  deliveryId: string,
) {
  const result = await client.query<{
    delivery_id: string;
    receipt_number: string;
    receipt_hash: string;
    receipt_json: Record<string, unknown>;
    receipt_html: string | null;
    signed_at: Date;
  }>(
    `SELECT delivery_id, receipt_number, receipt_hash, receipt_json,
            receipt_html, signed_at
       FROM sst.epp_receipts
      WHERE tenant_id = $1 AND delivery_id = $2`,
    [tenantId, deliveryId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Comprobante no encontrado', 404);
  }
  return row;
}

export interface EppDeliveryFilters {
  employeeId?: string;
  siteId?: string;
  year?: number;
  month?: number;
  areaId?: string;
  positionId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function listEppDeliveries(
  pool: Pool,
  actor: EppActor,
  filters: EppDeliveryFilters = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['d.tenant_id = $1'];
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`d.employee_id = $${params.length}`);
      }
      if (filters.siteId) {
        params.push(filters.siteId);
        where.push(`d.site_id = $${params.length}`);
      }
      if (filters.year) {
        params.push(filters.year);
        where.push(
          `EXTRACT(YEAR FROM d.delivered_at AT TIME ZONE 'America/Bogota')::int = $${params.length}`,
        );
      }
      if (filters.month) {
        params.push(filters.month);
        where.push(
          `EXTRACT(MONTH FROM d.delivered_at AT TIME ZONE 'America/Bogota')::int = $${params.length}`,
        );
      }
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`coalesce(d.area_id, e.area_id) = $${params.length}`);
      }
      if (filters.positionId) {
        params.push(filters.positionId);
        where.push(
          `coalesce(d.position_id, e.position_id) = $${params.length}`,
        );
      }
      if (filters.search?.trim()) {
        params.push(
          `%${filters.search.trim().replace(/[\\%_]/g, (match) => `\\${match}`)}%`,
        );
        const placeholder = `$${params.length}`;
        where.push(
          `(trim(e.first_name || ' ' || coalesce(e.last_name, '')) ILIKE ${placeholder}
            OR e.document_number ILIKE ${placeholder}
            OR coalesce(r.receipt_number, '') ILIKE ${placeholder})`,
        );
      }
      const fromSql = `
           FROM sst.epp_deliveries d
           JOIN hr.employees e ON e.id = d.employee_id
           JOIN core.sites s ON s.id = d.site_id
           LEFT JOIN core.areas a ON a.id = coalesce(d.area_id, e.area_id)
           LEFT JOIN core.positions p ON p.id = coalesce(d.position_id, e.position_id)
           LEFT JOIN sst.epp_receipts r ON r.delivery_id = d.id
          WHERE ${where.join(' AND ')}`;
      const count = await client.query<{ total: number }>(
        `SELECT count(*)::int AS total ${fromSql}`,
        params,
      );
      const page = Math.max(1, filters.page ?? 1);
      const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 20));
      const limitIndex = params.length + 1;
      const offsetIndex = params.length + 2;
      const result = await client.query(
        `SELECT d.id, d.employee_id, d.site_id,
                coalesce(d.position_id, e.position_id) AS position_id,
                coalesce(d.area_id, e.area_id) AS area_id,
                d.delivered_at,
                d.status::text, d.device_id, d.emo_acknowledged,
                d.delivery_reason,
                d.worker_accepted_at, d.worker_acceptance_method,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                s.name AS site_name,
                a.name AS area_name,
                p.name AS position_name,
                r.receipt_number, r.receipt_hash,
                (
                  SELECT json_agg(json_build_object(
                    'epp_id', c.id,
                    'epp_name', c.name,
                    'quantity', i.quantity,
                    'serial_number', i.serial_number
                  ) ORDER BY c.name)
                    FROM sst.epp_delivery_items i
                    JOIN sst.epp_catalog c ON c.id = i.epp_id
                   WHERE i.tenant_id = d.tenant_id AND i.delivery_id = d.id
                ) AS items,
                (SELECT count(*)::int FROM sst.epp_delivery_items i WHERE i.delivery_id = d.id) AS item_count
           ${fromSql}
          ORDER BY d.delivered_at DESC, d.id DESC
          LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
        [...params, pageSize, (page - 1) * pageSize],
      );
      const total = count.rows[0]?.total ?? 0;
      return {
        items: result.rows,
        total,
        page,
        page_size: pageSize,
        has_more: page * pageSize < total,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEppReceipt(
  pool: Pool,
  actor: EppActor,
  deliveryId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      return getEppReceiptForDelivery(client, actor.tenantId, deliveryId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

interface EppMyDeliveryRow {
  id: string;
  employee_id: string;
  site_id: string;
  delivered_at: Date;
  status: string;
  delivery_reason: string | null;
  worker_accepted_at: Date | null;
  worker_acceptance_method: string | null;
  site_name: string;
  receipt_number: string | null;
  receipt_hash: string | null;
  items: Array<{
    epp_name: string;
    quantity: number;
    serial_number: string | null;
  }> | null;
}

export async function listMyEppDeliveries(
  pool: Pool,
  actor: EppActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (!actor.employeeId) {
        return { items: [] as EppMyDeliveryRow[] };
      }
      const result = await client.query<EppMyDeliveryRow>(
        `SELECT d.id, d.employee_id, d.site_id, d.delivered_at,
                d.status::text AS status, d.delivery_reason,
                d.worker_accepted_at, d.worker_acceptance_method,
                s.name AS site_name,
                r.receipt_number, r.receipt_hash,
                (
                  SELECT json_agg(json_build_object(
                    'epp_name', c.name,
                    'quantity', i.quantity,
                    'serial_number', i.serial_number
                  ) ORDER BY c.name)
                    FROM sst.epp_delivery_items i
                    JOIN sst.epp_catalog c ON c.id = i.epp_id
                   WHERE i.tenant_id = d.tenant_id AND i.delivery_id = d.id
                ) AS items
           FROM sst.epp_deliveries d
           JOIN core.sites s ON s.id = d.site_id
           LEFT JOIN sst.epp_receipts r
             ON r.delivery_id = d.id AND r.tenant_id = d.tenant_id
          WHERE d.tenant_id = $1
            AND d.employee_id = $2
            AND d.status IN ('pendiente_aceptacion', 'completada')
          ORDER BY d.delivered_at DESC
          LIMIT 100`,
        [actor.tenantId, actor.employeeId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function acceptEppDelivery(
  pool: Pool,
  actor: EppActor,
  deliveryId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (!actor.employeeId) {
        throw new AppError(
          'forbidden',
          'Solo el trabajador puede aceptar su propia entrega de EPP',
          403,
        );
      }
      const found = await client.query<{ id: string; status: string }>(
        `SELECT id, status::text AS status
           FROM sst.epp_deliveries
          WHERE id = $1 AND tenant_id = $2 AND employee_id = $3
          FOR UPDATE`,
        [deliveryId, actor.tenantId, actor.employeeId],
      );
      const delivery = found.rows[0];
      if (!delivery) {
        throw new AppError(
          'not_found',
          'Entrega de EPP no encontrada para este trabajador',
          404,
        );
      }
      if (delivery.status === 'completada') {
        return getEppReceiptForDelivery(client, actor.tenantId, deliveryId);
      }
      if (delivery.status !== 'pendiente_aceptacion') {
        throw new AppError(
          'conflict',
          'Esta entrega no está pendiente de aceptación',
          409,
        );
      }
      const acceptedAt = new Date().toISOString();
      const reference = `profile:${actor.userId}`;
      await client.query(
        `UPDATE sst.epp_deliveries
            SET status = 'completada',
                worker_accepted_at = $3,
                worker_accepted_by = $4,
                worker_acceptance_method = 'profile',
                worker_acceptance_reference = $5
          WHERE id = $1 AND tenant_id = $2`,
        [deliveryId, actor.tenantId, acceptedAt, actor.userId, reference],
      );
      return buildReceiptForDelivery(client, actor, deliveryId, {
        method: 'profile',
        acceptedBy: actor.userId,
        acceptedAt,
        reference,
        biometricVerificationId: null,
      });
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
