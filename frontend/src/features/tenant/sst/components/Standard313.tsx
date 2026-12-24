import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { confirmAction, promptAction } from '../../../../lib/confirm';
import { queryErrorMessage } from '../../../../lib/api';
import { formatDateOnly, formatDateTime } from '../../../../lib/format';
import {
  useGetEppOverviewQuery,
  useGetProfesiogramsQuery,
} from '../../../api/tenantApi';
import { OpenFileButton } from '../../OpenFileButton';
import type { StandardComponentProps } from '../standardComponentTypes';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { StandardSupportPanels } from '../StandardSupportPanels';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useReportStandardDirty } from '../StandardDirtyContext';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { newMatrixRowId } from '../matrices/matrixUtils';
import {
  buildProfileInfoPayload,
  loadProfileInfo,
  newProfileInfoRow,
  profileInfoStats,
  splitProfileList,
  validateProfileInfo,
  type ProfileCustomColumn,
  type ProfileInfoMeta,
  type ProfileInfoRow,
} from '../profileInfo';
import { ProfileInfoView } from '../ProfileInfoView';

const template = getStandardMatrixTemplate('3.1.3');

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

function riskTone(value: string): string {
  const text = value.toLowerCase();
  if (text.includes('biol')) return 'profile-chip--bio';
  if (text.includes('quim')) return 'profile-chip--chem';
  if (text.includes('psico')) return 'profile-chip--psycho';
  if (text.includes('ergon') || text.includes('biomec')) {
    return 'profile-chip--ergo';
  }
  if (
    text.includes('fisic') ||
    text.includes('ruido') ||
    text.includes('ilumin') ||
    text.includes('temper') ||
    text.includes('vibra') ||
    text.includes('radia')
  ) {
    return 'profile-chip--physical';
  }
  return 'profile-chip--neutral';
}

function ChipList({
  value,
  tone,
  max = 3,
  empty = 'Sin datos',
}: {
  value: string;
  tone: (value: string) => string;
  max?: number;
  empty?: string;
}) {
  const items = splitProfileList(value);
  if (items.length === 0) {
    return <span className="table-secondary">{empty}</span>;
  }
  return (
    <div className="profile-chips">
      {items.slice(0, max).map((item) => (
        <span key={item} className={`profile-chip ${tone(item)}`}>
          {item}
        </span>
      ))}
      {items.length > max && (
        <span className="profile-chip profile-chip--more">
          +{items.length - max}
        </span>
      )}
    </div>
  );
}

function sentLabel(row: ProfileInfoRow, fallback: string): string {
  return row.sent_date || fallback;
}

