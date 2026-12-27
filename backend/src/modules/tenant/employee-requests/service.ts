import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateEmployeeRequestInput,
  EmployeeRequestStatus,
  EmployeeRequestType,
  ListEmployeeRequestsQuery,
  ReviewEmployeeRequestInput,
} from './schemas.js';

export interface EmployeeRequestActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface EmployeeRequestRecord {
  id: string;
  tenant_id: string;
  employee_id: string;
  site_id: string;
  request_type: EmployeeRequestType;
  subject: string | null;
  description: string | null;
  start_date: string;
  end_date: string | null;
  document_path: string | null;
  document_name: string | null;
  document_mime: string | null;
  document_size: number | null;
  status: EmployeeRequestStatus;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  review_notes: string | null;
  incapacity_origin: string | null;
  payment_rule: string | null;
  payment_percentage: number | null;
  employee_name: string;
  employee_document_type: string;
  employee_document_number: string;
  site_name: string | null;
  job_profile_name: string | null;
  sst_event_id: string | null;
  is_own: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface EmployeeNotification {
  id: string;
  kind: string;
  title: string;
  message: string | null;
  entity_type: string | null;
  entity_id: string | null;
  read_at: Date | null;
  created_at: Date;
}

interface OwnEmployeeRow {
  id: string;
  site_id: string;
  first_name: string;
  last_name: string | null;
  user_id: string | null;
}

interface RequestStatusRow {
  id: string;
  employee_id: string;
  status: EmployeeRequestStatus;
  request_type: EmployeeRequestType;
  start_date: string;
  end_date: string | null;
}

const REQUEST_TYPE_LABELS: Record<EmployeeRequestType, string> = {
  incapacidad: 'Incapacidad',
  licencia: 'Licencia',
  permiso: 'Permiso',
  vacaciones: 'Vacaciones',
  soat: 'Caso SOAT',
  calamidad: 'Calamidad',
  otro: 'Novedad',
};

function monthRange(month?: string): { start: string; end: string } | null {
  if (!month) return null;
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return null;
  const start = `${month}-01`;
  const end = new Date(Date.UTC(year, monthNumber, 0))
    .toISOString()
    .slice(0, 10);
  return { start, end };
}

const REQUEST_SELECT = `er.id, er.tenant_id, er.employee_id, er.site_id,
  er.request_type::text AS request_type,
  er.subject, er.description,
  er.start_date::text AS start_date,
  er.end_date::text AS end_date,
  er.document_path, er.document_name, er.document_mime,
  er.document_size::int AS document_size,
  er.status::text AS status,
  er.reviewed_by, er.reviewed_at, er.review_notes,
  er.incapacity_origin, er.payment_rule,
  er.payment_percentage::float8,
  er.created_at, er.updated_at,
  btrim(e.first_name || ' ' || COALESCE(e.last_name, '')) AS employee_name,
  e.document_type::text AS employee_document_type,
  e.document_number AS employee_document_number,
  s.name AS site_name,
  jp.name AS job_profile_name,
  er.sst_event_id,
  (e.user_id = $2) AS is_own`;

const REQUEST_FROM = `FROM hr.employee_requests er
  JOIN hr.employees e ON e.id = er.employee_id
  LEFT JOIN core.sites s ON s.id = er.site_id
  LEFT JOIN hr.job_profiles jp
    ON jp.id = e.job_profile_id AND jp.deleted_at IS NULL`;

async function resolveOwnEmployee(
  client: PoolClient,
  actor: EmployeeRequestActor,
): Promise<OwnEmployeeRow> {
  const result = await client.query<OwnEmployeeRow>(
    `SELECT e.id, e.site_id, e.first_name, e.last_name, e.user_id
       FROM hr.employees e
      WHERE e.tenant_id = $1
        AND e.user_id = $2
        AND e.deleted_at IS NULL
      ORDER BY e.created_at
      LIMIT 1`,
    [actor.tenantId, actor.userId],
  );

  const employee = result.rows[0];
  if (!employee) {
    throw new AppError(
      'not_found',
      'Tu usuario no está vinculado a un colaborador de la empresa',
      404,
    );
  }
  return employee;
}

async function fetchRequest(
  client: PoolClient,
  tenantId: string,
  requestId: string,
  userId: string,
): Promise<EmployeeRequestRecord> {
  const result = await client.query<EmployeeRequestRecord>(
    `SELECT ${REQUEST_SELECT}
     ${REQUEST_FROM}
     WHERE er.id = $1
       AND er.tenant_id = $3
       AND er.deleted_at IS NULL`,
    [requestId, userId, tenantId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Novedad no encontrada', 404);
  }
  return row;
}

function formatDateRange(startDate: string, endDate: string | null): string {
  if (!endDate || endDate === startDate) return startDate;
  return `${startDate} al ${endDate}`;
}

const ABSENCE_SHIFT_TYPES: EmployeeRequestType[] = [
  'incapacidad',
  'licencia',
  'vacaciones',
  'permiso',
];

interface AbsencePaymentSettings {
  epsIncapacityPct: number;
  arlPct: number;
  licensePct: number;
  firstIncapacityPct: number;
}

async function loadAbsencePaymentSettings(
  client: PoolClient,
  tenantId: string,
): Promise<AbsencePaymentSettings> {
  const settingsResult = await client.query<{
    eps_incapacity_pct: number;
    arl_pct: number | null;
    license_pct: number | null;
    incapacity_rules: Array<{
      from_day: number;
      to_day: number | null;
      percentage: number;
    }>;
  }>(
    `SELECT eps_incapacity_pct::float8, arl_pct::float8, license_pct::float8,
            incapacity_rules
       FROM nm.shift_settings
      WHERE tenant_id = $1`,
    [tenantId],
  );
  const row = settingsResult.rows[0];
  const firstRule = row?.incapacity_rules?.find(
    (rule) => rule.from_day === 1,
  );
  return {
    epsIncapacityPct: row?.eps_incapacity_pct ?? 66.67,
    arlPct: row?.arl_pct ?? 100,
    licensePct: row?.license_pct ?? 100,
    firstIncapacityPct: firstRule?.percentage ?? row?.eps_incapacity_pct ?? 66.67,
  };
}

function resolveApprovedPaymentPolicy(
  requestType: EmployeeRequestType,
  origin: 'eps' | 'arl' | undefined,
  settings: AbsencePaymentSettings,
): {
  paymentRule: string | null;
  paymentPercentage: number | null;
  incapacityOrigin: string | null;
} {
  if (requestType === 'incapacidad') {
    const paymentRule = origin === 'arl' ? 'arl_100' : 'eps_66';
    return {
      paymentRule,
      paymentPercentage:
        paymentRule === 'arl_100'
          ? settings.arlPct
          : settings.firstIncapacityPct,
      incapacityOrigin: paymentRule === 'arl_100' ? 'arl' : 'eps',
    };
  }
  if (requestType === 'licencia' || requestType === 'permiso') {
    return {
      paymentRule: 'license_100',
      paymentPercentage: settings.licensePct,
      incapacityOrigin: null,
    };
  }
  if (requestType === 'vacaciones') {
    return {
      paymentRule: 'license_100',
      paymentPercentage: settings.licensePct,
      incapacityOrigin: null,
    };
  }
  return { paymentRule: null, paymentPercentage: null, incapacityOrigin: null };
}

async function applyApprovedRequestToShifts(
  client: PoolClient,
  tenantId: string,
  request: {
    id: string;
    employee_id: string;
    request_type: EmployeeRequestType;
    start_date: string;
    end_date: string | null;
  },
): Promise<void> {
  if (!ABSENCE_SHIFT_TYPES.includes(request.request_type)) return;
  await client.query(
    `UPDATE nm.shift_assignments
        SET status = $3,
            absence_request_id = $4,
            absence_type = $5,
            updated_at = now()
      WHERE tenant_id = $1
        AND employee_id = $2
        AND deleted_at IS NULL
        AND shift_date BETWEEN $6::date AND COALESCE($7::date, $6::date)`,
    [
      tenantId,
      request.employee_id,
      request.request_type,
      request.id,
      request.request_type,
      request.start_date,
      request.end_date,
    ],
  );
}

async function notifyRequestCreated(
  client: PoolClient,
  actor: EmployeeRequestActor,
  employee: OwnEmployeeRow,
  input: CreateEmployeeRequestInput,
  requestId: string,
): Promise<void> {
  const coordinator = await client.query<{ user_id: string | null }>(
    'SELECT app.employee_coordinator_user($1) AS user_id',
    [employee.id],
  );
  const coordinatorUserId = coordinator.rows[0]?.user_id ?? null;

  let recipients: string[];
  if (coordinatorUserId) {
    recipients = [coordinatorUserId];
  } else {
    // Sin coordinador asignado: se alerta a los revisores de la empresa para
    // que la novedad no quede sin respuesta.
    const reviewers = await client.query<{ user_id: string }>(
      'SELECT r.user_id FROM app.reviewer_user_ids($1) AS r(user_id)',
      [actor.tenantId],
    );
    recipients = reviewers.rows.map((row) => row.user_id);
  }

  recipients = [...new Set(recipients)].filter(
    (recipient) => recipient !== actor.userId,
  );
  if (recipients.length === 0) return;

  const label = REQUEST_TYPE_LABELS[input.request_type];
  const employeeName =
    `${employee.first_name} ${employee.last_name ?? ''}`.trim();
  const subject = input.subject ? ` "${input.subject}"` : '';

  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type,
        entity_id)
     SELECT $1, r.user_id, 'employee_request.created', $2, $3,
            'employee_request', $4
       FROM unnest($5::uuid[]) AS r(user_id)`,
    [
      actor.tenantId,
      `Nueva novedad: ${label.toLowerCase()}`,
      `${employeeName} reportó ${label.toLowerCase()}${subject} para el ${formatDateRange(input.start_date, input.end_date ?? null)}.`,
      requestId,
      recipients,
    ],
  );
}

export async function createEmployeeRequest(
  pool: Pool,
  input: CreateEmployeeRequestInput,
  actor: EmployeeRequestActor,
): Promise<EmployeeRequestRecord> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const onBehalf = Boolean(input.employee_id);
      let employee: OwnEmployeeRow;
      if (onBehalf) {
        const permissions = await client.query<{
          can_review: boolean;
          can_sst: boolean;
        }>(
          `SELECT app.has_permission('employee_request.review') AS can_review,
                  app.has_permission('sst.manage') AS can_sst`,
        );
        if (!permissions.rows[0]?.can_review && !permissions.rows[0]?.can_sst) {
          throw new AppError(
            'forbidden',
            'No tienes permiso para registrar novedades a nombre de otro colaborador',
            403,
          );
        }
        const target = await client.query<OwnEmployeeRow>(
          `SELECT e.id, e.site_id, e.first_name, e.last_name, e.user_id
             FROM hr.employees e
            WHERE e.id = $1
              AND e.tenant_id = $2
              AND e.deleted_at IS NULL
            LIMIT 1`,
          [input.employee_id, actor.tenantId],
        );
        const found = target.rows[0];
        if (!found) {
          throw new AppError(
            'not_found',
            'Colaborador no encontrado en la empresa',
            404,
          );
        }
        const access = await client.query<{ allowed: boolean }>(
          `SELECT (app.has_tenant_wide_access()
                   OR app.is_site_accessible($1)) AS allowed`,
          [found.site_id],
        );
        if (!access.rows[0]?.allowed) {
          throw new AppError(
            'forbidden',
            'No tienes acceso a la sede del colaborador',
            403,
          );
        }
        employee = found;
      } else {
        if (
          !input.document_path ||
          !input.document_name ||
          !input.document_mime ||
          input.document_size === undefined ||
          input.document_size === null
        ) {
          throw new AppError(
            'bad_request',
            'Adjunta el documento de soporte de la novedad.',
            400,
          );
        }
        employee = await resolveOwnEmployee(client, actor);
      }

      const expectedPrefix = `${actor.tenantId}/${employee.site_id}/${employee.id}/requests/`;
      if (input.document_path && !input.document_path.startsWith(expectedPrefix)) {
        throw new AppError(
          'bad_request',
          'La ruta del documento no corresponde al colaborador',
          400,
        );
      }
      if (Boolean(input.document_path) !== Boolean(input.document_name)) {
        throw new AppError(
          'bad_request',
          'Completa los datos del documento de soporte.',
          400,
        );
      }

      let paymentRule: string | null = null;
      let paymentPercentage: number | null = null;
      let incapacityOrigin: string | null = null;
      if (onBehalf) {
        const settings = await loadAbsencePaymentSettings(client, actor.tenantId);
        const policy = resolveApprovedPaymentPolicy(
          input.request_type,
          input.incapacity_origin,
          settings,
        );
        paymentRule = policy.paymentRule;
        paymentPercentage = policy.paymentPercentage;
        incapacityOrigin = policy.incapacityOrigin;
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO hr.employee_requests
           (tenant_id, employee_id, site_id, request_type, subject, description,
            start_date, end_date, document_path, document_name, document_mime,
            document_size, status, reviewed_by, reviewed_at, review_notes,
            incapacity_origin, payment_rule, payment_percentage)
         VALUES (
           $1, $2, $3, $4::app.employee_request_type, $5, $6, $7, $8, $9, $10,
           $11, $12, $13::app.employee_request_status, $14, $15, $16, $17, $18,
           $19
         )
         RETURNING id`,
        [
          actor.tenantId,
          employee.id,
          employee.site_id,
          input.request_type,
          input.subject ?? null,
          input.description ?? null,
          input.start_date,
          input.end_date ?? null,
          input.document_path ?? null,
          input.document_name ?? null,
          input.document_mime ?? null,
          input.document_size ?? null,
          onBehalf ? 'approved' : 'pending',
          onBehalf ? actor.userId : null,
          onBehalf ? new Date().toISOString() : null,
          onBehalf
            ? 'Registrada directamente por SST/TH a nombre del colaborador.'
            : null,
          incapacityOrigin,
          paymentRule,
          paymentPercentage,
        ],
      );

