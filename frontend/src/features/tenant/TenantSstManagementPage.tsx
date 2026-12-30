import { readYear } from './sst/prevention';
import { confirmAction } from '../../lib/confirm';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { StandardWorkspace } from './sst/StandardWorkspacePage';
import { OpenFileButton } from './OpenFileButton';
import {
  EmployeeSearchPicker,
  employeeOptionFromTenant,
  type EmployeeOption,
} from './sst/EmployeeSearchPicker';
import {
  useCreateSstManagementRecordMutation,
  useCreateUploadUrlMutation,
  useDeleteSstManagementRecordMutation,
  useGetEmployeesQuery,
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  useGetTenantSitesQuery,
  useGetTenantUsersQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
  type SstManagementRecordStatus,
  type SstManagementRecordType,
} from '../api/tenantApi';

interface TypeMeta {
  label: string;
  description: string;
  codes: string[];
}

const TYPE_META: Record<SstManagementRecordType, TypeMeta> = {
  capacitacion: {
    label: 'Capacitaciones',
    description:
      'Programa de capacitación, inducción, reinducción y curso de 50 horas.',
    codes: ['1.1.7', '1.2.1', '1.2.2', '1.2.3'],
  },
  plan_anual: {
    label: 'Plan Anual de Trabajo',
    description:
      'Cronograma mensual, responsables, seguimiento y evidencia del plan anual.',
    codes: ['2.4.1'],
  },
  objetivo: {
    label: 'Objetivos SST',
    description: 'Objetivos medibles y metas del SG-SST.',
    codes: ['2.2.1'],
  },
  evaluacion_inicial: {
    label: 'Evaluación inicial',
    description: 'Diagnóstico inicial del SG-SST y priorización.',
    codes: ['2.3.1'],
  },
  matriz_legal: {
    label: 'Matriz legal',
    description: 'Requisitos legales aplicables y su verificación.',
    codes: ['2.7.1'],
  },
  archivo: {
    label: 'Archivo documental',
    description: 'Organización, retención y disposición de documentos.',
    codes: ['2.5.1'],
  },
  rendicion: {
    label: 'Rendición de cuentas',
    description: 'Informe y presentación de resultados a la alta dirección.',
    codes: ['2.6.1'],
  },
  comunicacion: {
    label: 'Comunicaciones',
    description: 'Canales, auto reporte y divulgación del SG-SST.',
    codes: ['2.8.1'],
  },
  compra: {
    label: 'Compras y adquisiciones',
    description: 'Bienes y servicios con criterios de SST.',
    codes: ['2.9.1'],
  },
  proveedor: {
    label: 'Proveedores y contratistas',
    description: 'Selección, evaluación y control de proveedores.',
    codes: ['2.10.1'],
  },
  gestion_cambio: {
    label: 'Gestión del cambio',
    description: 'Cambios de procesos, instalaciones, equipos o personal.',
    codes: ['2.11.1'],
  },
  bienestar: {
    label: 'Bienestar y entornos saludables',
    description: 'Programas de estilos de vida y promoción de la salud.',
    codes: ['3.1.7'],
  },
  inspeccion: {
    label: 'Inspecciones',
    description:
      'Instalaciones, agua, saneamiento, residuos y condiciones de seguridad.',
    codes: ['3.1.8', '3.1.9', '4.2.4'],
  },
  mantenimiento: {
    label: 'Mantenimiento',
    description:
      'Mantenimiento periódico de instalaciones, equipos y máquinas.',
    codes: ['4.2.5'],
  },
  procedimiento: {
    label: 'Procedimientos e instructivos',
    description: 'Procedimientos, fichas, protocolos e instructivos SST.',
    codes: ['4.2.3'],
  },
  atel: {
    label: 'AT / EL',
    description:
      'Reporte, investigación y análisis estadístico de accidentes y enfermedades laborales.',
    codes: ['3.2.1', '3.2.2', '3.2.3'],
  },
  indicador: {
    label: 'Indicadores',
    description:
      'Indicadores de accidentalidad, severidad, mortalidad, prevalencia, incidencia y ausentismo.',
    codes: ['3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '6.1.1'],
  },
  emergencia: {
    label: 'Plan de emergencias',
    description: 'Prevención, preparación y respuesta ante emergencias.',
    codes: ['5.1.1'],
  },
  brigada: {
    label: 'Brigada de emergencias',
    description: 'Conformación, capacitación y entrenamiento de la brigada.',
    codes: ['5.1.2'],
  },
  auditoria: {
    label: 'Auditorías',
    description: 'Auditoría anual del SG-SST y auditorías con el COPASST.',
    codes: ['6.1.2', '6.1.4'],
  },
  revision_direccion: {
    label: 'Revisión por la dirección',
    description: 'Revisión anual del desempeño y toma de decisiones.',
    codes: ['6.1.3'],
  },
  mejora: {
    label: 'Plan de mejoramiento',
    description:
      'Acciones preventivas, correctivas y de mejora con seguimiento.',
    codes: ['7.1.1', '7.1.2', '7.1.3', '7.1.4'],
  },
  otro: {
    label: 'Otro soporte',
    description: 'Documento o registro adicional para un estándar.',
    codes: [],
  },
};

const TYPE_ORDER = Object.keys(TYPE_META) as SstManagementRecordType[];

const STATUS_LABELS: Record<SstManagementRecordStatus, string> = {
  planned: 'Planeado',
  in_progress: 'En ejecución',
  completed: 'Completado',
  verified: 'Verificado',
  cancelled: 'Cancelado',
};

const STATUS_CLASSES: Record<SstManagementRecordStatus, string> = {
  planned: 'badge badge--self-pending',
  in_progress: 'badge badge--self-partial',
  completed: 'badge badge--self-compliant',
  verified: 'badge badge--self-compliant',
  cancelled: 'badge badge--self-na',
};

interface RecordForm {
  record_type: SstManagementRecordType;
  standard_codes: string[];
  title: string;
  description: string;
  site_id: string;
  responsible_employee_id: string;
  responsible_user_id: string;
  start_date: string;
  report_date: string;
  due_date: string;
  status: SstManagementRecordStatus;
  progress: number;
  signed_date: string;
  event_type: string;
  arl_report_number: string;
  investigation_date: string;
  severity: string;
  lost_days: string;
  charged_days: string;
  diagnosis: string;
  causes: string;
  actions: string;
  copasst: string;
  file: File | null;
}

function emptyForm(
  recordType: SstManagementRecordType,
  standardCodes: string[],
): RecordForm {
  return {
    record_type: recordType,
    standard_codes: standardCodes,
    title: '',
    description: '',
    site_id: '',
    responsible_employee_id: '',
    responsible_user_id: '',
    start_date: '',
    report_date: '',
    due_date: '',
    status: 'planned',
    progress: 0,
    signed_date: '',
    event_type: recordType === 'atel' ? 'AT' : '',
    arl_report_number: '',
    investigation_date: '',
    severity: '',
    lost_days: '',
    charged_days: '',
    diagnosis: '',
    causes: '',
    actions: '',
    copasst: '',
    file: null,
  };
}

function typeForStandard(code: string): SstManagementRecordType {
  for (const [type, meta] of Object.entries(TYPE_META) as Array<
    [SstManagementRecordType, TypeMeta]
  >) {
    if (meta.codes.includes(code)) return type;
  }
  return 'otro';
}

export function TenantSstManagementPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const currentYear = readYear(searchParams.toString());
  const { data: assessment, isError: assessmentError } =
    useGetSstSelfAssessmentQuery({ year: currentYear });
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: usersData } = useGetTenantUsersQuery();
  const { data: sitesData } = useGetTenantSitesQuery();

  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterStandard, setFilterStandard] = useState('');
  const [filterSite, setFilterSite] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SstManagementRecord | null>(null);
  const [form, setForm] = useState<RecordForm>(() =>
    emptyForm('capacitacion', TYPE_META.capacitacion.codes),
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: recordsData, refetch: refetchRecords } =
    useGetSstManagementRecordsQuery({
      record_type: filterType || undefined,
      status: filterStatus || undefined,
      standard_code: filterStandard || undefined,
      site_id: filterSite || undefined,
    });
  const [createRecord, { isLoading: creating }] =
    useCreateSstManagementRecordMutation();
  const [updateRecord, { isLoading: updating }] =
    useUpdateSstManagementRecordMutation();
  const [deleteRecord] = useDeleteSstManagementRecordMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  useEffect(() => {
    const standard = searchParams.get('standard') ?? '';
    const type = searchParams.get('type') ?? '';
    setFilterStandard(standard);
    if (type && type in TYPE_META) {
      setFilterType(type);
    } else if (standard) {
      setFilterType(typeForStandard(standard));
    }
    if (
      searchParams.get('new') === '1' &&
      standard !== '2.4.1' &&
      type !== 'plan_anual' &&
      (context?.permissions.includes('sst.manage') ?? false) &&
      !context?.read_only
    ) {
      openCreate(
        (type in TYPE_META ? type : 'mejora') as SstManagementRecordType,
        standard && type === 'mejora'
          ? Array.from(new Set([standard, '7.1.4']))
          : standard ? [standard] : undefined,
        {
          title: searchParams.get('title') ?? undefined,
          description: searchParams.get('description') ?? undefined,
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const standards = useMemo(() => assessment?.items ?? [], [assessment?.items]);
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );
  const users = (usersData?.items ?? []).filter(
    (user) => user.status === 'active' && Boolean(user.user_id),
  );
  const selectedEmployee = useMemo<EmployeeOption | null>(() => {
    const employee = employees.find(
      (item) => item.id === form.responsible_employee_id,
    );
    return employee ? employeeOptionFromTenant(employee) : null;
  }, [employees, form.responsible_employee_id]);
  const sites = sitesData?.items ?? [];
  const records = (recordsData?.items ?? []).filter((item) => {
    if (item.metadata?.sve_program || item.metadata?.kind === 'arl_contract') return false;
    if (item.record_type !== 'mejora' || !searchParams.has('year')) return true;
    const explicit = String(item.metadata?.year ?? '');
    const year = /^\d{4}$/.test(explicit)
      ? explicit
      : (item.due_date || item.start_date)?.slice(0, 4) ??
        new Intl.DateTimeFormat('en-CA', { year: 'numeric', timeZone: 'America/Bogota' })
          .format(new Date(item.created_at));
    return Number(year) === currentYear;
  });

  const standardTitle = useMemo(
    () => new Map(standards.map((item) => [item.code, item.title])),
    [standards],
  );

  const visibleRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return records;
    return records.filter((item) =>
      [
        item.title,
        item.description ?? '',
        item.employee_name ?? '',
        item.user_name ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [records, search]);

  const stats = useMemo(() => {
    const completed = records.filter(
      (item) => item.status === 'completed' || item.status === 'verified',
    ).length;
    return {
      total: records.length,
      active: records.filter(
        (item) => item.status === 'planned' || item.status === 'in_progress',
      ).length,
      completed,
      evidenced: records.filter((item) => Boolean(item.evidence_path)).length,
    };
  }, [records]);

  function openCreate(
    recordType?: SstManagementRecordType,
    standardCodes?: string[],
    prefill?: { title?: string; description?: string },
  ) {
    const type = (recordType ||
      filterType ||
      (filterStandard
        ? typeForStandard(filterStandard)
        : 'capacitacion')) as SstManagementRecordType;
    const baseCodes = standardCodes
      ? standardCodes
      : filterStandard
        ? [filterStandard]
        : (TYPE_META[type]?.codes ?? []);
    const codes =
      type === 'atel'
        ? Array.from(new Set([...baseCodes, '3.2.1', '3.2.2']))
        : baseCodes;
    const nextForm = emptyForm(type, codes);
    nextForm.responsible_user_id = context?.user_id ?? '';
    if (type === 'atel') {
      const today = new Date().toISOString().slice(0, 10);
      nextForm.start_date = today;
      nextForm.report_date = today;
      nextForm.investigation_date = today;
      nextForm.signed_date = today;
    }
    if (prefill?.title) nextForm.title = prefill.title;
    if (prefill?.description) nextForm.description = prefill.description;
    setEditing(null);
    setForm(nextForm);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(record: SstManagementRecord) {
    const metadata = record.metadata ?? {};
    const metaText = (key: string) =>
      typeof metadata[key] === 'string' ? (metadata[key] as string) : '';
    const metaNumber = (key: string) =>
      typeof metadata[key] === 'number'
        ? String(metadata[key])
        : typeof metadata[key] === 'string'
          ? (metadata[key] as string)
          : '';
    setEditing(record);
    setForm({
      record_type: record.record_type,
      standard_codes: record.standard_codes,
      title: record.title,
      description: record.description ?? '',
      site_id: record.site_id ?? '',
      responsible_employee_id: record.responsible_employee_id ?? '',
      responsible_user_id: record.responsible_user_id ?? '',
      start_date: record.start_date ?? '',
      report_date: metaText('report_date'),
      due_date: record.due_date ?? '',
      status: record.status,
      progress: record.progress,
      signed_date: record.signed_date ?? '',
      event_type:
        metaText('event_type') || (record.record_type === 'atel' ? 'AT' : ''),
      arl_report_number: metaText('arl_report_number'),
      investigation_date: metaText('investigation_date'),
      severity: metaText('severity'),
      lost_days: metaNumber('lost_days'),
      charged_days: metaNumber('charged_days'),
      diagnosis: metaText('diagnosis'),
      causes: metaText('causes'),
      actions: metaText('actions'),
      copasst: metaText('copasst'),
      file: null,
    });
    setError(null);
    setModalOpen(true);
  }

  function toggleStandard(code: string) {
    setForm((prev) => ({
      ...prev,
      standard_codes: prev.standard_codes.includes(code)
        ? prev.standard_codes.filter((item) => item !== code)
        : [...prev.standard_codes, code],
    }));
  }

  function changeType(nextType: SstManagementRecordType) {
    setForm((prev) => {
      const baseCodes = editing
        ? prev.standard_codes
        : filterStandard
          ? [filterStandard]
          : TYPE_META[nextType].codes;
      return {
        ...prev,
        record_type: nextType,
        standard_codes:
          nextType === 'atel'
            ? Array.from(new Set([...baseCodes, '3.2.1', '3.2.2']))
            : baseCodes,
        event_type:
          nextType === 'atel' && !prev.event_type ? 'AT' : prev.event_type,
      };
    });
  }

  async function uploadEvidence(file: File): Promise<string> {
    const signed = await createUploadUrl({
      purpose: 'standard_evidence',
      file_name: file.name,
      mime_type: 'application/pdf',
      size_bytes: file.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': 'application/pdf' },
    });
    if (!response.ok) throw new Error('No se pudo subir el PDF');
    return signed.path;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (form.title.trim().length < 3) {
      setError('Escribe un título de al menos 3 caracteres.');
      return;
    }
    try {
      let evidencePath = editing?.evidence_path ?? null;
      let evidenceName = editing?.evidence_name ?? null;
      if (form.file) {
        evidencePath = await uploadEvidence(form.file);
        evidenceName = form.file.name;
      }
      const investigationMetadata =
        form.record_type === 'atel'
          ? {
              ...(editing?.metadata ?? {}),
              event_type: form.event_type || 'AT',
              report_date: form.report_date || null,
              arl_report_number: form.arl_report_number.trim(),
              investigation_date: form.investigation_date || null,
              severity: form.severity.trim(),
              lost_days: form.lost_days === '' ? 0 : Number(form.lost_days),
              charged_days:
                form.charged_days === '' ? 0 : Number(form.charged_days),
              diagnosis: form.diagnosis.trim(),
              causes: form.causes.trim(),
              actions: form.actions.trim(),
              copasst: form.copasst,
            }
          : undefined;
      const body = {
        record_type: form.record_type,
        standard_codes: form.standard_codes,
        title: form.title.trim(),
        description: form.description.trim() || null,
        site_id: form.site_id || null,
        responsible_employee_id: form.responsible_employee_id || null,
        responsible_user_id: form.responsible_user_id || null,
        start_date: form.start_date || null,
        due_date: form.due_date || null,
        status: form.status,
        progress: form.progress,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        signed_date: form.signed_date || null,
        ...(investigationMetadata ? { metadata: investigationMetadata }
          : !editing && form.record_type === 'mejora' && searchParams.has('year')
            ? { metadata: { year: currentYear } }
            : {}),
      };
      if (editing) {
        await updateRecord({ id: editing.id, body }).unwrap();
        setNotice(
          'Registro actualizado. La autoevaluación se recalculará al consultarla.',
        );
      } else {
        await createRecord(body).unwrap();
        setNotice(
          'Registro creado y vinculado a los estándares seleccionados.',
        );
      }
      setModalOpen(false);
      setEditing(null);
      await refetchRecords();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el registro.'));
    }
  }

  async function handleDelete(record: SstManagementRecord) {
    if (!(await confirmAction(`¿Eliminar "${record.title}"?`))) return;
    try {
      await deleteRecord(record.id).unwrap();
      setNotice('Registro eliminado.');
      await refetchRecords();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar el registro.'));
    }
  }

  async function quickComplete(record: SstManagementRecord) {
    try {
      await updateRecord({
        id: record.id,
        body: { status: 'completed', progress: 100 },
      }).unwrap();
      setNotice('Registro marcado como completado.');
      await refetchRecords();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el registro.'));
    }
  }

  const activeStandard = filterStandard
    ? standards.find((item) => item.code === filterStandard)
    : null;
  const isAnnualPlanView =
    filterType === 'plan_anual' || (!filterType && filterStandard === '2.4.1');

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Gestión</span>
          <h2>Planes, programas y mejora</h2>
          <p>
            Registra capacitaciones, planes, inspecciones, auditorías, AT/EL,
            indicadores y acciones de mejora. El Plan Anual de Trabajo se
            administra con cronograma mensual, seguimiento y evidencia en el
            estándar 2.4.1.
          </p>
        </div>
        <div className="row-actions">
          {canManage && !isAnnualPlanView && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => openCreate()}
            >
              Nuevo registro
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {assessmentError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudo cargar el catálogo de estándares. Revisa que la empresa
            tenga configurado el perfil SST.
          </Alert>
        </div>
      )}
      {activeStandard && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info">
            Viendo los registros que justifican{' '}
            <strong>{activeStandard.code}</strong> · {activeStandard.title}
          </Alert>
        </div>
      )}

      {!isAnnualPlanView && (
        <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Registros</span>
            <strong className="stat-value">{stats.total}</strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">En ejecución</span>
            <strong className="stat-value">{stats.active}</strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Completados</span>
            <strong className="stat-value">{stats.completed}</strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Con evidencia</span>
            <strong className="stat-value">{stats.evidenced}</strong>
          </article>
        </div>
      )}

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Tipo de registro</span>
            <select
              className="input"
              value={filterType}
              onChange={(event) => {
                const value = event.target.value;
                setFilterType(value);
                if (value !== 'plan_anual' && filterStandard === '2.4.1') {
                  setFilterStandard('');
                }
              }}
            >
              <option value="">Todos los tipos</option>
              {TYPE_ORDER.map((type) => (
                <option key={type} value={type}>
                  {TYPE_META[type].label}
                </option>
              ))}
            </select>
          </label>
          {!isAnnualPlanView && (
            <>
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={filterStatus}
                  onChange={(event) => setFilterStatus(event.target.value)}
                >
                  <option value="">Todos los estados</option>
                  {(
                    Object.keys(STATUS_LABELS) as SstManagementRecordStatus[]
                  ).map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Estándar vinculado</span>
                <select
                  className="input"
                  value={filterStandard}
                  onChange={(event) => setFilterStandard(event.target.value)}
                >
                  <option value="">Todos los estándares</option>
                  {standards.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} · {item.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Sede</span>
                <select
                  className="input"
                  value={filterSite}
                  onChange={(event) => setFilterSite(event.target.value)}
                >
                  <option value="">Todas las sedes</option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Buscar</span>
                <input
                  className="input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Título, descripción o responsable"
                />
              </label>
            </>
          )}
        </div>
      </div>

      {isAnnualPlanView && (
        <div style={{ padding: '0 0 16px' }}>
          <Alert tone="info">
            El Plan Anual de Trabajo usa el mismo registro del estándar 2.4.1:
            cronograma por meses, seguimiento realizado o no realizado y
            evidencia PDF por actividad. Los registros genéricos anteriores
            siguen disponibles en <strong>Todos los tipos</strong>.
          </Alert>
          <StandardWorkspace code="2.4.1" year={currentYear} embedded />
        </div>
      )}

      {!isAnnualPlanView && (
        <div className="form-section">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Registro</th>
                  <th>Estándares</th>
                  <th>Responsable</th>
                  <th>Fechas</th>
                  <th>Estado</th>
                  <th>Evidencia</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.length === 0 && (
                  <tr>
                    <td colSpan={7} className="table-empty">
                      No hay registros para los filtros seleccionados.
                    </td>
                  </tr>
                )}
                {visibleRecords.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <div className="table-primary">{record.title}</div>
                      <div className="table-secondary">
                        {TYPE_META[record.record_type]?.label ??
                          record.record_type}
                        {record.site_name ? ` · ${record.site_name}` : ''}
                      </div>
                      {record.description && (
                        <div className="table-secondary">
                          {record.description}
                        </div>
                      )}
                    </td>
                    <td>
                      {record.standard_codes.length === 0 && '—'}
                      {record.standard_codes.slice(0, 4).map((code) => (
                        <span
                          key={code}
                          className="badge badge--self-pending"
                          title={standardTitle.get(code) ?? code}
                          style={{ marginRight: 4 }}
                        >
                          {code}
                        </span>
                      ))}
                      {record.standard_codes.length > 4 && (
                        <span className="table-secondary">
                          +{record.standard_codes.length - 4}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="table-primary">
                        {record.employee_name ??
                          record.user_name ??
                          'Sin responsable'}
                      </div>
                      <div className="table-secondary">
                        {record.document_number ?? record.user_email ?? '—'}
                      </div>
                    </td>
                    <td>
                      <div>{record.start_date ?? 'Sin inicio'}</div>
                      <div className="table-secondary">
                        Vence: {record.due_date ?? 'sin fecha'}
                      </div>
                    </td>
                    <td>
                      <span className={STATUS_CLASSES[record.status]}>
                        {STATUS_LABELS[record.status]}
                      </span>
                      <div className="management-progress">
                        <span style={{ width: `${record.progress}%` }} />
                      </div>
                      <div className="table-secondary">{record.progress}%</div>
                    </td>
                    <td>
                      {record.evidence_path ? (
                        <>
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={record.evidence_path}
                            label="Abrir PDF"
                          />
                          <div className="table-secondary">
                            {record.signed_date ?? 'Sin fecha de firma'}
                          </div>
                        </>
                      ) : (
                        <span className="table-secondary">Pendiente</span>
                      )}
                    </td>
                    <td className="table-actions">
                      {canManage ? (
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
                                onClick={() => void quickComplete(record)}
                              >
                                Completar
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
                      ) : (
                        <span className="table-secondary">Solo lectura</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FullScreenView
        open={modalOpen}
        title={
          editing ? 'Editar registro de gestión' : 'Nuevo registro de gestión'
        }
        eyebrow="SST · Planes, programas y mejora"
        onClose={() => setModalOpen(false)}
        wide
      >
        <form className="form-section" onSubmit={handleSubmit}>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Tipo de registro *</span>
              <select
                className="input"
                value={form.record_type}
                onChange={(event) =>
                  changeType(event.target.value as SstManagementRecordType)
                }
              >
                {TYPE_ORDER.map((type) => (
                  <option key={type} value={type}>
                    {TYPE_META[type].label}
                  </option>
                ))}
              </select>
              <span className="form-note">
                {TYPE_META[form.record_type].description}
              </span>
            </label>
            <label className="field">
              <span>Título *</span>
              <input
                className="input"
                value={form.title}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="Ej. Programa anual de capacitación 2026"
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
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={form.status}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value as SstManagementRecordStatus,
                    progress:
                      event.target.value === 'completed' ||
                      event.target.value === 'verified'
                        ? 100
                        : prev.progress,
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
            <EmployeeSearchPicker
              selected={selectedEmployee}
              onSelect={(employee) =>
                setForm((prev) => ({
                  ...prev,
                  responsible_employee_id: employee?.id ?? '',
                }))
              }
              disabled={!canManage}
              label={
                form.record_type === 'atel'
                  ? 'Trabajador afectado (colaborador)'
                  : 'Responsable (colaborador)'
              }
              placeholder="Buscar por nombre o cédula…"
            />
            <label className="field">
              <span>Responsable (usuario)</span>
              <select
                className="input"
                value={form.responsible_user_id}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    responsible_user_id: event.target.value,
                  }))
                }
              >
                <option value="">Sin usuario específico</option>
                {users.map((user) => (
                  <option key={user.membership_id} value={user.user_id ?? ''}>
                    {user.full_name} · {user.email}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Fecha de inicio</span>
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
              <span>Fecha de vencimiento</span>
              <input
                className="input"
                type="date"
                value={form.due_date}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, due_date: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Avance (%)</span>
              <input
                className="input"
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    progress: Number(event.target.value),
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
                  : 'Opcional, pero necesaria para que el estándar quede cumplido automáticamente.'}
              </span>
            </label>
          </div>
          {form.record_type === 'atel' && (
            <div className="form-section atel-investigation-form">
              <div className="form-section-heading">
                <div>
                  <span className="module-chip">SST · AT/EL</span>
                  <h4>Datos de la investigación del evento</h4>
                  <p>
                    Registra el trabajador afectado, las causas, las acciones y
                    la participación del COPASST. Este registro alimenta
                    automáticamente los estándares 3.2.1 y 3.2.2 y queda
                    disponible para consulta en la matriz.
                  </p>
                </div>
              </div>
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
                    <option value="Incidente">
                      Incidente / casi accidente
                    </option>
                  </select>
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
                </label>{' '}
                <label className="field">
                  <span>Fecha de reporte del evento</span>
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
                  <span>Fecha de la investigación</span>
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
                  <span>Severidad</span>
                  <select
                    className="input"
                    value={form.severity}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        severity: event.target.value,
                      }))
                    }
                  >
                    <option value="">Sin clasificar</option>
                    <option value="Sin lesión">Sin lesión</option>
                    <option value="Leve">Leve</option>
                    <option value="Grave">Grave</option>
                    <option value="Muy grave">Muy grave</option>
                    <option value="Mortal">Mortal</option>
                  </select>
                </label>
                <label className="field">
                  <span>Días de incapacidad por el AT</span>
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
                <label className="field">
                  <span>Participación del COPASST</span>
                  <select
                    className="input"
                    value={form.copasst}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        copasst: event.target.value,
                      }))
                    }
                  >
                    <option value="">Sin registrar</option>
                    <option value="Sí">Sí</option>
                    <option value="Parcial">Parcial</option>
                    <option value="No">No</option>
                  </select>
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
              </div>
              <label className="field">
                <span>Causas del evento</span>
                <textarea
                  className="input"
                  rows={3}
                  value={form.causes}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      causes: event.target.value,
                    }))
                  }
                  placeholder="Describe las causas inmediatas y básicas: condiciones, actos inseguros y fallas del sistema de gestión."
                />
              </label>
              <label className="field">
                <span>Acciones de mejora</span>
                <textarea
                  className="input"
                  rows={3}
                  value={form.actions}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      actions: event.target.value,
                    }))
                  }
                  placeholder="Define controles, responsables y fechas de cierre."
                />
              </label>
              <p className="form-note">
                Resolución 1401 de 2007: reporta el evento a la ARL dentro de
                los 2 días hábiles siguientes y realiza la investigación dentro
                de los 15 días calendario. Adjunta el informe firmado y la
                participación del COPASST.
              </p>
            </div>
          )}
          <label className="field">
            <span>Descripción y resultados</span>
            <textarea
              className="input"
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  description: event.target.value,
                }))
              }
              placeholder="Describe la actividad, el alcance, los resultados o el seguimiento."
            />
          </label>
          {form.record_type === 'atel' ? (
            <div className="field">
              <span>Estándares vinculados</span>
              <p className="table-secondary">
                Este registro se vincula automáticamente a los estándares
                <strong> 3.2.1</strong> y <strong>3.2.2</strong>. No necesitas
                seleccionarlos manualmente.
              </p>
            </div>
          ) : (
            <div className="field">
              <span>Estándares que justifica</span>
              <div className="standards-picker">
                {standards.length === 0 && (
                  <span className="table-secondary">
                    No hay estándares aplicables cargados.
                  </span>
                )}
                {standards.map((item) => (
                  <label key={item.code} className="standards-picker-item">
                    <input
                      type="checkbox"
                      checked={form.standard_codes.includes(item.code)}
                      onChange={() => toggleStandard(item.code)}
                    />
                    <span>
                      <strong>{item.code}</strong> · {item.title}
                    </span>
                  </label>
                ))}
              </div>
              <span className="form-note">
                Puedes vincular un mismo registro a varios estándares. El
                registro aparece en la autoevaluación y en “Estándares y
                responsables”.
              </span>
            </div>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={creating || updating}
            >
              {creating || updating ? 'Guardando…' : 'Guardar registro'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
