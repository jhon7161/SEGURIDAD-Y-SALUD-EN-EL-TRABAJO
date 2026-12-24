import { useEffect, useMemo, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useCreateMyStabilityCaseMutation,
  useCreateStabilityCaseMutation,
  useCreateUploadUrlMutation,
  useGetEmployeesQuery,
  useGetStabilityTypesQuery,
  useUpdateMyStabilityCaseMutation,
  useUpdateStabilityCaseMutation,
  type StabilityCase,
  type StabilityCaseStatus,
} from '../api/tenantApi';

interface StabilityReportDialogProps {
  open: boolean;
  mode: 'self' | 'admin';
  employeeId?: string;
  employeeName?: string;
  editing?: StabilityCase | null;
  onClose: () => void;
  onSaved: () => void;
}

const STATUS_LABELS: Record<StabilityCaseStatus, string> = {
  reported: 'Reportado',
  under_review: 'En revisión',
  protected: 'Protegido',
  closed: 'Cerrado',
  rejected: 'Rechazado',
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_LIST: never[] = [];

export function StabilityReportDialog({
  open,
  mode,
  employeeId,
  employeeName,
  editing,
  onClose,
  onSaved,
}: StabilityReportDialogProps) {
  const { data: typesData } = useGetStabilityTypesQuery(undefined, {
    skip: !open,
  });
  const types = typesData?.items ?? EMPTY_LIST;
  const [createSelf, { isLoading: creatingSelf }] =
    useCreateMyStabilityCaseMutation();
  const [createAdmin, { isLoading: creatingAdmin }] =
    useCreateStabilityCaseMutation();
  const [updateSelf, { isLoading: updatingSelf }] =
    useUpdateMyStabilityCaseMutation();
  const [updateAdmin, { isLoading: updatingAdmin }] =
    useUpdateStabilityCaseMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const { data: employeesData } = useGetEmployeesQuery(
    {},
    { skip: mode !== 'admin' || Boolean(employeeId) },
  );
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );

  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [caseType, setCaseType] = useState('embarazo');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(today());
  const [expectedEndDate, setExpectedEndDate] = useState('');
  const [pregnancyDueDate, setPregnancyDueDate] = useState('');
  const [pensionExpectedDate, setPensionExpectedDate] = useState('');
  const [disabilityType, setDisabilityType] = useState('');
  const [disabilityPercentage, setDisabilityPercentage] = useState('');
  const [status, setStatus] = useState<StabilityCaseStatus>('reported');
  const [reviewNotes, setReviewNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const saving =
    creatingSelf || creatingAdmin || updatingSelf || updatingAdmin;

  const selectedType = useMemo(
    () => types.find((type) => type.code === caseType),
    [types, caseType],
  );
  const effectiveEmployeeId = employeeId ?? selectedEmployeeId;
  const effectiveEmployeeName =
    employeeName ??
    employees.find((employee) => employee.id === effectiveEmployeeId)
      ?.first_name ?? '';

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSelectedEmployeeId(editing.employee_id);
      setCaseType(editing.case_type);
      setDescription(editing.description ?? '');
      setStartDate(editing.start_date);
      setExpectedEndDate(editing.expected_end_date ?? '');
      setPregnancyDueDate(editing.pregnancy_due_date ?? '');
      setPensionExpectedDate(editing.pension_expected_date ?? '');
      setDisabilityType(editing.disability_type ?? '');
      setDisabilityPercentage(
        editing.disability_percentage === null
          ? ''
          : String(editing.disability_percentage),
      );
      setStatus(editing.status);
      setReviewNotes(editing.review_notes ?? '');
    } else {
      setSelectedEmployeeId('');
      setCaseType('embarazo');
      setDescription('');
      setStartDate(today());
      setExpectedEndDate('');
      setPregnancyDueDate('');
      setPensionExpectedDate('');
      setDisabilityType('');
      setDisabilityPercentage('');
      setStatus('reported');
      setReviewNotes('');
    }
    setFile(null);
    setError(null);
  }, [open, editing]);

  async function uploadSupport(): Promise<{
    path: string | null;
    name: string | null;
    mime: string | null;
    size: number | null;
  }> {
    if (!file) {
      return {
        path: editing?.support_document_path ?? null,
        name: editing?.support_document_name ?? null,
        mime: editing?.support_document_mime ?? null,
        size: editing?.support_document_size ?? null,
      };
    }
    const signed = await createUploadUrl({
      purpose: 'stability_support',
      employee_id: mode === 'admin' ? effectiveEmployeeId : undefined,
      file_name: file.name,
      mime_type: file.type as 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp',
      size_bytes: file.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type },
    });
    if (!response.ok) throw new Error('No se pudo subir el soporte');
    return {
      path: signed.path,
      name: file.name,
      mime: file.type,
      size: file.size,
    };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!caseType) {
      setError('Selecciona el tipo de situación.');
      return;
    }
    if (mode === 'admin' && !editing && !effectiveEmployeeId) {
      setError('Selecciona el colaborador.');
      return;
    }
    try {
      const support = await uploadSupport();
      const body = {
        employee_id: mode === 'admin' ? effectiveEmployeeId : undefined,
        case_type: caseType,
        description: description.trim() || null,
        start_date: startDate,
        expected_end_date: expectedEndDate || null,
        pregnancy_due_date:
          caseType === 'embarazo' || caseType === 'lactancia'
            ? pregnancyDueDate || null
            : null,
        pension_expected_date:
          caseType === 'prepensionado' ? pensionExpectedDate || null : null,
        disability_type:
          caseType === 'discapacidad' ? disabilityType.trim() || null : null,
        disability_percentage:
          caseType === 'discapacidad' && disabilityPercentage !== ''
            ? Number(disabilityPercentage)
            : null,
        support_document_path: support.path,
        support_document_name: support.name,
        support_document_mime: support.mime,
        support_document_size: support.size,
      };
      if (editing) {
        if (mode === 'self') {
          await updateSelf({ id: editing.id, body }).unwrap();
        } else {
          await updateAdmin({
            id: editing.id,
            body: { ...body, status, review_notes: reviewNotes.trim() || null },
          }).unwrap();
        }
      } else if (mode === 'self') {
        await createSelf(body).unwrap();
      } else {
        await createAdmin(body).unwrap();
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo guardar el reporte de estabilidad.'),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title={
        editing
          ? 'Actualizar caso de estabilidad'
          : 'Reportar situación de estabilidad laboral'
      }
      eyebrow={
        mode === 'self'
          ? 'Mi estabilidad laboral'
          : effectiveEmployeeName
            ? `Estabilidad · ${effectiveEmployeeName}`
            : 'Estabilidad laboral reforzada'
      }
      onClose={onClose}
      wide
    >
      <form className="form-section" onSubmit={handleSubmit}>
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <p className="form-note">
          Esta información es confidencial y se usa para activar medidas de
          protección y ajustes razonables. Si el caso lo requiere, adjunta el
          soporte emitido por la EPS, ARL, médico o autoridad competente.
        </p>
        <div className="form-grid form-grid--two">
          {mode === 'admin' && !employeeId && !editing && (
            <label className="field">
              <span>Colaborador *</span>
              <select
                className="input"
                value={selectedEmployeeId}
                onChange={(event) => setSelectedEmployeeId(event.target.value)}
              >
                <option value="">Selecciona el colaborador</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name} {employee.last_name ?? ''} ·{' '}
                    {employee.document_number}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            <span>Tipo de situación *</span>
            <select
              className="input"
              value={caseType}
              disabled={Boolean(editing) && mode === 'self'}
              onChange={(event) => setCaseType(event.target.value)}
            >
              {types.map((type) => (
                <option key={type.code} value={type.code}>
                  {type.label}
                </option>
              ))}
            </select>
            {selectedType?.description && (
              <span className="form-note">{selectedType.description}</span>
            )}
            {selectedType?.legal_basis && (
              <span className="form-note">Base legal: {selectedType.legal_basis}</span>
            )}
          </label>
          <label className="field">
            <span>Fecha de inicio</span>
            <input
              className="input"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha estimada de fin</span>
            <input
              className="input"
              type="date"
              value={expectedEndDate}
              onChange={(event) => setExpectedEndDate(event.target.value)}
            />
          </label>
          {(caseType === 'embarazo' || caseType === 'lactancia') && (
            <label className="field">
              <span>Fecha probable de parto</span>
              <input
                className="input"
                type="date"
                value={pregnancyDueDate}
                onChange={(event) => setPregnancyDueDate(event.target.value)}
              />
            </label>
          )}
          {caseType === 'prepensionado' && (
            <label className="field">
              <span>Fecha esperada de pensión</span>
              <input
                className="input"
                type="date"
                value={pensionExpectedDate}
                onChange={(event) => setPensionExpectedDate(event.target.value)}
              />
            </label>
          )}
          {caseType === 'discapacidad' && (
            <>
              <label className="field">
                <span>Tipo de discapacidad</span>
                <input
                  className="input"
                  value={disabilityType}
                  onChange={(event) => setDisabilityType(event.target.value)}
                  placeholder="Física, visual, auditiva, intelectual, psicosocial…"
                />
              </label>
              <label className="field">
                <span>Porcentaje de discapacidad</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={100}
                  value={disabilityPercentage}
                  onChange={(event) =>
                    setDisabilityPercentage(event.target.value)
                  }
                />
              </label>
            </>
          )}
          {mode === 'admin' && editing && (
            <>
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as StabilityCaseStatus)
                  }
                >
                  {(Object.keys(STATUS_LABELS) as StabilityCaseStatus[]).map(
                    (value) => (
                      <option key={value} value={value}>
                        {STATUS_LABELS[value]}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Notas de revisión</span>
                <textarea
                  className="input"
                  rows={2}
                  value={reviewNotes}
                  onChange={(event) => setReviewNotes(event.target.value)}
                />
              </label>
            </>
          )}
        </div>
        <label className="field">
          <span>Descripción / contexto</span>
          <textarea
            className="input"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe la situación, los ajustes requeridos y cualquier dato relevante."
          />
        </label>
        <label className="field">
          <span>Soporte (PDF o imagen)</span>
          <input
            className="input"
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <span className="form-note">
            {editing?.support_document_name
              ? `Soporte actual: ${editing.support_document_name}. Puedes reemplazarlo.`
              : 'Adjunta el documento si ya lo tienes. También puedes cargarlo después.'}
          </span>
        </label>
        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={saving}>
            {saving ? 'Guardando…' : editing ? 'Actualizar caso' : 'Reportar situación'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
