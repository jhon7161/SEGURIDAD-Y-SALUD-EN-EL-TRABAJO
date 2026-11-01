import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  ContractTypeInput,
  CreateLegalContractInput,
  FinalizeLegalContractInput,
  UpdateContractTypeInput,
  UpdateLegalContractInput,
} from './schemas.js';

export interface ContractActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface ContractTypeRow {
  id: string;
  code: string;
  name: string;
  category: string;
  requires_end_date: boolean;
  max_term_months: number | null;
  is_system: boolean;
  is_active: boolean;
}

async function ctx(client: PoolClient, actor: ContractActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function contractEnum(
  type: ContractTypeRow,
): 'indefinido' | 'fijo' | 'obra_labor' | 'aprendizaje' | 'prestacion_servicios' | 'practicante' {
  const values = [
    'indefinido',
    'fijo',
    'obra_labor',
    'aprendizaje',
    'prestacion_servicios',
    'practicante',
  ] as const;
  if ((values as readonly string[]).includes(type.code)) {
    return type.code as (typeof values)[number];
  }
  if (type.category === 'aprendizaje') return 'aprendizaje';
  if (
    type.category === 'prestacion_servicios' ||
    type.category === 'tercerizada'
  ) {
    return 'prestacion_servicios';
  }
  return 'fijo';
}

async function getType(
  client: PoolClient,
  tenantId: string,
  code: string,
): Promise<ContractTypeRow> {
  const result = await client.query<ContractTypeRow>(
    `SELECT id, code, name, category, requires_end_date,
            max_term_months, is_system, is_active
       FROM hr.contract_types
      WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL`,
    [tenantId, code],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('bad_request', 'Tipo de contrato no encontrado', 400);
  }
  if (!row.is_active) {
    throw new AppError('bad_request', 'El tipo de contrato está inactivo', 400);
  }
  return row;
}

export async function listContractTypes(pool: Pool, actor: ContractActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<ContractTypeRow>(
        `SELECT id, code, name, category, requires_end_date,
                max_term_months, is_system, is_active
           FROM hr.contract_types
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY is_system DESC, name`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createContractType(
  pool: Pool,
  actor: ContractActor,
  input: ContractTypeInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.contract_types
           (tenant_id, code, name, category, requires_end_date,
            max_term_months, is_system, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,false,true,$7)
         RETURNING id`,
        [
          actor.tenantId,
          input.code,
          input.name,
          input.category,
          input.requires_end_date,
          input.max_term_months ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateContractType(
  pool: Pool,
  actor: ContractActor,
  id: string,
  input: UpdateContractTypeInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const push = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };
      if (input.name !== undefined) push('name', input.name);
      if (input.category !== undefined) push('category', input.category);
      if (input.requires_end_date !== undefined) {
        push('requires_end_date', input.requires_end_date);
      }
      if (input.max_term_months !== undefined) {
        push('max_term_months', input.max_term_months);
      }
      if (input.is_active !== undefined) push('is_active', input.is_active);
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      const result = await client.query(
        `UPDATE hr.contract_types
            SET ${fields.join(', ')}, updated_by = $${index++}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index} AND deleted_at IS NULL
          RETURNING id`,
        [...values, actor.userId, id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Tipo de contrato no encontrado', 404);
      }
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listLegalContracts(
  pool: Pool,
  actor: ContractActor,
  filters: {
    search?: string;
    expiry_state?: string;
    contract_type_code?: string;
    employee_id?: string;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `WITH latest AS (
           SELECT c.*,
                  row_number() OVER (
                    PARTITION BY c.employee_id
                    ORDER BY c.start_date DESC, c.created_at DESC
                  ) AS rn
             FROM hr.contracts c
            WHERE c.tenant_id = $1
              AND c.deleted_at IS NULL
              AND c.status IN ('active', 'expired', 'draft')
         )
         SELECT c.id, c.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_type::text AS document_type,
                e.document_number,
                e.employment_status::text AS employment_status,
                a.name AS area_name,
                s.name AS site_name,
                c.contract_number,
                c.contract_type_code,
                ct.name AS contract_type_name,
                ct.category AS contract_type_category,
                c.provider_name, c.provider_nit, c.provider_contact,
                c.start_date::text, c.end_date::text,
                c.base_salary_cop::float8,
                c.status::text AS status,
                c.correction_status,
                c.correction_deadline::text,
                c.alert_days, c.correction_days,
                c.last_correction_at,
                c.document_path, c.legal_notes,
                (c.end_date - current_date)::int AS days_remaining,
                CASE
                  WHEN c.end_date IS NULL THEN 'indefinido'
                  WHEN c.correction_status = 'exhausted' THEN 'bloqueado'
                  WHEN c.end_date >= current_date THEN
                    CASE
                      WHEN c.end_date <= current_date + c.alert_days
                        THEN 'proximo_vencer'
                      ELSE 'vigente'
                    END
                  WHEN c.correction_status = 'corrected' THEN 'corregido'
                  WHEN coalesce(c.correction_deadline, c.end_date + c.correction_days) < current_date
                    THEN 'bloqueado'
                  ELSE 'vencido_correccion'
                END AS expiry_state,
                CASE
                  WHEN c.end_date IS NOT NULL
                    AND c.status IN ('active', 'expired')
                    AND c.end_date < current_date
                    AND c.correction_status <> 'corrected'
                    AND (
                      c.correction_status = 'exhausted'
                      OR coalesce(c.correction_deadline, c.end_date + c.correction_days) < current_date
                    )
                    THEN true
                  ELSE false
                END AS blocks_shifts
           FROM latest c
           JOIN hr.employees e ON e.id = c.employee_id
           LEFT JOIN core.areas a ON a.id = e.area_id
           LEFT JOIN core.sites s ON s.id = e.site_id
           LEFT JOIN hr.contract_types ct
             ON ct.tenant_id = c.tenant_id AND ct.code = c.contract_type_code
          WHERE c.rn = 1
          ORDER BY
            CASE
              WHEN c.end_date IS NOT NULL
                AND c.end_date < current_date
                AND c.correction_status <> 'corrected'
                AND (
                  c.correction_status = 'exhausted'
                  OR coalesce(c.correction_deadline, c.end_date + c.correction_days) < current_date
                ) THEN 0
              WHEN c.end_date IS NOT NULL
                AND c.end_date < current_date
                AND c.correction_status <> 'corrected' THEN 1
              WHEN c.end_date IS NOT NULL
                AND c.end_date >= current_date
                AND c.end_date <= current_date + c.alert_days THEN 2
              WHEN c.end_date IS NOT NULL AND c.end_date >= current_date THEN 3
              WHEN c.end_date IS NULL THEN 5
              ELSE 4
            END,
            c.end_date NULLS LAST,
            e.first_name`,
        [actor.tenantId],
      );

      const all = result.rows as Array<Record<string, unknown>>;
      const summary = {
        total: all.length,
        vigentes: all.filter((row) => row.expiry_state === 'vigente').length,
        proximos: all.filter((row) => row.expiry_state === 'proximo_vencer')
          .length,
        vencidos_correccion: all.filter(
          (row) => row.expiry_state === 'vencido_correccion',
        ).length,
        bloqueados: all.filter((row) => row.expiry_state === 'bloqueado')
          .length,
        indefinidos: all.filter((row) => row.expiry_state === 'indefinido')
          .length,
        corregidos: all.filter((row) => row.expiry_state === 'corregido')
          .length,
      };

      const search = filters.search?.toLowerCase();
      const items = all.filter((row) => {
        if (
          filters.expiry_state &&
          filters.expiry_state !== 'all' &&
          row.expiry_state !== filters.expiry_state
        ) {
          return false;
        }
        if (
          filters.contract_type_code &&
          row.contract_type_code !== filters.contract_type_code
        ) {
          return false;
        }
        if (filters.employee_id && row.employee_id !== filters.employee_id) {
          return false;
        }
        if (!search) return true;
        const haystack = [
          row.employee_name,
          row.document_number,
          row.contract_number,
          row.provider_name,
          row.contract_type_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(search);
      });

      return { items, summary, total: items.length };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createLegalContract(
  pool: Pool,
  actor: ContractActor,
  input: CreateLegalContractInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await client.query<{
        id: string;
        site_id: string;
      }>(
        `SELECT id, site_id FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (employee.rowCount === 0) {
        throw new AppError('bad_request', 'El colaborador no existe', 400);
      }
      const type = await getType(client, actor.tenantId, input.contract_type_code);
      if (type.requires_end_date && !input.end_date) {
        throw new AppError(
          'bad_request',
          'Este tipo de contrato exige fecha de terminación',
          400,
        );
      }
      if (type.code === 'indefinido' && input.end_date) {
        throw new AppError(
          'bad_request',
          'Un contrato a término indefinido no puede tener fecha de terminación',
          400,
        );
      }
      if (input.end_date && input.end_date < input.start_date) {
        throw new AppError(
          'bad_request',
          'La fecha final no puede ser anterior a la fecha inicial',
          400,
        );
      }
      if (type.category === 'tercerizada' && !input.provider_name) {
        throw new AppError(
          'bad_request',
          'Las empresas tercerizadas requieren el nombre del proveedor',
          400,
        );
      }
      if (input.document_path) {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }
      const start = today();
      const status =
        input.end_date && input.end_date < start
          ? 'expired'
          : input.start_date > start
            ? 'draft'
            : 'active';
      if (status === 'active') {
        await client.query(
          `UPDATE hr.contracts
              SET status = 'terminated', updated_at = now()
            WHERE tenant_id = $1 AND employee_id = $2
              AND status = 'active' AND deleted_at IS NULL`,
          [actor.tenantId, input.employee_id],
        );
      }
      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.contracts
           (tenant_id, employee_id, site_id, contract_number, contract_type,
            contract_type_code, start_date, end_date, base_salary_cop,
            salary_period, work_mode, status, signed_at, document_path,
            provider_name, provider_nit, provider_contact, alert_days,
            correction_days, correction_status, legal_notes,
            created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5::app.contract_type,$6,$7::date,$8::date,$9,
                 'monthly','onsite',$10::app.contract_status,$11,$12,$13,$14,
                 $15,$16,$17,$18,$19,$20,$21)
         RETURNING id`,
        [
          actor.tenantId,
          input.employee_id,
          employee.rows[0]!.site_id,
          input.contract_number ?? null,
          contractEnum(type),
          type.code,
          input.start_date,
          input.end_date ?? null,
          input.base_salary_cop ?? null,
          status,
          input.document_path ? new Date() : null,
          input.document_path ?? null,
          input.provider_name ?? null,
          input.provider_nit ?? null,
          input.provider_contact ?? null,
          input.alert_days,
          input.correction_days,
          status === 'expired' ? 'pending' : 'none',
          input.notes ?? null,
          actor.userId,
          actor.userId,
        ],
      );
      const id = result.rows[0]!.id;
      const blocked = await client.query<{ blocked: boolean }>(
        'SELECT app.employee_contract_blocked($1) AS blocked',
        [input.employee_id],
      );
      return { id, blocked: Boolean(blocked.rows[0]?.blocked) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateLegalContract(
  pool: Pool,
  actor: ContractActor,
  id: string,
  input: UpdateLegalContractInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{
        id: string;
        employee_id: string;
        contract_type_code: string;
        start_date: string;
        end_date: string | null;
        correction_days: number;
      }>(
        `SELECT id, employee_id, contract_type_code, start_date::text,
                end_date::text, correction_days
           FROM hr.contracts
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const contract = current.rows[0];
      if (!contract) {
        throw new AppError('not_found', 'Contrato no encontrado', 404);
      }
      const finalType = await getType(
        client,
        actor.tenantId,
        input.contract_type_code ?? contract.contract_type_code,
      );
      const type = input.contract_type_code ? finalType : null;
      const startDate = input.start_date ?? contract.start_date;
      const endDate =
        finalType.code === 'indefinido'
          ? null
          : input.end_date !== undefined
            ? input.end_date
            : contract.end_date;
      if (finalType.code === 'indefinido' && input.end_date) {
        throw new AppError(
          'bad_request',
          'Un contrato a término indefinido no puede tener fecha de terminación',
          400,
        );
      }
      const changingToIndefinite =
        finalType.code === 'indefinido' &&
        contract.contract_type_code !== 'indefinido';
      const clearingForIndefinite =
        finalType.code === 'indefinido' && contract.end_date !== null;
      const endDateChanged =
        input.end_date !== undefined && input.end_date !== contract.end_date;
      if (finalType.requires_end_date && !endDate) {
        throw new AppError(
          'bad_request',
          'Este tipo de contrato exige fecha de terminación',
          400,
        );
      }
      if (endDate && endDate < startDate) {
        throw new AppError(
          'bad_request',
          'La fecha final no puede ser anterior a la fecha inicial',
          400,
        );
      }
      if (input.document_path) {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }

      const fields: string[] = [];
      const values: unknown[] = [];
      let index = 1;
      const push = (column: string, value: unknown) => {
        fields.push(`${column} = $${index++}`);
        values.push(value);
      };
      if (input.contract_type_code !== undefined && type) {
        push('contract_type_code', type.code);
        push('contract_type', contractEnum(type));
      }
      if (input.contract_number !== undefined) {
        push('contract_number', input.contract_number);
      }
      if (input.start_date !== undefined) push('start_date', input.start_date);
      if (finalType.code === 'indefinido') {
        if (contract.end_date !== null) push('end_date', null);
      } else if (input.end_date !== undefined) {
        push('end_date', input.end_date);
      }
      if (input.base_salary_cop !== undefined) {
        push('base_salary_cop', input.base_salary_cop);
      }
      if (input.provider_name !== undefined) {
        push('provider_name', input.provider_name);
      }
      if (input.provider_nit !== undefined) {
        push('provider_nit', input.provider_nit);
      }
      if (input.provider_contact !== undefined) {
        push('provider_contact', input.provider_contact);
      }
      if (input.alert_days !== undefined) push('alert_days', input.alert_days);
      if (input.correction_days !== undefined) {
        push('correction_days', input.correction_days);
      }
      if (input.document_path !== undefined) {
        push('document_path', input.document_path);
        if (input.document_path) fields.push('signed_at = now()');
      }
      if (input.notes !== undefined) push('legal_notes', input.notes);

      if (endDateChanged || changingToIndefinite || clearingForIndefinite) {
        const currentDay = today();
        if (finalType.code === 'indefinido') {
          fields.push(`status = 'active'::app.contract_status`);
          fields.push(`correction_status = 'corrected'`);
          fields.push('last_correction_at = now()');
        } else if (endDate && endDate >= currentDay) {
          fields.push(`status = 'active'::app.contract_status`);
          fields.push(`correction_status = 'corrected'`);
          fields.push('last_correction_at = now()');
        } else if (endDate) {
          fields.push(`status = 'expired'::app.contract_status`);
          fields.push(`correction_status = 'pending'`);
        }
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      fields.push('updated_by = $' + index++);
      values.push(actor.userId);
      values.push(id, actor.tenantId);
      const result = await client.query(
        `UPDATE hr.contracts
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${index++} AND tenant_id = $${index} AND deleted_at IS NULL
          RETURNING id`,
        values,
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Contrato no encontrado', 404);
      }
      const blocked = await client.query<{ blocked: boolean }>(
        'SELECT app.employee_contract_blocked($1) AS blocked',
        [contract.employee_id],
      );
      return { id, blocked: Boolean(blocked.rows[0]?.blocked) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function finalizeLegalContract(
  pool: Pool,
  actor: ContractActor,
  id: string,
  input: FinalizeLegalContractInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{
        id: string;
        employee_id: string;
        start_date: string;
        end_date: string | null;
      }>(
        `SELECT id, employee_id, start_date::text, end_date::text
           FROM hr.contracts
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const contract = current.rows[0];
      if (!contract) {
        throw new AppError('not_found', 'Contrato no encontrado', 404);
      }
      const endDate = input.end_date ?? today();
      if (endDate < contract.start_date) {
        throw new AppError(
          'bad_request',
          'La fecha de finalización no puede ser anterior al inicio del contrato',
          400,
        );
      }
      const result = await client.query<{ id: string }>(
        `UPDATE hr.contracts
            SET end_date = $1::date,
                status = 'expired'::app.contract_status,
                correction_status = 'corrected',
                legal_notes = coalesce($2, legal_notes),
                updated_by = $3,
                updated_at = now()
          WHERE id = $4 AND tenant_id = $5 AND deleted_at IS NULL
          RETURNING id`,
        [endDate, input.notes ?? null, actor.userId, id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Contrato no encontrado', 404);
      }
      return { id, end_date: endDate, blocked: false };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function exhaustContract(
  pool: Pool,
  actor: ContractActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{ employee_id: string }>(
        `SELECT employee_id FROM hr.contracts
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (current.rowCount === 0) {
        throw new AppError('not_found', 'Contrato no encontrado', 404);
      }
      await client.query(
        `UPDATE hr.contracts
            SET status = 'expired'::app.contract_status,
                correction_status = 'exhausted',
                last_correction_at = now(),
                updated_by = $1,
                updated_at = now()
          WHERE id = $2 AND tenant_id = $3 AND deleted_at IS NULL`,
        [actor.userId, id, actor.tenantId],
      );
      return { id, blocked: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function reopenContract(
  pool: Pool,
  actor: ContractActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{ employee_id: string }>(
        `SELECT employee_id FROM hr.contracts
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (current.rowCount === 0) {
        throw new AppError('not_found', 'Contrato no encontrado', 404);
      }
      await client.query(
        `UPDATE hr.contracts
            SET status = 'expired'::app.contract_status,
                correction_status = 'pending',
                correction_deadline = current_date + correction_days,
                updated_by = $1,
                updated_at = now()
          WHERE id = $2 AND tenant_id = $3 AND deleted_at IS NULL`,
        [actor.userId, id, actor.tenantId],
      );
      return { id, blocked: false };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
