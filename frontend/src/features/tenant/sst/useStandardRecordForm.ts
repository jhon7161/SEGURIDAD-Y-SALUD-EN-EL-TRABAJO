import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  useGetSstResponsibilitiesQuery,
  useSaveSstStandardRecordMutation,
  type SstStandardWorkspaceResponse,
  type SstStandardWorkspaceStatus,
  type SstResourceApprovalInput,
} from '../../api/tenantApi';
import { useReportStandardDirty } from './StandardDirtyContext';

type RecordStatus = 'draft' | 'in_progress' | 'complete' | 'verified';

interface DefaultResponsible {
  userId: string | null;
  employeeId: string | null;
  name: string;
}

export interface StandardFormSaveOptions {
  resource_approval?: SstResourceApprovalInput;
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
  const [responsibleTouched, setResponsibleTouched] = useState(false);
  const { data: responsibilitiesData } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });
  const defaultResponsible = useMemo<DefaultResponsible | null>(() => {
    const active = responsibilitiesData?.items.find(
      (item) => item.status === 'active',
    );
    if (!active || (!active.user_id && !active.employee_id)) return null;
    return {
      userId: active.user_id,
      employeeId: active.employee_id,
      name:
        active.full_name ??
        active.employee_name ??
        active.user_name ??
        'Responsable SST',
    };
  }, [responsibilitiesData?.items]);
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
    setResponsibleTouched(false);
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

  // Si el estándar aún no tiene responsable propio, se usa el responsable
  // vigente del SG-SST (1.1.1). No se aplica si el usuario ya eligió o limpió
  // manualmente el campo.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    if (responsibleTouched) return;
    if (record?.responsible_user_id || record?.responsible_employee_id) return;
    if (!defaultResponsible) return;
    setResponsibleUserId(defaultResponsible.userId);
    setResponsibleEmployeeId(defaultResponsible.employeeId);
  }, [
    defaultResponsible,
    record?.responsible_employee_id,
    record?.responsible_user_id,
    responsibleTouched,
  ]);

  const isDirty = useMemo(() => {
    const saved = workspace.record;
    const baselineResponsibleUserId =
      saved?.responsible_user_id ?? defaultResponsible?.userId ?? null;
    const baselineResponsibleEmployeeId =
      saved?.responsible_employee_id ?? defaultResponsible?.employeeId ?? null;
    return (
      JSON.stringify(payload) !== JSON.stringify(saved?.payload ?? {}) ||
      summary.trim() !== (saved?.summary ?? '').trim() ||
      (dueDate || '') !== (saved?.due_date ?? '') ||
      (responsibleUserId ?? null) !== baselineResponsibleUserId ||
      (responsibleEmployeeId ?? null) !== baselineResponsibleEmployeeId
    );
  }, [
    defaultResponsible,
    dueDate,
    payload,
    responsibleEmployeeId,
    responsibleUserId,
    summary,
    workspace.record,
  ]);
  useReportStandardDirty(`form:${workspace.standard.code}`, isDirty);

  const responsibleIsDefault = useMemo(() => {
    if (!defaultResponsible || responsibleTouched) return false;
    if (
      workspace.record?.responsible_user_id ||
      workspace.record?.responsible_employee_id
    ) {
      return false;
    }
    return (
      (defaultResponsible.userId !== null &&
        responsibleUserId === defaultResponsible.userId) ||
      (defaultResponsible.employeeId !== null &&
        responsibleEmployeeId === defaultResponsible.employeeId)
    );
  }, [
    defaultResponsible,
    responsibleEmployeeId,
    responsibleTouched,
    responsibleUserId,
    workspace.record?.responsible_employee_id,
    workspace.record?.responsible_user_id,
  ]);

  const markResponsibleTouched = useCallback(() => {
    setResponsibleTouched(true);
  }, []);

  function setField(key: string, value: unknown) {
    setPayload((current) => ({ ...current, [key]: value }));
  }

  async function saveRecord(options: StandardFormSaveOptions = {}) {
    setError(null);
    try {
      const payloadToSave = { ...(options.payload ?? payload) };
      const recordHasResponsible = Boolean(
        workspace.record?.responsible_user_id ||
          workspace.record?.responsible_employee_id,
      );
      const baselineResponsibleUserId = recordHasResponsible
        ? (workspace.record?.responsible_user_id ?? null)
        : (defaultResponsible?.userId ?? null);
      const baselineResponsibleEmployeeId = recordHasResponsible
        ? (workspace.record?.responsible_employee_id ?? null)
        : (defaultResponsible?.employeeId ?? null);
      let effectiveResponsibleUserId: string | null;
      let effectiveResponsibleEmployeeId: string | null;
      if (
        options.responsible_user_id !== undefined ||
        options.responsible_employee_id !== undefined
      ) {
        const onlyUser = options.responsible_user_id !== undefined &&
          options.responsible_employee_id === undefined;
        const onlyEmployee = options.responsible_employee_id !== undefined &&
          options.responsible_user_id === undefined;
        effectiveResponsibleUserId =
          options.responsible_user_id !== undefined
            ? options.responsible_user_id
            : onlyEmployee && responsibleEmployeeId === options.responsible_employee_id
              ? responsibleUserId
              : null;
        effectiveResponsibleEmployeeId =
          options.responsible_employee_id !== undefined
            ? options.responsible_employee_id
            : onlyUser && responsibleUserId === options.responsible_user_id
              ? responsibleEmployeeId
              : null;
      } else if (responsibleTouched) {
        effectiveResponsibleUserId = responsibleUserId;
        effectiveResponsibleEmployeeId = responsibleEmployeeId;
      } else {
        effectiveResponsibleUserId = baselineResponsibleUserId;
        effectiveResponsibleEmployeeId = baselineResponsibleEmployeeId;
      }
      if (
        !payloadToSave.responsible_name &&
        defaultResponsible &&
        effectiveResponsibleUserId === defaultResponsible.userId &&
        effectiveResponsibleEmployeeId === defaultResponsible.employeeId
      ) {
        payloadToSave.responsible_name = defaultResponsible.name;
      }
      const result = await save({
        code: workspace.standard.code,
        year: workspace.year,
        body: {
          resource_approval: options.resource_approval,
          payload: payloadToSave,
          status: options.status ?? status,
          summary: options.summary ?? (summary.trim() || null),
          due_date: options.due_date ?? (dueDate || null),
          responsible_user_id: effectiveResponsibleUserId,
          responsible_employee_id: effectiveResponsibleEmployeeId,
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
    dirty: isDirty,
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
    defaultResponsible,
    responsibleIsDefault,
    markResponsibleTouched,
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
