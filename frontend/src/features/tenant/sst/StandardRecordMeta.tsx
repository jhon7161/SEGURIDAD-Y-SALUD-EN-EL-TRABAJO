import { StandardResponsiblePicker, type ResponsibleOption } from './StandardResponsiblePicker';
import type { useStandardRecordForm } from './useStandardRecordForm';

type StandardForm = ReturnType<typeof useStandardRecordForm>;

interface StandardRecordMetaProps {
  form: StandardForm;
  canEdit: boolean;
  /** Algunos componentes calculan su propio resumen al guardar. */
  showSummary?: boolean;
  showDueDate?: boolean;
  /** Algunos componentes ya muestran el selector de responsable. */
  showResponsible?: boolean;
}

/**
 * Datos comunes del estándar: responsable, resumen para el paquete Ministerio
 * y fecha compromiso. Se editan sobre el mismo estado del formulario que usa
 * el componente, de modo que quedan guardados con el botón de guardado del
 * componente (matriz o panel propio).
 */
export function StandardRecordMeta({
  form,
  canEdit,
  showSummary = true,
  showDueDate = true,
  showResponsible = true,
}: StandardRecordMetaProps) {
  const responsible: ResponsibleOption | null = form.responsibleUserId
    ? {
        kind: 'user',
        id: form.responsibleUserId,
        name: String(
          form.payload.responsible_name ??
            form.defaultResponsible?.name ??
            'Usuario del sistema',
        ),
        detail: 'Usuario del sistema',
      }
    : form.responsibleEmployeeId
      ? {
          kind: 'employee',
          id: form.responsibleEmployeeId,
          name: String(
            form.payload.responsible_name ??
              form.defaultResponsible?.name ??
              'Colaborador',
          ),
          detail: 'Colaborador de la empresa',
        }
      : null;

  function selectResponsible(option: ResponsibleOption | null) {
    form.markResponsibleTouched();
    form.setResponsibleUserId(option?.kind === 'user' ? option.id : null);
    form.setResponsibleEmployeeId(
      option?.kind === 'employee' ? option.id : null,
    );
    form.setField('responsible_name', option?.name ?? null);
  }

  return (
    <div id="standard-meta-section" className="standard-meta standard-panel">
      <div className="standard-meta__head">
        <h4>Datos del estándar</h4>
        <span className="table-secondary">
          Se guardan con el estándar (botón Guardar o Ctrl + S).
        </span>
      </div>
      <div className="form-grid form-grid--three standard-meta__grid">
        {showResponsible && (
          <StandardResponsiblePicker
            selected={responsible}
            onSelect={selectResponsible}
            disabled={!canEdit}
            hint={
              form.responsibleIsDefault
                ? 'Asignado por defecto desde el responsable vigente del SG-SST (1.1.1).'
                : undefined
            }
          />
        )}
        {showDueDate && (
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
        )}
        {showSummary && (
          <label className="field standard-meta__summary">
            <span>Resumen para el paquete Ministerio</span>
            <textarea
              className="input"
              rows={2}
              maxLength={4000}
              disabled={!canEdit}
              value={form.summary}
              onChange={(event) => form.setSummary(event.target.value)}
              placeholder="En una frase: qué demuestra el estándar y dónde está la evidencia."
            />
          </label>
        )}
      </div>
    </div>
  );
}
