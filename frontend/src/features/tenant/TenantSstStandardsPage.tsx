import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { OpenFileButton } from './OpenFileButton';
import {
  useCreateSstResponsibilityMutation,
  useCreateSstStandardEvidenceMutation,
  useCreateUploadUrlMutation,
  useDeleteSstResponsibilityMutation,
  useDeleteSstStandardEvidenceMutation,
  useGetEmployeesQuery,
  useGetSstResponsibilitiesQuery,
  useGetSstSelfAssessmentQuery,
  useGetSstStandardEvidenceQuery,
  useGetTenantUsersQuery,
  useUpdateSstResponsibilityMutation,
  useUpdateSstSelfAssessmentItemMutation,
  type SstResponsibilityAudience,
  type SstStandardEvidence,
} from '../api/tenantApi';

const AUDIENCE_LABELS: Record<SstResponsibilityAudience, string> = {
  sst_responsible: 'Responsable SST',
  manager: 'Gerente / alta dirección',
  all_workers: 'Todos los trabajadores',
  standard: 'Responsabilidad por estándar',
  other: 'Otra responsabilidad',
};

const AUDIENCE_ORDER: SstResponsibilityAudience[] = [
  'sst_responsible',
  'manager',
  'all_workers',
  'standard',
];

interface ResponsibilityForm {
  audience: SstResponsibilityAudience;
  standard_code: string;
  employee_id: string;
  user_id: string;
  responsibility: string;
  signed_date: string;
  file: File | null;
}

interface EvidenceForm {
  standard_code: string;
  title: string;
  entity_name: string;
  signed_date: string;
  notes: string;
  file: File | null;
}

function emptyResponsibility(): ResponsibilityForm {
  return {
    audience: 'sst_responsible',
    standard_code: '',
    employee_id: '',
    user_id: '',
    responsibility: '',
    signed_date: '',
    file: null,
  };
}

function emptyEvidence(standardCode: string): EvidenceForm {
  return {
    standard_code: standardCode,
    title: '',
    entity_name: '',
    signed_date: '',
    notes: '',
    file: null,
  };
}

