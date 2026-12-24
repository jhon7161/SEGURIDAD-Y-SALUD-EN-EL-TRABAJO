import { confirmAction } from '../../../../lib/confirm';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstResponsibilityMutation,
  useDeleteSstResponsibilityMutation,
  useGetCommitteesQuery,
  useGetSstResponsibilitiesQuery,
  useReplaceSstCommitteeResponsibilitiesMutation,
  type SstResponsibility,
  type SstResponsibilityAudience,
} from '../../../api/tenantApi';
import { StandardResponsiblePicker, type ResponsibleOption } from '../StandardResponsiblePicker';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { StandardEvidencePanel } from '../StandardEvidencePanel';
import type { StandardComponentProps } from '../standardComponentTypes';
import { STANDARD_DEFINITIONS } from '../standardDefinitions.generated';
import {
  SST_ECOSYSTEM_RACI_ROLES,
  SST_ECOSYSTEM_RACI_ROWS,
} from '../ecosystemCatalog.generated';
import { formatDate } from '../standardUi';
import {
  RESPONSIBILITY_AUDIENCE_LABELS,
  RESPONSIBILITY_AUDIENCE_ORDER,
} from '../responsibilityAudiences';
import { useStandardRecordForm } from '../useStandardRecordForm';

interface ResponsibilityDraft {
  audience: SstResponsibilityAudience;
  standard_code: string;
  responsibility: string;
  signed_date: string;
  person: ResponsibleOption | null;
}

function emptyDraft(): ResponsibilityDraft {
  return {
    audience: 'manager',
    standard_code: '',
    responsibility: '',
    signed_date: '',
    person: null,
  };
}

function responsibilityOwner(responsibility: SstResponsibility): string {
  if (responsibility.employee_name) {
    return responsibility.document_number
      ? `${responsibility.employee_name} · ${responsibility.document_number}`
      : responsibility.employee_name;
  }
  if (responsibility.user_name) {
    return responsibility.user_email
      ? `${responsibility.user_name} · ${responsibility.user_email}`
      : responsibility.user_name;
  }
  if (responsibility.position_name) return responsibility.position_name;
  return 'Sin persona específica';
}

const COPASST_PRESIDENT_RESPONSIBILITY =
  'Presidente del COPASST: presidir y orientar las reuniones; acordar el lugar de reunión; convocar por escrito a los miembros al menos una vez al mes; preparar los temas; tramitar ante la administración las recomendaciones aprobadas; coordinar el comité e informar a los trabajadores (Resolución 2013 de 1986, art. 12).';
const COPASST_SECRETARY_RESPONSIBILITY =
  'Secretario del COPASST: verificar la asistencia; tomar nota de los temas, elaborar el acta y someterla a discusión y aprobación; llevar el archivo de actividades y suministrar la información al empleador y a los trabajadores (Resolución 2013 de 1986, art. 13).';
const COPASST_PRINCIPAL_RESPONSIBILITY =
  'Miembros principales del COPASST: ejercer las funciones del artículo 11 de la Resolución 2013 de 1986 (proponer medidas, participar en capacitación, vigilar las actividades de SST, colaborar en la investigación de AT/EL, inspeccionar los lugares de trabajo, analizar sugerencias y mantener el archivo de actas).';
const COPASST_ALTERNATE_RESPONSIBILITY =
  'Miembros suplentes del COPASST: asistir a las reuniones cuando falte el principal y apoyar las funciones del comité; el presidente convoca a los suplentes por ausencia del principal (Resolución 2013 de 1986, arts. 2 y 11).';
const CONVIVENCIA_PRESIDENT_RESPONSIBILITY =
  'Presidente del Comité de Convivencia: convocar a las sesiones ordinarias y extraordinarias; presidir y orientar las reuniones; tramitar ante la administración las recomendaciones aprobadas y hacer seguimiento mensual; gestionar los recursos y garantizar la confidencialidad (Resolución 3461 de 2025, art. 7).';
const CONVIVENCIA_SECRETARY_RESPONSIBILITY =
  'Secretario del Comité de Convivencia: recibir y dar trámite a las quejas; enviar las convocatorias; citar a las partes; llevar el archivo y las actas; enviar las comunicaciones y los informes trimestrales (Resolución 3461 de 2025, art. 8).';
const CONVIVENCIA_PRINCIPAL_RESPONSIBILITY =
  'Miembros principales del Comité de Convivencia: recibir y tramitar quejas, examinar los casos, escuchar a las partes, participar en las reuniones, hacer seguimiento a los compromisos, remitir los casos cuando no haya acuerdo y presentar recomendaciones e informes (Resolución 3461 de 2025, art. 6).';
const CONVIVENCIA_ALTERNATE_RESPONSIBILITY =
  'Miembros suplentes del Comité de Convivencia: asumir las funciones del principal cuando se retire o falte y apoyar la recepción y trámite de casos (Resolución 3461 de 2025, art. 5).';

