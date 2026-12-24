import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface TeamHistoryActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export type TeamHistoryCategory =
  | 'affiliation'
  | 'contract'
  | 'request'
  | 'document'
  | 'shift'
  | 'epp'
  | 'exam'
  | 'induction'
  | 'lifecycle'
  | 'payroll';

export interface TeamHistoryEvent {
  category: TeamHistoryCategory;
  event_type: string;
  event_date: string;
  title: string;
  detail: string | null;
  status: string | null;
  amount: number | null;
}

export interface TeamHistoryMonth {
  month: string;
  events: TeamHistoryEvent[];
  summary: {
    events: number;
    affiliations: number;
    contracts: number;
    requests: number;
    documents: number;
    shifts: number;
    hours: number;
    epp: number;
    exams: number;
    induction: number;
    lifecycle: number;
    payroll: number;
  };
}

export interface TeamHistoryEmployee {
  id: string;
  employee_name: string;
  document_type: string;
  document_number: string;
  area_id: string | null;
  area_name: string | null;
  position_name: string | null;
  site_id: string;
  site_name: string;
  employment_status: string;
  hire_date: string | null;
  termination_date: string | null;
}

export interface TeamHistoryResponse {
  employee: TeamHistoryEmployee;
  months: TeamHistoryMonth[];
}

const AFFILIATION_LABELS: Record<string, string> = {
  eps: 'EPS',
  arl: 'ARL',
  pension: 'Pensión',
  compensation_fund: 'Caja de compensación',
};

const REQUEST_LABELS: Record<string, string> = {
  incapacidad: 'Incapacidad',
  licencia: 'Licencia',
  soat: 'Caso SOAT',
  calamidad: 'Calamidad',
  vacaciones: 'Vacaciones',
  permiso: 'Permiso',
  otro: 'Novedad',
};

const LIFECYCLE_LABELS: Record<string, string> = {
  hire: 'Ingreso',
  rehire: 'Reingreso',
  termination: 'Egreso',
  contract_change: 'Cambio de contrato',
  relocation: 'Reubicación',
  promotion: 'Promoción',
  salary_change: 'Cambio de salario',
};

function monthStart(month: string): string {
  return `${month}-01`;
}

function monthEnd(month: string): string {
  const [yearPart, monthPart] = month.split('-').map(Number);
  return new Date(Date.UTC(yearPart ?? 0, monthPart ?? 1, 0))
    .toISOString()
    .slice(0, 10);
}

function cleanMonths(months: string[]): string[] {
  return [...new Set(months)].sort();
}

function emptySummary(): TeamHistoryMonth['summary'] {
  return {
    events: 0,
    affiliations: 0,
    contracts: 0,
    requests: 0,
    documents: 0,
    shifts: 0,
    hours: 0,
    epp: 0,
    exams: 0,
    induction: 0,
    lifecycle: 0,
    payroll: 0,
  };
}

function eventForMonth(
  monthSet: Set<string>,
  event: TeamHistoryEvent,
): boolean {
  return monthSet.has(event.event_date.slice(0, 7));
}

function categoryCountKey(
  category: TeamHistoryCategory,
): keyof TeamHistoryMonth['summary'] | null {
  switch (category) {
    case 'affiliation':
      return 'affiliations';
    case 'contract':
      return 'contracts';
    case 'request':
      return 'requests';
    case 'document':
      return 'documents';
    case 'epp':
      return 'epp';
    case 'exam':
      return 'exams';
    case 'induction':
      return 'induction';
    case 'lifecycle':
      return 'lifecycle';
    case 'payroll':
      return 'payroll';
    default:
      return null;
  }
}