export function TenantSstStandardsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();
  const { data: assessment, isError } = useGetSstSelfAssessmentQuery({
    year: currentYear,
  });
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: usersData } = useGetTenantUsersQuery();
  const { data: responsibilitiesData, refetch: refetchResponsibilities } =
    useGetSstResponsibilitiesQuery();
  const [selectedStandard, setSelectedStandard] = useState('');
  const { data: evidenceData } = useGetSstStandardEvidenceQuery(
    { standard_code: selectedStandard || undefined },
    { skip: !selectedStandard },
  );

  const [createResponsibility, { isLoading: savingResponsibility }] =
    useCreateSstResponsibilityMutation();
  const [updateResponsibility] = useUpdateSstResponsibilityMutation();
  const [updateSelfAssessmentItem, { isLoading: markingCompliant }] =
    useUpdateSstSelfAssessmentItemMutation();
  const [deleteResponsibility, { isLoading: deletingResponsibility }] =
    useDeleteSstResponsibilityMutation();
  const [createEvidence, { isLoading: savingEvidence }] =
    useCreateSstStandardEvidenceMutation();
  const [deleteEvidence] = useDeleteSstStandardEvidenceMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [responsibilityForm, setResponsibilityForm] =
    useState<ResponsibilityForm>(emptyResponsibility);
  const [evidenceForm, setEvidenceForm] = useState<EvidenceForm>(
    emptyEvidence(''),
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const standards = assessment?.items ?? [];
  const employees = employeesData?.items ?? [];
  const users = usersData?.items ?? [];
  const responsibilities = responsibilitiesData?.items ?? [];
  const evidence = evidenceData?.items ?? [];

  const activeStandard = useMemo(() => {
    const requested = searchParams.get('standard') ?? '';
    if (requested && standards.some((item) => item.code === requested)) {
      return requested;
    }
    return selectedStandard || standards[0]?.code || '';
  }, [searchParams, selectedStandard, standards]);

  useEffect(() => {
    if (activeStandard) {
      setSelectedStandard(activeStandard);
      setEvidenceForm((prev) => ({
        ...prev,
        standard_code: activeStandard,
        title: prev.title || (standards.find((item) => item.code === activeStandard)?.title ?? ''),
      }));
    }
  }, [activeStandard, standards]);

  const selectedItem = standards.find((item) => item.code === activeStandard);
  const selectedResponsibilities = responsibilities.filter(
    (item) =>
      item.audience === 'standard' && item.standard_code === activeStandard,
  );

  async function uploadPdf(file: File): Promise<string> {
    const signed = await createUploadUrl({
      purpose: 'standard_evidence',
      file_name: file.name,
      mime_type: 'application/pdf',
      size_bytes: file.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': 'application/pdf' },
    });
    if (!response.ok) throw new Error('No se pudo subir el PDF');
    return signed.path;
  }

  async function handleResponsibility(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (responsibilityForm.responsibility.trim().length < 5) {
      setError('Describe la responsabilidad con al menos 5 caracteres.');
      return;
    }
    if (
      responsibilityForm.audience !== 'all_workers' &&
      !responsibilityForm.employee_id &&
      !responsibilityForm.user_id
    ) {
      setError('Selecciona el colaborador o usuario responsable.');
      return;
    }
    if (responsibilityForm.audience === 'standard' && !activeStandard) {
      setError('Selecciona el estándar al que aplica la responsabilidad.');
      return;
    }
    try {
      let evidencePath: string | null = null;
      if (responsibilityForm.file) {
        evidencePath = await uploadPdf(responsibilityForm.file);
      }
      await createResponsibility({
        audience: responsibilityForm.audience,
        standard_code:
          responsibilityForm.audience === 'standard'
            ? activeStandard
            : null,
        employee_id: responsibilityForm.employee_id || null,
        user_id: responsibilityForm.user_id || null,
        responsibility: responsibilityForm.responsibility.trim(),
        signed_date: responsibilityForm.signed_date || null,
        evidence_path: evidencePath,
      }).unwrap();
      setResponsibilityForm((prev) => ({
        ...emptyResponsibility(),
        audience: prev.audience,
        standard_code: activeStandard,
      }));
      await refetchResponsibilities();
      setNotice('Responsabilidad registrada. La autoevaluación la detectará automáticamente.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar la responsabilidad.'));
    }
  }

  async function handleEvidence(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!activeStandard) {
      setError('Selecciona un estándar.');
      return;
    }
    if (!evidenceForm.file) {
      setError('Selecciona el PDF firmado.');
      return;
    }
    if (evidenceForm.title.trim().length < 3) {
      setError('Escribe un título para la evidencia.');
      return;
    }
    try {
      const path = await uploadPdf(evidenceForm.file);
      await createEvidence({
        standard_code: activeStandard,
        title: evidenceForm.title.trim(),
        entity_name: evidenceForm.entity_name.trim() || null,
        file_path: path,
        file_name: evidenceForm.file.name,
        signed_date: evidenceForm.signed_date || null,
        notes: evidenceForm.notes.trim() || null,
      }).unwrap();
      setEvidenceForm(emptyEvidence(activeStandard));
      setNotice('Evidencia firmada cargada y asociada al estándar.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cargar la evidencia.'));
    }
  }

  async function toggleResponsibility(id: string, status: 'active' | 'inactive') {
    try {
      await updateResponsibility({
        id,
        body: { status: status === 'active' ? 'inactive' : 'active' },
      }).unwrap();
      await refetchResponsibilities();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar la responsabilidad.'));
    }
  }

  async function markStandardCompliant(evidence: SstStandardEvidence) {
    if (!selectedItem) return;
    setError(null);
    setNotice(null);
    try {
      await updateSelfAssessmentItem({
        id: selectedItem.id,
        body: {
          status: 'compliant',
          evidence: `Evidencia firmada: ${evidence.title}`,
          evidence_url: evidence.file_path,
          notes: evidence.notes ?? null,
        },
      }).unwrap();
      setNotice(
        `Estándar ${selectedItem.code} marcado como cumplido con la evidencia cargada.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(
          err,
          'No se pudo marcar el estándar como cumplido.',
        ),
      );
    }
  }

  if (isError) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar la autoevaluación para asociar responsables y
            evidencias.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Estándares</span>
          <h2>Estándares, responsables y evidencias</h2>
          <p>
            Cada estándar se justifica con un módulo, un responsable y una
            evidencia firmada. Los cambios alimentan automáticamente la
            autoevaluación.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst/autoevaluacion"
            className="button button--ghost button--small"
          >
            Volver a autoevaluación
          </Link>
        </div>
      </div>

      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Estándar de trabajo</span>
            <select
              className="input"
              value={activeStandard}
              onChange={(event) => setSelectedStandard(event.target.value)}
            >
              {standards.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.code} · {item.title}
                </option>
              ))}
            </select>
          </label>
          {selectedItem && (
            <div className="standards-action-card">
              <div>
                <span className="eyebrow">Módulo que justifica</span>
                <strong>{selectedItem.module_hint ?? 'Autoevaluación'}</strong>
                <p className="table-secondary">
                  {selectedItem.verification_criteria ?? selectedItem.description}
                </p>
              </div>
              <div className="row-actions">
                {selectedItem.action_path &&
                  !selectedItem.action_path.includes('/sst/estandares') && (
                    <Link
                      className="button button--primary button--small"
                      to={selectedItem.action_path}
                    >
                      {selectedItem.action_label ?? 'Ir al módulo'}
                    </Link>
                  )}
                <Link
                  className="button button--ghost button--small"
                  to={`/app/sst/autoevaluacion?standard=${selectedItem.code}`}
                >
                  Volver al estándar
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Asignar responsabilidad SST</h3>
          <p>
            Responsable SST, gerente, todos los trabajadores o una
            responsabilidad específica del estándar.
          </p>
        </div>
        {canManage ? (
          <form onSubmit={handleResponsibility}>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo de responsabilidad</span>
                <select
                  className="input"
                  value={responsibilityForm.audience}
                  onChange={(event) =>
                    setResponsibilityForm((prev) => ({
                      ...prev,
                      audience: event.target.value as SstResponsibilityAudience,
                    }))
                  }
                >
                  {AUDIENCE_ORDER.map((audience) => (
                    <option key={audience} value={audience}>
                      {AUDIENCE_LABELS[audience]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Colaborador</span>
                <select
                  className="input"
                  value={responsibilityForm.employee_id}
                  disabled={responsibilityForm.audience === 'all_workers'}
                  onChange={(event) =>
                    setResponsibilityForm((prev) => ({
                      ...prev,
                      employee_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin colaborador específico</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.first_name} {employee.last_name ?? ''} ·{' '}
                      {employee.document_number}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Usuario del sistema</span>
                <select
                  className="input"
                  value={responsibilityForm.user_id}
                  disabled={responsibilityForm.audience === 'all_workers'}
                  onChange={(event) =>
                    setResponsibilityForm((prev) => ({
                      ...prev,
                      user_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin usuario específico</option>
                  {users.map((user) => (
                    <option key={user.membership_id} value={user.user_id ?? ''}>
                      {user.full_name} · {user.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Fecha del acto</span>
                <input
                  className="input"
                  type="date"
                  value={responsibilityForm.signed_date}
                  onChange={(event) =>
                    setResponsibilityForm((prev) => ({
                      ...prev,
                      signed_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>PDF firmado (opcional)</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf"
                  onChange={(event) =>
                    setResponsibilityForm((prev) => ({
                      ...prev,
                      file: event.target.files?.[0] ?? null,
                    }))
                  }
                />
              </label>
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <span>&nbsp;</span>
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={savingResponsibility}
                >
                  {savingResponsibility ? 'Guardando…' : 'Asignar responsabilidad'}
                </button>
              </div>
            </div>
            <label className="field">
              <span>Responsabilidad *</span>
              <textarea
                className="input"
                rows={3}
                value={responsibilityForm.responsibility}
                onChange={(event) =>
                  setResponsibilityForm((prev) => ({
                    ...prev,
                    responsibility: event.target.value,
                  }))
                }
                placeholder="Ej. Implementar, mantener y mejorar el SG-SST; rendir cuentas anualmente; garantizar los recursos."
              />
            </label>
          </form>
        ) : (
          <Alert tone="info">
            Necesitas el permiso <strong>sst.manage</strong> para asignar
            responsabilidades.
          </Alert>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Responsable</th>
                <th>Responsabilidad</th>
                <th>Estándar</th>
                <th>Fecha / evidencia</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {responsibilities.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    Aún no hay responsabilidades asignadas.
                  </td>
                </tr>
              )}
              {responsibilities.map((item) => (
                <tr key={item.id}>
                  <td>{AUDIENCE_LABELS[item.audience] ?? item.audience}</td>
                  <td>
                    <div className="table-primary">
                      {item.employee_name ?? item.user_name ?? 'Todos los trabajadores'}
                    </div>
                    <div className="table-secondary">
                      {item.document_number ?? item.user_email ?? 'Aplica a toda la empresa'}
                    </div>
                  </td>
                  <td>{item.responsibility}</td>
                  <td>{item.standard_code ?? 'General'}</td>
                  <td>
                    <div>{item.signed_date ?? 'Sin fecha'}</div>
                    {item.evidence_path && (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.evidence_path}
                        label="Abrir PDF"
                      />
                    )}
                  </td>
                  <td className="table-actions">
                    {canManage && (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() =>
                            void toggleResponsibility(item.id, item.status)
                          }
                        >
                          {item.status === 'active' ? 'Desactivar' : 'Activar'}
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          disabled={deletingResponsibility}
                          onClick={() => {
                            if (
                              window.confirm(
                                '¿Eliminar esta asignación de responsabilidad?',
                              )
                            ) {
                              void deleteResponsibility(item.id)
                                .unwrap()
                                .then(() => refetchResponsibilities())
                                .catch((err) =>
                                  setError(
                                    queryErrorMessage(
                                      err,
                                      'No se pudo eliminar la responsabilidad.',
                                    ),
                                  ),
                                );
                            }
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Evidencia firmada del estándar</h3>
          <p>
            Política, acta, convenio de custodia o documento soporte. Se guarda
            en el expediente SST de la empresa.
          </p>
        </div>
        {canManage ? (
          <form onSubmit={handleEvidence}>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Título de la evidencia *</span>
                <input
                  className="input"
                  value={evidenceForm.title}
                  onChange={(event) =>
                    setEvidenceForm((prev) => ({
                      ...prev,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Ej. Política SST firmada 2026"
                />
              </label>
              <label className="field">
                <span>Entidad / IPS / responsable</span>
                <input
                  className="input"
                  value={evidenceForm.entity_name}
                  onChange={(event) =>
                    setEvidenceForm((prev) => ({
                      ...prev,
                      entity_name: event.target.value,
                    }))
                  }
                  placeholder="Ej. IPS Salud Ocupacional S.A.S."
                />
              </label>
              <label className="field">
                <span>Fecha de firma</span>
                <input
                  className="input"
                  type="date"
                  value={evidenceForm.signed_date}
                  onChange={(event) =>
                    setEvidenceForm((prev) => ({
                      ...prev,
                      signed_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>PDF firmado *</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf"
                  onChange={(event) =>
                    setEvidenceForm((prev) => ({
                      ...prev,
                      file: event.target.files?.[0] ?? null,
                    }))
                  }
                />
              </label>
            </div>
            <label className="field">
              <span>Notas</span>
              <textarea
                className="input"
                rows={2}
                value={evidenceForm.notes}
                onChange={(event) =>
                  setEvidenceForm((prev) => ({
                    ...prev,
                    notes: event.target.value,
                  }))
                }
              />
            </label>
            <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="submit"
                className="button button--primary"
                disabled={savingEvidence}
              >
                {savingEvidence ? 'Cargando…' : 'Cargar evidencia firmada'}
              </button>
            </div>
          </form>
        ) : (
          <Alert tone="info">
            Necesitas sst.manage para cargar evidencias.
          </Alert>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Evidencia</th>
                <th>Entidad</th>
                <th>Firmada</th>
                <th>Archivo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {evidence.length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    Sin evidencias firmadas para este estándar.
                  </td>
                </tr>
              )}
              {evidence.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">{item.title}</div>
                    <div className="table-secondary">{item.notes ?? '—'}</div>
                  </td>
                  <td>{item.entity_name ?? '—'}</td>
                  <td>{item.signed_date ?? 'Sin fecha'}</td>
                  <td>
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={item.file_path}
                      label="Abrir PDF"
                    />
                  </td>
                  <td className="table-actions">
                    {canManage && (
                      <div className="row-actions">
                        {selectedItem &&
                          selectedItem.status !== 'compliant' &&
                          assessment?.assessment.status !== 'finalized' && (
                            <button
                              type="button"
                              className="button button--primary button--small"
                              disabled={markingCompliant}
                              onClick={() => void markStandardCompliant(item)}
                            >
                              {markingCompliant
                                ? 'Marcando…'
                                : 'Cumplir estándar'}
                            </button>
                          )}
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => {
                            if (window.confirm('¿Eliminar esta evidencia?')) {
                              void deleteEvidence(item.id)
                                .unwrap()
                                .catch((err) =>
                                  setError(
                                    queryErrorMessage(
                                      err,
                                      'No se pudo eliminar la evidencia.',
                                    ),
                                  ),
                                );
                            }
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Responsabilidades específicas del estándar {activeStandard}</h3>
          <p>
            Asigna personas o cargos responsables de este estándar. Estas
            responsabilidades aparecen en la autoevaluación.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Responsable</th>
                <th>Responsabilidad</th>
                <th>Fecha</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {selectedResponsibilities.length === 0 && (
                <tr>
                  <td colSpan={4} className="table-empty">
                    Sin responsables específicos para este estándar.
                  </td>
                </tr>
              )}
              {selectedResponsibilities.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.employee_name ?? item.user_name ?? 'Sin persona'}
                    {item.position_name ? ` · ${item.position_name}` : ''}
                  </td>
                  <td>{item.responsibility}</td>
                  <td>{item.signed_date ?? '—'}</td>
                  <td>{item.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
