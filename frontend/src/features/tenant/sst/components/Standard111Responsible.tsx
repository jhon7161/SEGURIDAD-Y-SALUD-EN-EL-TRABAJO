import { useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstResponsibilityMutation,
  useCreateSstStandardEvidenceMutation,
  useGetSstResponsibilitiesQuery,
  useGetSstSelfAssessmentQuery,
  useUpdateSstResponsibilityMutation,
  type SstResponsibility,
  type SstRetirementInput,
} from '../../../api/tenantApi';
import {
  EmployeeSearchPicker,
  type EmployeeOption,
} from '../EmployeeSearchPicker';
import { StandardEvidencePanel } from '../StandardEvidencePanel';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  formatDate,
  isDateExpired,
  textValue,
  todayIso,
} from '../standardUi';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useReportStandardDirty } from '../StandardDirtyContext';
import { OpenFileButton } from '../../OpenFileButton';

type FormMode = 'view' | 'designate' | 'edit' | 'retire';
interface ResponsableForm {
  employee_id: string;
  full_name: string;
  document_number: string;
  position_name: string;
  designation_date: string;
  license_number: string;
  license_expires_at: string;
  course_date: string;
  course_expires_at: string;
  notes: string;
  act_file: File | null;
  license_file: File | null;
  course_file: File | null;
}
const RETIREMENT_REASONS: SstRetirementInput['reason'][] = [
  'Renuncia',
  'Terminación del contrato',
  'Reestructuración',
  'Cambio de responsable',
  'Otra causa',
];
const FIELDS: {
  key: keyof Omit<
    ResponsableForm,
    'employee_id' | 'notes' | 'act_file' | 'license_file' | 'course_file'
  >;
  label: string;
  type?: string;
  identity?: boolean;
}[] = [
  { key: 'full_name', label: 'Nombre completo *', identity: true },
  { key: 'document_number', label: 'Documento', identity: true },
  { key: 'position_name', label: 'Cargo' },
  {
    key: 'designation_date',
    label: 'Fecha del acto de designación *',
    type: 'date',
  },
  { key: 'license_number', label: 'Número de licencia SST *' },
  {
    key: 'license_expires_at',
    label: 'Vigencia de la licencia *',
    type: 'date',
  },
  { key: 'course_date', label: 'Fecha del curso de 50 horas *', type: 'date' },
  { key: 'course_expires_at', label: 'Vigencia del curso *', type: 'date' },
];
const FILES: {
  key: 'act_file' | 'license_file' | 'course_file';
  label: string;
}[] = [
  { key: 'act_file', label: 'PDF del acto de designación *' },
  { key: 'license_file', label: 'PDF de la licencia SST *' },
  { key: 'course_file', label: 'PDF del curso de 50 horas *' },
];
function emptyForm(): ResponsableForm {
  return {
    employee_id: '',
    full_name: '',
    document_number: '',
    position_name: '',
    designation_date: '',
    license_number: '',
    license_expires_at: '',
    course_date: '',
    course_expires_at: '',
    notes: '',
    act_file: null,
    license_file: null,
    course_file: null,
  };
}
function responsibleName(item: SstResponsibility) {
  return (
    item.full_name ??
    item.employee_name ??
    item.user_name ??
    'Responsable sin nombre registrado'
  );
}

interface ResponsibleDocument {
  label: string;
  path: string;
}

function responsibleDocuments(
  item: SstResponsibility,
  fallback: Record<string, unknown> = {},
): ResponsibleDocument[] {
  return [
    {
      label: 'Acto de designación',
      path: item.evidence_path ?? '',
    },
    {
      label: 'Licencia SST',
      path:
        item.license_file_path ?? textValue(fallback.license_file_path),
    },
    {
      label: 'Curso de 50 horas',
      path: item.course_file_path ?? textValue(fallback.course_file_path),
    },
  ].filter((document) => document.path);
}

