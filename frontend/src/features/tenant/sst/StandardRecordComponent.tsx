import { useState } from 'react';
import { Alert } from '../../../components/Alert';
import { StandardFieldInput } from './StandardFieldInput';
import { StandardPeopleField } from './StandardPeopleField';
import { StandardResponsiblePicker, type ResponsibleOption } from './StandardResponsiblePicker';
import { StandardSupportPanels } from './StandardSupportPanels';
import { STANDARD_BY_CODE } from './standardDefinitions.generated';
import type { StandardComponentProps } from './standardComponentTypes';
import { missingRequiredFields, formatDateTime } from './standardUi';
import { useStandardRecordForm } from './useStandardRecordForm';

interface StandardRecordComponentProps extends StandardComponentProps {
  standardCode: string;
}

function isPeopleField(field: {
  key: string;
  label: string;
  type: string;
}): boolean {
  if (field.type !== 'textarea') return false;
  return (
    field.key === 'members' ||
    field.key === 'participants' ||
    field.key === 'copasst_participants' ||
    /integrantes|participantes/i.test(field.label)
  );
}

export function StandardRecordComponent({
  workspace,
  canManage,
  onChanged,
  standardCode,
}: StandardRecordComponentProps) {
  const definition = STANDARD_BY_CODE.get(standardCode);
  const fields =
    definition && definition.fields.length > 0
      ? definition.fields
      : workspace.standard.field_schema;
  const form = useStandardRecordForm(workspace, onChanged);
  const [notice, setNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const canEdit = canManage && workspace.can_edit;
  const missing = missingRequiredFields(fields, form.payload);
  const responsible: ResponsibleOption | null = form.responsibleUserId
    ? {
        kind: 'user',
        id: form.responsibleUserId,
        name: String(form.payload.responsible_name ?? 'Usuario del sistema'),
        detail: 'Usuario del sistema',
      }
    : form.responsibleEmployeeId
      ? {
          kind: 'employee',
          id: form.responsibleEmployeeId,
          name: String(form.payload.responsible_name ?? 'Colaborador'),
          detail: 'Colaborador de la empresa',
        }
      : null;

  function selectResponsible(option: ResponsibleOption | null) {
    form.setResponsibleUserId(option?.kind === 'user' ? option.id : null);
    form.setResponsibleEmployeeId(
      option?.kind === 'employee' ? option.id : null,
    );
    form.setField('responsible_name', option?.name ?? null);
  }

  async function save(status: 'in_progress' | 'complete') {
    setNotice(null);
    setValidationError(null);
    if (status === 'complete' && missing.length > 0) {
      setValidationError(
        `Completa los campos obligatorios: ${missing.join(', ')}.`,
      );
      return;
    }
    try {
      await form.saveRecord({ status });
      setNotice(
        status === 'complete'
          ? 'Estándar guardado como completo. La autoevaluación se actualizó.'
          : 'Avance guardado. Puedes continuar diligenciando el estándar.',
      );
    } catch {
      // El hook conserva el mensaje del API en form.error.
    }
  }

  return (
    <>
      <section className="form-section standard-panel" aria-labelledby="standard-record-title">
        <div className="form-section-heading">
          <h3 id="standard-record-title">Evidencia específica del estándar</h3>
          <p>
            Diligencia los datos propios del criterio de verificación. No hay un
            selector genérico de resultado: el estado se deriva de esta evidencia.
          </p>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {validationError && (
          <Alert tone="error" onClose={() => setValidationError(null)}>
            {validationError}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada. Este estándar quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para modificar este estándar.'}
          </Alert>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save('in_progress');
          }}
        >
          <div className="form-grid form-grid--two standard-fields-grid">
            {fields.map((field) =>
              isPeopleField(field) ? (
                <StandardPeopleField
                  key={field.key}
                  field={field}
                  value={form.payload[field.key]}
                  disabled={!canEdit}
                  onChange={(value) => form.setField(field.key, value)}
                />
              ) : (
                <StandardFieldInput
                  key={field.key}
                  field={field}
                  value={form.payload[field.key]}
                  disabled={!canEdit}
                  onChange={(value) => form.setField(field.key, value)}
                />
              ),
            )}
          </div>

          <div className="form-grid form-grid--two">
            <StandardResponsiblePicker
              selected={responsible}
              onSelect={selectResponsible}
              disabled={!canEdit}
            />
            <label className="field">
              <span>Resumen para el paquete Ministerio</span>
              <textarea
                className="input"
                rows={2}
                maxLength={4000}
                disabled={!canEdit}
                value={form.summary}
                onChange={(event) => form.setSummary(event.target.value)}
                placeholder="Describe en una frase qué demuestra el estándar y dónde está la evidencia."
              />
            </label>
            <label className="field">
              <span>Fecha compromiso</span>
              <input
                className="input"
                type="date"
                disabled={!canEdit}
                value={form.dueDate}
                onChange={(event) => form.setDueDate(event.target.value)}
              />
            </label>
          </div>

          <div className="standard-form-footer">
            <span className="table-secondary">
              {missing.length === 0
                ? 'Todos los campos obligatorios están diligenciados.'
                : `${missing.length} campo(s) obligatorio(s) pendiente(s).`}{' '}
              Última actualización: {formatDateTime(workspace.record?.updated_at)}
            </span>
            {canEdit && (
              <div className="row-actions">
                <button
                  type="submit"
                  className="button button--ghost"
                  disabled={form.saving}
                >
                  {form.saving ? 'Guardando…' : 'Guardar avance'}
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={form.saving}
                  onClick={() => void save('complete')}
                >
                  {form.saving ? 'Guardando…' : 'Guardar como completo'}
                </button>
              </div>
            )}
          </div>
        </form>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />
    </>
  );
}
