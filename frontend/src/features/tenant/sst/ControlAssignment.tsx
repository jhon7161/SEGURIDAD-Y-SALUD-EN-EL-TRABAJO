import { useState } from 'react';
import {
  useUpdateRiskControlMutation,
  type SstRiskControl,
} from '../../api/tenantApi';
import { queryErrorMessage } from '../../../lib/api';
export function ControlAssignment({
  control,
}: {
  control: Pick<SstRiskControl, 'id' | 'responsible' | 'due_date'>;
}) {
  const [save, q] = useUpdateRiskControlMutation();
  const [draft, set] = useState<{
    responsible: string;
    due_date: string;
  } | null>(null);
  const [message, notify] = useState('');
  if (!draft)
    return (
      <>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => {
            notify('');
            set({
              responsible: control.responsible ?? '',
              due_date: control.due_date ?? '',
            });
          }}
        >
          Editar asignación
        </button>
        {message && <small role="status">{message}</small>}
      </>
    );
  const body = {
    responsible: draft.responsible.trim(),
    due_date: draft.due_date,
  };
  return (
    <fieldset
      disabled={q.isLoading}
      style={{ minWidth: 205, border: 0, padding: 4, whiteSpace: 'normal' }}
    >
      <label className="field">
        Responsable del control
        <input
          className="input"
          maxLength={160}
          value={draft.responsible}
          onChange={(e) => set({ ...draft, responsible: e.target.value })}
        />
      </label>
      <label className="field">
        Fecha de vencimiento
        <input
          className="input"
          type="date"
          value={draft.due_date}
          onChange={(e) => set({ ...draft, due_date: e.target.value })}
        />
      </label>
      <button
        type="button"
        className="button button--primary button--small"
        disabled={
          !body.responsible ||
          !body.due_date ||
          (body.responsible === control.responsible &&
            body.due_date === control.due_date)
        }
        onClick={async () => {
          try {
            await save({ id: control.id, body }).unwrap();
            set(null);
            notify('Asignación guardada.');
          } catch (err) {
            notify(queryErrorMessage(err, 'No se pudo guardar la asignación.'));
          }
        }}
      >
        {q.isLoading ? 'Guardando…' : 'Guardar asignación'}
      </button>
      <button
        type="button"
        className="button button--ghost button--small"
        onClick={() => {
          set(null);
          notify('');
        }}
      >
        Cancelar
      </button>
      {message && <p role="alert">{message}</p>}
    </fieldset>
  );
}
