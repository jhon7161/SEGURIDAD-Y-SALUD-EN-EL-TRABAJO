import { useGuideContext } from './sst/useGuideContext';
import { GuideSuggestions } from './sst/GuideSuggestions';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useCreateSstParaclinicalMutation,
  useGetProfesiogramsQuery,
  useSaveProfesiogramMutation,
  type GtcRiskLevel,
  type SstExamType,
  type SstProfesiogram,
  type SstProfesiogramCompliance,
} from '../api/tenantApi';
import {
  downloadProfesiogramExcel,
  openProfesiogramPdf,
} from './profesiogramExport';

const EXAM_LABELS: Record<SstExamType, string> = {
  ingreso: 'Ingreso',
  periodica: 'Periódico',
  egreso: 'Egreso',
  post_incapacidad: 'Post-incapacidad',
  reubicacion: 'Reubicación',
};

const EXAM_ORDER: SstExamType[] = [
  'ingreso',
  'periodica',
  'egreso',
  'post_incapacidad',
  'reubicacion',
];

const LEVEL_LABELS: Record<GtcRiskLevel, string> = {
  aceptable: 'Aceptable',
  tolerable: 'Tolerable',
  moderado: 'Moderado',
  importante: 'Importante',
  intolerable: 'Intolerable',
};

const COMPLIANCE_LABELS: Record<string, string> = {
  sin_examen: 'Sin EMO',
  sin_proximo: 'Sin próximo control',
  vencido: 'Vencido',
  por_vencer: 'Por vencer',
  al_dia: 'Al día',
};

const COMPLIANCE_CLASSES: Record<string, string> = {
  sin_examen: 'badge--self-non-compliant',
  sin_proximo: 'badge--self-pending',
  vencido: 'badge--self-non-compliant',
  por_vencer: 'badge--self-partial',
  al_dia: 'badge--self-compliant',
};

const CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
};

interface ExamDraft {
  enabled: boolean;
  frequency_months: string;
  paraclinical_ids: string[];
}

function emptyExamDrafts(): Record<SstExamType, ExamDraft> {
  return {
    ingreso: { enabled: true, frequency_months: '', paraclinical_ids: [] },
    periodica: { enabled: true, frequency_months: '12', paraclinical_ids: [] },
    egreso: { enabled: true, frequency_months: '', paraclinical_ids: [] },
    post_incapacidad: {
      enabled: true,
      frequency_months: '',
      paraclinical_ids: [],
    },
    reubicacion: { enabled: true, frequency_months: '', paraclinical_ids: [] },
  };
}

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function findCompliance(
  rows: SstProfesiogramCompliance[],
  examStatus: string,
): number {
  return rows.filter((row) => row.exam_status === examStatus).length;
}

const EMPTY_LIST: never[] = [];