export function Standard313({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { uploadPdf } = useStandardEvidenceUpload();
  const { data: profesiograms, isLoading: loadingProfesiograms, isError: profesiogramsError } =
    useGetProfesiogramsQuery();
  const { data: epp, isLoading: loadingEpp } = useGetEppOverviewQuery();
  const canEdit = canManage && workspace.can_edit;
  const lastLoaded = useRef<string | null>(null);
  const previousProfileRefs = useRef<Set<string>>(new Set());
  const dismissedProfileRefs = useRef<Set<string>>(new Set());
  const [meta, setMeta] = useState<ProfileInfoMeta>(
    () => loadProfileInfo(form.payload).meta,
  );
  const [rows, setRows] = useState<ProfileInfoRow[]>(
    () => loadProfileInfo(form.payload).rows,
  );
  const [customColumns, setCustomColumns] = useState<ProfileCustomColumn[]>(
    () => loadProfileInfo(form.payload).customColumns,
  );
  const [dirty, setDirty] = useState(false);
  useReportStandardDirty('profiles:3.1.3', dirty);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ProfileInfoRow | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [search, setSearch] = useState('');
  const [eppFilter, setEppFilter] = useState('');
  const [sentFilter, setSentFilter] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    const key = workspace.record?.updated_at ?? 'new';
    if (lastLoaded.current === key) return;
    lastLoaded.current = key;
    const loaded = loadProfileInfo(workspace.record?.payload ?? {});
    setMeta(loaded.meta);
    setRows(loaded.rows);
    setCustomColumns(loaded.customColumns);
    setDirty(false);
  }, [workspace.record?.payload, workspace.record?.updated_at]);

  const seedRows = useMemo<ProfileInfoRow[]>(() => {
    if (!profesiograms || loadingEpp) return [];
    const positionNames = new Map(
      profesiograms.positions.map((position) => [position.id, position.name]),
    );
    const eppByPosition = new Map<string, string[]>();
    for (const item of epp?.matrix ?? []) {
      const current = eppByPosition.get(item.position_id) ?? [];
      current.push(item.epp_name);
      eppByPosition.set(item.position_id, current);
    }
    return profesiograms.profesiograms
      .filter((profesiogram) => profesiogram.status !== 'inactive')
      .map((profesiogram) => {
        const position =
          positionNames.get(profesiogram.position_id) ??
          profesiogram.risks[0]?.position_name ??
          'Cargo sin nombre';
        const tasks = unique(profesiogram.risks.map((risk) => risk.task));
        const environments = unique(
          profesiogram.risks.map((risk) => risk.area_name),
        );
        const risks = unique(
          profesiogram.risks.map(
            (risk) =>
              `${risk.hazard_name} (${risk.factor}, ${risk.risk_level})`,
          ),
        );
        const eppNames = unique(
          eppByPosition.get(profesiogram.position_id) ?? [],
        );
        const exams = profesiogram.exams
          .map(
            (exam) =>
              `${exam.exam_type}${exam.frequency_months ? ` cada ${exam.frequency_months} meses` : ''}`,
          )
          .join('; ');
        return {
          ...newProfileInfoRow(),
          id: newMatrixRowId(),
          source_ref: `profesiogram:${profesiogram.id}`,
          position,
          tasks: tasks.join('; '),
          environment: environments.join('; '),
          risks: risks.join('; '),
          epp: eppNames.join('; '),
          restrictions:
            profesiogram.notes ??
            (exams ? `Exámenes del profesiograma: ${exams}` : ''),
          doctor: 'Médico o IPS ocupacional',
          sent_date: profesiogram.effective_from,
          evidence: `Profesiograma v${profesiogram.version} · ${profesiogram.status}`,
        };
      });
  }, [epp?.matrix, loadingEpp, profesiograms]);

  const hasStoredMatrix = Array.isArray(
    workspace.record?.payload?.matrix_rows,
  );

  const profileKey = (row: ProfileInfoRow) =>
    row.source_ref?.trim() ||
    `position:${row.position.trim().toLowerCase()}`;

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    if (!canEdit) return;

    // Primera carga sin matriz guardada: siembra el profesiograma completo.
    if (
      rows.length === 0 &&
      !hasStoredMatrix &&
      seedRows.length > 0 &&
      dismissedProfileRefs.current.size === 0
    ) {
      setRows(seedRows);
      setDirty(true);
      setNotice(
        `Se cargaron automáticamente ${seedRows.length} perfil(es) desde los perfiles de cargo y el profesiograma. Revisa y guarda el avance.`,
      );
      return;
    }

    const currentKeys = new Set(
      rows.map(profileKey).filter((value): value is string => Boolean(value)),
    );
    for (const ref of previousProfileRefs.current) {
      if (!currentKeys.has(ref)) dismissedProfileRefs.current.add(ref);
    }
    previousProfileRefs.current = currentKeys;

    const missing = seedRows.filter((row) => {
      const key = profileKey(row);
      return (
        Boolean(key) &&
        !currentKeys.has(key) &&
        !dismissedProfileRefs.current.has(key)
      );
    });
    if (missing.length === 0) return;
    setRows((current) => [...current, ...missing]);
    setDirty(true);
    setNotice(
      `Se agregaron automáticamente ${missing.length} perfil(es) desde el profesiograma. Revisa y guarda el avance.`,
    );
  }, [canEdit, hasStoredMatrix, rows, seedRows]);

  const stats = useMemo(
    () => profileInfoStats(rows, meta.sharedDate, meta.medicalProvider),
    [meta.medicalProvider, meta.sharedDate, rows],
  );

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      const eppCount = splitProfileList(row.epp).length;
      if (eppFilter === 'with' && eppCount === 0) return false;
      if (eppFilter === 'without' && eppCount > 0) return false;
      const sent = sentLabel(row, meta.sharedDate);
      if (sentFilter === 'sent' && !sent) return false;
      if (sentFilter === 'pending' && sent) return false;
      if (!term) return true;
      return [
        row.position,
        row.tasks,
        row.environment,
        row.risks,
        row.epp,
        row.restrictions,
        row.doctor,
        row.evidence,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [eppFilter, meta.sharedDate, rows, search, sentFilter]);

  if (!template) return null;

  function updateMeta<K extends keyof ProfileInfoMeta>(
    key: K,
    value: ProfileInfoMeta[K],
  ) {
    setMeta((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }

  function openNew() {
    setEditing(null);
    setViewOnly(false);
    setEditorKey((current) => current + 1);
    setEditorOpen(true);
  }

  function openEdit(row: ProfileInfoRow) {
    setEditing(row);
    setViewOnly(false);
    setEditorKey((current) => current + 1);
    setEditorOpen(true);
  }

  function openView(row: ProfileInfoRow) {
    setEditing(row);
    setViewOnly(true);
    setEditorKey((current) => current + 1);
    setEditorOpen(true);
  }

  async function persistProfiles(
    nextMeta: ProfileInfoMeta,
    nextRows: ProfileInfoRow[],
    nextCustomColumns: ProfileCustomColumn[],
    complete: boolean,
    successMessage?: string,
  ): Promise<boolean> {
    if (!template) return false;
    setError(null);
    setNotice(null);
    if (complete) {
      const validation = validateProfileInfo(nextMeta, nextRows);
      if (validation.length > 0) {
        setError(validation.join(' '));
        return false;
      }
    }
    const payload = buildProfileInfoPayload(
      form.payload,
      nextMeta,
      nextRows,
      template.columns,
      nextCustomColumns,
    );
    setSavingPlan(true);
    try {
      await form.saveRecord({
        payload,
        status: complete ? 'complete' : 'in_progress',
        summary: String(payload.matrix_summary ?? ''),
      });
      setMeta(nextMeta);
      setRows(nextRows);
      setCustomColumns(nextCustomColumns);
      setDirty(false);
      setNotice(
        successMessage ??
          (complete
            ? 'Información de los perfiles guardada como completa.'
            : 'Avance de los perfiles guardado.'),
      );
      return true;
    } catch (err) {
      setError(
        queryErrorMessage(
          err,
          'No se pudo guardar la información de los perfiles de cargo.',
        ),
      );
      return false;
    } finally {
      setSavingPlan(false);
    }
  }

  async function saveRow(
    row: ProfileInfoRow,
    evidenceFile: File | null,
  ): Promise<string | null> {
    if (!canEdit) {
      return 'No tienes permiso para editar los perfiles de cargo.';
    }
    const next = {
      ...row,
      doctor: row.doctor.trim() || meta.medicalProvider.trim(),
      sent_date: row.sent_date || meta.sharedDate,
    };
    if (evidenceFile) {
      try {
        const path = await uploadPdf(evidenceFile);
        next.evidence_path = path;
        next.evidence_name = evidenceFile.name;
      } catch (err) {
        return queryErrorMessage(
          err,
          'No se pudo subir el PDF de la evidencia.',
        );
      }
    }
    const exists = rows.some((item) => item.id === next.id);
    const nextRows = exists
      ? rows.map((item) => (item.id === next.id ? next : item))
      : [...rows, next];
    const saved = await persistProfiles(
      meta,
      nextRows,
      customColumns,
      false,
      exists
        ? 'Perfil de cargo actualizado.'
        : 'Perfil de cargo agregado.',
    );
    return saved
      ? null
      : (form.error ?? error ?? 'No se pudo guardar el perfil de cargo.');
  }

  async function deleteRow(row: ProfileInfoRow) {
    if (!canEdit) return;
    const confirmed = await confirmAction(
      `¿Eliminar el perfil del cargo "${row.position}"?`,
    );
    if (!confirmed) return;
    await persistProfiles(
      meta,
      rows.filter((item) => item.id !== row.id),
      customColumns,
      false,
      'Perfil de cargo eliminado.',
    );
  }

  async function addCustomColumn() {
    if (!canEdit) return;
    const label = await promptAction({
      title: 'Agregar columna',
      message:
        'Escribe el nombre de la nueva columna. Se agregará a la tabla y al formulario de cada perfil de cargo.',
      inputLabel: 'Nombre de la columna',
      inputPlaceholder: 'Ej.: Nivel de exposición, Observaciones, Código',
      confirmLabel: 'Agregar columna',
    });
    if (!label?.trim()) return;
    const id = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await persistProfiles(
      meta,
      rows,
      [...customColumns, { id, label: label.trim() }],
      false,
      'Columna agregada a la tabla de perfiles.',
    );
  }

  async function renameCustomColumn(column: ProfileCustomColumn) {
    if (!canEdit) return;
    const label = await promptAction({
      title: 'Editar columna',
      message: 'Cambia el nombre de la columna. Los valores existentes se conservan.',
      inputLabel: 'Nombre de la columna',
      defaultValue: column.label,
      confirmLabel: 'Guardar columna',
    });
    if (!label?.trim() || label.trim() === column.label) return;
    await persistProfiles(
      meta,
      rows,
      customColumns.map((item) =>
        item.id === column.id ? { ...item, label: label.trim() } : item,
      ),
      false,
      'Nombre de la columna actualizado.',
    );
  }

  async function deleteCustomColumn(column: ProfileCustomColumn) {
    if (!canEdit) return;
    const confirmed = await confirmAction({
      message: `¿Eliminar la columna "${column.label}" y todos sus valores?`,
      tone: 'danger',
    });
    if (!confirmed) return;
    const nextRows = rows.map((row) => {
      const custom = { ...row.custom };
      delete custom[column.id];
      return { ...row, custom };
    });
    await persistProfiles(
      meta,
      nextRows,
      customColumns.filter((item) => item.id !== column.id),
      false,
      'Columna eliminada de la tabla de perfiles.',
    );
  }

  function handleSave(complete: boolean) {
    void persistProfiles(meta, rows, customColumns, complete);
  }

  return (
    <>
      <StandardRecordMeta
        form={form}
        canEdit={canEdit}
        showSummary={false}
      />

      <section
        className="form-section standard-panel profile-info"
        aria-labelledby="profile-info-title"
      >
        <div className="annual-plan-hero profile-info-hero">
          <div>
            <span className="eyebrow">SST · Estándar 3.1.3</span>
            <h3 id="profile-info-title">
              Información al médico de los perfiles de cargo
            </h3>
            <p>
              Entrega al médico o IPS el cargo, las tareas, el medio donde se
              ejecuta la labor, los riesgos, los EPP y las restricciones. La
              tabla reemplaza la matriz plana y conserva el mismo registro del
              estándar.
            </p>
            {seedRows.length > 0 && (
              <div className="row-actions" style={{ marginTop: 8 }}>
                <span className="badge badge--none">
                  {seedRows.length} perfiles del profesiograma se cargan
                  automáticamente
                </span>
                {loadingProfesiograms && (
                  <span className="badge badge--self-pending">
                    Consultando profesiograma…
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="row-actions">
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => void addCustomColumn()}
                >
                  Agregar columna
                </button>
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={openNew}
                >
                  Nuevo perfil
                </button>
              </>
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
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {profesiogramsError && (
          <Alert tone="warning">
            No se pudo consultar el profesiograma. Puedes agregar los perfiles
            manualmente con <strong>Nuevo perfil</strong>.
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada: la tabla quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para editar los perfiles de cargo.'}
          </Alert>
        )}

        <div className="profile-info-meta">
          <label className="field">
            <span>Médico o IPS *</span>
            <input
              className="input"
              value={meta.medicalProvider}
              disabled={!canEdit}
              maxLength={180}
              placeholder="Ej.: IPS ocupacional · Dr. Pérez"
              onChange={(event) =>
                updateMeta('medicalProvider', event.target.value)
              }
            />
          </label>
          <label className="field">
            <span>Fecha de envío *</span>
            <input
              className="input"
              type="date"
              value={meta.sharedDate}
              disabled={!canEdit}
              onChange={(event) => updateMeta('sharedDate', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Observaciones del envío</span>
            <textarea
              className="input"
              rows={2}
              value={meta.observations}
              disabled={!canEdit}
              maxLength={2000}
              placeholder="Ej.: Se envía por correo certificado con acuse de recibido."
              onChange={(event) =>
                updateMeta('observations', event.target.value)
              }
            />
          </label>
        </div>

        <div className="stats-grid annual-plan-stats">
          <article className="stat-card stat-card--module">
            <span className="stat-label">Perfiles de cargo</span>
            <strong className="stat-value">{stats.total}</strong>
            <span className="stat-hint">Cargos con información</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Enviados al médico</span>
            <strong className="stat-value">{stats.sent}</strong>
            <span className="stat-hint">
              {stats.total > 0
                ? `${Math.round((stats.sent / stats.total) * 100)} % del total`
                : 'Sin perfiles'}
            </span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Con EPP</span>
            <strong className="stat-value">{stats.withEpp}</strong>
            <span className="stat-hint">Perfiles con EPP asignado</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Con restricciones</span>
            <strong className="stat-value">{stats.withRestrictions}</strong>
            <span className="stat-hint">Recomendaciones registradas</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Médicos / IPS</span>
            <strong className="stat-value">{stats.providers}</strong>
            <span className="stat-hint">Destinatarios diferentes</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Con evidencia</span>
            <strong className="stat-value">{stats.withEvidence}</strong>
            <span className="stat-hint">Soportes del envío</span>
          </article>
        </div>

        <div className="profile-info-toolbar">
          <label className="field">
            <span>Buscar perfil</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cargo, tarea, riesgo, EPP o médico"
            />
          </label>
          <label className="field field--compact">
            <span>EPP</span>
            <select
              className="input"
              value={eppFilter}
              onChange={(event) => setEppFilter(event.target.value)}
            >
              <option value="">Todos</option>
              <option value="with">Con EPP</option>
              <option value="without">Sin EPP</option>
            </select>
          </label>
          <label className="field field--compact">
            <span>Envío</span>
            <select
              className="input"
              value={sentFilter}
              onChange={(event) => setSentFilter(event.target.value)}
            >
              <option value="">Todos</option>
              <option value="sent">Enviados</option>
              <option value="pending">Pendientes</option>
            </select>
          </label>
          <span className="table-secondary profile-info-toolbar__count">
            {filteredRows.length} de {rows.length} perfiles
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="empty-state empty-state--compact annual-plan-empty">
            <h3>Aún no hay perfiles de cargo</h3>
            <p>
              Los perfiles del profesiograma se cargan automáticamente. Si
              todavía no hay profesiograma, crea el primero manualmente. La
              tabla mostrará tareas, riesgos, EPP, restricciones y evidencia
              para el médico ocupacional.
            </p>
            <div className="row-actions">
              {canEdit && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={openNew}
                >
                  Nuevo perfil
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="table-wrap profile-info-table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide profile-info-table">
              <thead>
                <tr>
                  <th>Perfil de cargo</th>
                  <th>Riesgos</th>
                  <th>EPP</th>
                  <th>Restricciones</th>
                  <th>Envío al médico</th>
                  <th>Evidencia</th>
                  {customColumns.map((column) => (
                    <th key={column.id}>
                      <div className="profile-custom-head">
                        <span>{column.label}</span>
                        {canEdit && (
                          <div className="profile-custom-head__actions">
                            <button
                              type="button"
                              className="profile-column-action"
                              title="Editar columna"
                              aria-label={`Editar columna ${column.label}`}
                              onClick={() => void renameCustomColumn(column)}
                            >
                              ✎
                            </button>
                            <button
                              type="button"
                              className="profile-column-action profile-column-action--danger"
                              title="Eliminar columna"
                              aria-label={`Eliminar columna ${column.label}`}
                              onClick={() => void deleteCustomColumn(column)}
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    </th>
                  ))}
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={7 + customColumns.length}>
                      <span className="table-secondary">
                        No hay perfiles que coincidan con los filtros.
                      </span>
                    </td>
                  </tr>
                )}
                {filteredRows.map((row) => {
                  const sent = sentLabel(row, meta.sharedDate);
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="table-primary">{row.position}</div>
                        {row.tasks && (
                          <div className="table-secondary">
                            <strong>Tareas:</strong> {row.tasks}
                          </div>
                        )}
                        {row.environment && (
                          <div className="table-secondary">
                            <strong>Medio:</strong> {row.environment}
                          </div>
                        )}
                      </td>
                      <td>
                        <ChipList
                          value={row.risks}
                          tone={riskTone}
                          empty="Sin riesgos registrados"
                        />
                      </td>
                      <td>
                        <ChipList
                          value={row.epp}
                          tone={() => 'profile-chip--epp'}
                          empty="No aplica EPP especial"
                        />
                      </td>
                      <td>
                        {row.restrictions ? (
                          <span className="table-secondary">
                            {row.restrictions.slice(0, 150)}
                          </span>
                        ) : (
                          <span className="table-secondary">
                            Sin restricciones
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="table-primary">
                          {row.doctor || meta.medicalProvider || 'Sin médico'}
                        </div>
                        {sent ? (
                          <div className="table-secondary">
                            {formatDateOnly(sent)}
                          </div>
                        ) : (
                          <span className="badge badge--self-pending">
                            Pendiente de envío
                          </span>
                        )}
                      </td>
                      <td>
                        {row.evidence && (
                          <div className="table-secondary">{row.evidence}</div>
                        )}
                        {row.evidence_path ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={row.evidence_path}
                            label={row.evidence_name || 'Abrir PDF'}
                          />
                        ) : (
                          !row.evidence && (
                            <span className="table-secondary">
                              Sin evidencia
                            </span>
                          )
                        )}
                      </td>
                      {customColumns.map((column) => (
                        <td key={column.id}>
                          {row.custom[column.id] ? (
                            row.custom[column.id]
                          ) : (
                            <span className="table-secondary">—</span>
                          )}
                        </td>
                      ))}
                      <td className="table-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openView(row)}
                          >
                            Ver
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => openEdit(row)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => void deleteRow(row)}
                              >
                                Eliminar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="annual-plan-save-bar">
          <span className="table-secondary">
            {dirty
              ? 'Hay cambios sin guardar en la información de los perfiles.'
              : `Última actualización: ${formatDateTime(workspace.record?.updated_at) || '—'}`}
          </span>
          <div className="row-actions">
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={form.saving || savingPlan}
                  data-standard-save="primary"
                  onClick={() => handleSave(false)}
                >
                  {form.saving || savingPlan
                    ? 'Guardando…'
                    : 'Guardar avance'}
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={form.saving || savingPlan}
                  data-standard-save="complete"
                  onClick={() => handleSave(true)}
                >
                  Guardar como completo
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />

      <ProfileInfoView
        key={`${editorOpen ? 'open' : 'closed'}-${editorKey}`}
        open={editorOpen}
        row={editing}
        canEdit={canEdit && !viewOnly}
        customColumns={customColumns}
        onClose={() => setEditorOpen(false)}
        onSave={saveRow}
      />
    </>
  );
}
