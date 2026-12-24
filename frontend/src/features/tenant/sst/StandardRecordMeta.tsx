import type { useStandardRecordForm } from './useStandardRecordForm';

type StandardForm = ReturnType<typeof useStandardRecordForm>;

interface StandardRecordMetaProps {
  form: StandardForm;
  canEdit: boolean;
  /** Algunos componentes calculan su propio resumen al guardar. */
  showSummary?: boolean;
  showDueDate?: boolean;
}

/**
 * Datos comunes del estándar: resumen para el paquete Ministerio y fecha
 * compromiso. El responsable no se pregunta aquí: es el encargado del SG-SST
 * asignado en 1.1.1. Se editan sobre el mismo estado del formulario que usa el
 * componente, de modo que quedan guardados con el botón de guardado del
 * componente (matriz o panel propio).
 */
export function StandardRecordMeta({
  form,
  canEdit,
  showSummary = true,
  showDueDate = true,
}: StandardRecordMetaProps) {
  return (
    <div id="standard-meta-section" className="standard-meta standard-panel">
      <div className="standard-meta__head">
        <h4>Datos del estándar</h4>
        <span className="table-secondary">
          Se guardan con el estándar (botón Guardar o Ctrl + S).
        </span>
      </div>
      <div className="form-grid form-grid--two standard-meta__grid">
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
