import { useEffect, useState } from 'react';
import {
  useSaveSstStandardRecordMutation,
  type SstStandardWorkspaceResponse,
  type SstStandardWorkspaceStatus,
} from '../../api/tenantApi';

type RecordStatus = 'draft' | 'in_progress' | 'complete' | 'verified';

export interface StandardFormSaveOptions {
  payload?: Record<string, unknown>;
  status?: RecordStatus;
  summary?: string | null;
  due_date?: string | null;
  responsible_user_id?: string | null;
  responsible_employee_id?: string | null;
}

export function useStandardRecordForm(
  workspace: SstStandardWorkspaceResponse,
  onChanged: () => void,
) {
  const [payload, setPayload] = useState<Record<string, unknown>>(
    workspace.record?.payload ?? {},
  );
  const [status, setStatus] = useState<RecordStatus>(
    workspace.record?.status ?? 'draft',
  );
  const [summary, setSummary] = useState(workspace.record?.summary ?? '');
  const [dueDate, setDueDate] = useState(workspace.record?.due_date ?? '');
  const [responsibleUserId, setResponsibleUserId] = useState<string | null>(
    workspace.record?.responsible_user_id ?? null,
  );
  const [responsibleEmployeeId, setResponsibleEmployeeId] = useState<
    string | null
  >(workspace.record?.responsible_employee_id ?? null);
  const [save, saveState] = useSaveSstStandardRecordMutation();
  const [error, setError] = useState<string | null>(null);

  const record = workspace.record;
  // El registro recargado es la fuente de verdad del formulario. El efecto
  // sincroniza los campos editables cuando el API devuelve una versión nueva.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    setPayload(record?.payload ?? {});
    setStatus(record?.status ?? 'draft');
    setSummary(record?.summary ?? '');
    setDueDate(record?.due_date ?? '');
    setResponsibleUserId(record?.responsible_user_id ?? null);
    setResponsibleEmployeeId(record?.responsible_employee_id ?? null);
    setError(null);
  }, [
    record?.id,
    record?.updated_at,
    record?.status,
    record?.summary,
    record?.due_date,
    record?.payload,
    record?.responsible_user_id,
    record?.responsible_employee_id,
    workspace.standard.code,
  ]);

  function setField(key: string, value: unknown) {
    setPayload((current) => ({ ...current, [key]: value }));
  }

  async function saveRecord(options: StandardFormSaveOptions = {}) {
    setError(null);
    try {
      const result = await save({
        code: workspace.standard.code,
        year: workspace.year,
        body: {
          payload: options.payload ?? payload,
          status: options.status ?? status,
          summary: options.summary ?? (summary.trim() || null),
          due_date: options.due_date ?? (dueDate || null),
          responsible_user_id:
            options.responsible_user_id ?? responsibleUserId,
          responsible_employee_id:
            options.responsible_employee_id ?? responsibleEmployeeId,
        },
      }).unwrap();
      onChanged();
      return result;
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'data' in err
          ? String(
              (err as { data?: { error?: { message?: string } } }).data?.error
                ?.message ?? 'No se pudo guardar el estándar.',
            )
          : 'No se pudo guardar el estándar.';
      setError(message);
      throw err;
    }
  }

  return {
    payload,
    setPayload,
    setField,
    status,
    setStatus,
    summary,
    setSummary,
    dueDate,
    setDueDate,
    responsibleUserId,
    setResponsibleUserId,
    responsibleEmployeeId,
    setResponsibleEmployeeId,
    saveRecord,
    saving: saveState.isLoading,
    error,
    setError,
  };
}

export function statusLabel(status: SstStandardWorkspaceStatus): string {
  switch (status) {
    case 'compliant':
      return 'Cumple';
    case 'partial':
      return 'Parcial';
    case 'non_compliant':
      return 'No cumple';
    case 'not_applicable':
      return 'No aplica';
    default:
      return 'Pendiente';
  }
}

export function workspaceStatusClass(
  status: SstStandardWorkspaceStatus,
): string {
  switch (status) {
    case 'compliant':
      return 'badge badge--self-compliant';
    case 'partial':
      return 'badge badge--self-partial';
    case 'non_compliant':
      return 'badge badge--self-non-compliant';
    case 'not_applicable':
      return 'badge badge--self-na';
    default:
      return 'badge badge--self-pending';
  }
}