export function TenantProfesiogramPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;

  const { data, isLoading, isError } = useGetProfesiogramsQuery();
  const [saveProfesiogram, { isLoading: saving }] = useSaveProfesiogramMutation();
  const [createParaclinical, { isLoading: creatingParaclinical }] =
    useCreateSstParaclinicalMutation();

  const [selectedPositionId, setSelectedPositionId] = useState('');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderPositionId, setBuilderPositionId] = useState('');
  const guide = useGuideContext();
  const [effectiveFrom, setEffectiveFrom] = useState(todayLocal());
  const [notes, setNotes] = useState('');
  const [examDrafts, setExamDrafts] =
    useState<Record<SstExamType, ExamDraft>>(emptyExamDrafts);
  const [selectedRisks, setSelectedRisks] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [newExamTarget, setNewExamTarget] = useState<SstExamType | null>(null);
  const [newExamName, setNewExamName] = useState('');
  const [newExamCategory, setNewExamCategory] = useState('');
  const [newExamError, setNewExamError] = useState<string | null>(null);

  const positions = data?.positions ?? EMPTY_LIST;
  const profesiograms = data?.profesiograms ?? [];
  const compliance = data?.compliance ?? [];
  const paraclinicals = data?.paraclinicals ?? [];
  const risks = data?.risks ?? EMPTY_LIST;

  const filteredPositions = useMemo(
    () =>
      positions.filter((position) =>
        position.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [positions, search],
  );

  const activePositionId =
    selectedPositionId ||
    profesiograms[0]?.position_id ||
    positions[0]?.id ||
    '';

  const selectedProfesiogram: SstProfesiogram | undefined =
    profesiograms.find((item) => item.position_id === activePositionId);

  const selectedPosition = positions.find(
    (position) => position.id === activePositionId,
  );

  const positionCompliance = compliance.filter(
    (row) =>
      selectedProfesiogram &&
      row.position_id === selectedProfesiogram.position_id,
  );

  const relevantRisks = useMemo(() => {
    return risks.filter(risk => !risk.position_id || risk.position_id === builderPositionId);
  }, [risks, builderPositionId]);
  const unavailableRisks = selectedRisks.filter(id => !relevantRisks.some(risk => risk.id === id));

  function openBuilder(base?: SstProfesiogram) {
    const positionId =
      base?.position_id ??
      selectedProfesiogram?.position_id ??
      activePositionId ??
      positions[0]?.id ??
      '';
    cancelNewParaclinical();
    setBuilderPositionId(positionId);
    setEffectiveFrom(guide.accepts(todayLocal()) ? todayLocal() : '');
    setNotes(base?.notes ?? '');
    if (base) {
      const drafts = emptyExamDrafts();
      for (const exam of EXAM_ORDER) {
        const existing = base.exams.find((item) => item.exam_type === exam);
        drafts[exam] = {
          enabled: Boolean(existing),
          frequency_months: existing?.frequency_months
            ? String(existing.frequency_months)
            : drafts[exam].frequency_months,
          paraclinical_ids:
            existing?.paraclinicals.map((item) => item.id) ?? [],
        };
      }
      setExamDrafts(drafts);
      setSelectedRisks(base.risks.map((risk) => risk.id));
    } else {
      setExamDrafts(emptyExamDrafts());
      setSelectedRisks([]);
    }
    setFormError(null);
    setBuilderOpen(true);
  }

  function toggleExam(type: SstExamType) {
    setExamDrafts((prev) => ({
      ...prev,
      [type]: { ...prev[type], enabled: !prev[type].enabled },
    }));
  }

  function setFrequency(type: SstExamType, value: string) {
    setExamDrafts((prev) => ({
      ...prev,
      [type]: { ...prev[type], frequency_months: value },
    }));
  }

  function toggleParaclinical(type: SstExamType, paraclinicalId: string) {
    setExamDrafts((prev) => {
      const current = prev[type];
      const exists = current.paraclinical_ids.includes(paraclinicalId);
      return {
        ...prev,
        [type]: {
          ...current,
          paraclinical_ids: exists
            ? current.paraclinical_ids.filter((id) => id !== paraclinicalId)
            : [...current.paraclinical_ids, paraclinicalId],
        },
      };
    });
  }

  function openNewParaclinical(type: SstExamType) {
    setNewExamTarget(type);
    setNewExamName('');
    setNewExamCategory('');
    setNewExamError(null);
  }

  function cancelNewParaclinical() {
    setNewExamTarget(null);
    setNewExamName('');
    setNewExamCategory('');
    setNewExamError(null);
  }

  async function saveNewParaclinical(type: SstExamType) {
    const name = newExamName.trim();
    if (name.length < 2) {
      setNewExamError('Escribe un nombre de al menos 2 caracteres.');
      return;
    }
    setNewExamError(null);
    try {
      const created = await createParaclinical({
        name,
        category: newExamCategory.trim() || null,
      }).unwrap();
      setExamDrafts((prev) => {
        const current = prev[type];
        return {
          ...prev,
          [type]: {
            ...current,
            enabled: true,
            paraclinical_ids: current.paraclinical_ids.includes(created.id)
              ? current.paraclinical_ids
              : [...current.paraclinical_ids, created.id],
          },
        };
      });
      setNewExamTarget(null);
      setNewExamName('');
      setNewExamCategory('');
      setSuccess(`Examen "${created.name}" agregado al catálogo y seleccionado.`);
    } catch (err) {
      setNewExamError(
        queryErrorMessage(err, 'No se pudo agregar el examen personalizado.'),
      );
    }
  }

  function toggleRisk(riskId: string) {
    setSelectedRisks((prev) =>
      prev.includes(riskId)
        ? prev.filter((id) => id !== riskId)
        : [...prev, riskId],
    );
  }

  async function submitBuilder() {
    setFormError(null);
    if (!guide.accepts(effectiveFrom)) {
      setFormError('Indica la fecha de vigencia del profesiograma para ' + guide.year + '.');
      return;
    }
    if (!builderPositionId) {
      setFormError('Selecciona el cargo del profesiograma.');
      return;
    }
    if (unavailableRisks.length) {
      setFormError('Revisa y retira los riesgos no disponibles antes de guardar la nueva versión.');
      return;
    }
    const exams = EXAM_ORDER.filter(
      (type) => examDrafts[type].enabled,
    ).map((type) => ({
      exam_type: type,
      frequency_months: examDrafts[type].frequency_months
        ? Number(examDrafts[type].frequency_months)
        : null,
      is_required: true,
      paraclinical_ids: examDrafts[type].paraclinical_ids,
    }));
    if (exams.length === 0) {
      setFormError('Selecciona al menos un tipo de examen.');
      return;
    }
    try {
      await saveProfesiogram({
        position_id: builderPositionId,
        effective_from: effectiveFrom || undefined,
        notes: notes.trim() || null,
        exams,
        risk_ids: selectedRisks,
      }).unwrap();
      setBuilderOpen(false);
      setSuccess(
        'Nueva versión del profesiograma publicada. La versión anterior quedó retirada.',
      );
      setSelectedPositionId(builderPositionId);
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo guardar el profesiograma.'),
      );
    }
  }

  function handleExcelExport() {
    if (!data) return;
    setExportError(null);
    downloadProfesiogramExcel(data);
  }

  function handlePdfExport() {
    if (!data) return;
    setExportError(null);
    if (!openProfesiogramPdf(data)) {
      setExportError(
        'Permite las ventanas emergentes para abrir la vista de impresión y guardar el PDF.',
      );
    }
  }

  const summary = {
    positions: positions.length,
    profesiograms: profesiograms.length,
    noExam: findCompliance(compliance, 'sin_examen'),
    outdated:
      findCompliance(compliance, 'vencido') +
      findCompliance(compliance, 'por_vencer'),
    restrictions: compliance.filter((row) => row.has_restriction).length,
  };

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Profesiograma</span>
          <h2>Profesiograma por cargo y vigilancia médica</h2>
          <p>
            Exámenes de ingreso, periódicos, egreso, post-incapacidad y
            reubicación, con paraclínicos, riesgos asociados y seguimiento EMO.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          <Link
            to="/app/sst/salud?seccion=sve"
            className="button button--ghost button--small"
          >
            Abrir SVE
          </Link>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              disabled={positions.length === 0}
              onClick={() => openBuilder(selectedProfesiogram)}
            >
              {selectedProfesiogram ? 'Nueva versión' : 'Crear profesiograma'}
            </button>
          )}
        </div>
      </div>

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Cargos</span>
          <strong className="stat-value">{summary.positions}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Profesiogramas vigentes</span>
          <strong className="stat-value">{summary.profesiograms}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Trabajadores sin EMO</span>
          <strong className="stat-value">{summary.noExam}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">EMO vencidos o por vencer</span>
          <strong className="stat-value">{summary.outdated}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Con restricciones activas</span>
          <strong className="stat-value">{summary.restrictions}</strong>
        </article>
      </div>

      {success && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudo cargar el profesiograma. Verifica que existan cargos y
            riesgos valorados.
          </Alert>
        </div>
      )}

      {data && positions.length > 0 && (
        <section
          className="profesiogram-export"
          aria-labelledby="profesiogram-export-title"
        >
          <div>
            <span className="eyebrow">Documento para la IPS</span>
            <h3 id="profesiogram-export-title">
              Descargar el profesiograma de todos los perfiles
            </h3>
            <p>
              Genera un documento con todos los cargos, sus exámenes,
              paraclínicos y riesgos asociados. No incluye diagnósticos ni datos
              clínicos individuales.
            </p>
            <span className="table-secondary">
              {data.company?.display_name
                ? `Empresa: ${data.company.display_name}${
                    data.company.tax_id ? ` · NIT ${data.company.tax_id}` : ''
                  }`
                : 'Empresa registrada en la plataforma'}
            </span>
          </div>
          <div className="profesiogram-export__actions">
            <button
              type="button"
              className="button button--primary button--small"
              onClick={handlePdfExport}
            >
              Descargar PDF para IPS
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={handleExcelExport}
            >
              Descargar Excel
            </button>
          </div>
        </section>
      )}

      {exportError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setExportError(null)}>
            {exportError}
          </Alert>
        </div>
      )}

      <div className="profesiogram-layout">
        <div className="profesiogram-list">
          <div className="form-section" style={{ paddingBottom: 8 }}>
            <label className="field">
              <span>Buscar cargo</span>
              <input
                className="input"
                placeholder="Nombre del cargo"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          {isLoading && (
            <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
              Cargando…
            </p>
          )}
          {!isLoading && filteredPositions.length === 0 && (
            <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
              {positions.length === 0
                ? 'No hay cargos creados. Crea primero la estructura de cargos.'
                : 'Ningún cargo coincide con la búsqueda.'}
            </p>
          )}
          {filteredPositions.map((position) => {
            const profesiogram = profesiograms.find(
              (item) => item.position_id === position.id,
            );
            const active = position.id === activePositionId;
            return (
              <button
                key={position.id}
                type="button"
                className={`profesiogram-list-item${active ? ' profesiogram-list-item--active' : ''}`}
                onClick={() => setSelectedPositionId(position.id)}
              >
                <strong>{position.name}</strong>
                {profesiogram ? (
                  <>
                    <span>
                      Versión {profesiogram.version} ·{' '}
                      {profesiogram.exams.length} exámenes
                    </span>
                    <span className="table-secondary">
                      {profesiogram.risks.length} riesgos asociados
                    </span>
                  </>
                ) : (
                  <span className="table-secondary">Sin profesiograma vigente</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="profesiogram-detail">
          {!selectedProfesiogram && (
            <div className="empty-state empty-state--compact">
              <h3>
                {selectedPosition
                  ? `${selectedPosition.name} sin profesiograma`
                  : 'Sin profesiograma vigente'}
              </h3>
              <p>
                {selectedPosition
                  ? 'Crea la primera versión con sus exámenes, paraclínicos y riesgos asociados.'
                  : 'Selecciona un cargo y crea la primera versión del profesiograma con sus exámenes y paraclínicos.'}
              </p>
              {canManage && selectedPosition && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={() => openBuilder()}
                >
                  Crear profesiograma
                </button>
              )}
            </div>
          )}
          {selectedProfesiogram && (
            <>
              <div className="profesiogram-detail-header">
                <div>
                  <span className="eyebrow">Cargo</span>
                  <h3>{selectedPosition?.name ?? 'Cargo'}</h3>
                  <p className="table-secondary">
                    Versión {selectedProfesiogram.version} · Vigente desde{' '}
                    {selectedProfesiogram.effective_from}
                  </p>
                </div>
                {canManage && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openBuilder(selectedProfesiogram)}
                  >
                    Editar con nueva versión
                  </button>
                )}
              </div>

              <div className="profesiogram-exams">
                {selectedProfesiogram.exams.map((exam) => (
                  <article key={exam.id} className="profesiogram-exam-card">
                    <div className="profesiogram-exam-head">
                      <strong>{EXAM_LABELS[exam.exam_type]}</strong>
                      <span className="badge badge--sst">
                        {exam.frequency_months
                          ? `Cada ${exam.frequency_months} meses`
                          : 'Según evento'}
                      </span>
                    </div>
                    {exam.paraclinicals.length === 0 ? (
                      <p className="table-secondary">
                        Sin paraclínicos adicionales.
                      </p>
                    ) : (
                      <ul className="profesiogram-paraclinicals">
                        {exam.paraclinicals.map((paraclinical) => (
                          <li key={paraclinical.id}>
                            {paraclinical.name}
                            {paraclinical.frequency_months
                              ? ` · cada ${paraclinical.frequency_months} meses`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>

              <div className="form-section">
                <div className="form-section-heading">
                  <h3>Riesgos asociados al cargo</h3>
                  <p>
                    Peligros de la matriz GTC 45 que sustentan los exámenes del
                    profesiograma.
                  </p>
                </div>
                {selectedProfesiogram.risks.length === 0 ? (
                  <p className="table-secondary">
                    Este profesiograma aún no tiene riesgos asociados.
                  </p>
                ) : (
                  <div className="chip-row">
                    {selectedProfesiogram.risks.map((risk) => (
                      <span key={risk.id} className="chip">
                        {risk.hazard_name} ·{' '}
                        {LEVEL_LABELS[risk.risk_level] ?? risk.risk_level} (
                        {risk.risk_score})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-section">
                <div className="form-section-heading">
                  <h3>Seguimiento EMO de los trabajadores del cargo</h3>
                  <p>
                    Semaforización por vigencia del último examen y concepto
                    médico.
                  </p>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Trabajador</th>
                        <th>Último EMO</th>
                        <th>Próximo examen</th>
                        <th>Concepto</th>
                        <th>Estado</th>
                        <th>Restricción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {positionCompliance.length === 0 && (
                        <tr>
                          <td colSpan={6}>
                            <span className="table-secondary">
                              No hay colaboradores activos asociados a este cargo.
                            </span>
                          </td>
                        </tr>
                      )}
                      {positionCompliance.map((row) => (
                        <tr key={row.employee_id}>
                          <td>
                            <div className="table-primary">{row.employee_name}</div>
                            <div className="table-secondary">
                              {row.document_number}
                            </div>
                          </td>
                          <td>{row.performed_date ?? '—'}</td>
                          <td>{row.next_exam_date ?? '—'}</td>
                          <td>
                            {row.concept
                              ? (CONCEPT_LABELS[row.concept] ?? row.concept)
                              : '—'}
                          </td>
                          <td>
                            <span
                              className={`badge ${COMPLIANCE_CLASSES[row.exam_status] ?? 'badge--self-pending'}`}
                            >
                              {COMPLIANCE_LABELS[row.exam_status] ??
                                row.exam_status}
                            </span>
                          </td>
                          <td>
                            {row.has_restriction ? (
                              <span className="badge emo--restricciones">
                                Activa
                              </span>
                            ) : (
                              <span className="table-secondary">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <FullScreenView
        open={builderOpen}
        title={
          selectedProfesiogram?.position_id === builderPositionId
            ? 'Nueva versión del profesiograma'
            : 'Crear profesiograma'
        }
        eyebrow="SST · Vigilancia médica"
        wide
        onClose={() => setBuilderOpen(false)}
      >
        <div className="form-section">
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Cargo *</span>
              <select
                className="input"
                value={builderPositionId}
                onChange={(event) => {
                  if (guide.id && Object.values(examDrafts).some(exam=>exam.paraclinical_ids.length)) {
                    if (!window.confirm('Al cambiar de cargo se limpiarán los paraclínicos seleccionados. ¿Continuar?')) return;
                    setExamDrafts(previous => {
                      const next = { ...previous };
                      for (const exam of EXAM_ORDER) next[exam] = { ...previous[exam], paraclinical_ids: [] };
                      return next;
                    });
                  }
                  setBuilderPositionId(event.target.value);
                  setSelectedRisks([]);
                }}
              >
                <option value="">Selecciona…</option>
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Vigente desde</span>
              <input
                className="input"
                type="date"
                min={guide.min} max={guide.max} required={!!guide.id}
                value={effectiveFrom}
                onChange={(event) => setEffectiveFrom(event.target.value)}
              />
            </label>
          </div>
          <label className="field">
            <span>Notas</span>
            <input
              className="input"
              placeholder="Justificación o alcance del profesiograma"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <h3>Tipos de examen</h3>
            <p>
              Los cinco tipos de EMO son los definidos por la norma. Activa los
              que aplican al cargo, define su periodicidad y agrega los exámenes
              específicos que necesites en cada tipo.
            </p>
          </div>
          {EXAM_ORDER.map((type) => (
            <div key={type} className="profesiogram-exam-editor">
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={examDrafts[type].enabled}
                  onChange={() => toggleExam(type)}
                />
                <span>{EXAM_LABELS[type]}</span>
              </label>
              {examDrafts[type].enabled && (
                <>
                  <label className="field profesiogram-frequency">
                    <span>Frecuencia (meses)</span>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      placeholder="Según evento"
                      value={examDrafts[type].frequency_months}
                      onChange={(event) =>
                        setFrequency(type, event.target.value)
                      }
                    />
                  </label>
                  <div className="profesiogram-paraclinical-picker">
                    <div className="profesiogram-paraclinical-head">
                      <span className="eyebrow">Exámenes y paraclínicos</span>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => openNewParaclinical(type)}
                      >
                        + Agregar examen
                      </button>
                    </div>
                    {newExamTarget === type && (
                      <div className="profesiogram-new-exam">
                        <label className="field">
                          <span>Nombre del examen *</span>
                          <input
                            className="input"
                            value={newExamName}
                            placeholder="Ej. Audiometría, visiometría, prueba de esfuerzo"
                            onChange={(event) =>
                              setNewExamName(event.target.value)
                            }
                          />
                        </label>
                        <label className="field">
                          <span>Categoría</span>
                          <input
                            className="input"
                            value={newExamCategory}
                            placeholder="Auditivo, visual, laboratorio..."
                            onChange={(event) =>
                              setNewExamCategory(event.target.value)
                            }
                          />
                        </label>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={cancelNewParaclinical}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className="button button--primary button--small"
                            disabled={creatingParaclinical}
                            onClick={() => void saveNewParaclinical(type)}
                          >
                            {creatingParaclinical
                              ? 'Agregando…'
                              : 'Agregar al catálogo'}
                          </button>
                        </div>
                        {newExamError && (
                          <p className="field-error">{newExamError}</p>
                        )}
                      </div>
                    )}
                    <GuideSuggestions kind="medical"
                      accept={(id,l) => builderPositionId === l.position_id && relevantRisks.some(r => r.id === l.id) &&
                        paraclinicals.some(p => p.id === id) && !examDrafts[type].paraclinical_ids.includes(id)}
                      choose={(id,l) => {
                        toggleParaclinical(type,id);
                        setSelectedRisks(prev => prev.includes(l.id) ? prev : [...prev,l.id]);
                      }} />
                    <div className="checkbox-grid">
                      {paraclinicals.map((paraclinical) => (
                        <label
                          key={paraclinical.id}
                          className="checkbox-field"
                        >
                          <input
                            type="checkbox"
                            checked={examDrafts[
                              type
                            ].paraclinical_ids.includes(paraclinical.id)}
                            onChange={() =>
                              toggleParaclinical(type, paraclinical.id)
                            }
                          />
                          <span>
                            {paraclinical.name}
                            {paraclinical.tenant_id ? ' · Personalizado' : ''}
                          </span>
                        </label>
                      ))}
                      {paraclinicals.length === 0 && (
                        <p className="table-secondary">
                          Aún no hay exámenes en el catálogo. Agrega el primero
                          con “+ Agregar examen”.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <h3>Riesgos que sustentan el profesiograma</h3>
            <p>
              Selecciona los peligros de la matriz GTC 45 relacionados con el
              cargo.
            </p>
          </div>
          {unavailableRisks.length > 0 && (
            <div role="alert">
              Hay {unavailableRisks.length} riesgos anteriores fuera de la selección disponible para este cargo.
              <button type="button" className="button button--ghost" onClick={() =>
                setSelectedRisks(ids => ids.filter(id => !unavailableRisks.includes(id)))
              }>Retirar de esta versión</button>
            </div>
          )}
          <div className="checkbox-grid checkbox-grid--risks">
            {relevantRisks.length === 0 && (
              <p className="table-secondary">
                No hay riesgos valorados. Crea primero la matriz GTC 45.
              </p>
            )}
            {relevantRisks.map((risk) => (
              <label key={risk.id} className="checkbox-field">
                <input
                  type="checkbox"
                  checked={selectedRisks.includes(risk.id)}
                  onChange={() => toggleRisk(risk.id)}
                />
                <span>
                  {risk.hazard_name} · {LEVEL_LABELS[risk.risk_level]} ·{' '}
                  {risk.area_name ?? 'Sin área específica'} · {risk.position_name ?? 'Todos los cargos del área'} · {risk.task}
                </span>
              </label>
            ))}
          </div>
        </div>

        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setBuilderOpen(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={saving}
            onClick={() => void submitBuilder()}
          >
            {saving ? 'Publicando…' : 'Publicar profesiograma'}
          </button>
        </div>
      </FullScreenView>
    </section>
  );
}
