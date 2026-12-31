import { currentYear } from '../../../lib/year';
import { AtelPrevention } from './AtelPrevention';
import { CausePicker } from './CausePicker';
import { linksOf, type CauseLink } from './eventIndex';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { confirmAction } from '../../../lib/confirm';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import {
  useCreateSstManagementRecordMutation,
  useCreateUploadUrlMutation,
  useDeleteSstManagementRecordMutation,
  useGetEmployeesQuery,
  useGetEmployeeRequestInboxQuery,
  useGetSstManagementRecordsQuery,
  useGetTenantSitesQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
  type SstManagementRecordStatus,
  type TenantEmployeeRequest,
} from '../../api/tenantApi';
import { uploadFileToSignedUrl } from '../files';
import { OpenFileButton } from '../OpenFileButton';
import { EmployeeRequestDialog } from '../EmployeeRequestDialog';
import {
  badgeClass,
  employeeRequestStatusLabels,
  employeeRequestTypeLabels,
} from '../labels';
import {
  EmployeeSearchPicker,
  employeeOptionFromTenant,
  type EmployeeOption,
} from './EmployeeSearchPicker';

const ATEL_STANDARDS = ['3.2.1', '3.2.2', '3.2.3'];
const SEVERE_LEVELS = new Set(['Grave', 'Muy grave', 'Mortal']);
const SEVERITY_OPTIONS = [
  '',
  'Sin lesión',
  'Leve',
  'Grave',
  'Muy grave',
  'Mortal',
];

const STATUS_LABELS: Record<SstManagementRecordStatus, string> = {
  planned: 'Reportado',
  in_progress: 'En investigación',
  completed: 'Investigado / cerrado',
  verified: 'Verificado',
  cancelled: 'Anulado',
};

const STATUS_CLASSES: Record<SstManagementRecordStatus, string> = {
  planned: 'badge badge--comp-pending',
  in_progress: 'badge badge--comp-progress',
  completed: 'badge badge--comp-done',
  verified: 'badge badge--comp-done',
  cancelled: 'badge badge--comp-na',
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  AT: 'Accidente de trabajo',
  EL: 'Enfermedad laboral',
  Incidente: 'Incidente / casi accidente',
};

interface AtelForm {
  title: string;
  description: string;
  site_id: string;
  responsible_employee_id: string;
  start_date: string;
  due_date: string;
  status: SstManagementRecordStatus;
  event_type: string;
  report_date: string;
  arl_report_number: string;
  investigation_date: string;
  severity: string;
  lost_days: string;
  charged_days: string;
  diagnosis: string;
  links: CauseLink[];
  causes: string;
  actions: string;
  copasst: string;
  mintrabajo_notice_date: string;
  mintrabajo_notice_number: string;
  signed_date: string;
  file: File | null;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function inclusiveDays(start: string, end: string | null): number {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end ?? start}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return 1;
  return Math.floor((to - from) / 86_400_000) + 1;
}

function formatRequestRange(
  start: string,
  end: string | null,
  formatDate: (value: string | null | undefined) => string,
): string {
  if (!end || end === start) return formatDate(start);
  return `${formatDate(start)} al ${formatDate(end)}`;
}

function emptyForm(): AtelForm {
  const today = todayIso();
  return {
    title: '',
    description: '',
    site_id: '',
    responsible_employee_id: '',
    start_date: today,
    due_date: '',
    status: 'planned',
    event_type: 'AT',
    report_date: today,
    arl_report_number: '',
    investigation_date: '',
    severity: '',
    lost_days: '',
    charged_days: '',
    diagnosis: '',
    links: [],
    causes: '',
    actions: '',
    copasst: '',
    mintrabajo_notice_date: '',
    mintrabajo_notice_number: '',
    signed_date: '',
    file: null,
  };
}

function metaText(metadata: Record<string, unknown>, key: string): string {
  const value = metadata[key];
  if (value === null || value === undefined) return '';
  return String(value);
}

function metaNumber(metadata: Record<string, unknown>, key: string): string {
  return metaText(metadata, key);
}

function recordEventDate(record: SstManagementRecord): string {
  return (
    record.start_date ??
    metaText(record.metadata ?? {}, 'report_date') ??
    record.created_at.slice(0, 10)
  );
}

function recordYear(record: SstManagementRecord): number {
  const date =
    recordEventDate(record) ||
    metaText(record.metadata ?? {}, 'report_date') ||
    record.created_at;
  return Number(date.slice(0, 4)) || currentYear;
}

function isReported(record: SstManagementRecord): boolean {
  const metadata = record.metadata ?? {};
  return Boolean(
    metaText(metadata, 'report_date') ||
    metaText(metadata, 'arl_report_number'),
  );
}

function isInvestigated(record: SstManagementRecord): boolean {
  const metadata = record.metadata ?? {};
  return Boolean(
    metaText(metadata, 'investigation_date') ||
    record.status === 'completed' ||
    record.status === 'verified',
  );
}

function isSevere(record: SstManagementRecord): boolean {
  return SEVERE_LEVELS.has(metaText(record.metadata ?? {}, 'severity'));
}

function hasNotice(record: SstManagementRecord): boolean {
  const metadata = record.metadata ?? {};
  return Boolean(metaText(metadata, 'mintrabajo_notice_date'));
}

