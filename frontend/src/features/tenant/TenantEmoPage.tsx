import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/Alert';
import {
  useCreateEmoExamMutation,
  useCreateEmoRecommendationMutation,
  useCreateSstStandardEvidenceMutation,
  useCreateUploadUrlMutation,
  useGetEmoExamsQuery,
  useGetEmoRecommendationsQuery,
  useGetEmployeesQuery,
  useGetSstHighRiskCandidatesQuery,
  useGetSstStandardEvidenceQuery,
  useGetTenantSitesQuery,
  useUpdateEmoExamMutation,
  type EmoExam,
  type SstHighRiskCandidate,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';

const EXAM_TYPES: Record<string, string> = {
  ingreso: 'Ingreso',
  periodica: 'Periódico',
  post_incapacidad: 'Post-incapacidad',
  egreso: 'Egreso',
  reubicacion: 'Reubicación',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  scheduled: 'Programado',
  performed: 'Realizado',
  pending_result: 'Pendiente de resultado',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

const CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
};

const OUTCOME_GROUPS: Array<{
  label: string;
  options: Array<{ value: string; label: string }>;
}> = [
  {
    label: 'Pendientes y programados',
    options: [
      { value: 'pending:true', label: 'Pendiente o programado' },
      { value: 'status:pending', label: 'Pendiente sin programar' },
      { value: 'status:scheduled', label: 'Programado' },
      { value: 'status:pending_result', label: 'Pendiente de resultado' },
    ],
  },
  {
    label: 'Concepto del examen',
    options: [
      { value: 'concept:apto', label: 'Apto' },
      {
        value: 'concept:apto_con_restricciones',
        label: 'Apto con restricciones',
      },
      { value: 'concept:no_apto', label: 'No apto' },
      { value: 'concept:aplazado', label: 'Aplazado' },
    ],
  },
  {
    label: 'Otros estados',
    options: [
      { value: 'status:performed', label: 'Realizado' },
      { value: 'status:finished', label: 'Finalizado' },
      { value: 'status:cancelled', label: 'Cancelado' },
    ],
  },
];

const CONCEPT_CLASS: Record<string, string> = {
  apto: 'emo--apto',
  apto_con_restricciones: 'emo--restricciones',
  no_apto: 'emo--no-apto',
  aplazado: 'emo--aplazado',
};

const RECOMMENDATION_STATUS: Record<string, string> = {
  active: 'Activa',
  expired: 'Vencida',
  lifted: 'Levantada',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addMonthsIso(value: string, months = 6): string {
  const base = new Date(`${value}T00:00:00`);
  base.setMonth(base.getMonth() + months);
  return base.toISOString().slice(0, 10);
}

const emptyExam = {
  employee_id: '',
  exam_type: 'ingreso',
  status: 'scheduled',
  scheduled_date: '',
  performed_date: '',
  provider_name: '',
  concept: '',
  result_summary: '',
  next_exam_date: '',
  notes: '',
};

export function TenantEmoPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    examType: '',
    outcome: '',
    pending: false,
    withRestrictions: false,
  });
  const [recommendationStatus, setRecommendationStatus] = useState('active');
  const [recommendationKind, setRecommendationKind] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'exams' | 'highRisk' | 'recommendations' | 'custody'
  >('exams');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput },
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  const examArgs = useMemo(
    () => {
      const [outcomeKind, outcomeValue] = filters.outcome
        ? filters.outcome.split(':')
        : ['', ''];
      return {
        employee_search: filters.search.trim() || undefined,
        exam_type: filters.examType || undefined,
        concept: outcomeKind === 'concept' ? outcomeValue : undefined,
        status: outcomeKind === 'status' ? outcomeValue : undefined,
        pending:
          filters.pending || outcomeKind === 'pending' ? 'true' : undefined,
        with_restrictions: filters.withRestrictions ? 'true' : undefined,
      };
    },
    [filters],
  );
  const { data: examsData, isError } = useGetEmoExamsQuery(examArgs);
  const { data: allExamsData, refetch: refetchAllExams } =
    useGetEmoExamsQuery({});
  const { data: highRiskData } = useGetSstHighRiskCandidatesQuery();
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: recommendationsData } = useGetEmoRecommendationsQuery({
    status: recommendationStatus || undefined,
    kind: recommendationKind || undefined,
  });
  const { data: employeesData } = useGetEmployeesQuery({});
  const [createExam, { isLoading: creatingExam }] = useCreateEmoExamMutation();
  const [updateExam] = useUpdateEmoExamMutation();
  const [createRecommendation, { isLoading: creatingRecommendation }] =
    useCreateEmoRecommendationMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [examOpen, setExamOpen] = useState(false);
  const [examForm, setExamForm] = useState(emptyExam);
  const [examFile, setExamFile] = useState<File | null>(null);
  const [recommendationFile, setRecommendationFile] = useState<File | null>(
    null,
  );
  const [recommendationExam, setRecommendationExam] = useState<EmoExam | null>(null);
  const [documentsExam, setDocumentsExam] = useState<EmoExam | null>(null);
  const [ipsFile, setIpsFile] = useState<File | null>(null);
  const [recommendationsPdfFile, setRecommendationsPdfFile] =
    useState<File | null>(null);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [savingDocuments, setSavingDocuments] = useState(false);
  const [recommendationForm, setRecommendationForm] = useState({
    kind: 'recommendation',
    description: '',
    is_permanent: false,
    start_date: '',
    end_date: '',
    max_risk_level: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [highRiskNotice, setHighRiskNotice] = useState<string | null>(null);
  const [programmingHighRisk, setProgrammingHighRisk] = useState(false);
  const [custodyOpen, setCustodyOpen] = useState(false);
  const [custodyForm, setCustodyForm] = useState({
    entity_name: '',
    signed_date: '',
    notes: '',
    file: null as File | null,
  });
  const [custodyError, setCustodyError] = useState<string | null>(null);
  const { data: custodyData } = useGetSstStandardEvidenceQuery({
    standard_code: '3.1.5',
  });
  const [createCustody, { isLoading: savingCustody }] =
    useCreateSstStandardEvidenceMutation();
  const custodyEvidence = custodyData?.items ?? [];

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;
  const employees = employeesData?.items ?? [];
  const exams = examsData?.items ?? [];
  const recommendations = recommendationsData?.items ?? [];
  const sites = sitesData?.items ?? [];
  const filteredExams = siteFilter
    ? exams.filter((exam) => exam.site_id === siteFilter)
    : exams;
  const visibleExams = showAll ? filteredExams : filteredExams.slice(0, 10);
  const hasActiveFilters = Boolean(
    filters.search.trim() ||
      filters.examType ||
      filters.outcome ||
      filters.pending ||
      filters.withRestrictions ||
      siteFilter,
  );

  const summary = useMemo(
    () => ({
      total: filteredExams.length,
      pending: filteredExams.filter((exam) =>
        ['pending', 'scheduled'].includes(exam.status),
      ).length,
      apto: filteredExams.filter((exam) => exam.concept === 'apto').length,
      restrictions: filteredExams.filter(
        (exam) => exam.concept === 'apto_con_restricciones',
      ).length,
      noApto: filteredExams.filter((exam) => exam.concept === 'no_apto').length,
      activeRecommendations: recommendations.filter(
        (rec) => rec.status === 'active',
      ).length,
    }),
    [filteredExams, recommendations],
  );

  function clearFilters() {
    setSearchInput('');
    setFilters({
      search: '',
      examType: '',
      outcome: '',
      pending: false,
      withRestrictions: false,
    });
    setSiteFilter('');
    setShowAll(false);
  }

  const highRiskRows = useMemo(() => {
    const allExams = allExamsData?.items ?? [];
    const seen = new Set<string>();
    return (highRiskData?.items ?? [])
      .filter((candidate) => {
        if (seen.has(candidate.employee_id)) return false;
        seen.add(candidate.employee_id);
        return true;
      })
      .map((candidate: SstHighRiskCandidate) => {
        const employeeExams = allExams.filter(
          (exam) => exam.employee_id === candidate.employee_id,
        );
        const latestPerformed =
          employeeExams
            .filter((exam) => exam.performed_date)
            .sort((a, b) =>
              (b.performed_date ?? '').localeCompare(a.performed_date ?? ''),
            )[0] ?? null;
        const pendingExam =
          employeeExams
            .filter(
              (exam) =>
                ['pending', 'scheduled'].includes(exam.status) &&
                exam.scheduled_date,
            )
            .sort((a, b) =>
              (a.scheduled_date ?? '').localeCompare(b.scheduled_date ?? ''),
            )[0] ?? null;
        const currentDate = todayIso();
        const dueDate =
          pendingExam?.scheduled_date ??
          (latestPerformed?.performed_date
            ? addMonthsIso(latestPerformed.performed_date, 6)
            : currentDate);
        const covered =
          Boolean(
            pendingExam && (pendingExam.scheduled_date ?? '') >= currentDate,
          ) ||
          Boolean(latestPerformed && dueDate >= currentDate);
        return {
          candidate,
          latestPerformed,
          pendingExam,
          dueDate,
          covered,
        };
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [allExamsData?.items, highRiskData?.items]);

  const pendingHighRisk = highRiskRows.filter((row) => !row.covered);

  async function uploadPdf(employeeId: string, file: File): Promise<string> {
    const signed = await createUploadUrl({
      purpose: 'compliance',
      employee_id: employeeId,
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

  async function handleCustody(event: React.FormEvent) {
    event.preventDefault();
    setCustodyError(null);
    if (!custodyForm.file) {
      setCustodyError('Selecciona el PDF firmado por la IPS.');
      return;
    }
    try {
      const signed = await createUploadUrl({
        purpose: 'standard_evidence',
        file_name: custodyForm.file.name,
        mime_type: 'application/pdf',
        size_bytes: custodyForm.file.size,
      }).unwrap();
      const response = await fetch(signed.signed_url, {
        method: 'PUT',
        body: custodyForm.file,
        headers: { 'Content-Type': 'application/pdf' },
      });
      if (!response.ok) throw new Error('No se pudo subir el PDF');
      await createCustody({
        standard_code: '3.1.5',
        title: 'Custodia de historias clínicas ocupacionales',
        entity_name: custodyForm.entity_name.trim() || null,
        file_path: signed.path,
        file_name: custodyForm.file.name,
        signed_date: custodyForm.signed_date || null,
        notes: custodyForm.notes.trim() || null,
      }).unwrap();
      setCustodyOpen(false);
      setCustodyForm({ entity_name: '', signed_date: '', notes: '', file: null });
    } catch (err) {
      setCustodyError(
        queryErrorMessage(err, 'No se pudo cargar el documento de custodia.'),
      );
    }
  }

  async function programHighRisk(rows: typeof highRiskRows) {
    if (!canManage || rows.length === 0) return;
    setProgrammingHighRisk(true);
    setError(null);
    setHighRiskNotice(null);
    try {
      for (const row of rows) {
        const scheduledDate =
          row.dueDate < todayIso() ? todayIso() : row.dueDate;
        await createExam({
          employee_id: row.candidate.employee_id,
          exam_type: 'periodica',
          status: 'scheduled',
          scheduled_date: scheduledDate,
          next_exam_date: addMonthsIso(scheduledDate, 6),
          notes: `Programa semestral de alto riesgo: ${row.candidate.critical_activity_name} (riesgo ${row.candidate.risk_level}). Generado desde EMO.`,
        }).unwrap();
      }
      await refetchAllExams();
      setHighRiskNotice(
        `Se programaron ${rows.length} EMO semestral(es) para trabajadores de alto riesgo.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo programar el EMO semestral.'),
      );
    } finally {
      setProgrammingHighRisk(false);
    }
  }

  async function handleCreateExam(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      let path: string | null = null;
      if (examFile) path = await uploadPdf(examForm.employee_id, examFile);
      let recommendationsPath: string | null = null;
      if (recommendationFile) {
        recommendationsPath = await uploadPdf(
          examForm.employee_id,
          recommendationFile,
        );
      }
      await createExam({
        employee_id: examForm.employee_id,
        exam_type: examForm.exam_type,
        status: examForm.status,
        scheduled_date: examForm.scheduled_date || null,
        performed_date: examForm.performed_date || null,
        provider_name: examForm.provider_name || null,
        concept: examForm.concept || null,
        result_summary: examForm.result_summary || null,
        next_exam_date: examForm.next_exam_date || null,
        notes: examForm.notes || null,
        document_path: path,
        recommendations_document_path: recommendationsPath,
      }).unwrap();
      setExamForm(emptyExam);
      setExamFile(null);
      setRecommendationFile(null);
      setExamOpen(false);
      setActiveTab('exams');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear el examen.'));
    }
  }

  async function handleCreateRecommendation(event: React.FormEvent) {
    event.preventDefault();
    if (!recommendationExam) return;
    setError(null);
    try {
      await createRecommendation({
        exam_id: recommendationExam.id,
        employee_id: recommendationExam.employee_id,
        kind: recommendationForm.kind,
        description: recommendationForm.description,
        is_permanent: recommendationForm.is_permanent,
        start_date: recommendationForm.start_date || null,
        end_date: recommendationForm.is_permanent
          ? null
          : recommendationForm.end_date || null,
        max_risk_level: recommendationForm.max_risk_level || null,
      }).unwrap();
      if (recommendationFile) {
        try {
          const path = await uploadPdf(
            recommendationExam.employee_id,
            recommendationFile,
          );
          await updateExam({
            id: recommendationExam.id,
            recommendations_document_path: path,
          }).unwrap();
        } catch (pdfError) {
          setError(
            queryErrorMessage(
              pdfError,
              'La recomendación se guardó, pero no se pudo adjuntar el PDF. Usa “Gestionar documentos”.',
            ),
          );
        }
      }
      setRecommendationExam(null);
      setRecommendationFile(null);
      setRecommendationForm({
        kind: 'recommendation',
        description: '',
        is_permanent: false,
        start_date: '',
        end_date: '',
        max_risk_level: '',
      });
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la recomendación.'));
    }
  }

  async function handleSaveExamDocuments(event: React.FormEvent) {
    event.preventDefault();
    if (!documentsExam) return;
    if (!ipsFile && !recommendationsPdfFile) {
      setDocumentsError('Selecciona al menos un PDF para adjuntar.');
      return;
    }
    setError(null);
    setDocumentsError(null);
    setSavingDocuments(true);
    try {
      const body: { id: string } & Record<string, unknown> = {
        id: documentsExam.id,
      };
      if (ipsFile) {
        body.document_path = await uploadPdf(
          documentsExam.employee_id,
          ipsFile,
        );
      }
      if (recommendationsPdfFile) {
        body.recommendations_document_path = await uploadPdf(
          documentsExam.employee_id,
          recommendationsPdfFile,
        );
      }
      await updateExam(body).unwrap();
      setDocumentsExam(null);
      setIpsFile(null);
      setRecommendationsPdfFile(null);
    } catch (err) {
      setDocumentsError(
        queryErrorMessage(err, 'No se pudieron adjuntar los documentos.'),
      );
    } finally {
      setSavingDocuments(false);
    }
  }

  function downloadCsv(rows: string[][], filename: string) {
    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n');
    const blob = new Blob([`\ufeff${csv}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    downloadCsv(
      [
        [
          'Colaborador',
          'Documento',
          'Sede',
          'Área',
          'Tipo',
          'Estado',
          'Concepto',
          'Programado',
          'Realizado',
          'Próximo examen',
          'Restricciones activas',
        ],
        ...exams.map((exam) => [
          exam.employee_name,
          exam.document_number ?? '',
          exam.site_name ?? '',
          exam.area_name ?? '',
          EXAM_TYPES[exam.exam_type] ?? exam.exam_type,
          STATUS_LABELS[exam.status] ?? exam.status,
          exam.concept ? CONCEPT_LABELS[exam.concept] ?? exam.concept : '',
          exam.scheduled_date ?? '',
          exam.performed_date ?? '',
          exam.next_exam_date ?? '',
          String(exam.active_restrictions ?? 0),
        ]),
      ],
      `emo-${new Date().toISOString().slice(0, 10)}.csv`,
    );
  }

  function exportRecommendationsCsv() {
    downloadCsv(
      [
        [
          'Colaborador',
          'Tipo',
          'Descripción',
          'Permanente',
          'Inicio',
          'Fin',
          'Estado',
        ],
        ...recommendations.map((rec) => [
          rec.employee_name,
          rec.kind === 'restriction' ? 'Restricción' : 'Recomendación',
          rec.description,
          rec.is_permanent ? 'Sí' : 'No',
          rec.start_date ?? '',
          rec.is_permanent ? 'Permanente' : rec.end_date ?? '',
          RECOMMENDATION_STATUS[rec.status] ?? rec.status,
        ]),
      ],
      `restricciones-${new Date().toISOString().slice(0, 10)}.csv`,
    );
  }

  async function markExamFinished(exam: EmoExam) {
    setError(null);
    try {
      await updateExam({ id: exam.id, status: 'finished' }).unwrap();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el examen.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · EMO</span>
          <h2>Exámenes Médicos Ocupacionales</h2>
          <p>
            Un solo tablero para consultar exámenes, alto riesgo,
            recomendaciones y custodia. Realiza las acciones sin salir del
            módulo.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => {
              setExamForm({ ...emptyExam, employee_id: employees[0]?.id ?? '' });
              setExamFile(null);
              setRecommendationFile(null);
              setExamOpen(true);
            }}
          >
            Nuevo EMO
          </button>
        )}
      </div>

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Exámenes</span>
          <strong className="stat-value">{summary.total}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes / programados</span>
          <strong className="stat-value">{summary.pending}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Aptos</span>
          <strong className="stat-value">{summary.apto}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Aptos con restricciones</span>
          <strong className="stat-value">{summary.restrictions}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">No aptos</span>
          <strong className="stat-value">{summary.noApto}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Recomendaciones activas</span>
          <strong className="stat-value">{summary.activeRecommendations}</strong>
        </article>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudieron cargar los exámenes.</Alert>
        </div>
      )}

      <div className="emo-dashboard-tabs" style={{ padding: '16px 16px 0' }}>
        <div className="tab-row" role="tablist" aria-label="Tablero de EMO">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'exams'}
            className={`tab${activeTab === 'exams' ? ' tab--active' : ''}`}
            onClick={() => setActiveTab('exams')}
          >
            Exámenes
            <span className="tab-count">{summary.total}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'highRisk'}
            className={`tab${activeTab === 'highRisk' ? ' tab--active' : ''}`}
            onClick={() => setActiveTab('highRisk')}
          >
            Alto riesgo
            <span className="tab-count">{highRiskRows.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recommendations'}
            className={`tab${activeTab === 'recommendations' ? ' tab--active' : ''}`}
            onClick={() => setActiveTab('recommendations')}
          >
            Recomendaciones
            <span className="tab-count">{recommendations.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'custody'}
            className={`tab${activeTab === 'custody' ? ' tab--active' : ''}`}
            onClick={() => setActiveTab('custody')}
          >
            Custodia
            <span className="tab-count">{custodyEvidence.length}</span>
          </button>
        </div>
      </div>

      {activeTab === 'highRisk' && (
        <div className="form-section high-risk-emo" style={{ padding: '16px' }}>
          <div className="form-section-heading">
            <div>
              <span className="module-chip">SST · Alto riesgo</span>
              <h3>Programa semestral de trabajadores de alto riesgo</h3>
              <p>
                Los trabajadores se detectan automáticamente desde el estándar
                1.1.5, la actividad crítica y la matriz GTC 45. El EMO periódico
                se programa cada 6 meses.
              </p>
            </div>
            <div className="row-actions">
              <Link
                to="/app/sst/cumplimiento/estandares/1.1.5?tab=registro"
                className="button button--ghost button--small"
              >
                Abrir 1.1.5
              </Link>
              {canManage && pendingHighRisk.length > 0 && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  disabled={programmingHighRisk}
                  onClick={() => void programHighRisk(pendingHighRisk)}
                >
                  {programmingHighRisk
                    ? 'Programando…'
                    : `Programar pendientes (${pendingHighRisk.length})`}
                </button>
              )}
            </div>
          </div>

          {highRiskNotice && (
            <Alert tone="success" onClose={() => setHighRiskNotice(null)}>
              {highRiskNotice}
            </Alert>
          )}

          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Trabajador</th>
                  <th>Actividad crítica</th>
                  <th>Riesgo</th>
                  <th>Último EMO</th>
                  <th>Próximo EMO</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {highRiskRows.map((row) => {
                  const statusLabel = row.covered
                    ? row.pendingExam
                      ? 'Programado'
                      : 'Vigente'
                    : 'Requiere programación';
                  return (
                    <tr key={row.candidate.employee_id}>
                      <td>
                        <div className="table-primary">
                          {row.candidate.employee_name}
                        </div>
                        <div className="table-secondary">
                          {row.candidate.document_number}
                        </div>
                      </td>
                      <td>{row.candidate.critical_activity_name}</td>
                      <td>
                        <span className="badge badge--sst">
                          Riesgo {row.candidate.risk_level}
                        </span>
                      </td>
                      <td>
                        {formatDateOnly(
                          row.latestPerformed?.performed_date ?? null,
                        )}
                      </td>
                      <td>{formatDateOnly(row.dueDate)}</td>
                      <td>
                        <span
                          className={
                            row.covered
                              ? 'badge badge--self-compliant'
                              : 'badge badge--self-partial'
                          }
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td>
                        {canManage && !row.covered ? (
                          <button
                            type="button"
                            className="button button--primary button--small"
                            disabled={programmingHighRisk}
                            onClick={() => void programHighRisk([row])}
                          >
                            Programar semestral
                          </button>
                        ) : (
                          <span className="table-secondary">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {highRiskRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="table-empty">
                      No hay trabajadores de alto riesgo pendientes de
                      programación.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'custody' && (
        <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-section-heading">
          <h3>Custodia de historias clínicas</h3>
          <p>
            Carga el documento firmado por la IPS que realiza los exámenes
            ocupacionales y que se encarga de la custodia de las historias
            clínicas. Este soporte justifica el estándar 3.1.5.
          </p>
        </div>
        <div className="row-actions" style={{ marginBottom: 8 }}>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => {
                setCustodyForm({
                  entity_name: '',
                  signed_date: '',
                  notes: '',
                  file: null,
                });
                setCustodyError(null);
                setCustodyOpen(true);
              }}
            >
              Cargar documento IPS
            </button>
          )}
          <span className="table-secondary">
            {custodyEvidence.length} documento
            {custodyEvidence.length === 1 ? '' : 's'} de custodia
          </span>
        </div>
        {custodyEvidence.length === 0 ? (
          <p className="table-secondary">
            Aún no hay documento de custodia cargado.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>IPS / entidad</th>
                  <th>Fecha de firma</th>
                  <th>Archivo</th>
                </tr>
              </thead>
              <tbody>
                {custodyEvidence.map((item) => (
                  <tr key={item.id}>
                    <td>{item.entity_name ?? 'Sin entidad'}</td>
                    <td>{item.signed_date ?? 'Sin fecha'}</td>
                    <td>
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.file_path}
                        label="Abrir PDF"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {activeTab === 'exams' && (
        <>
      <div className="form-section-heading" style={{ padding: '0 16px' }}>
        <div>
          <h3>Listado de exámenes</h3>
          <p>
            Filtra por trabajador, tipo, estado o resultado y sede. La lista se
            actualiza automáticamente con cada filtro.
          </p>
        </div>
      </div>

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Buscar trabajador</span>
            <input
              className="input"
              placeholder="Nombre o documento"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Tipo de examen</span>
            <select
              className="input"
              value={filters.examType}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, examType: e.target.value }))
              }
            >
              <option value="">Todos</option>
              {Object.entries(EXAM_TYPES).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Estado / resultado</span>
            <select
              className="input"
              aria-label="Estado / resultado"
              value={filters.outcome}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  outcome: e.target.value,
                  pending: false,
                }))
              }
            >
              <option value="">Todos</option>
              {OUTCOME_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="field-hint">
              Elige un estado o un concepto. No se combinan entre sí.
            </span>
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
            >
              <option value="">Todas</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>{site.name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className={`button button--small ${filters.pending ? 'button--primary' : 'button--ghost'}`}
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                outcome: '',
                pending: !prev.pending,
              }))
            }
          >
            Pendientes de examen
          </button>
          <button
            type="button"
            className={`button button--small ${filters.withRestrictions ? 'button--primary' : 'button--ghost'}`}
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                withRestrictions: !prev.withRestrictions,
              }))
            }
          >
            Con restricciones
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={clearFilters}
          >
            Limpiar filtros
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={exportCsv}
          >
            Exportar lista CSV
          </button>
          <span className="table-secondary emo-results-count">
            {filteredExams.length} resultado{filteredExams.length === 1 ? '' : 's'}
            {!showAll && filteredExams.length > 10 ? ' · mostrando 10' : ''}
          </span>
          {filteredExams.length > 10 && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Mostrar solo 10'
                : `Ver todos (${filteredExams.length})`}
            </button>
          )}
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Colaborador</th>
              <th>Sede / Área</th>
              <th>Fechas</th>
              <th>Concepto</th>
              <th>Restricciones</th>
              <th>Documentos</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibleExams.map((exam) => (
              <tr key={exam.id}>
                <td>
                  <div className="table-primary">{exam.employee_name}</div>
                  <div className="table-secondary">{exam.document_number ?? '—'}</div>
                </td>
                <td>
                  <div className="table-primary">{exam.site_name ?? '—'}</div>
                  <div className="table-secondary">{exam.area_name ?? 'Sin área'}</div>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <div className="table-secondary">
                    Prog. {exam.scheduled_date ?? '—'}
                  </div>
                  <div className="table-secondary">
                    Real. {exam.performed_date ?? '—'}
                  </div>
                </td>
                <td>
                  {exam.concept ? (
                    <span className={`badge ${CONCEPT_CLASS[exam.concept] ?? ''}`}>
                      {CONCEPT_LABELS[exam.concept] ?? exam.concept}
                    </span>
                  ) : (
                    <span className="badge badge--pending">
                      {STATUS_LABELS[exam.status] ?? exam.status}
                    </span>
                  )}
                  <div className="table-secondary" style={{ marginTop: 4 }}>
                    {EXAM_TYPES[exam.exam_type] ?? exam.exam_type} · Próximo:{' '}
                    {exam.next_exam_date ?? '—'}
                  </div>
                </td>
                <td>
                  {exam.active_restrictions > 0 ? (
                    <span className="badge emo--restricciones">
                      {exam.active_restrictions} activa
                      {exam.active_restrictions === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="table-secondary">—</span>
                  )}
                </td>
                <td>
                  <div className="documents-cell">
                    {exam.document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={exam.document_path}
                        label="Informe IPS"
                      />
                    ) : (
                      <span className="table-secondary">Sin informe IPS</span>
                    )}
                    {exam.recommendations_document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={exam.recommendations_document_path}
                        label="PDF SST"
                      />
                    ) : (
                      <span className="table-secondary">Sin PDF SST</span>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        aria-label="Gestionar documentos del examen"
                        onClick={() => {
                          setDocumentsExam(exam);
                          setIpsFile(null);
                          setRecommendationsPdfFile(null);
                          setDocumentsError(null);
                        }}
                      >
                        Gestionar
                      </button>
                    )}
                  </div>
                </td>
                <td className="table-actions">
                  <div className="row-actions">
                    {canManage && exam.status !== 'finished' && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => void markExamFinished(exam)}
                      >
                        Finalizar
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => {
                          setRecommendationExam(exam);
                          setRecommendationFile(null);
                          setRecommendationForm({
                            kind: 'recommendation',
                            description: '',
                            is_permanent: false,
                            start_date: '',
                            end_date: '',
                            max_risk_level: '',
                          });
                        }}
                      >
                        Recomendación
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {visibleExams.length === 0 && (
              <tr>
                <td colSpan={7} className="table-empty">
                  <div className="table-empty__content">
                    <span>
                      {hasActiveFilters
                        ? 'No hay exámenes que coincidan con los filtros.'
                        : 'No hay exámenes registrados.'}
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={clearFilters}
                      >
                        Ver todos los exámenes
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
        </>
      )}

      {activeTab === 'recommendations' && (
        <>
      <div className="panel-header">
        <div>
          <h3>Recomendaciones y restricciones</h3>
          <p>Semaforización y vencimiento de las salidas del EMO.</p>
        </div>
        <div className="row-actions">
          <label className="field">
            <span>Tipo</span>
            <select
              className="input"
              value={recommendationKind}
              onChange={(e) => setRecommendationKind(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="restriction">Restricciones</option>
              <option value="recommendation">Recomendaciones</option>
            </select>
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={recommendationStatus}
              onChange={(e) => setRecommendationStatus(e.target.value)}
            >
              <option value="active">Activas</option>
              <option value="expired">Vencidas</option>
              <option value="lifted">Levantadas</option>
              <option value="">Todas</option>
            </select>
          </label>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={exportRecommendationsCsv}
          >
            Exportar CSV
          </button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Colaborador</th>
              <th>Tipo</th>
              <th>Descripción</th>
              <th>Vigencia</th>
              <th>Estado</th>
              <th>Documentos</th>
            </tr>
          </thead>
          <tbody>
            {recommendations.map((rec) => (
              <tr key={rec.id}>
                <td>{rec.employee_name}</td>
                <td>
                  {rec.kind === 'restriction' ? 'Restricción' : 'Recomendación'}
                  {rec.is_permanent ? ' permanente' : ''}
                  <div className="table-secondary">
                    Riesgo máx.: {rec.max_risk_level ?? 'Sin límite'}
                  </div>
                </td>
                <td>{rec.description}</td>
                <td>
                  {rec.start_date ?? '—'} → {rec.is_permanent ? 'Permanente' : rec.end_date ?? '—'}
                </td>
                <td>
                  <span className={`badge ${rec.status === 'active' ? 'badge--active' : 'badge--inactive'}`}>
                    {RECOMMENDATION_STATUS[rec.status] ?? rec.status}
                  </span>
                </td>
                <td>
                  <div className="documents-cell">
                    {rec.ips_document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={rec.ips_document_path}
                        label="Informe IPS"
                      />
                    ) : null}
                    {rec.recommendations_document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={rec.recommendations_document_path}
                        label="PDF SST"
                      />
                    ) : null}
                    {!rec.ips_document_path &&
                      !rec.recommendations_document_path && (
                        <span className="table-secondary">—</span>
                      )}
                  </div>
                </td>
              </tr>
            ))}
            {recommendations.length === 0 && (
              <tr>
                <td colSpan={6} className="table-empty">
                  Sin recomendaciones o restricciones.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
        </>
      )}

      <Modal
        open={custodyOpen}
        title="Documento de custodia de historias clínicas"
        eyebrow="SST · Estándar 3.1.5"
        onClose={() => setCustodyOpen(false)}
      >
        <form className="form-section" onSubmit={handleCustody}>
          <p className="form-note">
            Adjunta el documento firmado por la IPS que realiza los exámenes
            ocupacionales, donde conste la custodia de las historias clínicas.
          </p>
          {custodyError && <Alert tone="error">{custodyError}</Alert>}
          <label className="field">
            <span>IPS / entidad responsable</span>
            <input
              className="input"
              value={custodyForm.entity_name}
              onChange={(event) =>
                setCustodyForm((prev) => ({
                  ...prev,
                  entity_name: event.target.value,
                }))
              }
              placeholder="Nombre de la IPS"
            />
          </label>
          <label className="field">
            <span>Fecha de firma</span>
            <input
              className="input"
              type="date"
              value={custodyForm.signed_date}
              onChange={(event) =>
                setCustodyForm((prev) => ({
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
                setCustodyForm((prev) => ({
                  ...prev,
                  file: event.target.files?.[0] ?? null,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Notas</span>
            <textarea
              className="input"
              rows={2}
              value={custodyForm.notes}
              onChange={(event) =>
                setCustodyForm((prev) => ({
                  ...prev,
                  notes: event.target.value,
                }))
              }
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setCustodyOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingCustody}
            >
              {savingCustody ? 'Cargando…' : 'Guardar documento'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={examOpen} title="Nuevo examen médico ocupacional" eyebrow="SST · EMO" onClose={() => { setExamOpen(false); setExamFile(null); setRecommendationFile(null); }} wide>
        <form className="form-section" onSubmit={handleCreateExam}>
          <div className="form-grid form-grid--two">
            <label className="field"><span>Colaborador *</span>
              <select className="input" value={examForm.employee_id} onChange={(e) => setExamForm({ ...examForm, employee_id: e.target.value })} required>
                <option value="">Selecciona…</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name ?? ''}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Tipo de evaluación</span>
              <select className="input" value={examForm.exam_type} onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })}>
                {Object.entries(EXAM_TYPES).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Estado</span>
              <select className="input" value={examForm.status} onChange={(e) => setExamForm({ ...examForm, status: e.target.value })}>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Concepto</span>
              <select className="input" value={examForm.concept} onChange={(e) => setExamForm({ ...examForm, concept: e.target.value })}>
                <option value="">Sin concepto</option>
                {Object.entries(CONCEPT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Programado</span>
              <input className="input" type="date" value={examForm.scheduled_date} onChange={(e) => setExamForm({ ...examForm, scheduled_date: e.target.value })} />
            </label>
            <label className="field"><span>Realizado</span>
              <input className="input" type="date" value={examForm.performed_date} onChange={(e) => setExamForm({ ...examForm, performed_date: e.target.value })} />
            </label>
            <label className="field"><span>Próximo examen</span>
              <input className="input" type="date" value={examForm.next_exam_date} onChange={(e) => setExamForm({ ...examForm, next_exam_date: e.target.value })} />
            </label>
            <label className="field"><span>Prestador</span>
              <input className="input" value={examForm.provider_name} onChange={(e) => setExamForm({ ...examForm, provider_name: e.target.value })} />
            </label>
            <label className="field field--span-2"><span>Resultado / resumen</span>
              <textarea className="input textarea" rows={2} value={examForm.result_summary} onChange={(e) => setExamForm({ ...examForm, result_summary: e.target.value })} />
            </label>
            <label className="field field--span-2"><span>Informe de la IPS (PDF)</span>
              <input className="input" type="file" accept="application/pdf" onChange={(e) => setExamFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="field field--span-2"><span>Recomendaciones SST (PDF)</span>
              <input className="input" type="file" accept="application/pdf" onChange={(e) => setRecommendationFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => { setExamOpen(false); setExamFile(null); setRecommendationFile(null); }}>Cancelar</button>
            <button type="submit" className="button button--primary" disabled={creatingExam}>
              {creatingExam ? 'Guardando…' : 'Crear examen'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(recommendationExam)} title="Recomendación o restricción" eyebrow={recommendationExam?.employee_name} onClose={() => { setRecommendationExam(null); setRecommendationFile(null); }}>
        <form className="form-section" onSubmit={handleCreateRecommendation}>
          <div className="form-grid form-grid--two">
            <label className="field"><span>Tipo</span>
              <select className="input" value={recommendationForm.kind} onChange={(e) => setRecommendationForm({ ...recommendationForm, kind: e.target.value })}>
                <option value="recommendation">Recomendación</option>
                <option value="restriction">Restricción</option>
              </select>
            </label>
            <label className="field checkbox-field checkbox-field--inline">
              <input type="checkbox" checked={recommendationForm.is_permanent} onChange={(e) => setRecommendationForm({ ...recommendationForm, is_permanent: e.target.checked })} />
              <span>Permanente</span>
            </label>
            <label className="field field--span-2"><span>Descripción *</span>
              <textarea className="input textarea" rows={3} value={recommendationForm.description} onChange={(e) => setRecommendationForm({ ...recommendationForm, description: e.target.value })} required />
            </label>
            <label className="field"><span>Riesgo máximo permitido</span>
              <select className="input" value={recommendationForm.max_risk_level} onChange={(e) => setRecommendationForm({ ...recommendationForm, max_risk_level: e.target.value })}>
                <option value="">Sin límite</option>
                {(['I','II','III','IV','V'] as const).map((level) => (
                  <option key={level} value={level}>Riesgo {level}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Inicio</span>
              <input className="input" type="date" value={recommendationForm.start_date} onChange={(e) => setRecommendationForm({ ...recommendationForm, start_date: e.target.value })} />
            </label>
            {!recommendationForm.is_permanent && (
              <label className="field"><span>Fin / vencimiento</span>
                <input className="input" type="date" value={recommendationForm.end_date} onChange={(e) => setRecommendationForm({ ...recommendationForm, end_date: e.target.value })} />
              </label>
            )}
            <label className="field field--span-2"><span>PDF de recomendaciones SST</span>
              <input className="input" type="file" accept="application/pdf" onChange={(e) => setRecommendationFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <p className="form-note">
            Adjunta el PDF firmado por SST con las recomendaciones y
            restricciones de este examen. Puedes reemplazarlo después desde
            “Gestionar documentos”.
          </p>
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => { setRecommendationExam(null); setRecommendationFile(null); }}>Cancelar</button>
            <button type="submit" className="button button--primary" disabled={creatingRecommendation}>
              {creatingRecommendation ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(documentsExam)}
        title="Documentos del examen ocupacional"
        eyebrow={documentsExam?.employee_name}
        onClose={() => {
          setDocumentsExam(null);
          setIpsFile(null);
          setRecommendationsPdfFile(null);
          setDocumentsError(null);
        }}
      >
        <form className="form-section" onSubmit={handleSaveExamDocuments}>
          <p className="form-note">
            Adjunta el informe firmado por la IPS y el PDF de recomendaciones
            generado por el área de SST. Si ya existen, puedes reemplazarlos.
          </p>
          {documentsError && <Alert tone="error">{documentsError}</Alert>}
          <div className="documents-current">
            {documentsExam?.document_path && (
              <OpenFileButton
                bucket="employee-documents"
                path={documentsExam.document_path}
                label="Ver informe IPS actual"
              />
            )}
            {documentsExam?.recommendations_document_path && (
              <OpenFileButton
                bucket="employee-documents"
                path={documentsExam.recommendations_document_path}
                label="Ver recomendaciones SST actuales"
              />
            )}
          </div>
          <div className="form-grid form-grid--two">
            <label className="field field--span-2">
              <span>Informe de la IPS (PDF)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(e) => setIpsFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <label className="field field--span-2">
              <span>Recomendaciones SST (PDF)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(e) =>
                  setRecommendationsPdfFile(e.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setDocumentsExam(null);
                setIpsFile(null);
                setRecommendationsPdfFile(null);
                setDocumentsError(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={savingDocuments}
            >
              {savingDocuments ? 'Guardando…' : 'Guardar documentos'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
