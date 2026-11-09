import { useEffect, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstResponsibilityMutation,
  useCreateSstStandardEvidenceMutation,
  useGetSstResponsibilitiesQuery,
  useUpdateSstResponsibilityMutation,
} from '../../../api/tenantApi';
import {
  EmployeeSearchPicker,
  type EmployeeOption,
} from '../EmployeeSearchPicker';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  formatDate,
  formatDateTime,
  isDateExpired,
  isDateSoon,
  textValue,
} from '../standardUi';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';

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
  change_reason: string;
  change_notes: string;
  act_file: File | null;
  license_file: File | null;
  course_file: File | null;
}

const CHANGE_REASONS = [
  'Designación inicial',
  'Renuncia',
  'Terminación del contrato',
  'Reestructuración',
  'Cambio de responsable',
  'Otra causa',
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
    change_reason: '',
    change_notes: '',
    act_file: null,
    license_file: null,
    course_file: null,
  };
}

function payloadToForm(
  payload: Record<string, unknown>,
  active: {
    employee_id: string | null;
    employee_name: string | null;
    document_number: string | null;
    position_name: string | null;
    signed_date: string | null;
  } | null,
): ResponsableForm {
  return {
    ...emptyForm(),
    employee_id: active?.employee_id ?? textValue(payload.employee_id),
    full_name: textValue(payload.full_name) || (active?.employee_name ?? ''),
    document_number:
      textValue(payload.document_number) || (active?.document_number ?? ''),
    position_name:
      textValue(payload.position_name) || (active?.position_name ?? ''),
    designation_date:
      textValue(payload.designation_date) || (active?.signed_date ?? ''),
    license_number: textValue(payload.license_number),
    license_expires_at: textValue(payload.license_expires_at),
    course_date: textValue(payload.course_date),
    course_expires_at: textValue(payload.course_expires_at),
    change_notes: textValue(payload.change_notes),
  };
}