      const requestId = inserted.rows[0]!.id;
      if (onBehalf) {
        await applyApprovedRequestToShifts(client, actor.tenantId, {
          id: requestId,
          employee_id: employee.id,
          request_type: input.request_type,
          start_date: input.start_date,
          end_date: input.end_date ?? null,
        });
        if (employee.user_id) {
          const label = REQUEST_TYPE_LABELS[input.request_type];
          const subject = input.subject ? ` · ${input.subject}` : '';
          await client.query(
            `INSERT INTO hr.notifications
               (tenant_id, recipient_user_id, kind, title, message,
                entity_type, entity_id)
             VALUES ($1, $2, 'employee_request.approved', $3, $4,
                     'employee_request', $5)`,
            [
              actor.tenantId,
              employee.user_id,
              `${label} registrada por SST/TH`,
              `Tu ${label.toLowerCase()}${subject} del ${formatDateRange(
                input.start_date,
                input.end_date ?? null,
              )} quedó registrada y aprobada.`,
              requestId,
            ],
          );
        }
      } else {
        await notifyRequestCreated(client, actor, employee, input, requestId);
      }

      return fetchRequest(client, actor.tenantId, requestId, actor.userId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listMyEmployeeRequests(
  pool: Pool,
  filters: ListEmployeeRequestsQuery,
  actor: EmployeeRequestActor,
): Promise<{ items: EmployeeRequestRecord[]; total: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const employee = await resolveOwnEmployee(client, actor);
      const range = monthRange(filters.month);

      const result = await client.query<EmployeeRequestRecord>(
        `SELECT ${REQUEST_SELECT}
         ${REQUEST_FROM}
         WHERE er.tenant_id = $1
           AND er.employee_id = $3
           AND er.deleted_at IS NULL
           AND ($4::app.employee_request_status IS NULL
                OR er.status = $4::app.employee_request_status)
           AND ($5::app.employee_request_type IS NULL
                OR er.request_type = $5::app.employee_request_type)
           AND ($6::date IS NULL
                OR (er.start_date <= $7::date
                    AND COALESCE(er.end_date, er.start_date) >= $6::date))
           AND ($8::text[] IS NULL
                OR er.request_type::text = ANY($8::text[]))
         ORDER BY er.created_at DESC`,
        [
          actor.tenantId,
          actor.userId,
          employee.id,
          filters.status ?? null,
          filters.request_type ?? null,
          range?.start ?? null,
          range?.end ?? null,
          filters.request_types ?? null,
        ],
      );

      return { items: result.rows, total: result.rows.length };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listReviewInbox(
  pool: Pool,
  filters: ListEmployeeRequestsQuery,
  actor: EmployeeRequestActor,
): Promise<{ items: EmployeeRequestRecord[]; total: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const range = monthRange(filters.month);

      const result = await client.query<EmployeeRequestRecord>(
        `SELECT ${REQUEST_SELECT}
         ${REQUEST_FROM}
         WHERE er.tenant_id = $1
           AND er.deleted_at IS NULL
           AND ($3::app.employee_request_status IS NULL
                OR er.status = $3::app.employee_request_status)
           AND ($4::app.employee_request_type IS NULL
                OR er.request_type = $4::app.employee_request_type)
           AND ($5::date IS NULL
                OR (er.start_date <= $6::date
                    AND COALESCE(er.end_date, er.start_date) >= $5::date))
           AND ($7::text[] IS NULL
                OR er.request_type::text = ANY($7::text[]))
         ORDER BY
           CASE WHEN er.status = 'pending' THEN 0 ELSE 1 END,
           er.created_at DESC`,
        [
          actor.tenantId,
          actor.userId,
          filters.status ?? null,
          filters.request_type ?? null,
          range?.start ?? null,
          range?.end ?? null,
          filters.request_types ?? null,
        ],
      );

      return { items: result.rows, total: result.rows.length };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function reviewEmployeeRequest(
  pool: Pool,
  requestId: string,
  input: ReviewEmployeeRequestInput,
  actor: EmployeeRequestActor,
): Promise<EmployeeRequestRecord> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const locked = await client.query<RequestStatusRow>(
        `SELECT er.id, er.employee_id, er.status::text AS status,
                er.request_type::text AS request_type,
                er.start_date::text AS start_date,
                er.end_date::text AS end_date
           FROM hr.employee_requests er
          WHERE er.id = $1
            AND er.tenant_id = $2
            AND er.deleted_at IS NULL
          FOR UPDATE`,
        [requestId, actor.tenantId],
      );

      const current = locked.rows[0];
      if (!current) {
        throw new AppError('not_found', 'Novedad no encontrada', 404);
      }
      if (current.status !== 'pending') {
        throw new AppError(
          'conflict',
          'La novedad ya fue revisada por otro usuario',
          409,
        );
      }

      const updated = await client.query<{ id: string }>(
        `UPDATE hr.employee_requests
            SET status = $1::app.employee_request_status,
                reviewed_by = $2,
                reviewed_at = now(),
                review_notes = $3,
                updated_at = now()
          WHERE id = $4
            AND tenant_id = $5
            AND status = 'pending'
            AND deleted_at IS NULL
          RETURNING id`,
        [
          input.decision,
          actor.userId,
          input.review_notes ?? null,
          requestId,
          actor.tenantId,
        ],
      );

      if (!updated.rows[0]) {
        throw new AppError(
          'conflict',
          'La novedad ya fue revisada por otro usuario',
          409,
        );
      }

      if (
        input.decision === 'approved' &&
        ['incapacidad', 'licencia', 'vacaciones', 'permiso'].includes(
          current.request_type,
        )
      ) {
        const settingsResult = await client.query<{
          eps_incapacity_pct: number;
          eps_incapacity_alt_pct: number;
          arl_pct: number;
          license_pct: number;
          incapacity_rules: Array<{
            from_day: number;
            to_day: number | null;
            percentage: number;
          }>;
        }>(
          `SELECT eps_incapacity_pct::float8, eps_incapacity_alt_pct::float8,
                  arl_pct::float8, license_pct::float8, incapacity_rules
             FROM nm.shift_settings
            WHERE tenant_id = $1`,
          [actor.tenantId],
        );
        const settings = settingsResult.rows[0] ?? {
          eps_incapacity_pct: 66.67,
          eps_incapacity_alt_pct: 50,
          arl_pct: 100,
          license_pct: 100,
          incapacity_rules: [],
        };

        let paymentRule = input.payment_rule ?? null;
        if (current.request_type === 'incapacidad') {
          if (
            !paymentRule ||
            !['eps_66', 'eps_50', 'arl_100'].includes(paymentRule)
          ) {
            paymentRule =
              input.incapacity_origin === 'arl' ? 'arl_100' : 'eps_66';
          }
        } else if (
          current.request_type === 'licencia' ||
          current.request_type === 'permiso'
        ) {
          paymentRule =
            paymentRule === 'license_unpaid'
              ? 'license_unpaid'
              : 'license_100';
        } else if (
          current.request_type === 'soat' ||
          current.request_type === 'calamidad'
        ) {
          // El registro alimenta turnos e indicadores. El pago se define en
          // nómina según el caso, sin una regla automática.
          paymentRule = null;
        } else {
          paymentRule = 'license_100';
        }
        const firstIncapacityRule = settings.incapacity_rules.find(
          (rule) => rule.from_day === 1,
        );
        const paymentPercentage =
          paymentRule === null
            ? null
            : paymentRule === 'license_unpaid'
              ? 0
              : paymentRule === 'eps_66' || paymentRule === 'eps_50'
                ? (firstIncapacityRule?.percentage ??
                  settings.eps_incapacity_pct)
                : paymentRule === 'arl_100'
                  ? settings.arl_pct
                  : settings.license_pct;
        const incapacityOrigin =
          paymentRule === 'arl_100'
            ? 'arl'
            : paymentRule === 'eps_66' || paymentRule === 'eps_50'
              ? 'eps'
              : input.incapacity_origin ?? null;

        await client.query(
          `UPDATE hr.employee_requests
              SET payment_rule = $1,
                  payment_percentage = $2,
                  incapacity_origin = $3,
                  updated_at = now()
            WHERE id = $4 AND tenant_id = $5`,
          [paymentRule, paymentPercentage, incapacityOrigin, requestId, actor.tenantId],
        );

        await client.query(
          `UPDATE nm.shift_assignments
              SET status = $3,
                  absence_request_id = $4,
                  absence_type = $5,
                  updated_at = now()
            WHERE tenant_id = $1
              AND employee_id = $2
              AND deleted_at IS NULL
              AND shift_date BETWEEN $6::date AND COALESCE($7::date, $6::date)`,
          [
            actor.tenantId,
            current.employee_id,
            current.request_type,
            requestId,
            current.request_type,
            current.start_date,
            current.end_date,
          ],
        );
      }

      const request = await fetchRequest(
        client,
        actor.tenantId,
        requestId,
        actor.userId,
      );

      const employeeUser = await client.query<{ user_id: string | null }>(
        'SELECT app.employee_user_id($1) AS user_id',
        [current.employee_id],
      );
      const employeeUserId = employeeUser.rows[0]?.user_id ?? null;

      if (employeeUserId) {
        const label = REQUEST_TYPE_LABELS[request.request_type];
        const approved = input.decision === 'approved';
        const notes = input.review_notes ? ` Observación: ${input.review_notes}` : '';
        await client.query(
          `INSERT INTO hr.notifications
             (tenant_id, recipient_user_id, kind, title, message, entity_type,
              entity_id)
           VALUES ($1, $2, $3, $4, $5, 'employee_request', $6)`,
          [
            actor.tenantId,
            employeeUserId,
            approved
              ? 'employee_request.approved'
              : 'employee_request.rejected',
            approved
              ? `Tu ${label.toLowerCase()} fue aprobada`
              : `Tu ${label.toLowerCase()} fue rechazada`,
            `${request.employee_name}: ${label.toLowerCase()} del ${formatDateRange(request.start_date, request.end_date)}.${notes}`,
            requestId,
          ],
        );
      }

      return request;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listNotifications(
  pool: Pool,
  limit: number,
  actor: EmployeeRequestActor,
): Promise<{ items: EmployeeNotification[]; unread_count: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const items = await client.query<EmployeeNotification>(
        `SELECT id, kind, title, message, entity_type, entity_id, read_at,
                created_at
           FROM hr.notifications
          WHERE tenant_id = $1
            AND recipient_user_id = $2
          ORDER BY created_at DESC
          LIMIT $3`,
        [actor.tenantId, actor.userId, limit],
      );

      const unread = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM hr.notifications
          WHERE tenant_id = $1
            AND recipient_user_id = $2
            AND read_at IS NULL`,
        [actor.tenantId, actor.userId],
      );

      return {
        items: items.rows,
        unread_count: unread.rows[0]?.count ?? 0,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function markNotificationRead(
  pool: Pool,
  notificationId: string,
  actor: EmployeeRequestActor,
): Promise<void> {
  try {
    await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const result = await client.query(
        `UPDATE hr.notifications
            SET read_at = COALESCE(read_at, now())
          WHERE id = $1
            AND tenant_id = $2
            AND recipient_user_id = $3`,
        [notificationId, actor.tenantId, actor.userId],
      );

      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Notificación no encontrada', 404);
      }
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function markAllNotificationsRead(
  pool: Pool,
  actor: EmployeeRequestActor,
): Promise<{ updated: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );

      const result = await client.query(
        `UPDATE hr.notifications
            SET read_at = now()
          WHERE tenant_id = $1
            AND recipient_user_id = $2
            AND read_at IS NULL`,
        [actor.tenantId, actor.userId],
      );

      return { updated: result.rowCount ?? 0 };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
