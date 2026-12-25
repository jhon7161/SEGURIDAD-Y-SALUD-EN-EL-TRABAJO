import { RecordViews } from '../../RecordViews';
import { confirmAction } from '../../../../lib/confirm';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { formatDateOnly } from '../../../../lib/format';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstManagementRecordMutation,
  useCreateUploadUrlMutation,
  useDeleteSstManagementRecordMutation,
  useGetSstManagementRecordsQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
} from '../../../api/tenantApi';
import type { StandardComponentProps } from '../standardComponentTypes';

const STATUS_LABELS: Record<string, string> = {
  planned: 'Borrador',
  in_progress: 'En revisión',
  completed: 'Aprobado',
  verified: 'Aprobado',
  cancelled: 'Obsoleto',
};

interface PonStep {
  step: string;
  phase: string;
  description: string;
  responsible: string;
  record: string;
}

interface PonForm {
  code: string;
  title: string;
  document_type: string;
  version: string;
  process: string;
  objective: string;
  scope: string;
  responsibilities: string;
  content: string;
  records: string;
  approved_by: string;
  approval_date: string;
  status: string;
  file: File | null;
}

const DOCUMENT_TYPES = ['Procedimiento', 'Instructivo', 'Ficha', 'Protocolo'];

const emptyPon: PonForm = {
  code: '',
  title: '',
  document_type: 'Procedimiento',
  version: '1.0',
  process: '',
  objective: '',
  scope: '',
  responsibilities: '',
  content: '',
  records: '',
  approved_by: '',
  approval_date: '',
  status: 'planned',
  file: null,
};