export function Standard111Responsible({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const payload = workspace.record?.payload ?? {};
  const {
    data: responsibilitiesData,
    refetch: refetchResponsibilities,
  } = useGetSstResponsibilitiesQuery({ audience: 'sst_responsible' });
  const [createResponsibility] = useCreateSstResponsibilityMutation();
  const [updateResponsibility] = useUpdateSstResponsibilityMutation();
  const [createEvidence, createEvidenceState] =
    useCreateSstStandardEvidenceMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const formHook = useStandardRecordForm(workspace, onChanged);
  const [form, setForm] = useState<ResponsableForm>(() =>
    payloadToForm(payload, null),
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedEmployee, setSelectedEmployee] =
    useState<EmployeeOption | null>(null);

  const responsibilities = responsibilitiesData?.items ?? [];
  const active =
    responsibilities.find((item) => item.status === 'active') ?? null;
  const history = responsibilities.filter((item) => item.status !== 'active');
  const canEdit = canManage && workspace.can_edit;
  const actPath =
    textValue(payload.act_file_path) || active?.evidence_path || '';
  const complete =
    Boolean(form.full_name.trim()) &&
    Boolean(form.designation_date) &&
    Boolean(form.license_number.trim()) &&
    Boolean(form.course_date) &&
    Boolean(actPath || form.act_file);

  useEffect(() => {
    const nextForm = payloadToForm(payload, active);
    setForm(nextForm);
    if (nextForm.employee_id) {
      setSelectedEmployee({
        id: nextForm.employee_id,
        full_name: nextForm.full_name,
        document_number: nextForm.document_number,
        position_id: active?.position_id ?? null,
        position_name: nextForm.position_name,
        area_id: null,
        area_name: null,
        site_name: active?.site_name ?? null,
      });
    } else {
      setSelectedEmployee(null);
    }
    // Solo se reinicia cuando cambia el registro o la designación vigente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.record?.updated_at, active?.id]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!form.full_name.trim()) {
      setError('Escribe el nombre completo del responsable del SG-SST.');
      return;
    }
    if (!form.designation_date) {
      setError('Registra la fecha del acto de designación.');
      return;
    }
    if (active && active.employee_id !== (form.employee_id || null) && !form.change_reason) {
      setError('Selecciona la causa del cambio de responsable.');
      return;
    }
    setSaving(true);
    try {
      const actUploaded = form.act_file
        ? await uploadPdf(form.act_file)
        : actPath;
      const licensePath = form.license_file
        ? await uploadPdf(form.license_file)
        : textValue(payload.license_file_path);
      const coursePath = form.course_file
        ? await uploadPdf(form.course_file)
        : textValue(payload.course_file_path);

      if (form.act_file) {
        await createEvidence({
          standard_code: '1.1.1',
          title: `Acto de designación · ${form.full_name.trim()}`,
          entity_name: 'Acto administrativo o contrato',
          file_path: actUploaded,
          file_name: form.act_file.name,
          signed_date: form.designation_date,
          notes: form.change_notes.trim() || null,
        }).unwrap();
      }
      if (form.license_file) {
        await createEvidence({
          standard_code: '1.1.1',
          title: `Licencia SST · ${form.full_name.trim()}`,
          entity_name: 'Licencia de seguridad y salud en el trabajo',
          file_path: licensePath,
          file_name: form.license_file.name,
          signed_date: form.license_expires_at || null,
          notes: form.license_number.trim() || null,
        }).unwrap();
      }
      if (form.course_file) {
        await createEvidence({
          standard_code: '1.1.1',
          title: `Curso de 50 horas · ${form.full_name.trim()}`,
          entity_name: 'Certificado de curso SST',
          file_path: coursePath,
          file_name: form.course_file.name,
          signed_date: form.course_date || null,
          notes: form.course_expires_at
            ? `Vigencia: ${form.course_expires_at}`
            : null,
        }).unwrap();
      }

      const nextPayload = {
        ...payload,
        employee_id: form.employee_id || null,
        responsible_name: form.full_name.trim(),
        full_name: form.full_name.trim(),
        document_number: form.document_number.trim(),
        position_name: form.position_name.trim(),
        designation_date: form.designation_date,
        license_number: form.license_number.trim(),
        license_expires_at: form.license_expires_at || null,
        course_date: form.course_date || null,
        course_expires_at: form.course_expires_at || null,
        change_reason: form.change_reason || null,
        change_notes: form.change_notes.trim() || null,
        act_file_path: actUploaded || null,
        license_file_path: licensePath || null,
        course_file_path: coursePath || null,
      };

      await formHook.saveRecord({
        payload: nextPayload,
        status: complete ? 'complete' : 'in_progress',
        summary: `Responsable del SG-SST: ${form.full_name.trim()}`,
        due_date: form.designation_date,
      });

      const responsibilityText = [
        `Responsable del SG-SST: ${form.full_name.trim()}.`,
        `Designación del ${form.designation_date}.`,
        form.change_reason ? `Causa: ${form.change_reason}.` : '',
        form.change_notes.trim(),
      ]
        .filter(Boolean)
        .join(' ');

      const samePerson =
        active &&
        (active.employee_id ?? null) === (form.employee_id || null);
      if (samePerson) {
        await updateResponsibility({
          id: active.id,
          body: {
            employee_id: form.employee_id || null,
            position_id: selectedEmployee?.position_id ?? null,
            responsibility: responsibilityText,
            evidence_path: actUploaded || null,
            signed_date: form.designation_date,
            status: 'active',
          },
        }).unwrap();
      } else {
        await createResponsibility({
          audience: 'sst_responsible',
          employee_id: form.employee_id || null,
          position_id: selectedEmployee?.position_id ?? null,
          responsibility: responsibilityText,
          evidence_path: actUploaded || null,
          signed_date: form.designation_date,
          status: 'active',
        }).unwrap();
      }

      await refetchResponsibilities();
      setForm((current) => ({
        ...current,
        change_reason: '',
        change_notes: '',
        act_file: null,
        license_file: null,
        course_file: null,
      }));
      setNotice(
        'Designación guardada. La regla automática 1.1.1 actualizará la autoevaluación.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la designación.'));
    } finally {
      setSaving(false);
    }
  }

  function selectEmployee(employee: EmployeeOption | null) {
    setSelectedEmployee(employee);
    setForm((current) => ({
      ...current,
      employee_id: employee?.id ?? '',
      full_name: employee?.full_name ?? current.full_name,
      document_number: employee?.document_number ?? current.document_number,
      position_name: employee?.position_name ?? current.position_name,
    }));
  }

  return (
    <>
      <section className="form-section standard-panel" aria-labelledby="standard-111-title">
        <div className="form-section-heading">
          <h3 id="standard-111-title">Responsable vigente del SG-SST</h3>
          <p>
            La designación debe constar por escrito y estar firmada. Al cambiar
            de responsable, la designación anterior pasa al historial con la
            causa del cambio.
          </p>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {(error || formHook.error) && (
          <Alert
            tone="error"
            onClose={() => {
              setError(null);
              formHook.setError(null);
            }}
          >
            {error ?? formHook.error}
          </Alert>
        )}

        {active ? (
          <article className="standard-responsible-card">
            <div>
              <span className="eyebrow">Responsable vigente</span>
              <h4>{active.employee_name ?? active.user_name ?? form.full_name}</h4>
              <p>
                {active.document_number ?? 'Sin documento'} ·{' '}
                {active.position_name ?? 'Sin cargo'}
              </p>
              <p className="table-secondary">
                Designado desde {formatDate(active.signed_date)} ·{' '}
                {active.site_name ?? 'Toda la empresa'}
              </p>
            </div>
            <div className="standard-responsible-card__meta">
              <span className="badge badge--self-compliant">Activo</span>
              {active.evidence_path && (
                <span className="badge badge--none">Acto firmado cargado</span>
              )}
              {form.license_expires_at && (
                <span
                  className={
                    isDateExpired(form.license_expires_at)
                      ? 'badge badge--self-non-compliant'
                      : isDateSoon(form.license_expires_at)
                        ? 'badge badge--self-partial'
                        : 'badge badge--none'
                  }
                >
                  Licencia: {formatDate(form.license_expires_at)}
                </span>
              )}
              {form.course_expires_at && (
                <span className="badge badge--none">
                  Curso vence: {formatDate(form.course_expires_at)}
                </span>
              )}
            </div>
          </article>
        ) : (
          <Alert tone="warning" title="Sin responsable vigente">
            Registra el acto de designación del responsable del SG-SST para
            habilitar el estándar 1.1.1.
          </Alert>
        )}

        {!canEdit && (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada; la designación quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para cambiar la designación.'}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="standard-special-form">
          <div className="form-grid form-grid--two">
            <EmployeeSearchPicker
              selected={selectedEmployee}
              onSelect={selectEmployee}
              disabled={!canEdit}
              label="Colaborador designado"
            />
            <label className="field">
              <span>Nombre completo *</span>
              <input
                className="input"
                value={form.full_name}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({ ...current, full_name: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Documento</span>
              <input
                className="input"
                value={form.document_number}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    document_number: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Cargo</span>
              <input
                className="input"
                value={form.position_name}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    position_name: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha del acto de designación *</span>
              <input
                className="input"
                type="date"
                value={form.designation_date}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    designation_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Causa del cambio</span>
              <select
                className="input"
                value={form.change_reason}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    change_reason: event.target.value,
                  }))
                }
              >
                <option value="">Sin cambio de persona</option>
                {CHANGE_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Número de licencia SST</span>
              <input
                className="input"
                value={form.license_number}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    license_number: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Vigencia de la licencia</span>
              <input
                className="input"
                type="date"
                value={form.license_expires_at}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    license_expires_at: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha del curso de 50 horas</span>
              <input
                className="input"
                type="date"
                value={form.course_date}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    course_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Vigencia del curso</span>
              <input
                className="input"
                type="date"
                value={form.course_expires_at}
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    course_expires_at: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>PDF del acto de designación</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    act_file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>PDF de la licencia SST</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    license_file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>PDF del curso de 50 horas</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                disabled={!canEdit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    course_file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
          </div>
          <label className="field">
            <span>Notas del cambio</span>
            <textarea
              className="input"
              rows={2}
              maxLength={3000}
              value={form.change_notes}
              disabled={!canEdit}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  change_notes: event.target.value,
                }))
              }
              placeholder="Acta, causa de retiro o detalle de la transición."
            />
          </label>
          <div className="standard-form-footer">
            <span className="table-secondary">
              {complete
                ? 'Designación con acto, licencia y curso de 50 horas registrados.'
                : 'Para completar el estándar faltan acto, licencia o curso de 50 horas.'}
            </span>
            {canEdit && (
              <button
                type="submit"
                className="button button--primary"
                disabled={saving || formHook.saving || createEvidenceState.isLoading}
              >
                {saving || formHook.saving ? 'Guardando…' : 'Guardar designación'}
              </button>
            )}
          </div>
        </form>

        <div className="form-section-heading" style={{ marginTop: 16 }}>
          <h3>Historial de designaciones</h3>
          <p>
            Las designaciones anteriores se conservan con la causa del cambio y
            la fecha del acto.
          </p>
        </div>

        {history.length === 0 ? (
          <p className="table-secondary">
            Aún no hay designaciones anteriores. Cuando cambies de responsable,
            la designación vigente pasará a este historial.
          </p>
        ) : (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Designación anterior</th>
                  <th>Responsabilidad</th>
                  <th>Fecha del acto</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-primary">
                        {item.employee_name ?? item.user_name ?? 'Sin persona'}
                      </div>
                      <div className="table-secondary">
                        {item.document_number ?? item.user_email ?? '—'}
                      </div>
                    </td>
                    <td>{item.responsibility}</td>
                    <td>{formatDate(item.signed_date)}</td>
                    <td>
                      <span className="badge badge--inactive">Histórico</span>
                      <div className="table-secondary">
                        {formatDateTime(item.updated_at)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />
    </>
  );
}
