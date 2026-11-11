import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstResponsibilityMutation,
  useDeleteSstResponsibilityMutation,
  useGetCommitteesQuery,
  useGetSstResponsibilitiesQuery,
  type SstResponsibility,
  type SstResponsibilityAudience,
} from '../../../api/tenantApi';
import { StandardResponsiblePicker, type ResponsibleOption } from '../StandardResponsiblePicker';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { STANDARD_DEFINITIONS } from '../standardDefinitions.generated';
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

function committeeRoleLabel(member: {
  role: string;
  party: string;
  seat: string;
}): string {
  if (member.role === 'president') return 'Presidente';
  if (member.role === 'secretary') return 'Secretario';
  const seat = member.seat === 'alternate' ? 'Suplente' : 'Principal';
  return `${member.party === 'employer' ? 'Empleador' : 'Trabajadores'} · ${seat}`;
}

export function Standard112Responsibilities({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data, refetch } = useGetSstResponsibilitiesQuery();
  const { data: committeesData } = useGetCommitteesQuery({ year: workspace.year });
  const [createResponsibility, createState] =
    useCreateSstResponsibilityMutation();
  const [deleteResponsibility, deleteState] =
    useDeleteSstResponsibilityMutation();
  const [draft, setDraft] = useState<ResponsibilityDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const autoAttempted = useRef(new Set<string>());

  const canEdit = canManage && workspace.can_edit;
  const responsibilities = data?.items ?? [];
  const active = responsibilities.filter((item) => item.status === 'active');
  const history = responsibilities.filter((item) => item.status !== 'active');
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
          (member) => member.party === 'employer' && member.seat === 'principal',
        ) ?? copasst.members.find((member) => member.party === 'employer');
      if (manager) {
        add(
          'manager',
          manager.employee_id,
          null,
          'Aprobar los recursos del SG-SST, revisar el desempeño y responder por la rendición de cuentas ante la alta dirección.',
          null,
        );
      }
      for (const member of copasst.members) {
        add(
          'copasst',
          member.employee_id,
          null,
          `Integrante del COPASST (${committeeRoleLabel(member)}): participar en la identificación de peligros, inspecciones, investigación de incidentes y vigilancia del SG-SST.`,
          null,
        );
      }
    }

    const convivencia = committeesData?.items.find(
      (committee) => committee.type === 'convivencia',
    );
    if (convivencia) {
      for (const member of convivencia.members) {
        add(
          'convivencia',
          member.employee_id,
          null,
          `Integrante del Comité de Convivencia (${committeeRoleLabel(member)}): prevenir, recibir y tramitar casos de acoso laboral y promover la convivencia.`,
          null,
        );
      }
    }

    return items;
  }, [active, committeesData?.items]);
  const levelsSummary = Array.from(
    new Set(active.map((item) => RESPONSIBILITY_AUDIENCE_LABELS[item.audience])),
  ).join(', ');
  const responsibilitiesSummary = active
    .map(
      (item) =>
        `${RESPONSIBILITY_AUDIENCE_LABELS[item.audience]}: ${item.responsibility}`,
    )
    .join('\n');
  const approvalDate = String(form.payload.approval_date ?? '');
  const communicationDate = String(form.payload.communication_date ?? '');

  function updateDraft(patch: Partial<ResponsibilityDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  async function syncSuggested(automatic = false) {
    setError(null);
    setNotice(null);
    if (suggested.length === 0) {
      if (!automatic) {
        setNotice(
          'No hay integrantes de comités ni responsable SST para incorporar.',
        );
      }
      return;
    }
    const existing = new Set(
      active.map(
        (item) =>
          `${item.audience}:${item.employee_id ?? item.user_id ?? ''}`,
      ),
    );
    const pending = suggested.filter((item) => !existing.has(item.key));
    if (pending.length === 0) {
      if (!automatic) {
        setNotice('La matriz ya tiene todos los responsables detectados.');
      }
      return;
    }
    setSyncing(true);
    try {
      for (const item of pending) {
        await createResponsibility({
          audience: item.audience,
          employee_id: item.employee_id,
          user_id: item.user_id,
          responsibility: item.responsibility,
          signed_date: item.signed_date,
          status: 'active',
        }).unwrap();
      }
      setNotice(
        `${pending.length} responsable(s) incorporado(s) desde los comités y la licencia SST.`,
      );
      await refetch();
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudieron incorporar los responsables.'),
      );
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (!canEdit) return;
    const activeKeys = new Set(
      active.map(
        (item) =>
          `${item.audience}:${item.employee_id ?? item.user_id ?? ''}`,
      ),
    );
    const pending = suggested.filter(
      (item) => !activeKeys.has(item.key) && !autoAttempted.current.has(item.key),
    );
    if (pending.length === 0) return;
    for (const item of pending) autoAttempted.current.add(item.key);
    void syncSuggested(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, canEdit, suggested]);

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

  async function removeResponsibility(item: SstResponsibility) {
    if (
      !window.confirm(
        `¿Retirar la responsabilidad de ${
          RESPONSIBILITY_AUDIENCE_LABELS[item.audience]
        }?`,
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteResponsibility(item.id).unwrap();
      setNotice('Responsabilidad retirada. Se conserva en el historial.');
      await refetch();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo retirar la responsabilidad.'));
    }
  }

  async function saveMatrix(complete: boolean) {
    setError(null);
    setNotice(null);
    if (complete && active.length === 0) {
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
      <section
        className="form-section standard-panel"
        aria-labelledby="standard-112-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-112-title">Matriz de responsabilidades SST</h3>
          <p>
            Asigna qué debe hacer el gerente, la alta dirección, el responsable
            SST, los trabajadores, la ARL, el COPASST y el Comité de Convivencia.
            Las personas se buscan en el sistema, no se escriben a mano.
          </p>
          <div className="row-actions" style={{ marginTop: 8 }}>
            {canEdit && (
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={syncing || createState.isLoading}
                onClick={() => void syncSuggested()}
              >
                {syncing
                  ? 'Sincronizando…'
                  : 'Sincronizar comités y licencia SST'}
              </button>
            )}
            <span className="table-secondary">
              {suggested.length} persona(s) detectada(s) en comités y licencia.
            </span>
          </div>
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

        <div className="responsibility-summary">
          <div>
            <span className="stat-label">Responsabilidades activas</span>
            <strong>{active.length}</strong>
          </div>
          <div>
            <span className="stat-label">Niveles cubiertos</span>
            <strong>{levelsSummary || '—'}</strong>
          </div>
          <div>
            <span className="stat-label">Personas vinculadas</span>
            <strong>
              {
                active.filter(
                  (item) => item.employee_id || item.user_id,
                ).length
              }
            </strong>
          </div>
          <div>
            <span className="stat-label">Detectados en comités y licencia</span>
            <strong>{suggested.length}</strong>
          </div>
        </div>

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
                      audience: event.target.value as SstResponsibilityAudience,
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
            <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="button button--primary"
                disabled={createState.isLoading}
                onClick={() => void addResponsibility()}
              >
                {createState.isLoading ? 'Asignando…' : 'Asignar responsabilidad'}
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
                    Aún no hay responsabilidades asignadas.
                  </td>
                </tr>
              )}
              {active.map((item) => (
                <tr key={item.id}>
                  <td>{RESPONSIBILITY_AUDIENCE_LABELS[item.audience]}</td>
                  <td>{responsibilityOwner(item)}</td>
                  <td>{item.responsibility}</td>
                  <td>{item.standard_code ?? 'Toda la empresa'}</td>
                  <td>{formatDate(item.signed_date)}</td>
                  {canEdit && (
                    <td>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        disabled={deleteState.isLoading}
                        onClick={() => void removeResponsibility(item)}
                      >
                        Retirar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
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
        <div className="standard-form-footer">
          <span className="table-secondary">
            {active.length} responsabilidad(es) activa(s).{' '}
            {levelsSummary
              ? `Niveles: ${levelsSummary}.`
              : 'Aún no hay niveles cubiertos.'}
          </span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={form.saving}
                onClick={() => void saveMatrix(false)}
              >
                Guardar avance
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={form.saving}
                onClick={() => void saveMatrix(true)}
              >
                Guardar como completo
              </button>
            </div>
          )}
        </div>

        {history.length > 0 && (
          <div className="responsibility-history">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowHistory((current) => !current)}
            >
              {showHistory ? 'Ocultar historial' : `Ver historial (${history.length})`}
            </button>
            {showHistory && (
              <ul>
                {history.map((item) => (
                  <li key={item.id}>
                    <strong>{RESPONSIBILITY_AUDIENCE_LABELS[item.audience]}</strong>{' '}
                    · {responsibilityOwner(item)} · {item.responsibility}
                  </li>
                ))}
              </ul>
            )}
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
