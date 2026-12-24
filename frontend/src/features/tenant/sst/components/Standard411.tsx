import { useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { TenantRisksPage } from '../../TenantRisksPage';
import { StandardRecordMeta } from '../StandardRecordMeta';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

function payloadText(
  payload: Record<string, unknown>,
  key: string,
): string {
  const value = payload[key];
  return value === null || value === undefined ? '' : String(value);
}

export function Standard411({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = canManage && workspace.can_edit;
  const payload = form.payload;
  const methodology = payloadText(payload, 'methodology');
  const scope = payloadText(payload, 'scope');
  const approvalDate = payloadText(payload, 'approval_date');
  const responsible = payloadText(payload, 'responsible');

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    if (complete) {
      const missing: string[] = [];
      if (!methodology.trim()) missing.push('metodología');
      if (!scope.trim()) missing.push('alcance');
      if (!approvalDate) missing.push('fecha de aprobación');
      if (!responsible.trim()) missing.push('responsable');
      if (missing.length > 0) {
        setError(
          `Completa los datos de la metodología: ${missing.join(', ')}.`,
        );
        return;
      }
    }
    const basePayload = { ...form.payload };
    delete basePayload.matrix_rows;
    delete basePayload.matrix_columns;
    try {
      await form.saveRecord({
        payload: {
          ...basePayload,
          methodology: methodology.trim() || null,
          scope: scope.trim() || null,
          approval_date: approvalDate || null,
          responsible: responsible.trim() || null,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Metodología y matriz GTC 45 guardadas como completas.'
          : 'Metodología guardada. La matriz GTC 45 se actualiza directamente arriba.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <StandardRecordMeta form={form} canEdit={canEdit} />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-411-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-411-title">
            Metodología de identificación de peligros y valoración de riesgos
          </h3>
          <p>
            Registra los datos de la metodología y trabaja directamente en la
            matriz GTC 45. Es una sola matriz: los peligros y controles que
            crees o edites aquí se guardan en la matriz operativa de riesgos y
            alimentan los demás estándares.
          </p>
        </div>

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
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage para editar la metodología y la
            matriz GTC 45.
          </Alert>
        )}

        <div className="form-grid form-grid--two">
          <label className="field field--wide">
            <span>Metodología *</span>
            <textarea
              className="input"
              rows={2}
              disabled={!canEdit}
              value={methodology}
              placeholder="Ej.: Metodología GTC 45 adoptada para identificar peligros y valorar riesgos por proceso, área, cargo y tarea."
              onChange={(event) =>
                form.setField('methodology', event.target.value)
              }
            />
          </label>
          <label className="field field--wide">
            <span>Alcance *</span>
            <textarea
              className="input"
              rows={2}
              disabled={!canEdit}
              value={scope}
              placeholder="Ej.: Aplica a todas las sedes, procesos, cargos, turnos y trabajadores, incluidos contratistas y en misión."
              onChange={(event) => form.setField('scope', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de aprobación *</span>
            <input
              className="input"
              type="date"
              disabled={!canEdit}
              value={approvalDate}
              onChange={(event) =>
                form.setField('approval_date', event.target.value)
              }
            />
          </label>
          <label className="field">
            <span>Responsable *</span>
            <input
              className="input"
              disabled={!canEdit}
              value={responsible}
              placeholder="Responsable del SG-SST"
              onChange={(event) =>
                form.setField('responsible', event.target.value)
              }
            />
          </label>
        </div>

        <div className="standard-form-footer">
          <span className="table-secondary">
            Matriz GTC 45 integrada en este estándar · sin copias ni matrices
            paralelas.
          </span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={form.saving}
                data-standard-save="primary"
                onClick={() => void save(false)}
              >
                Guardar avance
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={form.saving}
                data-standard-save="complete"
                onClick={() => void save(true)}
              >
                Guardar como completo
              </button>
            </div>
          )}
        </div>
      </section>

      <TenantRisksPage embedded />
    </>
  );
}