function isLegacyCommitteeResponsibility(
  responsibility: SstResponsibility,
): boolean {
  return (
    (responsibility.audience === 'copasst' &&
      responsibility.responsibility.startsWith('Integrante del COPASST (')) ||
    (responsibility.audience === 'convivencia' &&
      (responsibility.responsibility.startsWith(
        'Integrante del Comité de Convivencia (',
      ) ||
        responsibility.responsibility.includes('Resolución 652 de 2012') ||
        responsibility.responsibility.includes('Resolución 1356 de 2012')))
  );
}

interface ResponsibilityGroup {
  key: string;
  audience: SstResponsibilityAudience;
  responsibility: string;
  standardCode: string | null;
  signedDate: string | null;
  items: SstResponsibility[];
}

function groupRoleOrder(group: ResponsibilityGroup): number {
  if (group.responsibility.startsWith('Presidente del')) return 0;
  if (group.responsibility.startsWith('Secretario del')) return 1;
  if (group.responsibility.startsWith('Miembros principales')) return 2;
  if (group.responsibility.startsWith('Miembros suplentes')) return 3;
  return 4;
}

function groupResponsibilities(
  items: SstResponsibility[],
): ResponsibilityGroup[] {
  const groups = new Map<string, ResponsibilityGroup>();
  for (const item of items) {
    const responsibility = item.responsibility.trim();
    const key = `${item.audience}|${item.standard_code ?? ''}|${responsibility}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    groups.set(key, {
      key,
      audience: item.audience,
      responsibility,
      standardCode: item.standard_code,
      signedDate: item.signed_date,
      items: [item],
    });
  }
  return [...groups.values()].sort(
    (left, right) =>
      groupRoleOrder(left) - groupRoleOrder(right) ||
      left.responsibility.localeCompare(right.responsibility, 'es'),
  );
}

function groupOwnerLabels(group: ResponsibilityGroup): string[] {
  return Array.from(
    new Set(group.items.map((item) => responsibilityOwner(item))),
  );
}

const RACI_VALUES = ['R', 'A', 'C', 'I', '-'] as const;
type RaciValue = (typeof RACI_VALUES)[number];
type RaciRowMap = Record<string, Record<string, string>>;

function normalizeRaciValue(value: unknown): RaciValue {
  return typeof value === 'string' &&
    (RACI_VALUES as readonly string[]).includes(value)
    ? (value as RaciValue)
    : '-';
}

function raciRowMap(value: unknown): RaciRowMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: RaciRowMap = {};
  for (const [process, assignments] of Object.entries(
    value as Record<string, unknown>,
  )) {
    if (
      !assignments ||
      typeof assignments !== 'object' ||
      Array.isArray(assignments)
    ) {
      continue;
    }
    const row: Record<string, string> = {};
    for (const [roleKey, cell] of Object.entries(
      assignments as Record<string, unknown>,
    )) {
      if (typeof cell === 'string') row[roleKey] = normalizeRaciValue(cell);
    }
    result[process] = row;
  }
  return result;
}

function raciCustomProcesses(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  );
}

export function Standard112Responsibilities({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const {
    data,
    refetch,
    isLoading: responsibilitiesLoading,
  } = useGetSstResponsibilitiesQuery();
  const { data: committeesData, isLoading: committeesLoading } =
    useGetCommitteesQuery({ year: workspace.year });
  const [createResponsibility, createState] =
    useCreateSstResponsibilityMutation();
  const [deleteResponsibility, deleteState] =
    useDeleteSstResponsibilityMutation();
  const [replaceCommittees, replaceState] =
    useReplaceSstCommitteeResponsibilitiesMutation();
  const [draft, setDraft] = useState<ResponsibilityDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [customProcess, setCustomProcess] = useState('');
  const [runnerRole, setRunnerRole] = useState('responsable_sst');
  const [approverRole, setApproverRole] = useState('alta_direccion');
  const autoSyncSignatureRef = useRef<string | null>(null);
  const [suppressedAutoSync, setSuppressedAutoSync] = useState<Set<string>>(
    () => new Set(),
  );

  const canEdit = canManage && workspace.can_edit;
  const canEditEvidence = canManage && workspace.can_edit;
  const baseRaciProcesses = useMemo(
    () => new Set(SST_ECOSYSTEM_RACI_ROWS.map((row) => row.process)),
    [],
  );
  const storedRaci = useMemo(
    () => raciRowMap(form.payload.raci),
    [form.payload.raci],
  );
  const customRaciProcesses = useMemo(
    () =>
      Array.from(
        new Set(
          raciCustomProcesses(form.payload.raci_custom).filter(
            (process) => !baseRaciProcesses.has(process),
          ),
        ),
      ),
    [baseRaciProcesses, form.payload.raci_custom],
  );
  const raciRows = useMemo(
    () => [
      ...SST_ECOSYSTEM_RACI_ROWS.map((row) => {
        const overrides = storedRaci[row.process] ?? {};
        const assignments: Record<string, RaciValue> = {};
        for (const role of SST_ECOSYSTEM_RACI_ROLES) {
          assignments[role.key] = normalizeRaciValue(
            overrides[role.key] ?? row.assignments[role.key],
          );
        }
        return { process: row.process, assignments, isBase: true };
      }),
      ...customRaciProcesses.map((process) => {
        const overrides = storedRaci[process] ?? {};
        const assignments: Record<string, RaciValue> = {};
        for (const role of SST_ECOSYSTEM_RACI_ROLES) {
          assignments[role.key] = normalizeRaciValue(overrides[role.key]);
        }
        return { process, assignments, isBase: false };
      }),
    ],
    [customRaciProcesses, storedRaci],
  );
  const raciUsedRoleLabels = useMemo(() => {
    const used = new Set<string>();
    for (const row of raciRows) {
      for (const role of SST_ECOSYSTEM_RACI_ROLES) {
        if (row.assignments[role.key] !== '-') used.add(role.label);
      }
    }
    return Array.from(used);
  }, [raciRows]);
  const raciAssignedProcesses = raciRows.filter((row) =>
    SST_ECOSYSTEM_RACI_ROLES.some(
      (role) => row.assignments[role.key] !== '-',
    ),
  ).length;
  const dataLoading = responsibilitiesLoading || committeesLoading;
  const responsibilities = data?.items ?? [];
  const active = responsibilities.filter((item) => item.status === 'active');
  const history = responsibilities.filter((item) => item.status !== 'active');
  const groupedActive = useMemo(
    () => groupResponsibilities(active),
    [active],
  );
  const groupedHistory = useMemo(
    () => groupResponsibilities(history),
    [history],
  );
  const standards = useMemo(
    () =>
      [...STANDARD_DEFINITIONS].sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true }),
      ),
    [],
  );
  const suggested = useMemo(() => {
    const items: Array<{
      key: string;
      audience: SstResponsibilityAudience;
      employee_id: string | null;
      user_id: string | null;
      responsibility: string;
      signed_date: string | null;
    }> = [];
    const seen = new Set<string>();
    const add = (
      audience: SstResponsibilityAudience,
      employeeId: string | null,
      userId: string | null,
      responsibility: string,
      signedDate: string | null,
    ) => {
      const key = `${audience}:${employeeId ?? userId ?? ''}`;
      if (!employeeId && !userId) return;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        key,
        audience,
        employee_id: employeeId,
        user_id: userId,
        responsibility,
        signed_date: signedDate,
      });
    };

    const sstResponsible = active.find(
      (item) =>
        item.audience === 'sst_responsible' &&
        (item.employee_id || item.user_id),
    );
    if (sstResponsible) {
      add(
        'sst_responsible',
        sstResponsible.employee_id,
        sstResponsible.user_id,
        'Mantener vigente la licencia SST y el curso de 50 horas; implementar, mantener y mejorar el SG-SST.',
        sstResponsible.signed_date,
      );
    }

    const copasst = committeesData?.items.find(
      (committee) => committee.type === 'copasst',
    );
    if (copasst) {
      const manager =
        copasst.members.find(
          (member) =>
            member.party === 'employer' &&
            member.seat === 'principal' &&
            member.role !== 'president',
        ) ??
        copasst.members.find(
          (member) => member.party === 'employer' && member.seat === 'principal',
        ) ??
        copasst.members.find((member) => member.party === 'employer');
      if (manager) {
        add(
          'manager',
          manager.employee_id,
          null,
          'Aprobar los recursos del SG-SST, revisar el desempeño y responder por la rendición de cuentas ante la alta dirección.',
          null,
        );
      }

      const president = copasst.members.find(
        (member) => member.role === 'president',
      );
      const secretary = copasst.members.find(
        (member) => member.role === 'secretary',
      );
      const principals = copasst.members.filter(
        (member) =>
          member.role !== 'president' &&
          member.role !== 'secretary' &&
          member.seat !== 'alternate',
      );
      const alternates = copasst.members.filter(
        (member) =>
          member.role !== 'president' &&
          member.role !== 'secretary' &&
          member.seat === 'alternate',
      );

      if (president) {
        add(
          'copasst',
          president.employee_id,
          null,
          COPASST_PRESIDENT_RESPONSIBILITY,
          null,
        );
      }
      if (secretary) {
        add(
          'copasst',
          secretary.employee_id,
          null,
          COPASST_SECRETARY_RESPONSIBILITY,
          null,
        );
      }
      for (const member of principals) {
        add(
          'copasst',
          member.employee_id,
          null,
          COPASST_PRINCIPAL_RESPONSIBILITY,
          null,
        );
      }
      for (const member of alternates) {
        add(
          'copasst',
          member.employee_id,
          null,
          COPASST_ALTERNATE_RESPONSIBILITY,
          null,
        );
      }
    }

    const convivencia = committeesData?.items.find(
      (committee) => committee.type === 'convivencia',
    );
    if (convivencia) {
      const president = convivencia.members.find(
        (member) => member.role === 'president',
      );
      const secretary = convivencia.members.find(
        (member) => member.role === 'secretary',
      );
      const principals = convivencia.members.filter(
        (member) =>
          member.role !== 'president' &&
          member.role !== 'secretary' &&
          member.seat !== 'alternate',
      );
      const alternates = convivencia.members.filter(
        (member) =>
          member.role !== 'president' &&
          member.role !== 'secretary' &&
          member.seat === 'alternate',
      );

      if (president) {
        add(
          'convivencia',
          president.employee_id,
          null,
          CONVIVENCIA_PRESIDENT_RESPONSIBILITY,
          null,
        );
      }
      if (secretary) {
        add(
          'convivencia',
          secretary.employee_id,
          null,
          CONVIVENCIA_SECRETARY_RESPONSIBILITY,
          null,
        );
      }
      for (const member of principals) {
        add(
          'convivencia',
          member.employee_id,
          null,
          CONVIVENCIA_PRINCIPAL_RESPONSIBILITY,
          null,
        );
      }
      for (const member of alternates) {
        add(
          'convivencia',
          member.employee_id,
          null,
          CONVIVENCIA_ALTERNATE_RESPONSIBILITY,
          null,
        );
      }
    }

    return items;
  }, [active, committeesData?.items]);

  const syncPlan = useMemo(() => {
    const committeeAudiences = new Set([
      'manager',
      'copasst',
      'convivencia',
    ]);
    const legacyActive = active.filter(isLegacyCommitteeResponsibility);
    const remainingActive = active.filter(
      (item) => !isLegacyCommitteeResponsibility(item),
    );
    const duplicateIds: string[] = [];
    const seenAssignments = new Set<string>();
    for (const item of remainingActive) {
      if (!committeeAudiences.has(item.audience)) continue;
      const key = `${item.audience}|${item.employee_id ?? item.user_id ?? ''}|${item.responsibility.trim()}`;
      if (seenAssignments.has(key)) duplicateIds.push(item.id);
      else seenAssignments.add(key);
    }
    const existing = new Set(
      remainingActive
        .filter((item) => !duplicateIds.includes(item.id))
        .map(
          (item) =>
            `${item.audience}:${item.employee_id ?? item.user_id ?? ''}`,
        ),
    );
    const pending = suggested.filter(
      (item) =>
        !existing.has(item.key) &&
        committeeAudiences.has(item.audience) &&
        !suppressedAutoSync.has(item.key),
    );
    const deleteIds = [
      ...legacyActive.map((item) => item.id),
      ...duplicateIds,
    ];
    return {
      deleteIds,
      pending,
      hasChanges: deleteIds.length > 0 || pending.length > 0,
      signature: `${deleteIds.slice().sort().join(',')}|${pending
        .map((item) => item.key)
        .sort()
        .join(',')}`,
    };
  }, [active, suggested, suppressedAutoSync]);

  useEffect(() => {
    if (!canEdit || dataLoading || replaceState.isLoading) return;
    if (!syncPlan.hasChanges) {
      autoSyncSignatureRef.current = null;
      return;
    }
    if (autoSyncSignatureRef.current === syncPlan.signature) return;
    autoSyncSignatureRef.current = syncPlan.signature;
    void (async () => {
      try {
        await replaceCommittees({
          delete_ids: syncPlan.deleteIds,
          responsibilities: syncPlan.pending.map((item) => ({
            standard_code: null,
            audience: item.audience as 'manager' | 'copasst' | 'convivencia',
            user_id: item.user_id,
            employee_id: item.employee_id,
            responsibility: item.responsibility,
            signed_date: item.signed_date,
          })),
        }).unwrap();
        await refetch();
      } catch (err) {
        setError(
          queryErrorMessage(err, 'No se pudieron actualizar los responsables.'),
        );
      }
    })();
  }, [
    canEdit,
    dataLoading,
    refetch,
    replaceCommittees,
    replaceState.isLoading,
    syncPlan,
  ]);

  const actorLevels = Array.from(
    new Set(active.map((item) => RESPONSIBILITY_AUDIENCE_LABELS[item.audience])),
  );
  const levelsSummary = Array.from(
    new Set([...actorLevels, ...raciUsedRoleLabels]),
  ).join(', ');
  const raciSummary = raciRows
    .map((row) => {
      const parts = SST_ECOSYSTEM_RACI_ROLES.map((role) => {
        const value = row.assignments[role.key];
        return value === '-' ? null : `${role.label}: ${value}`;
      }).filter((part): part is string => Boolean(part));
      return parts.length > 0 ? `${row.process} (${parts.join(', ')})` : null;
    })
    .filter((line): line is string => Boolean(line))
    .join('\n');
  const actorSummary = groupedActive
    .map((group) => {
      const owners = groupOwnerLabels(group).filter(
        (owner) => owner !== 'Sin persona específica',
      );
      return `${RESPONSIBILITY_AUDIENCE_LABELS[group.audience]}: ${group.responsibility}${owners.length > 0 ? ` — ${owners.join(', ')}` : ''}`;
    })
    .join('\n');
  const responsibilitiesSummary = [actorSummary, raciSummary]
    .filter(Boolean)
    .join('\n');
  const approvalDate = String(form.payload.approval_date ?? '');
  const communicationDate = String(form.payload.communication_date ?? '');

  function updateDraft(patch: Partial<ResponsibilityDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function updateRaciCell(process: string, roleKey: string, value: string) {
    if (!canEdit) return;
    const nextRow = {
      ...(storedRaci[process] ?? {}),
      [roleKey]: normalizeRaciValue(value),
    };
    form.setField('raci', { ...storedRaci, [process]: nextRow });
  }

  function addCustomProcess() {
    setError(null);
    setNotice(null);
    if (!canEdit) return;
    const name = customProcess.trim();
    if (name.length < 4) {
      setError(
        'Escribe el proceso o la responsabilidad específica (mínimo 4 caracteres).',
      );
      return;
    }
    if (
      raciRows.some(
        (row) => row.process.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'),
      )
    ) {
      setError('Ese proceso ya está en la matriz.');
      return;
    }
    if (runnerRole === approverRole) {
      setError(
        'Elige roles distintos para quien ejecuta (R) y quien responde y aprueba (A).',
      );
      return;
    }
    const assignments: Record<string, RaciValue> = {};
    for (const role of SST_ECOSYSTEM_RACI_ROLES) assignments[role.key] = '-';
    assignments[runnerRole] = 'R';
    assignments[approverRole] = 'A';
    form.setField('raci', { ...storedRaci, [name]: assignments });
    form.setField('raci_custom', [...customRaciProcesses, name]);
    setCustomProcess('');
    setAssignOpen(false);
    setNotice(
      'Proceso agregado a la matriz. Ajusta las asignaciones y guarda el estándar.',
    );
  }

  function removeCustomProcess(process: string) {
    if (!canEdit) return;
    setError(null);
    setNotice(null);
    const nextRaci = { ...storedRaci };
    delete nextRaci[process];
    form.setField('raci', nextRaci);
    form.setField(
      'raci_custom',
      customRaciProcesses.filter((item) => item !== process),
    );
    setNotice('Proceso retirado de la matriz. Guarda para conservar el cambio.');
  }

  async function addResponsibility() {
    setError(null);
    setNotice(null);
    if (draft.responsibility.trim().length < 5) {
      setError('Describe la responsabilidad con al menos 5 caracteres.');
      return;
    }
    if (draft.audience === 'standard' && !draft.standard_code) {
      setError('Selecciona el estándar al que aplica la responsabilidad.');
      return;
    }
    try {
      await createResponsibility({
        audience: draft.audience,
        standard_code:
          draft.audience === 'standard' ? draft.standard_code : null,
        user_id: draft.person?.kind === 'user' ? draft.person.id : null,
        employee_id:
          draft.person?.kind === 'employee' ? draft.person.id : null,
        responsibility: draft.responsibility.trim(),
        signed_date: draft.signed_date || null,
        status: 'active',
      }).unwrap();
      setDraft(emptyDraft());
      setNotice('Responsabilidad asignada. Ya aparece en la matriz.');
      await refetch();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo asignar la responsabilidad.'));
    }
  }

  async function removeResponsibilityGroup(group: ResponsibilityGroup) {
    const owners = groupOwnerLabels(group);
    const target =
      owners.length > 1
        ? `${owners.length} personas (${owners.join(', ')})`
        : owners[0] ?? RESPONSIBILITY_AUDIENCE_LABELS[group.audience];
    const recordNote =
      group.items.length > 1 ? ` (${group.items.length} registros)` : '';
    if (
      !await confirmAction(
        `¿Retirar la responsabilidad de ${target}${recordNote}? Se conservará en el historial.`,
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      setSuppressedAutoSync((current) => {
        const next = new Set(current);
        for (const item of group.items) {
          next.add(
            `${item.audience}:${item.employee_id ?? item.user_id ?? ''}`,
          );
        }
        return next;
      });
      for (const item of group.items) {
        await deleteResponsibility(item.id).unwrap();
      }
      setNotice(
        group.items.length > 1
          ? `${group.items.length} registro(s) de responsabilidad retirado(s). Se conservan en el historial.`
          : 'Responsabilidad retirada. Se conserva en el historial.',
      );
      await refetch();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo retirar la responsabilidad.'));
    }
  }

  async function saveMatrix(complete: boolean) {
    setError(null);
    setNotice(null);
    if (complete && active.length === 0 && raciAssignedProcesses === 0) {
      setError('Agrega al menos una responsabilidad antes de marcar completo.');
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          levels: levelsSummary || 'Sin niveles asignados',
          responsibilities:
            responsibilitiesSummary || 'Sin responsabilidades asignadas',
          approval_date: approvalDate || null,
          communication_date: communicationDate || null,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Matriz de responsabilidades guardada como completa.'
          : 'Matriz de responsabilidades guardada.',
      );
      await refetch();
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <StandardRecordMeta
        form={form}
        canEdit={canEdit}
        showResponsible={false}
      />

      <section
        className="form-section standard-panel standard-responsibilities-workspace"
        aria-labelledby="standard-112-title"
      >
        <div className="form-section-heading standard-responsible-heading">
          <div>
            <h3 id="standard-112-title">Matriz de responsabilidades SST</h3>
            <p>
              Define quién ejecuta, aprueba, consulta o se informa en cada
              proceso del SG-SST. La matriz base se carga automáticamente y cada
              empresa agrega sus procesos propios.
            </p>
          </div>
          <button
            type="button"
            className="button button--ghost button--small standard-responsible-evidence-button"
            onClick={() => setEvidenceOpen(true)}
            title="Abre el formulario para cargar un PDF firmado como evidencia específica del estándar 1.1.2"
          >
            {canEditEvidence
              ? 'Cargar evidencia específica del estándar'
              : 'Ver evidencias específicas del estándar'}
          </button>
        </div>

        <div className="responsibility-sync-line">
          <span className="table-secondary">
            {dataLoading
              ? 'Cargando responsables…'
              : `${suggested.length} persona(s) detectada(s) en comités y licencia. La matriz se sincroniza automáticamente con los comités y la designación del responsable SST.`}
          </span>
          {replaceState.isLoading && (
            <span className="table-secondary" role="status">
              Actualizando responsables…
            </span>
          )}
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
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada: la matriz quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para editar la matriz.'}
          </Alert>
        )}

        <details className="policy-legal-checklist responsibility-legal-basis">
          <summary>
            Funciones específicas del presidente, el secretario y los miembros
            del comité
          </summary>
          <ul>
            <li>
              <strong>COPASST · Presidente:</strong> el empleador lo designa
              entre sus representantes. Preside y orienta las reuniones,
              convoca, prepara los temas, tramita las recomendaciones y coordina
              el comité (Resolución 2013 de 1986, art. 12).
            </li>
            <li>
              <strong>COPASST · Secretario:</strong> el comité lo elige entre
              todos sus miembros (art. 9). Verifica la asistencia, elabora las
              actas, las somete a aprobación, lleva el archivo y suministra la
              información (art. 13).
            </li>
            <li>
              <strong>COPASST · Principales:</strong> ejercen las funciones del
              artículo 11: proponer medidas, participar en capacitación,
              vigilar las actividades de SST, investigar AT/EL, inspeccionar los
              lugares de trabajo y mantener el archivo de actas.
            </li>
            <li>
              <strong>COPASST · Suplentes:</strong> asisten por ausencia de los
              principales y son citados por el presidente (art. 2).
            </li>
            <li>
              <strong>Comité de Convivencia:</strong> el presidente convoca,
              orienta las reuniones, tramita las recomendaciones y hace
              seguimiento mensual (art. 7); el secretario recibe las quejas,
              cita a las partes, elabora las actas y lleva el archivo (art. 8);
              los miembros tramitan los casos de acoso laboral y presentan
              recomendaciones e informes (art. 6). El comité no es competente en
              acoso sexual; esa ruta la lidera la alta dirección o Talento Humano
              (Ley 2365 de 2024). Base: Resolución 3461 de 2025.
            </li>
          </ul>
        </details>

        <div className="responsibility-toolbar">
          <div className="row-actions">
            {canEdit ? (
              <button
                type="button"
                className="button button--primary button--small"
                aria-expanded={assignOpen}
                aria-controls="responsibility-quick-form"
                onClick={() => {
                  setAssignOpen((current) => !current);
                  setError(null);
                }}
              >
                <span aria-hidden="true">＋ </span>
                Asignar responsabilidad
              </button>
            ) : null}
            <span className="table-secondary responsibility-raci-legend">
              R ejecuta · A responde y aprueba · C se consulta · I se informa
            </span>
            <span className="table-secondary responsibility-raci-count">
              {raciRows.length} procesos ·{' '}
              {raciRows.length - customRaciProcesses.length} base +{' '}
              {customRaciProcesses.length} propio
              {customRaciProcesses.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="row-actions">
            {form.dirty && (
              <span className="matrix-editor__dirty">Sin guardar</span>
            )}
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  disabled={form.saving}
                  data-standard-save="primary"
                  onClick={() => void saveMatrix(false)}
                >
                  Guardar avance
                </button>
                <button
                  type="button"
                  className="button button--primary button--small"
                  disabled={form.saving}
                  data-standard-save="complete"
                  onClick={() => void saveMatrix(true)}
                >
                  Guardar como completo
                </button>
              </>
            )}
          </div>
        </div>

        {assignOpen && canEdit && (
          <form
            id="responsibility-quick-form"
            className="responsibility-quick-form"
            onSubmit={(event) => {
              event.preventDefault();
              addCustomProcess();
            }}
          >
            <label className="field">
              <span>Proceso o responsabilidad específica *</span>
              <input
                className="input"
                value={customProcess}
                maxLength={160}
                autoFocus
                placeholder="Ej.: Mediciones higiénicas del SIEVERT"
                onChange={(event) => setCustomProcess(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Ejecuta (R)</span>
              <select
                className="input"
                value={runnerRole}
                onChange={(event) => setRunnerRole(event.target.value)}
              >
                {SST_ECOSYSTEM_RACI_ROLES.map((role) => (
                  <option key={role.key} value={role.key}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Responde y aprueba (A)</span>
              <select
                className="input"
                value={approverRole}
                onChange={(event) => setApproverRole(event.target.value)}
              >
                {SST_ECOSYSTEM_RACI_ROLES.map((role) => (
                  <option key={role.key} value={role.key}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="row-actions responsibility-quick-form__actions">
              <button
                type="submit"
                className="button button--primary button--small"
              >
                Agregar a la matriz
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setAssignOpen(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div
          className="table-wrap responsibility-raci-wrap"
          tabIndex={0}
          role="region"
          aria-label="Matriz RACI de responsabilidades del SG-SST"
        >
          <table className="data-table responsibility-raci-table">
            <colgroup>
              <col style={{ width: canEdit ? '23%' : '26%' }} />
              {SST_ECOSYSTEM_RACI_ROLES.map((role) => (
                <col
                  key={role.key}
                  style={{ width: canEdit ? '7.5%' : '8%' }}
                />
              ))}
              <col style={{ width: canEdit ? '7%' : '10%' }} />
              {canEdit && <col style={{ width: '10%' }} />}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Proceso / responsabilidad</th>
                {SST_ECOSYSTEM_RACI_ROLES.map((role) => (
                  <th key={role.key} scope="col">
                    {role.label}
                  </th>
                ))}
                <th scope="col">Origen</th>
                {canEdit && <th scope="col">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {raciRows.map((row) => (
                <tr
                  key={row.process}
                  className={`responsibility-raci-row responsibility-raci-row--${row.isBase ? 'base' : 'custom'}`}
                >
                  <th scope="row">{row.process}</th>
                  {SST_ECOSYSTEM_RACI_ROLES.map((role) => {
                    const value = row.assignments[role.key];
                    const valueClass = value === '-' ? 'none' : value.toLowerCase();
                    return (
                      <td key={role.key}>
                        {canEdit ? (
                          <select
                            className={`input input--compact responsibility-raci-select responsibility-raci-select--${valueClass}`}
                            aria-label={`${row.process} · ${role.label}`}
                            value={value}
                            onChange={(event) =>
                              updateRaciCell(
                                row.process,
                                role.key,
                                event.target.value,
                              )
                            }
                          >
                            {RACI_VALUES.map((option) => (
                              <option key={option} value={option}>
                                {option === '-' ? '—' : option}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`responsibility-raci-value responsibility-raci-value--${valueClass}`}
                            title={`${role.label}: ${value === '-' ? '—' : value}`}
                          >
                            {value === '-' ? '—' : value}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td>
                    <span
                      className={`badge ${row.isBase ? 'badge--none' : 'badge--sst'}`}
                    >
                      {row.isBase ? 'Base' : 'Propio'}
                    </span>
                  </td>
                  {canEdit && (
                    <td>
                      {row.isBase ? (
                        <span className="table-secondary">Auto</span>
                      ) : (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => removeCustomProcess(row.process)}
                        >
                          Retirar
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-secondary responsibility-raci-note">
          La matriz base de 15 procesos se carga automáticamente porque aplica a
          todas las empresas. Ajusta las letras R/A/C/I o agrega procesos propios
          con «Asignar responsabilidad».
        </p>

        <div className="responsibility-approval">
          <div className="form-section-heading">
            <h4>Aprobación y comunicación</h4>
            <p>
              Estas fechas y el resumen alimentan la autoevaluación del estándar
              1.1.2 y el paquete Ministerio.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha de aprobación</span>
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
              <span>Fecha de comunicación</span>
              <input
                className="input"
                type="date"
                disabled={!canEdit}
                value={communicationDate}
                onChange={(event) =>
                  form.setField('communication_date', event.target.value)
                }
              />
            </label>
          </div>
        </div>

        <details className="responsibility-people">
          <summary>
            Responsabilidades por persona o comité ({active.length})
          </summary>
          <div className="responsibility-people__body">
            <p className="table-secondary responsibility-people__meta">
              {groupedActive.length} resumen(es) · {active.length}{' '}
              asignación(es) ·{' '}
              {levelsSummary ? `Niveles: ${levelsSummary}.` : 'Sin niveles.'}
            </p>

            {canEdit && (
              <div className="responsibility-form">
                <div className="form-grid form-grid--three">
                  <label className="field">
                    <span>Nivel o actor *</span>
                    <select
                      className="input"
                      value={draft.audience}
                      onChange={(event) =>
                        updateDraft({
                          audience: event.target
                            .value as SstResponsibilityAudience,
                          standard_code:
                            event.target.value === 'standard'
                              ? draft.standard_code
                              : '',
                        })
                      }
                    >
                      {RESPONSIBILITY_AUDIENCE_ORDER.map((audience) => (
                        <option key={audience} value={audience}>
                          {RESPONSIBILITY_AUDIENCE_LABELS[audience]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {draft.audience === 'standard' ? (
                    <label className="field">
                      <span>Estándar *</span>
                      <select
                        className="input"
                        value={draft.standard_code}
                        onChange={(event) =>
                          updateDraft({ standard_code: event.target.value })
                        }
                      >
                        <option value="">Selecciona el estándar</option>
                        {standards.map((standard) => (
                          <option key={standard.code} value={standard.code}>
                            {standard.code} · {standard.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <div />
                  )}
                  <label className="field">
                    <span>Fecha del acto</span>
                    <input
                      className="input"
                      type="date"
                      value={draft.signed_date}
                      onChange={(event) =>
                        updateDraft({ signed_date: event.target.value })
                      }
                    />
                  </label>
                </div>

                {draft.audience !== 'all_workers' && (
                  <StandardResponsiblePicker
                    selected={draft.person}
                    onSelect={(person) => updateDraft({ person })}
                  />
                )}

                <label className="field">
                  <span>Responsabilidad *</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={draft.responsibility}
                    maxLength={3000}
                    placeholder="Ej.: Aprobar los recursos del SG-SST y verificar su ejecución cada trimestre."
                    onChange={(event) =>
                      updateDraft({ responsibility: event.target.value })
                    }
                  />
                </label>
                <div
                  className="row-actions"
                  style={{ justifyContent: 'flex-end' }}
                >
                  <button
                    type="button"
                    className="button button--primary"
                    disabled={createState.isLoading}
                    onClick={() => void addResponsibility()}
                  >
                    {createState.isLoading
                      ? 'Asignando…'
                      : 'Asignar a persona o comité'}
                  </button>
                </div>
              </div>
            )}

            <div className="table-wrap" tabIndex={0}>
              <table className="data-table data-table--wide">
                <thead>
                  <tr>
                    <th>Nivel / actor</th>
                    <th>Responsable</th>
                    <th>Responsabilidad</th>
                    <th>Estándar</th>
                    <th>Fecha</th>
                    {canEdit && <th>Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {active.length === 0 && (
                    <tr>
                      <td colSpan={canEdit ? 6 : 5} className="table-empty">
                        Aún no hay responsabilidades asignadas a personas o
                        comités.
                      </td>
                    </tr>
                  )}
                  {groupedActive.map((group) => {
                    const owners = groupOwnerLabels(group);
                    return (
                      <tr key={group.key}>
                        <td>{RESPONSIBILITY_AUDIENCE_LABELS[group.audience]}</td>
                        <td>
                          {owners.length > 1 && (
                            <span className="badge badge--sst">
                              {owners.length} personas
                            </span>
                          )}
                          {group.items.length === 1 ? (
                            owners[0]
                          ) : (
                            <ul className="responsibility-owners">
                              {owners.map((owner) => (
                                <li key={owner}>{owner}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td>{group.responsibility}</td>
                        <td>{group.standardCode ?? 'Toda la empresa'}</td>
                        <td>{formatDate(group.signedDate)}</td>
                        {canEdit && (
                          <td>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              disabled={deleteState.isLoading}
                              title={
                                group.items.length > 1
                                  ? `Retirar la responsabilidad de ${group.items.length} personas`
                                  : undefined
                              }
                              onClick={() =>
                                void removeResponsibilityGroup(group)
                              }
                            >
                              Retirar
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {history.length > 0 && (
              <div className="responsibility-history">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => setShowHistory((current) => !current)}
                >
                  {showHistory
                    ? 'Ocultar historial'
                    : `Ver historial (${history.length})`}
                </button>
                {showHistory && (
                  <ul>
                    {groupedHistory.map((group) => (
                      <li key={group.key}>
                        <strong>
                          {RESPONSIBILITY_AUDIENCE_LABELS[group.audience]}
                        </strong>{' '}
                        · {groupOwnerLabels(group).join(', ')} ·{' '}
                        {group.responsibility}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </details>

        <details className="policy-legal-checklist">
          <summary>
            Obligaciones del empleador y responsabilidades de los trabajadores
          </summary>
          <ul className="standard-doc-checklist">
            <li>
              Empleador: firmar y divulgar la política, asignar y comunicar
              responsabilidades, exigir rendición de cuentas anual y definir
              recursos.
            </li>
            <li>
              Empleador: cumplir la normatividad, gestionar peligros y riesgos,
              aprobar el Plan Anual, prevenir y promocionar la salud.
            </li>
            <li>
              Empleador: garantizar participación y capacitación, dirigir el
              SG-SST e integrarlo con los demás sistemas de gestión.
            </li>
            <li>
              Trabajadores: cuidar su salud, suministrar información veraz y
              cumplir las normas e instrucciones del SG-SST.
            </li>
            <li>
              Trabajadores: informar oportunamente los peligros, participar en
              la capacitación y contribuir a los objetivos del SG-SST.
            </li>
          </ul>
        </details>
      </section>

      <FullScreenView
        open={evidenceOpen}
        title="Cargar evidencia específica del estándar"
        eyebrow="1.1.2 · Responsabilidades en el SG-SST"
        onClose={() => setEvidenceOpen(false)}
      >
        <StandardEvidencePanel
          workspace={workspace}
          canManage={canManage}
          onChanged={onChanged}
          embedded
        />
      </FullScreenView>
    </>
  );
}