export function Standard111Responsible({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const { data, isLoading, isError, refetch } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });
  const { data: assessmentData } = useGetSstSelfAssessmentQuery({
    year: workspace.year,
  });
  const profileRequirement = (() => {
    const set = assessmentData?.assessment.standard_set;
    if (set === 'small_7') {
      return 'Plan de 7 estándares (hasta 10 trabajadores, riesgo I-III): técnico en SST o área afín con licencia vigente, mínimo 1 año de experiencia certificada y curso de 50 horas; también tecnólogos, profesionales o profesionales con posgrado en SST con licencia y curso.';
    }
    if (set === 'medium_21') {
      return 'Plan de 21 estándares (11 a 50 trabajadores, riesgo I-III): tecnólogo en SST o área afín con licencia vigente, mínimo 2 años de experiencia certificada y curso de 50 horas; o profesional en SST o profesional con posgrado en SST con licencia y curso.';
    }
    if (set === 'large_60') {
      return 'Plan de 60 estándares (más de 50 trabajadores o riesgo IV-V): profesional en SST o profesional con posgrado en SST, con licencia vigente y curso de 50 horas.';
    }
    return 'El perfil exigido depende del plan aplicable (7, 21 o 60 estándares), el riesgo y el número de trabajadores.';
  })();
  const [createResponsibility] = useCreateSstResponsibilityMutation();
  const [updateResponsibility] = useUpdateSstResponsibilityMutation();
  const [createEvidence] = useCreateSstStandardEvidenceMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const [formMode, setMode] = useState<FormMode>('view');
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(
    null,
  );
  const [form, setForm] = useState<ResponsableForm>(emptyForm);
  const [initialForm, setInitialForm] = useState<ResponsableForm>(emptyForm);
  const [selectedEmployee, setSelectedEmployee] =
    useState<EmployeeOption | null>(null);
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState<SstRetirementInput['reason'] | ''>('');
  const [retirementNotes, setRetirementNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [documentsTarget, setDocumentsTarget] =
    useState<SstResponsibility | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const canEditEvidence = canManage && workspace.can_edit;
  const active = data?.items.find((item) => item.status === 'active') ?? null;
  const mode = editingAssignmentId === (active?.id ?? null) ? formMode : 'view';
  const history =
    data?.items.filter((item) => item.status === 'inactive') ?? [];
  const canEdit = canManage && workspace.can_edit && !isLoading && !isError;
  const payload = workspace.record?.payload ?? {};
  const samePayload = Boolean(
    active &&
    (payload.assignment_id === active.id ||
      (!payload.assignment_id &&
        !active.full_name &&
        ((active.employee_id && payload.employee_id === active.employee_id) ||
          (!active.employee_id && !active.user_id)))),
  );
  const documents = samePayload ? payload : {};
  const activeDocuments = active
    ? responsibleDocuments(active, documents)
    : [];
  const documentTargetItems = documentsTarget
    ? responsibleDocuments(
        documentsTarget,
        documentsTarget.id === active?.id ? documents : {},
      )
    : [];
  const actPath = mode === 'edit' ? (active?.evidence_path ?? '') : '';
  const licensePath =
    mode === 'edit'
      ? (active?.license_file_path ?? textValue(documents.license_file_path))
      : '';
  const coursePath =
    mode === 'edit'
      ? (active?.course_file_path ?? textValue(documents.course_file_path))
      : '';
  const complete = Boolean(
    form.full_name.trim() &&
    form.designation_date &&
    form.license_number.trim() &&
    form.course_date &&
    (actPath || form.act_file),
  );

  const hasChanges = (Object.keys(form) as (keyof ResponsableForm)[]).some(
    (key) => {
      const value = form[key];
      const initialValue = initialForm[key];
      return typeof value === 'string' && typeof initialValue === 'string'
        ? value.trim() !== initialValue.trim()
        : value !== initialValue;
    },
  );
  useReportStandardDirty('responsible:1.1.1', mode !== 'view' && hasChanges);

  function openForm(nextMode: FormMode) {
    setError(null);
    setNotice(null);
    setMode(nextMode);
    setEditingAssignmentId(active?.id ?? null);
    setSelectedEmployee(null);
    setForm(emptyForm());
    setInitialForm(emptyForm());
    if (nextMode === 'retire') {
      setReason('');
      setRetirementNotes('');
    }
    if (nextMode === 'edit' && active) {
      const next = {
        ...emptyForm(),
        employee_id: active.employee_id ?? '',
        full_name:
          active.full_name ??
          active.employee_name ??
          active.user_name ??
          textValue(documents.full_name),
        document_number:
          active.document_number ?? textValue(documents.document_number),
        position_name:
          active.position_name ?? textValue(documents.position_name),
        designation_date:
          active.signed_date ?? textValue(documents.designation_date),
        license_number:
          active.license_number ?? textValue(documents.license_number),
        license_expires_at:
          active.license_expires_at ?? textValue(documents.license_expires_at),
        course_date: active.course_date ?? textValue(documents.course_date),
        course_expires_at:
          active.course_expires_at ?? textValue(documents.course_expires_at),
        notes: active.change_notes ?? textValue(documents.change_notes),
      };
      setForm(next);
      setInitialForm(next);
      if (active.employee_id)
        setSelectedEmployee({
          id: active.employee_id,
          full_name: next.full_name,
          document_number: next.document_number,
          position_id: active.position_id,
          position_name: next.position_name,
          area_id: null,
          area_name: null,
          site_name: active.site_name,
        });
    }
  }
  function selectEmployee(employee: EmployeeOption | null) {
    setSelectedEmployee(employee);
    setForm({
      ...emptyForm(),
      employee_id: employee?.id ?? '',
      full_name: employee?.full_name ?? '',
      document_number: employee?.document_number ?? '',
      position_name: employee?.position_name ?? '',
    });
  }
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit || saving || (mode !== 'edit' && mode !== 'designate')) return;
    if (mode === 'edit' && (!active || !hasChanges)) return;
    setError(null);
    setNotice(null);
    if (!form.full_name.trim() || !form.designation_date) {
      setError(
        'Registra el nombre completo y la fecha del acto de designación.',
      );
      return;
    }
    if (mode === 'designate' && active) {
      setError(
        'Retira al responsable vigente antes de designar a otra persona.',
      );
      return;
    }
    if (
      !form.license_number.trim() ||
      !form.license_expires_at ||
      !form.course_date ||
      !form.course_expires_at
    ) {
      setError(
        'Registra el número y la vigencia de la licencia SST, y las fechas del curso de 50 horas.',
      );
      return;
    }
    if (
      !(form.act_file || actPath) ||
      !(form.license_file || licensePath) ||
      !(form.course_file || coursePath)
    ) {
      setError(
        'Carga los tres PDF: acto de designación, licencia SST y certificado de 50 horas.',
      );
      return;
    }
    const today = todayIso();
    if (form.license_expires_at < today) {
      setError(
        'La licencia SST está vencida. Actualiza la vigencia y el soporte antes de guardar.',
      );
      return;
    }
    if (form.course_expires_at < today) {
      setError(
        'El certificado de 50 horas está vencido. Actualiza la vigencia y el soporte antes de guardar.',
      );
      return;
    }
    setSaving(true);
    try {
      const actUploaded = form.act_file
        ? await uploadPdf(form.act_file)
        : actPath;
      const licenseUploaded = form.license_file
        ? await uploadPdf(form.license_file)
        : licensePath;
      const courseUploaded = form.course_file
        ? await uploadPdf(form.course_file)
        : coursePath;
      for (const item of [
        {
          file: form.act_file,
          path: actUploaded,
          title: 'Acto de designación',
          date: form.designation_date,
        },
        {
          file: form.license_file,
          path: licenseUploaded,
          title: 'Licencia SST',
          date: form.license_expires_at,
        },
        {
          file: form.course_file,
          path: courseUploaded,
          title: 'Curso de 50 horas',
          date: form.course_date,
        },
      ]) {
        if (item.file)
          await createEvidence({
            standard_code: '1.1.1',
            title: `${item.title} · ${form.full_name.trim()}`,
            entity_name: item.title,
            file_path: item.path,
            file_name: item.file.name,
            signed_date: item.date || null,
            notes: form.notes.trim() || null,
          }).unwrap();
      }
      const body = {
        responsibility: `Responsable del SG-SST: ${form.full_name.trim()}. Designación del ${form.designation_date}.`,
        evidence_path: actUploaded || null,
        signed_date: form.designation_date,
        status: 'active' as const,
        designation: {
          year: workspace.year,
          full_name: form.full_name.trim(),
          document_number: form.document_number.trim(),
          position_name: form.position_name.trim(),
          license_number: form.license_number.trim(),
          license_expires_at: form.license_expires_at || null,
          license_file_path: licenseUploaded || null,
          course_date: form.course_date || null,
          course_expires_at: form.course_expires_at || null,
          course_file_path: courseUploaded || null,
          notes: form.notes.trim(),
        },
      };
      if (mode === 'edit' && active)
        await updateResponsibility({ id: active.id, body }).unwrap();
      else if (mode === 'designate' && !active)
        await createResponsibility({
          ...body,
          audience: 'sst_responsible',
          employee_id: form.employee_id || null,
          position_id: selectedEmployee?.position_id ?? null,
        }).unwrap();
      setMode('view');
      setForm(emptyForm());
      setSelectedEmployee(null);
      setNotice(
        mode === 'edit'
          ? 'Documentación actualizada sin cambiar al responsable.'
          : 'Nuevo responsable designado. Ya aparece como vigente.',
      );
      onChanged();
      await refetch();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la designación.'));
    } finally {
      setSaving(false);
    }
  }
  async function handleRetirement(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit || saving || !active) return;
    setError(null);
    if (
      !endDate ||
      !reason ||
      (reason === 'Otra causa' && !retirementNotes.trim())
    ) {
      setError(
        'Registra la fecha, el motivo y el detalle si eliges otra causa.',
      );
      return;
    }
    if (active.signed_date && endDate < active.signed_date) {
      setError('La fecha de retiro no puede ser anterior a la designación.');
      return;
    }
    setSaving(true);
    try {
      await updateResponsibility({
        id: active.id,
        body: {
          retirement: {
            year: workspace.year,
            end_date: endDate,
            reason,
            notes: retirementNotes.trim(),
          },
        },
      }).unwrap();
      setMode('view');
      setForm(emptyForm());
      setSelectedEmployee(null);
      setNotice(
        'Responsable retirado. Su período y motivo quedan en el historial; puedes designar a otra persona.',
      );
      onChanged();
      await refetch();
    } catch (err) {
      setError(
        queryErrorMessage(
          err,
          'No se pudo retirar al responsable. La designación no cambió.',
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel standard-responsible-workspace"
        aria-labelledby="standard-111-title"
      >
        <div className="form-section-heading standard-responsible-heading">
          <div>
            <h3 id="standard-111-title">Responsable vigente del SG-SST</h3>
            <p>
              Una persona vigente, un período definido y un historial de cada
              designación.
            </p>
          </div>
          <button
            type="button"
            className="button button--ghost button--small standard-responsible-evidence-button"
            onClick={() => setEvidenceOpen(true)}
            title="Abre el formulario para cargar un PDF firmado como evidencia específica del estándar 1.1.1"
          >
            {canEditEvidence
              ? 'Cargar evidencia específica del estándar'
              : 'Ver evidencias específicas del estándar'}
          </button>
        </div>
        <Alert tone="info" title="Perfil exigido para diseñar el SG-SST">
          {profileRequirement} Documenta el nivel profesional y la experiencia
          en las observaciones y adjunta los certificados en Registro y
          evidencias.
        </Alert>
        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {isError ? (
          <Alert tone="error" title="No se pudo consultar al responsable">
            No se ha cambiado ninguna designación.{' '}
            <button
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </Alert>
        ) : isLoading ? (
          <p role="status">Consultando responsable e historial…</p>
        ) : active ? (
          <article className="standard-responsible-card">
            <div className="standard-responsible-card__identity">
              <span className="standard-responsible-avatar" aria-hidden="true">
                {responsibleName(active).charAt(0)}
              </span>
              <div>
                <span className="eyebrow">Responsable vigente</span>
                <h4>{responsibleName(active)}</h4>
                <p>
                  {active.document_number ?? 'Sin documento'} ·{' '}
                  {active.position_name ?? 'Sin cargo'}
                </p>
                <p className="table-secondary">
                  Desde {formatDate(active.signed_date)} ·{' '}
                  {active.site_name ?? 'Toda la empresa'}
                </p>
              </div>
            </div>
            <div className="standard-responsible-card__meta">
              <span className="badge badge--self-compliant">Vigente</span>
              {active.evidence_path && (
                <span className="badge badge--none">Acto firmado cargado</span>
              )}
              {(active.license_expires_at ||
                textValue(documents.license_expires_at)) && (
                <span
                  className={
                    isDateExpired(
                      active.license_expires_at ??
                        textValue(documents.license_expires_at),
                    )
                      ? 'badge badge--self-non-compliant'
                      : 'badge badge--none'
                  }
                >
                  Licencia hasta{' '}
                  {formatDate(
                    active.license_expires_at ??
                      textValue(documents.license_expires_at),
                  )}
                </span>
              )}
              {activeDocuments.length > 0 && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => setDocumentsTarget(active)}
                >
                  Ver documentos ({activeDocuments.length})
                </button>
              )}
            </div>
          </article>
        ) : (
          <div className="standard-responsible-vacancy">
            <span className="badge badge--self-pending">Sin asignar</span>
            <h4>Sin responsable vigente</h4>
            <p>
              La persona anterior permanece en el historial. Designa al nuevo
              responsable para continuar.
            </p>
          </div>
        )}
        {!canManage || !workspace.can_edit ? (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada; la designación está en solo lectura.'
              : 'Necesitas el permiso sst.manage para cambiar la designación.'}
          </Alert>
        ) : null}
        {canEdit && mode === 'view' && (
          <div className="standard-responsible-actions">
            {active ? (
              <>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => openForm('edit')}
                >
                  Editar documentación
                </button>
                <button
                  type="button"
                  className="button button--ghost standard-retire-button"
                  onClick={() => {
                    setEndDate(new Date().toLocaleDateString('en-CA'));
                    openForm('retire');
                  }}
                >
                  Retirar responsable
                </button>
                <span className="table-secondary">
                  Para cambiar de persona, primero registra el retiro.
                </span>
              </>
            ) : (
              <button
                type="button"
                className="button button--primary"
                onClick={() => openForm('designate')}
              >
                Designar nuevo responsable
              </button>
            )}
          </div>
        )}
        {mode === 'retire' && active && canEdit && (
          <form
            onSubmit={handleRetirement}
            className="standard-special-form standard-responsible-editor standard-responsible-editor--retire"
          >
            <h4>Retirar a {responsibleName(active)}</h4>
            <p>
              Dejará de aparecer como vigente. No se borrarán su designación ni
              sus documentos.
            </p>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Fecha de retiro *</span>
                <input
                  className="input"
                  type="date"
                  required
                  min={active.signed_date ?? undefined}
                  value={endDate}
                  disabled={saving}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Motivo del retiro *</span>
                <select
                  className="input"
                  required
                  value={reason}
                  disabled={saving}
                  onChange={(event) =>
                    setReason(
                      event.target.value as SstRetirementInput['reason'] | '',
                    )
                  }
                >
                  <option value="">Selecciona el motivo</option>
                  {RETIREMENT_REASONS.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              <span>
                Observaciones del retiro{reason === 'Otra causa' ? ' *' : ''}
              </span>
              <textarea
                className="input"
                rows={2}
                maxLength={2000}
                required={reason === 'Otra causa'}
                value={retirementNotes}
                disabled={saving}
                onChange={(event) => setRetirementNotes(event.target.value)}
              />
            </label>
            <div className="row-actions">
              <button
                type="submit"
                className="button button--primary"
                disabled={saving}
              >
                {saving ? 'Retirando…' : 'Confirmar retiro'}
              </button>
              <button
                type="button"
                className="button button--ghost"
                disabled={saving}
                onClick={() => setMode('view')}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
        {(mode === 'designate' || mode === 'edit') && canEdit && (
          <form
            onSubmit={handleSubmit}
            className="standard-special-form standard-responsible-editor"
          >
            <h4>
              {mode === 'edit'
                ? 'Documentación del responsable vigente'
                : 'Nueva designación'}
            </h4>
            <p>
              {mode === 'edit'
                ? 'La persona se mantiene. Para sustituirla, cancela y usa Retirar responsable.'
                : 'Busca un colaborador o registra a un responsable externo. No se reutilizan documentos de la persona anterior.'}
            </p>
            <div className="form-grid form-grid--two">
              <EmployeeSearchPicker
                selected={selectedEmployee}
                onSelect={selectEmployee}
                disabled={mode === 'edit' || saving}
                label="Colaborador designado"
              />
              {FIELDS.map((field) => (
                <label className="field" key={field.key}>
                  <span>{field.label}</span>
                  <input
                    className="input"
                    type={field.type ?? 'text'}
                    required={
                      field.key === 'full_name' ||
                      field.key === 'designation_date'
                    }
                    maxLength={field.type === 'date' ? undefined : 200}
                    value={form[field.key]}
                    disabled={saving}
                    readOnly={Boolean(
                      (mode === 'edit' || selectedEmployee) && field.identity,
                    )}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                  />
                </label>
              ))}
            </div>
            <div className="form-grid form-grid--three">
              {FILES.map((field) => (
                <label className="field" key={field.key}>
                  <span>{field.label}</span>
                  <input
                    className="input"
                    type="file"
                    accept="application/pdf"
                    disabled={saving}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        [field.key]: event.target.files?.[0] ?? null,
                      }))
                    }
                  />
                  {mode === 'edit' &&
                    (field.key === 'act_file'
                      ? actPath
                      : field.key === 'license_file'
                        ? licensePath
                        : coursePath) && (
                      <small>
                        PDF registrado; carga otro solo para reemplazarlo.
                      </small>
                    )}
                </label>
              ))}
            </div>
            <label className="field">
              <span>
                Observaciones de la designación (nivel profesional, experiencia y
                soportes)
              </span>
              <textarea
                className="input"
                rows={2}
                maxLength={2000}
                value={form.notes}
                disabled={saving}
                placeholder="Ej.: profesional en SST con posgrado, 3 años de experiencia certificada; certificados adjuntos en evidencias."
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
              />
            </label>
            <div className="standard-form-footer">
              <span className="table-secondary">
                {mode === 'edit' && !hasChanges
                  ? 'Sin cambios en la documentación. Modifica un dato o adjunta un PDF para guardar.'
                  : complete
                    ? 'Acto, licencia y curso registrados.'
                    : 'Completa licencia, curso de 50 horas y los tres PDF para poder guardar.'}
              </span>
              <div className="row-actions">
                <button
                  type="submit"
                  className="button button--primary"
                  data-standard-save="primary"
                  disabled={saving || (mode === 'edit' && !hasChanges)}
                >
                  {saving
                    ? 'Guardando…'
                    : mode === 'edit'
                      ? 'Guardar documentación'
                      : 'Guardar designación'}
                </button>
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={saving}
                  onClick={() => setMode('view')}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        )}
        <div className="form-section-heading standard-responsible-history-heading">
          <h3>Historial de designaciones</h3>
          <p>
            Período a cargo y motivo de salida. Los registros anteriores sin
            fecha de cierre se identifican como no registrados.
          </p>
        </div>
        {!isLoading &&
          !isError &&
          (history.length === 0 ? (
            <p className="table-secondary">
              Aún no hay designaciones retiradas.
            </p>
          ) : (
            <div
              className="table-wrap standard-responsible-history"
              tabIndex={0}
              role="region"
              aria-label="Historial de responsables del SG-SST"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Responsable</th>
                    <th>Desde</th>
                    <th>Hasta</th>
                    <th>Licencia y curso</th>
                    <th>Motivo de retiro</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Responsable">
                        <div className="table-primary">
                          {responsibleName(item)}
                        </div>
                        <div className="table-secondary">
                          {item.document_number ??
                            item.user_email ??
                            'Sin documento'}
                        </div>
                      </td>
                      <td data-label="Desde">{formatDate(item.signed_date)}</td>
                      <td data-label="Hasta">
                        {item.end_date
                          ? formatDate(item.end_date)
                          : 'No registrada'}
                      </td>
                      <td data-label="Licencia y curso">
                        <div className="table-secondary">
                          Licencia: {item.license_number ?? '—'}
                          {item.license_expires_at
                            ? ` · vence ${formatDate(item.license_expires_at)}`
                            : ''}
                        </div>
                        <div className="table-secondary">
                          Curso: {formatDate(item.course_date) || '—'}
                          {item.course_expires_at
                            ? ` · vence ${formatDate(item.course_expires_at)}`
                            : ''}
                        </div>
                        <div className="documents-cell">
                          {responsibleDocuments(item).length > 0 && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => setDocumentsTarget(item)}
                            >
                              Ver documentos (
                              {responsibleDocuments(item).length})
                            </button>
                          )}
                        </div>
                      </td>
                      <td data-label="Motivo de retiro">
                        <div>{item.change_reason ?? 'No registrado'}</div>
                        {item.change_notes && (
                          <div className="table-secondary">
                            {item.change_notes}
                          </div>
                        )}
                      </td>
                      <td data-label="Estado">
                        <span className="badge badge--inactive">Histórico</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>
      <FullScreenView
        open={evidenceOpen}
        title="Cargar evidencia específica del estándar"
        eyebrow="1.1.1 · Responsable del SG-SST"
        onClose={() => setEvidenceOpen(false)}
      >
        <StandardEvidencePanel
          workspace={workspace}
          canManage={canManage}
          onChanged={onChanged}
          embedded
        />
      </FullScreenView>

      <FullScreenView
        open={Boolean(documentsTarget)}
        title={`Documentos · ${
          documentsTarget ? responsibleName(documentsTarget) : ''
        }`}
        eyebrow="1.1.1 · Responsable del SG-SST"
        onClose={() => setDocumentsTarget(null)}
      >
        {documentsTarget && (
          <div className="form-section">
            <Alert tone="info" title="Soportes del responsable">
              Aquí están los PDF de acto de designación, licencia SST y curso de
              50 horas. En la vista principal queda un solo acceso para no
              saturar la tabla.
            </Alert>
            {documentTargetItems.length === 0 ? (
              <Alert tone="warning">
                Esta designación no tiene PDF cargados.
              </Alert>
            ) : (
              <div className="responsible-documents">
                {documentTargetItems.map((document) => (
                  <div key={document.label} className="responsible-document-row">
                    <div>
                      <strong>{document.label}</strong>
                      <span className="table-secondary">
                        PDF firmado o certificado
                      </span>
                    </div>
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={document.path}
                      label="Abrir PDF"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </FullScreenView>
    </>
  );
}
