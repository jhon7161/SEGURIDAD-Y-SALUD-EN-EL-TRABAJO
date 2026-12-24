import { useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateSstManagementRecordMutation,
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
} from '../../api/tenantApi';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

type PlanReportKind = 'arl_submission' | 'arl_progress' | 'july_progress';

interface PlanReportObligation {
  kind: PlanReportKind;
  title: string;
  description: string;
  required: boolean;
  dueDate: string | null;
  dueNote: string;
}

interface PlanReportRecord {
  id: string;
  sentDate: string;
  dueDate: string;
  radicado: string;
  entity: string;
  notes: string;
  evidencePath: string | null;
  evidenceName: string | null;
}

interface ReportDraft {
  kind: PlanReportKind;
  recordId: string | null;
  dueDate: string;
  sentDate: string;
  radicado: string;
  entity: string;
  notes: string;
  evidence: File | null;
  evidencePath: string | null;
  evidenceName: string | null;
}

interface SstImprovementPlanReportsProps {
  year: number;
  canEdit: boolean;
  onChanged: () => void;
}

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function metaText(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string {
  const value = metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function addMonthsIso(dateValue: string, months: number): string | null {
  const [year, month, day] = dateValue.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  const targetIndex = month - 1 + months;
  const targetYear = year + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const safeDay = Math.min(day, lastDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(
    safeDay,
  ).padStart(2, '0')}`;
}

function isPlanReport(record: SstManagementRecord): boolean {
  return record.metadata?.plan_report === true;
}

function toPlanReportRecord(record: SstManagementRecord): PlanReportRecord {
  return {
    id: record.id,
    sentDate: metaText(record.metadata, 'sent_date'),
    dueDate: record.due_date ?? '',
    radicado: metaText(record.metadata, 'radicado'),
    entity: metaText(record.metadata, 'entity'),
    notes: metaText(record.metadata, 'notes'),
    evidencePath: record.evidence_path,
    evidenceName: record.evidence_name,
  };
}

function planReportKind(record: SstManagementRecord): PlanReportKind | null {
  const kind = metaText(record.metadata, 'report_kind');
  return kind === 'arl_submission' ||
    kind === 'arl_progress' ||
    kind === 'july_progress'
    ? kind
    : null;
}

export function SstImprovementPlanReports({
  year,
  canEdit,
  onChanged,
}: SstImprovementPlanReportsProps) {
  const { data: recordsData, isLoading } = useGetSstManagementRecordsQuery({
    record_type: 'otro',
    standard_code: '7.1.4',
  });
  const { data: assessmentData } = useGetSstSelfAssessmentQuery({ year });
  const [createRecord, { isLoading: creating }] =
    useCreateSstManagementRecordMutation();
  const [updateRecord, { isLoading: updating }] =
    useUpdateSstManagementRecordMutation();
  const { uploadPdf } = useStandardEvidenceUpload();

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReportDraft>(() => ({
    kind: 'arl_submission',
    recordId: null,
    dueDate: '',
    sentDate: '',
    radicado: '',
    entity: '',
    notes: '',
    evidence: null,
    evidencePath: null,
    evidenceName: null,
  }));

  const assessment = assessmentData?.assessment;
  const finalizedDate = assessment?.finalized_at
    ? assessment.finalized_at.slice(0, 10)
    : null;
  const rating = assessment?.rating ?? null;

  const obligations = useMemo<PlanReportObligation[]>(() => {
    const progressMonths =
      rating === 'critico' ? 3 : rating === 'moderadamente_aceptable' ? 6 : null;
    const progressDue =
      finalizedDate && progressMonths
        ? addMonthsIso(finalizedDate, progressMonths)
        : null;
    const submissionDue = progressDue;
    const finalMonth = finalizedDate
      ? Number(finalizedDate.slice(5, 7))
      : null;
    const julyYear =
      finalMonth != null && finalMonth < 7 ? year : year + 1;
    const julyDue = `${julyYear}-07-31`;
    return [
      {
        kind: 'arl_submission',
        title: 'Radicación de autoevaluación y plan a la ARL',
        description:
          'Remite copia de la autoevaluación y del plan de mejoramiento a la ARL para su estudio, comentarios y recomendaciones.',
        required: true,
        dueDate: submissionDue,
        dueNote: submissionDue
          ? 'Fecha sugerida: junto con el reporte de avances.'
          : 'Sin plazo automático mientras la autoevaluación no esté finalizada.',
      },
      {
        kind: 'arl_progress',
        title: 'Reporte de avances a la ARL',
        description:
          'Envío del reporte de avances del plan de mejoramiento en el término máximo de 3 meses (resultado crítico) o 6 meses (moderadamente aceptable).',
        required: rating !== 'aceptable',
        dueDate: progressDue,
        dueNote:
          rating === 'aceptable'
            ? 'No obligatorio para un resultado aceptable; puedes registrar envíos voluntarios.'
            : progressDue
              ? `Calculado desde la finalización de la autoevaluación (${finalizedDate}) con el plazo de ${progressMonths} meses.`
              : 'Finaliza la autoevaluación para calcular el plazo de 3 o 6 meses.',
      },
      {
        kind: 'july_progress',
        title: 'Informe de avances de julio',
        description:
          'Informe anual de avance del plan de mejoramiento que el empleador debe rendir en el mes de julio, teniendo en cuenta las recomendaciones de la ARL.',
        required: true,
        dueDate: julyDue,
        dueNote: 'Plazo de referencia: 31 de julio del año siguiente a la autoevaluación.',
      },
    ];
  }, [finalizedDate, rating, year]);

  const recordByKind = useMemo(() => {
    const map = new Map<PlanReportKind, PlanReportRecord>();
    for (const record of recordsData?.items ?? []) {
      if (!isPlanReport(record)) continue;
      const kind = planReportKind(record);
      const recordYear = Number(record.metadata?.year ?? year);
      if (!kind || recordYear !== year || map.has(kind)) continue;
      map.set(kind, toPlanReportRecord(record));
    }
    return map;
  }, [recordsData?.items, year]);

  function openReport(
    obligation: PlanReportObligation,
    existing: PlanReportRecord | undefined,
  ) {
    setDraft({
      kind: obligation.kind,
      recordId: existing?.id ?? null,
      dueDate: existing?.dueDate || obligation.dueDate || '',
      sentDate: existing?.sentDate || '',
      radicado: existing?.radicado || '',
      entity: existing?.entity || '',
      notes: existing?.notes || '',
      evidence: null,
      evidencePath: existing?.evidencePath ?? null,
      evidenceName: existing?.evidenceName ?? null,
    });
    setError(null);
    setNotice(null);
    setModalOpen(true);
  };

  async function saveReport() {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      let evidencePath = draft.evidencePath;
      let evidenceName = draft.evidenceName;
      if (draft.evidence) {
        evidencePath = await uploadPdf(draft.evidence);
        evidenceName = draft.evidence.name;
      }
      const obligation = obligations.find((item) => item.kind === draft.kind);
      const metadata = {
        plan_report: true,
        report_kind: draft.kind,
        year,
        sent_date: draft.sentDate || null,
        radicado: draft.radicado.trim(),
        entity: draft.entity.trim(),
        notes: draft.notes.trim(),
      };
      const body = {
        record_type: 'otro' as const,
        standard_codes: ['7.1.4'],
        title: `${obligation?.title ?? 'Reporte del plan de mejoramiento'} ${year}`,
        description: draft.notes.trim() || null,
        start_date: draft.dueDate || draft.sentDate || null,
        due_date: draft.dueDate || null,
        status: draft.sentDate ? ('completed' as const) : ('planned' as const),
        progress: draft.sentDate ? 100 : 0,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        metadata,
      };
      if (draft.recordId) {
        await updateRecord({ id: draft.recordId, body }).unwrap();
        setNotice('Reporte actualizado.');
      } else {
        await createRecord(body).unwrap();
        setNotice('Reporte registrado.');
      }
      setModalOpen(false);
      onChanged();
    } catch (saveError) {
      setError(
        queryErrorMessage(saveError, 'No se pudo guardar el reporte.'),
      );
    } finally {
      setSaving(false);
    }
  }

  const savingRecord = creating || updating || saving;

  return (
    <section
      className="form-section standard-panel improvement-plan-reports"
      aria-labelledby="improvement-plan-reports-title"
    >
      <div className="form-section-heading">
        <span className="module-chip">SST · Artículo 28</span>
        <h3 id="improvement-plan-reports-title">
          Reportes a la ARL e informe de julio
        </h3>
        <p>
          Registra la radicación de la autoevaluación y del plan, el reporte de
          avances a la ARL (3 o 6 meses según el resultado) y el informe de
          avances de julio. Cada registro conserva fecha, radicado, entidad y
          evidencia PDF.
        </p>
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
      {isLoading && (
        <p className="table-secondary">Cargando reportes del plan…</p>
      )}

      <div className="stats-grid">
        {obligations.map((obligation) => {
          const record = recordByKind.get(obligation.kind);
          const sent = Boolean(record?.sentDate);
          const dueDate = record?.dueDate || obligation.dueDate;
          const overdue = Boolean(
            !sent && dueDate && dueDate < todayLocal(),
          );
          const badgeClass = sent
            ? 'badge--self-compliant'
            : overdue
              ? 'badge--rejected'
              : obligation.required
                ? 'badge--self-pending'
                : 'badge--none';
          const badgeLabel = sent
            ? 'Radicado'
            : overdue
              ? 'Vencido'
              : obligation.required
                ? 'Pendiente'
                : 'No obligatorio';
          return (
            <article
              key={obligation.kind}
              className="stat-card stat-card--module"
            >
              <span className={`badge ${badgeClass}`}>{badgeLabel}</span>
              <span className="stat-label">{obligation.title}</span>
              <strong>{dueDate ? formatDateOnly(dueDate) : 'Sin fecha'}</strong>
              <span className="table-secondary">{obligation.description}</span>
              {record?.sentDate ? (
                <span className="table-secondary">
                  Enviado el {formatDateOnly(record.sentDate)}
                  {record.radicado ? ` · Radicado ${record.radicado}` : ''}
                  {record.entity ? ` · ${record.entity}` : ''}
                </span>
              ) : (
                <span className="table-secondary">{obligation.dueNote}</span>
              )}
              {record?.evidencePath && (
                <OpenFileButton
                  bucket="sst-evidence"
                  path={record.evidencePath}
                  label="Ver PDF del reporte"
                />
              )}
              {canEdit && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => openReport(obligation, record)}
                >
                  {record ? 'Actualizar reporte' : 'Registrar envío'}
                </button>
              )}
            </article>
          );
        })}
      </div>

      <FullScreenView
        open={modalOpen}
        title="Registrar reporte a la ARL"
        eyebrow={`Plan de mejoramiento ${year}`}
        onClose={() => setModalOpen(false)}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Fecha límite</span>
            <input
              className="input"
              type="date"
              value={draft.dueDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  dueDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Fecha de envío o radicación</span>
            <input
              className="input"
              type="date"
              value={draft.sentDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  sentDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>ARL o entidad receptora</span>
            <input
              className="input"
              value={draft.entity}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  entity: event.target.value,
                }))
              }
              placeholder="Ej.: ARL Sura"
            />
          </label>
          <label className="field">
            <span>Número de radicado o constancia</span>
            <input
              className="input"
              value={draft.radicado}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  radicado: event.target.value,
                }))
              }
              placeholder="Ej.: ARL-2026-0451"
            />
          </label>
          <label className="field improvement-plan__notes">
            <span>Observaciones</span>
            <textarea
              className="input"
              rows={3}
              value={draft.notes}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>PDF de constancia o reporte</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  evidence: event.target.files?.[0] ?? null,
                }))
              }
            />
            {draft.evidenceName && !draft.evidence && (
              <span className="table-secondary">Actual: {draft.evidenceName}</span>
            )}
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setModalOpen(false)}
            disabled={savingRecord}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => void saveReport()}
            disabled={savingRecord}
          >
            {savingRecord ? 'Guardando…' : 'Guardar reporte'}
          </button>
        </div>
      </FullScreenView>
    </section>
  );
}