function metadataText(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string {
  const value = metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function metadataSteps(
  metadata: Record<string, unknown> | null | undefined,
): PonStep[] {
  const value = metadata?.steps;
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => ({
      step: typeof item.step === 'string' ? item.step : '',
      phase: typeof item.phase === 'string' ? item.phase : 'Durante',
      description: typeof item.description === 'string' ? item.description : '',
      responsible: typeof item.responsible === 'string' ? item.responsible : '',
      record: typeof item.record === 'string' ? item.record : '',
    }));
}

function templateSteps(documentType: string): PonStep[] {
  if (documentType === 'Instructivo') {
    return [
      {
        step: '1',
        phase: 'Antes',
        description:
          'Leer el instructivo, verificar los EPP y las herramientas necesarias.',
        responsible: 'Trabajador y supervisor',
        record: 'Registro de lectura y lista de chequeo',
      },
      {
        step: '2',
        phase: 'Durante',
        description:
          'Aplicar las instrucciones paso a paso y detenerse si cambia la condición segura.',
        responsible: 'Trabajador',
        record: 'Registro de ejecución',
      },
      {
        step: '3',
        phase: 'Después',
        description:
          'Reportar novedades, guardar herramientas y actualizar el instructivo si cambió el proceso.',
        responsible: 'Supervisor y SST',
        record: 'Reporte de novedades',
      },
    ];
  }
  if (documentType === 'Ficha') {
    return [
      {
        step: '1',
        phase: 'Antes',
        description:
          'Identificar el peligro, la sustancia, el equipo o la tarea que describe la ficha.',
        responsible: 'SST y jefe de área',
        record: 'Ficha diligenciada',
      },
      {
        step: '2',
        phase: 'Durante',
        description:
          'Consultar los datos de seguridad, los controles y las precauciones antes de intervenir.',
        responsible: 'Trabajador y supervisor',
        record: 'Registro de consulta',
      },
      {
        step: '3',
        phase: 'Después',
        description:
          'Actualizar la ficha cuando cambie el producto, el equipo o el riesgo y divulgarla.',
        responsible: 'SST',
        record: 'Control de cambios y divulgación',
      },
    ];
  }
  if (documentType === 'Protocolo') {
    return [
      {
        step: '1',
        phase: 'Antes',
        description:
          'Activar el protocolo, verificar recursos, rutas de comunicación y responsables.',
        responsible: 'Líder del protocolo',
        record: 'Acta de activación',
      },
      {
        step: '2',
        phase: 'Durante',
        description:
          'Ejecutar la respuesta, registrar tiempos, decisiones y apoyo requerido.',
        responsible: 'Equipo de respuesta',
        record: 'Bitácora del evento',
      },
      {
        step: '3',
        phase: 'Después',
        description:
          'Evaluar la respuesta, informar a la alta dirección y actualizar el protocolo.',
        responsible: 'SST y alta dirección',
        record: 'Informe de evaluación y plan de mejora',
      },
    ];
  }
  return [
    {
      step: '1',
      phase: 'Antes',
      description:
        'Planificar la actividad, revisar los peligros, permisos, EPP y recursos.',
      responsible: 'Supervisor y SST',
      record: 'Permiso de trabajo y análisis de riesgo',
    },
    {
      step: '2',
      phase: 'Durante',
      description:
        'Ejecutar el procedimiento paso a paso y aplicar los controles definidos.',
      responsible: 'Trabajador y supervisor',
      record: 'Registro de ejecución',
    },
    {
      step: '3',
      phase: 'Después',
      description:
        'Verificar la eficacia, reportar hallazgos y archivar la evidencia.',
      responsible: 'SST',
      record: 'Informe de cierre y evidencia',
    },
  ];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function Standard423({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const { data, isLoading, isError, refetch } = useGetSstManagementRecordsQuery(
    {
      record_type: 'procedimiento',
      standard_code: '4.2.3',
    },
  );
  const [createRecord, createState] = useCreateSstManagementRecordMutation();
  const [updateRecord, updateState] = useUpdateSstManagementRecordMutation();
  const [deleteRecord, deleteState] = useDeleteSstManagementRecordMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SstManagementRecord | null>(null);
  const [form, setForm] = useState<PonForm>(emptyPon);
  const [steps, setSteps] = useState<PonStep[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const records = useMemo(
    () =>
      (data?.items ?? [])
        .filter((record) => record.standard_codes.includes('4.2.3'))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [data?.items],
  );

  const canEdit = canManage && workspace.can_edit;

  const approved = records.filter((record) =>
    ['completed', 'verified'].includes(record.status),
  ).length;
  const drafts = records.length - approved;

  function updateForm(patch: Partial<PonForm>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function updateStep(index: number, patch: Partial<PonStep>) {
    setSteps((current) =>
      current.map((step, stepIndex) =>
        stepIndex === index ? { ...step, ...patch } : step,
      ),
    );
  }

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyPon,
      approval_date: new Date().toISOString().slice(0, 10),
    });
    setSteps(templateSteps(emptyPon.document_type));
    setError(null);
    setModalOpen(true);
  }

  function openEdit(record: SstManagementRecord) {
    const metadata = record.metadata ?? {};
    setEditing(record);
    setForm({
      code: metadataText(metadata, 'pon_code'),
      title: record.title,
      document_type: metadataText(metadata, 'document_type') || 'Procedimiento',
      version: metadataText(metadata, 'version') || '1.0',
      process: metadataText(metadata, 'process'),
      objective: metadataText(metadata, 'objective'),
      scope: metadataText(metadata, 'scope'),
      responsibilities: metadataText(metadata, 'responsibilities'),
      content: metadataText(metadata, 'content'),
      records: metadataText(metadata, 'records'),
      approved_by: metadataText(metadata, 'approved_by'),
      approval_date: record.start_date ?? '',
      status: record.status,
      file: null,
    });
    setSteps(metadataSteps(metadata));
    setError(null);
    setModalOpen(true);
  }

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
    if (!response.ok) throw new Error('No se pudo subir el PDF del PON.');
    return signed.path;
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!form.title.trim()) {
      setError('Escribe el nombre del procedimiento.');
      return;
    }
    if (!form.code.trim()) {
      setError('Escribe el código del PON.');
      return;
    }
    try {
      let evidencePath = editing?.evidence_path ?? null;
      let evidenceName = editing?.evidence_name ?? null;
      if (form.file) {
        evidencePath = await uploadPdf(form.file);
        evidenceName = form.file.name;
      }
      const metadata = {
        ...(editing?.metadata ?? {}),
        pon_code: form.code.trim(),
        document_type: form.document_type,
        version: form.version.trim(),
        process: form.process.trim(),
        objective: form.objective.trim(),
        scope: form.scope.trim(),
        responsibilities: form.responsibilities.trim(),
        content: form.content.trim(),
        records: form.records.trim(),
        approved_by: form.approved_by.trim(),
        approval_date: form.approval_date || null,
        steps: steps.filter(
          (step) =>
            step.step.trim() ||
            step.phase.trim() ||
            step.description.trim() ||
            step.responsible.trim() ||
            step.record.trim(),
        ),
      };
      const progress =
        form.status === 'completed' || form.status === 'verified'
          ? 100
          : form.status === 'in_progress'
            ? 50
            : 10;
      const body = {
        record_type: 'procedimiento' as const,
        standard_codes: ['4.2.3'],
        title: form.title.trim(),
        description:
          form.objective.trim() ||
          form.content.trim().slice(0, 240) ||
          'Procedimiento operativo normalizado.',
        start_date: form.approval_date || null,
        status: form.status as
          'planned' | 'in_progress' | 'completed' | 'verified' | 'cancelled',
        progress,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        metadata,
      };
      if (editing) {
        await updateRecord({ id: editing.id, body }).unwrap();
        setNotice(
          'PON actualizado. La autoevaluación se actualizará al consultarla.',
        );
      } else {
        await createRecord(body).unwrap();
        setNotice('PON creado y vinculado al estándar 4.2.3.');
      }
      setModalOpen(false);
      setEditing(null);
      await refetch();
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el PON.'));
    }
  }

  async function handleDelete(record: SstManagementRecord) {
    if (!(await confirmAction(`¿Eliminar el PON "${record.title}"?`))) return;
    setError(null);
    try {
      await deleteRecord(record.id).unwrap();
      setNotice('PON eliminado.');
      await refetch();
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar el PON.'));
    }
  }

  function printPon(record: SstManagementRecord) {
    const metadata = record.metadata ?? {};
    const ponSteps = metadataSteps(metadata);
    const stepsHtml = ponSteps
      .map(
        (step, index) => `
          <tr>
            <td>${escapeHtml(step.phase || 'Durante')}</td>
            <td>${escapeHtml(step.step || String(index + 1))}</td>
            <td>${escapeHtml(step.description)}</td>
            <td>${escapeHtml(step.responsible)}</td>
            <td>${escapeHtml(step.record)}</td>
          </tr>`,
      )
      .join('');
    const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(record.title)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 36px; color: #111827; font-size: 12px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 18px 0 6px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; }
  .meta { color: #4b5563; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #d1d5db; padding: 6px; vertical-align: top; text-align: left; }
  th { background: #f3f4f6; }
  .sign { margin-top: 36px; display: flex; gap: 60px; }
  .sign div { flex: 1; border-top: 1px solid #111827; padding-top: 6px; }
  pre { white-space: pre-wrap; font-family: Arial, sans-serif; }
</style>
</head>
<body>
  <h1>${escapeHtml(record.title)}</h1>
  <div class="meta">
    Código: ${escapeHtml(metadataText(metadata, 'pon_code') || 'Sin código')} ·
    Versión: ${escapeHtml(metadataText(metadata, 'version') || '1.0')} ·
    Proceso: ${escapeHtml(metadataText(metadata, 'process') || 'General')} ·
    Aprobación: ${formatDateOnly(record.start_date)}
  </div>
  <h2>Objetivo</h2>
  <p>${escapeHtml(metadataText(metadata, 'objective') || 'Sin objetivo registrado.')}</p>
  <h2>Alcance</h2>
  <p>${escapeHtml(metadataText(metadata, 'scope') || 'Sin alcance registrado.')}</p>
  <h2>Responsabilidades</h2>
  <p>${escapeHtml(metadataText(metadata, 'responsibilities') || 'Sin responsabilidades registradas.')}</p>
  <h2>Desarrollo del procedimiento</h2>
  <p>${escapeHtml(metadataText(metadata, 'content') || 'Sin desarrollo registrado.')}</p>
  ${ponSteps.length > 0 ? `<h2>Pasos</h2><table><thead><tr><th>Fase</th><th>Paso</th><th>Descripción</th><th>Responsable</th><th>Registro</th></tr></thead><tbody>${stepsHtml}</tbody></table>` : ''}
  <h2>Registros</h2>
  <p>${escapeHtml(metadataText(metadata, 'records') || 'Sin registros asociados.')}</p>
  <div class="sign">
    <div>Elaboró: ${escapeHtml(metadataText(metadata, 'approved_by') || 'Responsable SST')}</div>
    <div>Aprobó: Gerencia</div>
  </div>
</body>
</html>`;
    const popup = window.open('', '_blank');
    if (!popup) return;
    popup.opener = null;
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
  }

  return (
    <section className="form-section standard-panel">
      <div className="form-section-heading">
        <div>
          <span className="module-chip">SST · Seguridad industrial</span>
          <h3>Procedimientos operativos normalizados (PON)</h3>
          <p>
            Crea los procedimientos, instructivos, fichas y protocolos propios
            de la empresa. Cada PON queda vinculado al estándar 4.2.3, con
            versión, pasos, responsables, registros, aprobación y PDF.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst/mejora?type=procedimiento&standard=4.2.3"
            className="button button--ghost button--small"
          >
            Ver en Planes y mejora
          </Link>
          {canEdit && (
            <button
              type="button"
              className="button button--primary"
              onClick={openCreate}
            >
              Nuevo PON
            </button>
          )}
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
      {!canEdit && (
        <Alert tone="info">
          Necesitas el permiso sst.manage y una autoevaluación abierta para
          crear o editar PON.
        </Alert>
      )}

      <div className="stats-grid">
        <article className="stat-card stat-card--module">
          <span className="stat-label">PON registrados</span>
          <strong className="stat-value">{records.length}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Aprobados</span>
          <strong className="stat-value">{approved}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Borradores / en revisión</span>
          <strong className="stat-value">{drafts}</strong>
        </article>
      </div>

      {isLoading && <p className="table-secondary">Cargando PON…</p>}
      {isError && <Alert tone="error">No se pudieron cargar los PON.</Alert>}
      {!isLoading && !isError && records.length === 0 && (
        <Alert tone="info">
          Aún no hay procedimientos propios. Crea el primer PON con el botón
          <strong> Nuevo PON</strong>; también puedes cargar el ejemplo de la
          matriz 4.2.3.
        </Alert>
      )}

      {records.length > 0 && (
        <RecordViews
          title="Procedimientos operativos"
          grid="pon-grid"
          columns={[
            'Estado',
            'Procedimiento',
            'Versión',
            'Objetivo',
            'Acciones',
          ]}
        >
          {(matrix) =>
            records.map((record) => {
              const cellEstado = (
                <div className="pon-card__head">
                  <span className="badge badge--sst">
                    {metadataText(record.metadata, 'pon_code') || 'PON'}
                  </span>
                  <span className="badge badge--none">
                    {metadataText(record.metadata, 'document_type') ||
                      'Procedimiento'}
                  </span>
                  <span
                    className={
                      ['completed', 'verified'].includes(record.status)
                        ? 'badge badge--self-compliant'
                        : record.status === 'in_progress'
                          ? 'badge badge--self-partial'
                          : 'badge badge--self-pending'
                    }
                  >
                    {STATUS_LABELS[record.status] ?? record.status}
                  </span>
                </div>
              );
              const cellProcedimiento = <h4>{record.title}</h4>;
              const cellVersion = (
                <p className="table-secondary">
                  Versión {metadataText(record.metadata, 'version') || '1.0'} ·{' '}
                  {metadataText(record.metadata, 'process') ||
                    'Proceso general'}{' '}
                  · {formatDateOnly(record.start_date)}
                </p>
              );
              const cellObjetivo = (
                <p>
                  {metadataText(record.metadata, 'objective') ||
                    record.description ||
                    'Sin objetivo registrado.'}
                </p>
              );
              const cellAcciones = (
                <div className="pon-card__footer">
                  {canEdit && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => openEdit(record)}
                    >
                      Abrir / editar
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => printPon(record)}
                  >
                    Imprimir
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      disabled={deleteState.isLoading}
                      onClick={() => void handleDelete(record)}
                    >
                      Eliminar
                    </button>
                  )}
                </div>
              );
              return matrix ? (
                <tr key={record.id}>
                  <td>{cellEstado}</td>
                  <td>{cellProcedimiento}</td>
                  <td>{cellVersion}</td>
                  <td>{cellObjetivo}</td>
                  <td>{cellAcciones}</td>
                </tr>
              ) : (
                <article key={record.id} className="pon-card">
                  {cellEstado}
                  {cellProcedimiento}
                  {cellVersion}
                  {cellObjetivo}
                  {cellAcciones}
                </article>
              );
            })
          }
        </RecordViews>
      )}

      <FullScreenView
        open={modalOpen}
        title={editing ? 'Editar PON' : 'Nuevo PON'}
        eyebrow="SST · 4.2.3 Procedimientos y protocolos"
        onClose={() => setModalOpen(false)}
        wide
      >
        <form className="form-section" onSubmit={handleSave}>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Código del PON *</span>
              <input
                className="input"
                value={form.code}
                onChange={(event) => updateForm({ code: event.target.value })}
                placeholder="Ej. PON-SST-001"
              />
            </label>
            <label className="field">
              <span>Versión</span>
              <input
                className="input"
                value={form.version}
                onChange={(event) =>
                  updateForm({ version: event.target.value })
                }
                placeholder="Ej. 1.0"
              />
            </label>
            <label className="field">
              <span>Tipo de documento</span>
              <select
                className="input"
                value={form.document_type}
                onChange={(event) =>
                  updateForm({ document_type: event.target.value })
                }
              >
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Nombre del procedimiento *</span>
              <input
                className="input"
                value={form.title}
                onChange={(event) => updateForm({ title: event.target.value })}
                placeholder="Ej. Procedimiento de trabajo en alturas"
              />
            </label>
            <label className="field">
              <span>Proceso o área</span>
              <input
                className="input"
                value={form.process}
                onChange={(event) =>
                  updateForm({ process: event.target.value })
                }
                placeholder="Ej. Mantenimiento"
              />
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={form.status}
                onChange={(event) => updateForm({ status: event.target.value })}
              >
                <option value="planned">Borrador</option>
                <option value="in_progress">En revisión</option>
                <option value="completed">Aprobado</option>
                <option value="cancelled">Obsoleto</option>
              </select>
            </label>
            <label className="field">
              <span>Fecha de aprobación</span>
              <input
                className="input"
                type="date"
                value={form.approval_date}
                onChange={(event) =>
                  updateForm({ approval_date: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Aprobado por</span>
              <input
                className="input"
                value={form.approved_by}
                onChange={(event) =>
                  updateForm({ approved_by: event.target.value })
                }
                placeholder="Ej. Gerencia / Responsable SST"
              />
            </label>
            <label className="field">
              <span>PDF del PON</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  updateForm({ file: event.target.files?.[0] ?? null })
                }
              />
              <span className="form-note">
                {editing?.evidence_name
                  ? `Actual: ${editing.evidence_name}. Sube otro PDF para reemplazarlo.`
                  : 'Opcional; se adjunta como evidencia del estándar.'}
              </span>
            </label>
          </div>

          <label className="field">
            <span>Objetivo</span>
            <textarea
              className="input"
              rows={2}
              value={form.objective}
              onChange={(event) =>
                updateForm({ objective: event.target.value })
              }
              placeholder="Describe para qué existe el procedimiento."
            />
          </label>
          <label className="field">
            <span>Alcance</span>
            <textarea
              className="input"
              rows={2}
              value={form.scope}
              onChange={(event) => updateForm({ scope: event.target.value })}
              placeholder="Áreas, cargos, sedes y actividades cubiertas."
            />
          </label>
          <label className="field">
            <span>Responsabilidades</span>
            <textarea
              className="input"
              rows={3}
              value={form.responsibilities}
              onChange={(event) =>
                updateForm({ responsibilities: event.target.value })
              }
              placeholder="Quién elabora, aprueba, ejecuta y verifica."
            />
          </label>
          <label className="field">
            <span>Desarrollo del procedimiento</span>
            <textarea
              className="input"
              rows={6}
              value={form.content}
              onChange={(event) => updateForm({ content: event.target.value })}
              placeholder="Describe la secuencia general, los controles y las precauciones."
            />
          </label>

          <div className="field">
            <span>Pasos del procedimiento</span>
            <div className="pon-steps">
              {steps.map((step, index) => (
                <div className="pon-step-row" key={index}>
                  <select
                    className="input"
                    value={step.phase || 'Durante'}
                    onChange={(event) =>
                      updateStep(index, { phase: event.target.value })
                    }
                    aria-label={`Fase del paso ${index + 1}`}
                  >
                    <option value="Antes">Antes</option>
                    <option value="Durante">Durante</option>
                    <option value="Después">Después</option>
                  </select>
                  <input
                    className="input"
                    value={step.step}
                    onChange={(event) =>
                      updateStep(index, { step: event.target.value })
                    }
                    placeholder="Paso"
                    aria-label={`Número del paso ${index + 1}`}
                  />
                  <textarea
                    className="input"
                    rows={2}
                    value={step.description}
                    onChange={(event) =>
                      updateStep(index, { description: event.target.value })
                    }
                    placeholder="Descripción del paso"
                    aria-label={`Descripción del paso ${index + 1}`}
                  />
                  <input
                    className="input"
                    value={step.responsible}
                    onChange={(event) =>
                      updateStep(index, { responsible: event.target.value })
                    }
                    placeholder="Responsable"
                    aria-label={`Responsable del paso ${index + 1}`}
                  />
                  <input
                    className="input"
                    value={step.record}
                    onChange={(event) =>
                      updateStep(index, { record: event.target.value })
                    }
                    placeholder="Registro / evidencia"
                    aria-label={`Registro del paso ${index + 1}`}
                  />
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() =>
                      setSteps((current) =>
                        current.filter((_, stepIndex) => stepIndex !== index),
                      )
                    }
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setSteps(templateSteps(form.document_type))}
              >
                Cargar plantilla sugerida de {form.document_type.toLowerCase()}
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() =>
                  setSteps((current) => [
                    ...current,
                    {
                      step: String(current.length + 1),
                      phase: 'Durante',
                      description: '',
                      responsible: '',
                      record: '',
                    },
                  ])
                }
              >
                + Agregar paso
              </button>
            </div>
          </div>

          <label className="field">
            <span>Registros asociados</span>
            <textarea
              className="input"
              rows={2}
              value={form.records}
              onChange={(event) => updateForm({ records: event.target.value })}
              placeholder="Formatos, actas, listas de chequeo o evidencias que genera el PON."
            />
          </label>

          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              data-standard-save="primary"
              disabled={createState.isLoading || updateState.isLoading}
            >
              {createState.isLoading || updateState.isLoading
                ? 'Guardando…'
                : 'Guardar PON'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
