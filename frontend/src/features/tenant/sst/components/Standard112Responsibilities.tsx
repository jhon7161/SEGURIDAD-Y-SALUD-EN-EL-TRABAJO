import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useGetCommitteesQuery,
  useGetSstResponsibilitiesQuery,
  useReplaceSstCommitteeResponsibilitiesMutation,
  type SstResponsibility,
  type SstResponsibilityAudience,
} from '../../../api/tenantApi';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { StandardEvidencePanel } from '../StandardEvidencePanel';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  SST_ECOSYSTEM_RACI_ROLES,
  SST_ECOSYSTEM_RACI_ROWS,
} from '../ecosystemCatalog.generated';
import { useStandardRecordForm } from '../useStandardRecordForm';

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
  const [replaceCommittees, replaceState] =
    useReplaceSstCommitteeResponsibilitiesMutation();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [customProcess, setCustomProcess] = useState('');
  const [runnerRole, setRunnerRole] = useState('responsable_sst');
  const [approverRole, setApproverRole] = useState('alta_direccion');
  const autoSyncSignatureRef = useRef<string | null>(null);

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
  const roleHolders: Record<string, string[]> = {};
  for (const role of SST_ECOSYSTEM_RACI_ROLES) roleHolders[role.key] = [];
  const holderAudiences: Record<string, SstResponsibilityAudience[]> = {
    alta_direccion: ['manager', 'management'],
    responsable_sst: ['sst_responsible'],
    copasst: ['copasst'],
    ccl: ['convivencia'],
  };
  for (const [roleKey, audiences] of Object.entries(holderAudiences)) {
    roleHolders[roleKey] = Array.from(
      new Set(
        active
          .filter((item) => audiences.includes(item.audience))
          .slice()
          .sort((left, right) => {
            const order = (text: string) =>
              text.startsWith('Presidente del')
                ? 0
                : text.startsWith('Secretario del')
                  ? 1
                  : text.startsWith('Miembros principales')
                    ? 2
                    : text.startsWith('Miembros suplentes')
                      ? 3
                      : 4;
            return (
              order(left.responsibility) - order(right.responsibility) ||
              left.responsibility.localeCompare(right.responsibility, 'es')
            );
          })
          .map((item) => responsibilityOwner(item).split(' · ')[0]!),
      ),
    );
  }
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
    const keyFor = (item: {
      audience: string;
      employee_id: string | null;
      user_id: string | null;
      responsibility: string;
    }) =>
      `${item.audience}|${item.employee_id ?? item.user_id ?? ''}|${item.responsibility.trim()}`;
    const legacyActive = active.filter(isLegacyCommitteeResponsibility);
    const remainingActive = active.filter(
      (item) => !isLegacyCommitteeResponsibility(item),
    );
    const desired = suggested.filter((item) =>
      committeeAudiences.has(item.audience),
    );
    const desiredKeys = new Set(desired.map(keyFor));
    const existingDesiredKeys = new Set<string>();
    const seen = new Set<string>();
    const duplicateIds: string[] = [];
    const staleIds: string[] = [];
    for (const item of remainingActive) {
      if (!committeeAudiences.has(item.audience)) continue;
      const key = keyFor(item);
      if (seen.has(key)) {
        duplicateIds.push(item.id);
        continue;
      }
      seen.add(key);
      if (desiredKeys.has(key)) existingDesiredKeys.add(key);
      else staleIds.push(item.id);
    }
    const pending = desired.filter(
      (item) => !existingDesiredKeys.has(keyFor(item)),
    );
    const deleteIds = [
      ...legacyActive.map((item) => item.id),
      ...duplicateIds,
      ...staleIds,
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
  }, [active, suggested]);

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

  const levelsSummary = raciUsedRoleLabels.join(', ');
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
  const responsibilitiesSummary = raciSummary;
  const approvalDate = String(form.payload.approval_date ?? '');
  const communicationDate = String(form.payload.communication_date ?? '');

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
                {SST_ECOSYSTEM_RACI_ROLES.map((role) => {
                  const holders = roleHolders[role.key] ?? [];
                  return (
                    <th key={role.key} scope="col">
                      <span className="responsibility-raci-role">
                        {role.label}
                      </span>
                      {holders.length > 0 && (
                        <span
                          className="responsibility-raci-holder"
                          title={holders.join(', ')}
                        >
                          {holders.length === 1
                            ? holders[0]
                            : `${holders[0]} +${holders.length - 1}`}
                        </span>
                      )}
                    </th>
                  );
                })}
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
          todas las empresas; las obligaciones y funciones legales están en la
          pestaña Guía. Ajusta las letras R/A/C/I o agrega procesos propios con
          «Asignar responsabilidad». Los nombres de comités y del responsable
          SST se sincronizan automáticamente y se muestran en la cabecera de su
          rol.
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