function formFromRecord(record: SstManagementRecord): AtelForm {
  const metadata = record.metadata ?? {};
  return {
    title: record.title,
    description: record.description ?? '',
    site_id: record.site_id ?? '',
    responsible_employee_id: record.responsible_employee_id ?? '',
    start_date: record.start_date ?? '',
    due_date: record.due_date ?? '',
    status: record.status,
    event_type: metaText(metadata, 'event_type') || 'AT',
    report_date: metaText(metadata, 'report_date'),
    arl_report_number: metaText(metadata, 'arl_report_number'),
    investigation_date: metaText(metadata, 'investigation_date'),
    severity: metaText(metadata, 'severity'),
    lost_days: metaNumber(metadata, 'lost_days'),
    charged_days: metaNumber(metadata, 'charged_days'),
    diagnosis: metaText(metadata, 'diagnosis'),
    links: linksOf(metadata),
    causes: metaText(metadata, 'causes'),
    actions: metaText(metadata, 'actions'),
    copasst: metaText(metadata, 'copasst'),
    mintrabajo_notice_date: metaText(metadata, 'mintrabajo_notice_date'),
    mintrabajo_notice_number: metaText(metadata, 'mintrabajo_notice_number'),
    signed_date: record.signed_date ?? '',
    file: null,
  };
}