export async function listTeamEmployees(
  pool: Pool,
  actor: TeamHistoryActor,
  filters: { search?: string; areaId?: string } = {},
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
      const where = ['e.tenant_id = $1', 'e.deleted_at IS NULL'];
      if (filters.areaId) {
        params.push(filters.areaId);
        where.push(`e.area_id = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(e.first_name ILIKE $${params.length} OR e.last_name ILIKE $${params.length} OR e.document_number ILIKE $${params.length})`,
        );
      }
      const result = await client.query<
        TeamHistoryEmployee & { hire_date: string | null }
      >(
        `SELECT e.id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_type::text, e.document_number,
                e.area_id, a.name AS area_name,
                p.name AS position_name,
                e.site_id, s.name AS site_name,
                e.employment_status::text,
                e.hire_date::text, e.termination_date::text
           FROM hr.employees e
           LEFT JOIN core.areas a
             ON a.id = e.area_id AND a.tenant_id = e.tenant_id
           LEFT JOIN core.positions p
             ON p.id = e.position_id AND p.tenant_id = e.tenant_id
           LEFT JOIN core.sites s ON s.id = e.site_id
          WHERE ${where.join(' AND ')}
          ORDER BY e.first_name, e.last_name`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEmployeeMonthlyHistory(
  pool: Pool,
  actor: TeamHistoryActor,
  employeeId: string,
  monthsInput: string[],
): Promise<TeamHistoryResponse> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const months = cleanMonths(monthsInput);
      if (months.length === 0) {
        throw new AppError('bad_request', 'Selecciona al menos un mes', 400);
      }
      const rangeStart = monthStart(months[0]!);
      const rangeEnd = monthEnd(months[months.length - 1]!);
      const monthSet = new Set(months);

      const employeeResult = await client.query<TeamHistoryEmployee>(
        `SELECT e.id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_type::text, e.document_number,
                e.area_id, a.name AS area_name,
                p.name AS position_name,
                e.site_id, s.name AS site_name,
                e.employment_status::text,
                e.hire_date::text, e.termination_date::text
           FROM hr.employees e
           LEFT JOIN core.areas a
             ON a.id = e.area_id AND a.tenant_id = e.tenant_id
           LEFT JOIN core.positions p
             ON p.id = e.position_id AND p.tenant_id = e.tenant_id
           LEFT JOIN core.sites s ON s.id = e.site_id
          WHERE e.id = $1
            AND e.tenant_id = $2
            AND e.deleted_at IS NULL`,
        [employeeId, actor.tenantId],
      );
      const employee = employeeResult.rows[0];
      if (!employee) {
        throw new AppError(
          'not_found',
          'Colaborador no encontrado o fuera de tu alcance',
          404,
        );
      }

      const events: TeamHistoryEvent[] = [];
      const add = (event: TeamHistoryEvent) => {
        if (eventForMonth(monthSet, event)) events.push(event);
      };

      const affiliations = await client.query<{
        id: string;
        entity_type: string;
        entity_name: string | null;
        affiliation_number: string | null;
        start_date: string;
        end_date: string | null;
        status: string;
      }>(
        `SELECT id, entity_type::text, entity_name, affiliation_number,
                start_date::text, end_date::text, status::text
           FROM hr.social_security_affiliations
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND (
              start_date BETWEEN $3::date AND $4::date
              OR end_date BETWEEN $3::date AND $4::date
            )`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of affiliations.rows) {
        const label = AFFILIATION_LABELS[row.entity_type] ?? row.entity_type;
        add({
          category: 'affiliation',
          event_type: 'affiliation_start',
          event_date: row.start_date,
          title: `Afiliación ${label}`,
          detail: [row.entity_name, row.affiliation_number]
            .filter(Boolean)
            .join(' · '),
          status: row.status,
          amount: null,
        });
        if (row.end_date) {
          add({
            category: 'affiliation',
            event_type: 'affiliation_end',
            event_date: row.end_date,
            title: `Desafiliación ${label}`,
            detail: row.entity_name,
            status: row.status,
            amount: null,
          });
        }
      }

      const contracts = await client.query<{
        id: string;
        contract_number: string | null;
        contract_type_code: string;
        type_name: string | null;
        start_date: string;
        end_date: string | null;
        base_salary_cop: number | null;
        status: string;
      }>(
        `SELECT c.id, c.contract_number, c.contract_type_code,
                ct.name AS type_name, c.start_date::text, c.end_date::text,
                c.base_salary_cop::float8, c.status::text
           FROM hr.contracts c
           LEFT JOIN hr.contract_types ct
             ON ct.tenant_id = c.tenant_id AND ct.code = c.contract_type_code
          WHERE c.tenant_id = $1
            AND c.employee_id = $2
            AND c.deleted_at IS NULL
            AND (
              c.start_date BETWEEN $3::date AND $4::date
              OR c.end_date BETWEEN $3::date AND $4::date
            )`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of contracts.rows) {
        const label = row.type_name ?? row.contract_type_code;
        add({
          category: 'contract',
          event_type: 'contract_start',
          event_date: row.start_date,
          title: 'Inicio de contrato',
          detail: [label, row.contract_number].filter(Boolean).join(' · '),
          status: row.status,
          amount: row.base_salary_cop,
        });
        if (row.end_date) {
          add({
            category: 'contract',
            event_type: 'contract_end',
            event_date: row.end_date,
            title: 'Fin de contrato',
            detail: [label, row.contract_number].filter(Boolean).join(' · '),
            status: row.status,
            amount: row.base_salary_cop,
          });
        }
      }

      const requests = await client.query<{
        id: string;
        request_type: string;
        start_date: string;
        end_date: string | null;
        status: string;
        payment_percentage: number | null;
      }>(
        `SELECT id, request_type::text, start_date::text, end_date::text,
                status::text, payment_percentage::float8
           FROM hr.employee_requests
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND start_date <= $4::date
            AND COALESCE(end_date, start_date) >= $3::date`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of requests.rows) {
        const requestEnd = row.end_date ?? row.start_date;
        for (const month of months) {
          const overlapStart =
            row.start_date > monthStart(month)
              ? row.start_date
              : monthStart(month);
          const overlapEnd =
            requestEnd < monthEnd(month) ? requestEnd : monthEnd(month);
          if (overlapStart <= overlapEnd) {
            events.push({
              category: 'request',
              event_type: 'request_active',
              event_date: overlapStart,
              title: `Novedad: ${
                REQUEST_LABELS[row.request_type] ?? row.request_type
              }`,
              detail: `${row.start_date} a ${requestEnd} · ${overlapStart} a ${overlapEnd}`,
              status: row.status,
              amount: row.payment_percentage,
            });
          }
        }
      }

      const documents = await client.query<{
        id: string;
        document_type: string;
        title: string;
        status: string;
        issued_at: string | null;
        expires_at: string | null;
        uploaded_date: string | null;
      }>(
        `SELECT id, document_type::text, title, status::text,
                issued_at::text, expires_at::text,
                COALESCE(last_uploaded_at::date, issued_at, created_at::date)::text
                  AS uploaded_date
           FROM hr.document_compliance
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND (
              COALESCE(last_uploaded_at::date, issued_at, created_at::date)
                BETWEEN $3::date AND $4::date
              OR expires_at BETWEEN $3::date AND $4::date
            )`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of documents.rows) {
        if (row.uploaded_date) {
          add({
            category: 'document',
            event_type: 'document_upload',
            event_date: row.uploaded_date,
            title: `Documento cargado: ${row.title}`,
            detail: row.document_type,
            status: row.status,
            amount: null,
          });
        }
        if (row.expires_at) {
          add({
            category: 'document',
            event_type: 'document_expiry',
            event_date: row.expires_at,
            title: `Vencimiento de documento: ${row.title}`,
            detail: row.document_type,
            status: row.status,
            amount: null,
          });
        }
      }

      const induction = await client.query<{
        id: string;
        course_title: string;
        kind: string;
        score: number;
        issued_at: string;
        expires_at: string | null;
      }>(
        `SELECT cert.id, c.title AS course_title, c.kind,
                cert.score::float8, cert.issued_at::text,
                cert.expires_at::text
           FROM hr.induction_certificates cert
           JOIN sst.induction_courses c ON c.id = cert.course_id
          WHERE cert.tenant_id = $1
            AND cert.employee_id = $2
            AND (
              cert.issued_at BETWEEN $3::date AND $4::date
              OR cert.expires_at BETWEEN $3::date AND $4::date
            )`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of induction.rows) {
        const label = row.kind === 'reinduccion' ? 'Reinducción' : 'Inducción';
        add({
          category: 'induction',
          event_type: 'induction_certificate',
          event_date: row.issued_at,
          title: `Certificado de ${label}`,
          detail: `${row.course_title} · ${row.score}%`,
          status: row.expires_at ? `Vence ${row.expires_at}` : 'Sin vencimiento',
          amount: row.score,
        });
        if (row.expires_at) {
          add({
            category: 'induction',
            event_type: 'induction_expiry',
            event_date: row.expires_at,
            title: `Vencimiento de certificado de ${label}`,
            detail: row.course_title,
            status: null,
            amount: row.score,
          });
        }
      }

      const epp = await client.query<{
        id: string;
        delivered_date: string;
        status: string;
        item_count: number;
      }>(
        `SELECT d.id, d.delivered_at::date::text AS delivered_date,
                d.status::text, count(i.id)::int AS item_count
           FROM sst.epp_deliveries d
           LEFT JOIN sst.epp_delivery_items i
             ON i.delivery_id = d.id AND i.tenant_id = d.tenant_id
          WHERE d.tenant_id = $1
            AND d.employee_id = $2
            AND d.delivered_at::date BETWEEN $3::date AND $4::date
          GROUP BY d.id, d.delivered_at, d.status`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of epp.rows) {
        add({
          category: 'epp',
          event_type: 'epp_delivery',
          event_date: row.delivered_date,
          title: 'Entrega de EPP',
          detail: `${row.item_count} elemento${row.item_count === 1 ? '' : 's'}`,
          status: row.status,
          amount: null,
        });
      }

      const exams = await client.query<{
        id: string;
        exam_type: string;
        status: string;
        scheduled_date: string | null;
        performed_date: string | null;
        provider_name: string | null;
        concept: string | null;
      }>(
        `SELECT id, exam_type::text, status::text,
                scheduled_date::text, performed_date::text,
                provider_name, concept::text
           FROM sst.occupational_exams
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND COALESCE(performed_date, scheduled_date)
                BETWEEN $3::date AND $4::date`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of exams.rows) {
        add({
          category: 'exam',
          event_type: 'occupational_exam',
          event_date: row.performed_date ?? row.scheduled_date ?? rangeStart,
          title: `Examen ${row.exam_type}`,
          detail: [row.provider_name, row.concept].filter(Boolean).join(' · '),
          status: row.status,
          amount: null,
        });
      }

      const lifecycle = await client.query<{
        id: string;
        event_type: string;
        event_date: string;
        reason: string | null;
        notes: string | null;
        base_salary_cop: number | null;
        site_name: string | null;
        area_name: string | null;
        position_name: string | null;
      }>(
        `SELECT ev.id, ev.event_type, ev.event_date::text,
                ev.reason, ev.notes, ev.base_salary_cop::float8,
                s.name AS site_name, a.name AS area_name, p.name AS position_name
           FROM hr.employee_lifecycle_events ev
           LEFT JOIN core.sites s ON s.id = ev.site_id
           LEFT JOIN core.areas a ON a.id = ev.area_id
           LEFT JOIN core.positions p ON p.id = ev.position_id
          WHERE ev.tenant_id = $1
            AND ev.employee_id = $2
            AND ev.event_date BETWEEN $3::date AND $4::date`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of lifecycle.rows) {
        add({
          category: 'lifecycle',
          event_type: row.event_type,
          event_date: row.event_date,
          title: LIFECYCLE_LABELS[row.event_type] ?? row.event_type,
          detail:
            [row.reason, row.notes, row.position_name, row.area_name, row.site_name]
              .filter(Boolean)
              .join(' · ') || null,
          status: null,
          amount: row.base_salary_cop,
        });
      }

      const payroll = await client.query<{
        id: string;
        month: string;
        accepted_at: string;
        total_estimated: number | null;
      }>(
        `SELECT id, month::text, accepted_at::date::text,
                (totals->>'estimated_pay')::float8 AS total_estimated
           FROM nm.payroll_acceptances
          WHERE tenant_id = $1
            AND employee_id = $2
            AND accepted_at::date BETWEEN $3::date AND $4::date`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      for (const row of payroll.rows) {
        add({
          category: 'payroll',
          event_type: 'payroll_accepted',
          event_date: row.accepted_at,
          title: 'Liquidación aceptada por nómina',
          detail: `Periodo ${row.month.slice(0, 7)}`,
          status: 'Aceptada',
          amount: row.total_estimated,
        });
      }

      const shifts = await client.query<{
        month: string;
        shifts: number;
        hours: number;
      }>(
        `SELECT to_char(shift_date, 'YYYY-MM') AS month,
                count(*)::int AS shifts,
                COALESCE(sum(hours), 0)::float8 AS hours
           FROM nm.shift_assignments
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND shift_date BETWEEN $3::date AND $4::date
          GROUP BY 1`,
        [actor.tenantId, employeeId, rangeStart, rangeEnd],
      );
      const shiftByMonth = new Map(
        shifts.rows.map((row) => [row.month, row]),
      );

      const monthResults: TeamHistoryMonth[] = months.map((month) => {
        const monthEvents = events
          .filter((event) => event.event_date.slice(0, 7) === month)
          .sort(
            (a, b) =>
              a.event_date.localeCompare(b.event_date) ||
              a.title.localeCompare(b.title),
          );
        const summary = emptySummary();
        summary.events = monthEvents.length;
        for (const event of monthEvents) {
          const key = categoryCountKey(event.category);
          if (key) summary[key] += 1;
        }
        const shift = shiftByMonth.get(month);
        summary.shifts = shift?.shifts ?? 0;
        summary.hours = shift?.hours ?? 0;
        return { month, events: monthEvents, summary };
      });

      return {
        employee,
        months: monthResults,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