export function SstAtelPage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canManage =
    !context?.read_only &&
    (permissions.includes('sst.manage') ||
      permissions.includes('compliance.manage'));
  const canReviewRequests =
    Boolean(context?.can_review_requests) ||
    permissions.includes('employee_request.review');
  const canViewRequests =
    !context?.read_only &&
    (canReviewRequests || permissions.includes('sst.manage'));

  const [searchParams, setSearchParams] = useSearchParams();
  const focusedEvent = searchParams.get('eventoAtel');
  const yearParam = searchParams.get('year');
  const yearFilter =
    yearParam && /^\d{4}$/.test(yearParam) ? yearParam : '';
  function changeYearFilter(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('year', value);
    else next.delete('year');
    setSearchParams(next, { replace: true });
  }

  const recordsQuery = useGetSstManagementRecordsQuery({ record_type: 'atel' });
  const requestsQuery = useGetEmployeeRequestInboxQuery(undefined, {
    skip: !canViewRequests,
  });
  const { data: employeesData } = useGetEmployeesQuery(
    {},
    { skip: !canManage },
  );
  const { data: sitesData } = useGetTenantSitesQuery();

  const [createRecord, createState] = useCreateSstManagementRecordMutation();
  const [updateRecord, updateState] = useUpdateSstManagementRecordMutation();
  const [deleteRecord] = useDeleteSstManagementRecordMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SstManagementRecord | null>(null);
  const [sourceRequest, setSourceRequest] =
    useState<TenantEmployeeRequest | null>(null);
  const [form, setForm] = useState<AtelForm>(() => emptyForm());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const records = useMemo(
    () => recordsQuery.data?.items ?? [],
    [recordsQuery.data?.items],
  );
  const requests = useMemo(
    () => requestsQuery.data?.items ?? [],
    [requestsQuery.data?.items],
  );
  const sites = sitesData?.items ?? [];
  const employees = useMemo(
    () =>
      (employeesData?.items ?? []).filter(
        (employee) =>
          employee.employment_status !== 'terminated' &&
          employee.employment_status !== 'inactive',
      ),
    [employeesData?.items],
  );
  const selectedEmployee = useMemo<EmployeeOption | null>(() => {
    const employee = employees.find(
      (item) => item.id === form.responsible_employee_id,
    );
    if (employee) return employeeOptionFromTenant(employee);
    if (sourceRequest && sourceRequest.employee_id === form.responsible_employee_id) {
      return {
        id: sourceRequest.employee_id,
        full_name: sourceRequest.employee_name,
        document_number: sourceRequest.employee_document_number,
        position_id: null,
        position_name: sourceRequest.job_profile_name,
        area_id: null,
        area_name: null,
        site_name: sourceRequest.site_name,
      };
    }
    return null;
  }, [employees, form.responsible_employee_id, sourceRequest]);

  const linkedEventsById = useMemo(
    () => new Map(records.map((record) => [record.id, record])),
    [records],
  );
  const requestByEventId = useMemo(() => {
    const map = new Map<string, TenantEmployeeRequest>();
    for (const request of requests) {
      if (request.sst_event_id) map.set(request.sst_event_id, request);
    }
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const list = requests.filter((request) => {
      if (!yearFilter) return true;
      const yearStart = `${yearFilter}-01-01`;
      const yearEnd = `${yearFilter}-12-31`;
      const end = request.end_date ?? request.start_date;
      return request.start_date <= yearEnd && end >= yearStart;
    });
    return [...list].sort((a, b) => b.start_date.localeCompare(a.start_date));
  }, [requests, yearFilter]);

  const years = useMemo(
    () =>
      [...new Set([currentYear, ...records.map(recordYear)])].sort(
        (a, b) => b - a,
      ),
    [records],
  );

  const stats = useMemo(() => {
    const reported = records.filter(isReported).length;
    const investigated = records.filter(isInvestigated).length;
    const severe = records.filter(isSevere);
    const severePendingNotice = severe.filter(
      (record) => !isReported(record) || !hasNotice(record),
    ).length;
    return {
      total: records.length,
      reported,
      investigated,
      severe: severe.length,
      severePendingNotice,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter((record) => {
      if (focusedEvent && record.id !== focusedEvent) return false;
      if (statusFilter && record.status !== statusFilter) return false;
      if (
        severityFilter &&
        metaText(record.metadata ?? {}, 'severity') !== severityFilter
      ) {
        return false;
      }
      if (yearFilter && String(recordYear(record)) !== yearFilter) return false;
      if (
        term &&
        ![
          record.title,
          record.description ?? '',
          record.employee_name ?? '',
          record.document_number ?? '',
          metaText(record.metadata ?? {}, 'diagnosis'),
          metaText(record.metadata ?? {}, 'arl_report_number'),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [records, search, statusFilter, severityFilter, yearFilter, focusedEvent]);

  function openCreate() {
    setEditing(null);
    setSourceRequest(null);
    setForm(emptyForm());
    setError(null);
    setNotice(null);
    setModalOpen(true);
  }

  function openEdit(record: SstManagementRecord) {
    setEditing(record);
    setSourceRequest(null);
    setForm(formFromRecord(record));
    setError(null);
    setNotice(null);
    setModalOpen(true);
  }

  function openCreateFromRequest(request: TenantEmployeeRequest) {
    const days = inclusiveDays(request.start_date, request.end_date);
    const detail = [request.subject, request.description]
      .filter(Boolean)
      .join(' · ');
    setEditing(null);
    setSourceRequest(request);
    setError(null);
    setNotice(null);
    setForm({
      ...emptyForm(),
      event_type: 'AT',
      description: detail,
      site_id: request.site_id,
      responsible_employee_id: request.employee_id,
      start_date: request.start_date,
      report_date: todayIso(),
      lost_days: String(days),
    });
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (sourceRequest && sourceRequest.employee_id !== form.responsible_employee_id) {
      setError('El trabajador debe coincidir con la novedad de origen.');
      return;
    }
    if (form.event_type === 'Incidente' && (sourceRequest || editing?.metadata?.source_request_id ||
        Number(form.lost_days) || Number(form.charged_days))) {
      setError('Un incidente sin lesión no admite incapacidad ni días cargados. Revisa el tipo de evento.');
      return;
    }
    if (!form.responsible_employee_id) {
      setError('Selecciona el trabajador afectado.');
      return;
    }
    if (!form.start_date) {
      setError('Registra la fecha del evento.');
      return;
    }
    if (
      form.status !== 'cancelled' &&
      form.status !== 'planned' &&
      !form.investigation_date &&
      !form.causes.trim()
    ) {
      setError(
        'Para marcar el evento en investigación o cerrado, registra la fecha de investigación o las causas.',
      );
      return;
    }
    if (form.links.length && !form.causes.trim()) {
      setError('Documenta las causas antes de vincularlas.');
      return;
    }
    if (
      form.links.some(
        (x) =>
          (x.siteId && form.site_id && x.siteId !== form.site_id) ||
          (x.year && x.year !== form.start_date.slice(0, 4)),
      )
    ) {
      setError('Revisa los vínculos de otra sede o vigencia.');
      return;
    }
    if (form.file && form.file.type !== 'application/pdf') {
      setError('La evidencia del evento debe ser un PDF.');
      return;
    }
    if (form.file && form.file.size > 10 * 1024 * 1024) {
      setError('La evidencia no puede superar 10 MB.');
      return;
    }
    const employeeName =
      selectedEmployee?.full_name ??
      editing?.employee_name ??
      'Trabajador afectado';
    try {
      let evidencePath = editing?.evidence_path ?? null;
      let evidenceName = editing?.evidence_name ?? null;
      if (form.file) {
        const upload = await createUploadUrl({
          purpose: 'standard_evidence',
          file_name: form.file.name,
          mime_type: 'application/pdf',
          size_bytes: form.file.size,
        }).unwrap();
        await uploadFileToSignedUrl(upload, form.file);
        evidencePath = upload.path;
        evidenceName = form.file.name;
      }

      const metadata = {
        ...(editing?.metadata ?? {}),
        year: Number(form.start_date.slice(0, 4)),
        ...(sourceRequest ? { source_request_id: sourceRequest.id } : {}),
        event_type: form.event_type || 'AT',
        report_date: form.report_date || null,
        arl_report_number: form.arl_report_number.trim(),
        investigation_date: form.investigation_date || null,
        severity: form.severity.trim(),
        lost_days: form.lost_days === '' ? 0 : Number(form.lost_days),
        charged_days: form.charged_days === '' ? 0 : Number(form.charged_days),
        diagnosis: form.diagnosis.trim(),
        event_links: form.links.map((l) => ({ association: 'Presunta', ...l })),
        causes: form.causes.trim(),
        actions: form.actions.trim(),
        copasst: form.copasst,
        mintrabajo_notice_date: form.mintrabajo_notice_date || null,
        mintrabajo_notice_number: form.mintrabajo_notice_number.trim(),
      };

      const progress =
        form.status === 'completed' || form.status === 'verified'
          ? 100
          : form.status === 'in_progress'
            ? 60
            : form.status === 'cancelled'
              ? 0
              : 25;
      const title =
        form.title.trim().length >= 3
          ? form.title.trim()
          : `${form.event_type} · ${employeeName} · ${form.start_date}`;
      const body = {
        record_type: 'atel' as const,
        standard_codes: ATEL_STANDARDS,
        title: title.slice(0, 240),
        description: form.description.trim() || null,
        site_id: form.site_id || null,
        responsible_user_id:
          editing?.responsible_user_id ?? context?.user_id ?? null,
        responsible_employee_id: form.responsible_employee_id,
        start_date: form.start_date,
        due_date: form.due_date || null,
        status: form.status,
        progress,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        signed_date: form.signed_date || null,
        metadata,
      };
      if (editing) {
        await updateRecord({ id: editing.id, body }).unwrap();
        setNotice(
          'Evento AT/EL actualizado. El estándar 3.2 y el cuadro de turnos quedaron sincronizados.',
        );
      } else {
        await createRecord(body).unwrap();
        setNotice(
          sourceRequest
            ? 'Evento AT/EL registrado y vinculado a la novedad del colaborador.'
            : 'Evento AT/EL registrado. El estándar 3.2 y el cuadro de turnos quedaron sincronizados.',
        );
      }
      setModalOpen(false);
      setEditing(null);
      setSourceRequest(null);
      setForm(emptyForm());
      void recordsQuery.refetch();
      if (canViewRequests) void requestsQuery.refetch();
    } catch (submitError) {
      setError(
        queryErrorMessage(submitError, 'No se pudo guardar el evento AT/EL.'),
      );
    }
  }

  async function quickClose(record: SstManagementRecord) {
    if (!record.metadata) return;
    try {
      const metadata = {
        ...record.metadata,
        investigation_date:
          metaText(record.metadata, 'investigation_date') || todayIso(),
      };
      await updateRecord({
        id: record.id,
        body: {
          status: 'completed',
          progress: 100,
          metadata,
        },
      }).unwrap();
      setNotice('Evento marcado como investigado y cerrado.');
    } catch (closeError) {
      setError(
        queryErrorMessage(closeError, 'No se pudo cerrar la investigación.'),
      );
    }
  }

  async function handleDelete(record: SstManagementRecord) {
    if (!(await confirmAction(`¿Eliminar el evento "${record.title}"?`)))
      return;
    try {
      await deleteRecord(record.id).unwrap();
      setNotice('Evento eliminado.');
      if (canViewRequests) void requestsQuery.refetch();
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar el evento.'),
      );
    }
  }

  const saving = createState.isLoading || updateState.isLoading;
  const loadError = recordsQuery.isError
    ? queryErrorMessage(
        recordsQuery.error,
        'No se pudieron cargar los eventos AT/EL.',
      )
    : null;
  const severeSelected = SEVERE_LEVELS.has(form.severity);

  return (
    <section
      className="compliance-page atel-page"
      aria-labelledby="atel-page-title"
    >
      <header className="page-heading page-heading--row compliance-heading">
        <div>
          <span className="module-chip">SST · AT / EL</span>
          <h1 id="atel-page-title">
            Accidentes de trabajo y enfermedades laborales
          </h1>
          <p>
            Reporte, investigación, aviso grave o mortal y evidencia de
            accidentes de trabajo (AT), enfermedades laborales (EL) e
            incidentes, con trazabilidad en los estándares 3.2.1 a 3.2.3.
          </p>
        </div>
        <div className="row-actions compliance-heading__actions">
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Reportar evento AT/EL
            </button>
          )}
        </div>
      </header>

      {context?.read_only && (
        <Alert tone="info">
          Modo solo lectura: puedes consultar los eventos y sus evidencias, pero
          no registrar cambios.
        </Alert>
      )}
      {!context?.read_only && !canManage && (
        <Alert tone="info" title="Solo lectura">
          Para reportar o investigar eventos AT/EL necesitas el permiso{' '}
          <code>sst.manage</code>.
        </Alert>
      )}
      <Alert tone="info" title="Aviso de eventos graves o mortales">
        Reporta el evento a la ARL y, si es grave o mortal, registra también el
        aviso a la Dirección Territorial del Ministerio de Trabajo. Conserva el
        radicado y adjunta la evidencia de la investigación en PDF.
      </Alert>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && !modalOpen && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {loadError && (
        <Alert tone="error" title="No se pudieron cargar los eventos AT/EL">
          <p>{loadError}</p>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void recordsQuery.refetch()}
          >
            Reintentar
          </button>
        </Alert>
      )}

      <section
        className="compliance-kpis atel-stats"
        aria-label="Indicadores AT/EL"
      >
        <article className="compliance-kpi">
          <span className="compliance-kpi__label">Eventos registrados</span>
          <strong>{stats.total}</strong>
          <p>AT, EL e incidentes reportados en la empresa.</p>
        </article>
        <article className="compliance-kpi compliance-kpi--ok">
          <span className="compliance-kpi__label">Reportados a la ARL</span>
          <strong>{stats.reported}</strong>
          <p>Con fecha de reporte o número de radicado ARL.</p>
        </article>
        <article className="compliance-kpi compliance-kpi--assessment">
          <span className="compliance-kpi__label">Investigados</span>
          <strong>{stats.investigated}</strong>
          <p>Con fecha de investigación o estado cerrado.</p>
        </article>
        <article className="compliance-kpi compliance-kpi--warn">
          <span className="compliance-kpi__label">Graves o mortales</span>
          <strong>{stats.severe}</strong>
          <p>Eventos que requieren aviso especial y seguimiento prioritario.</p>
        </article>
        <article
          className={`compliance-kpi${
            stats.severePendingNotice > 0
              ? ' compliance-kpi--danger'
              : ' compliance-kpi--ok'
          }`}
        >
          <span className="compliance-kpi__label">
            Avisos graves pendientes
          </span>
          <strong>{stats.severePendingNotice}</strong>
          <p>
            {stats.severePendingNotice > 0
              ? 'Graves/mortales sin aviso al Ministerio del Trabajo o sin reporte ARL.'
              : 'Todos los eventos graves o mortales tienen aviso registrado.'}
          </p>
        </article>
      </section>

      <section
        className="panel compliance-panel"
        aria-labelledby="atel-list-title"
      >
        <div className="panel-header">
          <div>
            <h2 id="atel-list-title">Eventos AT/EL</h2>
            <p>
              Los registros se guardan en gestión SST y alimentan los estándares
              3.2.1, 3.2.2 y 3.2.3.
            </p>
          </div>
          {focusedEvent && <button className="button button--ghost" type="button" onClick={() => {
            const next = new URLSearchParams(searchParams);
            next.delete('eventoAtel');
            setSearchParams(next);
          }}>Ver todos los eventos</button>}
          <span className="count-pill">{filteredRecords.length} eventos</span>
        </div>

        <div className="form-grid form-grid--five compliance-filter-grid">
          <label className="field field--compact">
            <span>Buscar</span>
            <input
              className="input input--compact"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Trabajador, diagnóstico, radicado…"
            />
          </label>
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input input--compact"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos los estados</option>
              {(Object.keys(STATUS_LABELS) as SstManagementRecordStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="field field--compact">
            <span>Severidad</span>
            <select
              className="input input--compact"
              value={severityFilter}
              onChange={(event) => setSeverityFilter(event.target.value)}
            >
              <option value="">Todas</option>
              {SEVERITY_OPTIONS.filter(Boolean).map((severity) => (
                <option key={severity} value={severity}>
                  {severity}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Año</span>
            <select
              className="input input--compact"
              value={yearFilter}
              onChange={(event) => changeYearFilter(event.target.value)}
            >
              <option value="">Todos los años</option>
              {years.map((value) => (
                <option key={value} value={String(value)}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <div className="compliance-filter-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setSeverityFilter('');
                changeYearFilter('');
              }}
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {recordsQuery.isLoading ? (
          <div className="compliance-loading" role="status">
            <span className="spinner" aria-hidden="true" />
            Cargando eventos AT/EL…
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <span className="empty-icon" aria-hidden="true">
              ✚
            </span>
            <h3>
              {records.length === 0
                ? 'Aún no hay eventos AT/EL registrados'
                : 'Sin eventos para los filtros seleccionados'}
            </h3>
            <p>
              {records.length === 0
                ? 'Registra el primer accidente, enfermedad laboral o incidente para iniciar su investigación y seguimiento.'
                : 'Ajusta los filtros o limpia la búsqueda para ver todos los eventos.'}
            </p>
            {records.length === 0 && canManage && (
              <button
                type="button"
                className="button button--primary"
                onClick={openCreate}
              >
                Reportar primer evento
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table atel-table">
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Trabajador afectado</th>
                  <th>Reporte e investigación</th>
                  <th>Severidad</th>
                  <th>Avisos</th>
                  <th>Estado</th>
                  <th>Evidencia</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => {
                  const metadata = record.metadata ?? {};
                  const severity = metaText(metadata, 'severity');
                  const severe = SEVERE_LEVELS.has(severity);
                  const reportDate = metaText(metadata, 'report_date');
                  const investigationDate = metaText(
                    metadata,
                    'investigation_date',
                  );
                  const noticeDate = metaText(
                    metadata,
                    'mintrabajo_notice_date',
                  );
                  const noticeNumber = metaText(
                    metadata,
                    'mintrabajo_notice_number',
                  );
                  const linkedRequest = requestByEventId.get(record.id) ?? null;
                  return (
                    <tr key={record.id}>
                      <td>
                        <div className="table-primary">{record.title}</div>
                        <AtelPrevention record={record} manage={canManage && permissions.includes('sst.manage')} focused={!!focusedEvent} />
                        <div className="table-secondary">
                          {EVENT_TYPE_LABELS[
                            metaText(metadata, 'event_type')
                          ] ??
                            metaText(metadata, 'event_type') ??
                            'Evento'}{' '}
                          · Ocurrió {formatDateOnly(record.start_date)}
                        </div>
                        {metaText(metadata, 'diagnosis') && (
                          <div className="table-secondary">
                            Diagnóstico: {metaText(metadata, 'diagnosis')}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="table-primary">
                          {record.employee_name ?? 'Sin trabajador registrado'}
                        </div>
                        <div className="table-secondary">
                          {record.document_number ?? '—'}
                        </div>
                      </td>
                      <td>
                        <div>
                          Reporte ARL:{' '}
                          <strong>
                            {reportDate
                              ? formatDateOnly(reportDate)
                              : 'Pendiente'}
                          </strong>
                        </div>
                        <div className="table-secondary">
                          {metaText(metadata, 'arl_report_number') ||
                            'Sin radicado ARL'}
                        </div>
                        <div>
                          Investigación:{' '}
                          <strong>
                            {investigationDate
                              ? formatDateOnly(investigationDate)
                              : 'Pendiente'}
                          </strong>
                        </div>
                      </td>
                      <td>
                        {severity ? (
                          <span
                            className={`badge ${
                              severe
                                ? 'badge--comp-overdue'
                                : 'badge--comp-pending'
                            }`}
                          >
                            {severity}
                          </span>
                        ) : (
                          <span className="table-secondary">
                            Sin clasificar
                          </span>
                        )}
                        <div className="table-secondary">
                          Incapacidad: {metaNumber(metadata, 'lost_days') || 0}{' '}
                          días
                        </div>
                        {linkedRequest && (
                          <div className="table-secondary">
                            Turnos: {formatRequestRange(
                              linkedRequest.start_date,
                              linkedRequest.end_date,
                              formatDateOnly,
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        {severe ? (
                          <>
                            <span
                              className={`badge ${
                                noticeDate
                                  ? 'badge--comp-done'
                                  : 'badge--comp-overdue'
                              }`}
                            >
                              {noticeDate
                                ? 'Aviso MinTrabajo registrado'
                                : 'Aviso MinTrabajo pendiente'}
                            </span>
                            {noticeDate && (
                              <div className="table-secondary">
                                {formatDateOnly(noticeDate)}
                                {noticeNumber ? ` · ${noticeNumber}` : ''}
                              </div>
                            )}
                            {reportDate ? (
                              <div className="table-secondary">
                                Reporte ARL: {formatDateOnly(reportDate)}
                              </div>
                            ) : (
                              <div className="field-error">
                                Falta reporte ARL
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="table-secondary">
                            No aplica aviso grave
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={STATUS_CLASSES[record.status]}>
                          {STATUS_LABELS[record.status]}
                        </span>
                        <div className="table-secondary">
                          Avance {record.progress}%
                        </div>
                      </td>
                      <td>
                        {record.evidence_path ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={record.evidence_path}
                            label="Abrir PDF"
                            onError={setError}
                          />
                        ) : (
                          <span className="table-secondary">Sin PDF</span>
                        )}
                      </td>
                      {canManage && (
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEdit(record)}
                            >
                              Editar
                            </button>
                            {record.status !== 'completed' &&
                              record.status !== 'verified' && (
                                <button
                                  type="button"
                                  className="button button--ghost button--small"
                                  onClick={() => void quickClose(record)}
                                >
                                  Cerrar
                                </button>
                              )}
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => void handleDelete(record)}
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canViewRequests && (
        <section
          className="panel compliance-panel atel-requests-panel"
          aria-labelledby="atel-requests-title"
        >
          <div className="panel-header panel-header--stack">
            <div>
              <span className="module-chip">SST · Turnos y novedades</span>
              <h2 id="atel-requests-title">
                Novedades del colaborador y cuadro de turnos
              </h2>
              <p>
                Las novedades aprobadas (incapacidad, licencia, permiso,
                vacaciones, caso SOAT y calamidad) se reflejan en el cuadro de
                turnos. Los eventos AT/EL con días de incapacidad generan la
                ausencia equivalente. SST también puede registrar novedades a
                nombre del trabajador sin que él deba iniciarlas desde su
                perfil.
              </p>
            </div>
            <div className="row-actions">
              <Link
                to="/app/turnos"
                className="button button--ghost button--small"
              >
                Abrir cuadro de turnos
              </Link>
              {canManage && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={() => setRequestDialogOpen(true)}
                >
                  Registrar novedad
                </button>
              )}
            </div>
          </div>

          {requestsQuery.isError ? (
            <div style={{ padding: '12px 16px' }}>
              <Alert tone="error" title="No se pudieron cargar las novedades">
                {queryErrorMessage(
                  requestsQuery.error,
                  'No se pudieron cargar las novedades del colaborador.',
                )}
              </Alert>
            </div>
          ) : requestsQuery.isLoading ? (
            <div className="compliance-loading" role="status">
              <span className="spinner" aria-hidden="true" />
              Cargando novedades…
            </div>
          ) : filteredRequests.length === 0 ? (
            <p
              className="table-secondary"
              style={{ padding: '0 16px 16px' }}
            >
              No hay novedades registradas para la vigencia seleccionada.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Colaborador</th>
                    <th>Novedad</th>
                    <th>Fechas</th>
                    <th>Origen / pago</th>
                    <th>Estado</th>
                    <th>Turnos</th>
                    <th>Soporte</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request) => {
                    const linkedEvent = request.sst_event_id
                      ? linkedEventsById.get(request.sst_event_id) ?? null
                      : null;
                    const days = inclusiveDays(
                      request.start_date,
                      request.end_date,
                    );
                    const isAbsence = [
                      'incapacidad',
                      'licencia',
                      'permiso',
                      'vacaciones',
                      'soat',
                      'calamidad',
                    ].includes(request.request_type);
                    const canCreateEvent =
                      request.status === 'approved' &&
                      !request.sst_event_id &&
                      (request.request_type === 'soat' ||
                        (request.request_type === 'incapacidad' &&
                          request.incapacity_origin === 'arl'));
                    const paymentLabels: Record<string, string> = {
                      arl_100: 'ARL 100%',
                      eps_66: 'EPS 66%',
                      eps_50: 'EPS 50%',
                      license_100: 'Licencia 100%',
                      license_unpaid: 'No remunerada',
                    };
                    const paymentText = request.payment_rule
                      ? paymentLabels[request.payment_rule] ??
                        request.payment_rule
                      : request.request_type === 'incapacidad'
                        ? 'Pendiente de regla de pago'
                        : request.request_type === 'soat' ||
                            request.request_type === 'calamidad'
                          ? 'Pago definido en nómina'
                          : 'Sin regla de pago';
                    return (
                      <tr key={request.id}>
                        <td>
                          <div className="table-primary">
                            {request.employee_name}
                          </div>
                          <div className="table-secondary">
                            {request.employee_document_number}
                            {request.site_name ? ` · ${request.site_name}` : ''}
                          </div>
                        </td>
                        <td>
                          <div className="table-primary">
                            {employeeRequestTypeLabels[request.request_type] ??
                              request.request_type}
                          </div>
                          {request.subject && (
                            <div className="table-secondary">
                              {request.subject}
                            </div>
                          )}
                          {linkedEvent && (
                            <div className="table-secondary">
                              Evento AT/EL vinculado
                            </div>
                          )}
                        </td>
                        <td>
                          {formatRequestRange(
                            request.start_date,
                            request.end_date,
                            formatDateOnly,
                          )}
                          <div className="table-secondary">
                            {days} {days === 1 ? 'día' : 'días'}
                          </div>
                        </td>
                        <td>
                          {request.incapacity_origin && (
                            <div className="table-primary">
                              Origen{' '}
                              {request.incapacity_origin === 'arl'
                                ? 'ARL'
                                : 'EPS'}
                            </div>
                          )}
                          <div className="table-secondary">{paymentText}</div>
                        </td>
                        <td>
                          <span className={badgeClass(request.status)}>
                            {employeeRequestStatusLabels[request.status] ??
                              request.status}
                          </span>
                        </td>
                        <td>
                          {request.status === 'approved' && isAbsence ? (
                            <span className="badge badge--self-compliant">
                              En cuadro de turnos
                            </span>
                          ) : request.status === 'approved' ? (
                            <span className="table-secondary">
                              No afecta turnos
                            </span>
                          ) : request.status === 'pending' ? (
                            <span className="badge badge--self-partial">
                              Pendiente de revisión
                            </span>
                          ) : (
                            <span className="table-secondary">No aplica</span>
                          )}
                        </td>
                        <td>
                          {request.document_path && request.document_name ? (
                            <OpenFileButton
                              bucket="employee-documents"
                              path={request.document_path}
                              label={request.document_name}
                              onError={setError}
                            />
                          ) : (
                            <span className="table-secondary">
                              Sin documento
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="row-actions">
                            {canCreateEvent && canManage && (
                              <button
                                type="button"
                                className="button button--primary button--small"
                                onClick={() => openCreateFromRequest(request)}
                              >
                                Registrar AT/EL
                              </button>
                            )}
                            {linkedEvent && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => openEdit(linkedEvent)}
                              >
                                Ver evento
                              </button>
                            )}
                            {request.status === 'pending' &&
                              canReviewRequests && (
                                <Link
                                  to="/app/novedades"
                                  className="button button--ghost button--small"
                                >
                                  Revisar
                                </Link>
                              )}
                            {!canCreateEvent &&
                              !linkedEvent &&
                              !(
                                request.status === 'pending' &&
                                canReviewRequests
                              ) && (
                                <span className="table-secondary">—</span>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <FullScreenView
        open={modalOpen}
        title={editing ? 'Editar evento AT/EL' : 'Reportar evento AT/EL'}
        eyebrow="SST · Accidentes de trabajo y enfermedades laborales"
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
          setSourceRequest(null);
        }}
      >
        <form className="form-section atel-form" onSubmit={handleSubmit}>
          <div className="form-section-heading">
            <div>
              <span className="module-chip">
                Estándares 3.2.1 · 3.2.2 · 3.2.3
              </span>
              <h3>
                {editing
                  ? 'Actualizar reporte e investigación'
                  : 'Datos del reporte e investigación'}
              </h3>
              <p>
                Registra el trabajador afectado, el reporte a la ARL, la
                investigación, las causas, las acciones y la participación del
                COPASST. Para eventos graves o mortales registra también el
                aviso a la Dirección Territorial del Ministerio de Trabajo.
              </p>
            </div>
          </div>

          {sourceRequest && (
            <Alert tone="info" title="Vinculado a una novedad del colaborador">
              Se vinculará la novedad de {sourceRequest.employee_name} (
              {employeeRequestTypeLabels[sourceRequest.request_type] ??
                sourceRequest.request_type}
              ) al evento AT/EL. Ajusta los días de incapacidad si el evento
              difiere del periodo reportado; el cuadro de turnos conserva la
              novedad aprobada y el evento alimenta los estándares 3.2.1 a
              3.2.3.
            </Alert>
          )}

          {error && modalOpen && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Tipo de evento *</span>
              <select
                className="input"
                value={form.event_type}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    event_type: event.target.value,
                  }))
                }
              >
                <option value="AT">Accidente de trabajo (AT)</option>
                <option value="EL">Enfermedad laboral (EL)</option>
                <option value="Incidente" disabled={!!sourceRequest || !!editing?.metadata?.source_request_id}>Incidente / casi accidente</option>
              </select>
            </label>
            <label className="field">
              <span>Estado del reporte</span>
              <select
                className="input"
                value={form.status}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value as SstManagementRecordStatus,
                  }))
                }
              >
                {(
                  Object.keys(STATUS_LABELS) as SstManagementRecordStatus[]
                ).map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Título del registro</span>
              <input
                className="input"
                value={form.title}
                maxLength={240}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="Si lo dejas vacío se genera con tipo, trabajador y fecha."
              />
            </label>
            <label className="field">
              <span>Fecha del evento *</span>
              <input
                className="input"
                type="date"
                value={form.start_date}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    start_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Sede</span>
              <select
                className="input"
                value={form.site_id}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, site_id: event.target.value }))
                }
              >
                <option value="">Toda la empresa</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.name}
                  </option>
                ))}
              </select>
            </label>
            <div style={{ gridColumn: '1 / -1' }}>
              <EmployeeSearchPicker
                selected={selectedEmployee}
                onSelect={(employee) => {
                  setForm((prev) => ({
                    ...prev,
                    responsible_employee_id: employee?.id ?? '',
                  }));
                  if (
                    !employee ||
                    (sourceRequest && employee.id !== sourceRequest.employee_id)
                  ) {
                    setSourceRequest(null);
                  }
                }}
                disabled={!canManage || saving}
                label="Trabajador afectado *"
                placeholder="Buscar por nombre o cédula…"
              />
            </div>
            <label className="field">
              <span>Severidad</span>
              <select
                className="input"
                value={form.severity}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, severity: event.target.value }))
                }
              >
                {SEVERITY_OPTIONS.map((severity) => (
                  <option key={severity || 'none'} value={severity}>
                    {severity || 'Sin clasificar'}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Participación del COPASST</span>
              <select
                className="input"
                value={form.copasst}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, copasst: event.target.value }))
                }
              >
                <option value="">Sin registrar</option>
                <option value="Sí">Sí</option>
                <option value="Parcial">Parcial</option>
                <option value="No">No</option>
              </select>
            </label>
            <label className="field">
              <span>Días de incapacidad</span>
              <input
                className="input"
                type="number"
                min={0}
                value={form.lost_days}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    lost_days: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>
                Días cargados (muerte, invalidez o incapacidad permanente
                parcial)
              </span>
              <input
                className="input"
                type="number"
                min={0}
                value={form.charged_days}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    charged_days: event.target.value,
                  }))
                }
              />
            </label>
          </div>

          <div className="form-section atel-investigation-form">
            <div className="form-section-heading">
              <div>
                <h4>Reporte a la ARL y aviso grave o mortal</h4>
                <p>
                  El reporte a la ARL y el aviso al Ministerio del Trabajo son
                  obligatorios cuando aplican; conserva los números de radicado.
                </p>
              </div>
            </div>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Fecha de reporte a la ARL</span>
                <input
                  className="input"
                  type="date"
                  value={form.report_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      report_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Número de reporte a la ARL</span>
                <input
                  className="input"
                  value={form.arl_report_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      arl_report_number: event.target.value,
                    }))
                  }
                  placeholder="Ej. ARL-2026-0142"
                />
              </label>
              <label className="field">
                <span>Fecha de investigación</span>
                <input
                  className="input"
                  type="date"
                  value={form.investigation_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      investigation_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de firma de la evidencia</span>
                <input
                  className="input"
                  type="date"
                  value={form.signed_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      signed_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>
                  Fecha de aviso a la Dirección Territorial del Ministerio de
                  Trabajo
                </span>
                <input
                  className="input"
                  type="date"
                  value={form.mintrabajo_notice_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      mintrabajo_notice_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Radicado del aviso al Ministerio de Trabajo</span>
                <input
                  className="input"
                  value={form.mintrabajo_notice_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      mintrabajo_notice_number: event.target.value,
                    }))
                  }
                  placeholder="Ej. Radicado 2026-... "
                />
              </label>
            </div>
            {severeSelected &&
              (!form.mintrabajo_notice_date || !form.report_date) && (
                <Alert tone="warning" title="Evento grave o mortal">
                  Registra el reporte a la ARL y el aviso a la Dirección
                  Territorial del Ministerio de Trabajo para cerrar el aviso
                  pendiente.
                </Alert>
              )}
          </div>

          <div className="form-grid form-grid--two">
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Descripción breve del evento</span>
              <textarea
                className="input"
                rows={2}
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    description: event.target.value,
                  }))
                }
                placeholder="Circunstancias del evento, lugar y actividad realizada."
              />
            </label>
            <label className="field">
              <span>Diagnóstico o lesión</span>
              <input
                className="input"
                value={form.diagnosis}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    diagnosis: event.target.value,
                  }))
                }
                placeholder="Ej. Lumbalgia ocupacional o contusión de rodilla"
              />
            </label>
            <label className="field">
              <span>Fecha de vencimiento / plan de acción</span>
              <input
                className="input"
                type="date"
                value={form.due_date}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, due_date: event.target.value }))
                }
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Causas del evento</span>
              <textarea
                className="input"
                rows={3}
                value={form.causes}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, causes: event.target.value }))
                }
                placeholder="Causas inmediatas y básicas: condiciones, actos inseguros y fallas del sistema de gestión."
              />
            </label>
            {form.links.map((link) => (
              <label key={link.key} className="field">
                Asociación · {link.label}
                <select
                  className="input"
                  value={
                    (link as CauseLink & { association?: string })
                      .association ?? 'Presunta'
                  }
                  onChange={(e) =>
                    setForm({
                      ...form,
                      links: form.links.map((l) =>
                        l.key === link.key
                          ? { ...l, association: e.target.value }
                          : l,
                      ),
                    })
                  }
                >
                  <option>Presunta</option>
                  <option>Confirmada</option>
                </select>
              </label>
            ))}
            <CausePicker
              tenant={context?.tenant_id ?? ''}
              date={form.start_date}
              site={form.site_id}
              links={form.links}
              onChange={(links) => setForm((prev) => ({ ...prev, links }))}
            />
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Acciones de mejora</span>
              <textarea
                className="input"
                rows={3}
                value={form.actions}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, actions: event.target.value }))
                }
                placeholder="Define controles, responsables y fechas de cierre."
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Evidencia PDF</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
              <span className="form-note">
                {editing?.evidence_name
                  ? `Actual: ${editing.evidence_name}. Sube otro PDF para reemplazarla.`
                  : 'Adjunta el reporte, la investigación o el plan de acción en PDF.'}
              </span>
            </label>
          </div>

          <div className="compliance-step-actions">
            <span className="table-secondary">
              {editing
                ? `Última actualización: ${formatDateTime(editing.updated_at)}`
                : 'Al guardar se vincula automáticamente a los estándares 3.2.1 a 3.2.3.'}
            </span>
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setModalOpen(false);
                  setEditing(null);
                  setSourceRequest(null);
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="button button--primary"
                disabled={saving}
              >
                {saving
                  ? 'Guardando…'
                  : editing
                    ? 'Guardar cambios'
                    : 'Registrar evento'}
              </button>
            </div>
          </div>
        </form>
      </FullScreenView>

      <EmployeeRequestDialog
        open={requestDialogOpen}
        mode="on_behalf"
        onClose={() => setRequestDialogOpen(false)}
        onCreated={() => {
          setRequestDialogOpen(false);
          setNotice(
            'Novedad registrada y sincronizada con el cuadro de turnos.',
          );
          void requestsQuery.refetch();
        }}
      />
    </section>
  );
}
