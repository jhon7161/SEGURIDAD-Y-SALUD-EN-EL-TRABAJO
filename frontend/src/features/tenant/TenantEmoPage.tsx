import { useExitFollowUpQuery } from './exitFollowUpApi';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useCreateEmoExamMutation,
  useNotifyUpcomingEmoExamsMutation,
  useCreateEmoRecommendationMutation,
  useCreateSstStandardEvidenceMutation,
  useCreateUploadUrlMutation,
  useGetEmoExamsQuery,
  useGetEmoPeopleQuery,
  useGetEmoRecommendationsQuery,
  useGetSstHighRiskCandidatesQuery,
  useGetSstStandardEvidenceQuery,
  useGetTenantSitesQuery,
  useUpdateEmoExamMutation,
  type EmoExam,
  type EmoPerson,
  type SstHighRiskCandidate,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';
import { MedicalAccessLogPanel } from './MedicalAccessLogPanel';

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
  candidate_id: '',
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

const EMPTY_LIST: never[] = [];

export function TenantEmoPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;
  const canReadMedical =
    context?.permissions.includes('sst.medical.read') ?? false;
  const isSelfOnly =
    !canReadMedical &&
    (context?.permissions.includes('sst.medical.self') ?? false);
  const canViewClinical = canReadMedical || isSelfOnly;
  const canSeeMedicalStatus =
    canViewClinical ||
    (context?.permissions.includes('sst.medical.status') ?? false);
  const canManageClinical = canManage && canReadMedical;
  const [searchParams, setSearchParams] = useSearchParams();
  const exitId = searchParams.get('egreso') || undefined;
  const followUp = useExitFollowUpQuery(
    { tenant: context?.tenant_id ?? '', user: context?.user_id ?? '' },
    {
      skip: !exitId || !canManageClinical || !context?.permissions.includes('employee.read'),
      refetchOnMountOrArgChange: true,
    },
  );
  const exitWorker = followUp.currentData?.items.find(item => item.id === exitId);
  const canCreateExit = !followUp.isFetching && !followUp.isError && exitWorker?.exam === 'missing';
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    examType: '',
    outcome: '',
    pending: false,
    withRestrictions: false,
    withRecommendations: false,
  });
  const [recommendationStatus, setRecommendationStatus] = useState('active');
  const [recommendationKind, setRecommendationKind] = useState('');
  const [recommendationSearch, setRecommendationSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [diagnosisFilter, setDiagnosisFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'exams' | 'highRisk' | 'recommendations' | 'custody'
  >(() => {
    const requested = searchParams.get('tab');
    return requested === 'highRisk' ||
      requested === 'recommendations' ||
      requested === 'custody'
      ? requested
      : 'exams';
  });

  function changeTab(
    tab: 'exams' | 'highRisk' | 'recommendations' | 'custody',
  ) {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === 'exams') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput },
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  const siteFilter = searchParams.get('site') ?? '';
  function updateSiteFilter(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('site', value);
    else next.delete('site');
    setSearchParams(next, { replace: true });
  }
  const examArgs = useMemo(
    () => {
      const [outcomeKind, outcomeValue] = filters.outcome
        ? filters.outcome.split(':')
        : ['', ''];
      return {
        employee_id: exitId,
      employee_search: filters.search.trim() || undefined,
        exam_type: exitId ? 'egreso' : filters.examType || undefined,
        concept: outcomeKind === 'concept' ? outcomeValue : undefined,
        status: outcomeKind === 'status' ? outcomeValue : undefined,
        pending:
          filters.pending || outcomeKind === 'pending' ? 'true' : undefined,
        with_restrictions:
          filters.withRestrictions && canViewClinical ? 'true' : undefined,
        with_recommendations:
          filters.withRecommendations && canViewClinical ? 'true' : undefined,
        track_access: canViewClinical ? 'true' : undefined,
      };
    },
    [filters, canViewClinical, exitId],
  );
  const { currentData: examsData, isError } = useGetEmoExamsQuery(examArgs, {
    skip: !canSeeMedicalStatus,
  });
  const { data: allExamsData, refetch: refetchAllExams } = useGetEmoExamsQuery(
    {},
    { skip: !canSeeMedicalStatus },
  );
  const { data: highRiskData } = useGetSstHighRiskCandidatesQuery(undefined, {
    skip: !canViewClinical,
  });
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: recommendationsData } = useGetEmoRecommendationsQuery(
    {
      status: recommendationStatus || undefined,
      kind: recommendationKind || undefined,
      track_access: canViewClinical ? 'true' : undefined,
    },
    { skip: !canViewClinical },
  );
  const [savingExam, setSavingExam] = useState(false);
  const [createExam, { isLoading: creatingExam }] = useCreateEmoExamMutation();
  const [notifyUpcoming, notifyUpcomingState] =
    useNotifyUpcomingEmoExamsMutation();
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [updateExam, { isLoading: updatingExam }] = useUpdateEmoExamMutation();
  const [editingExit, setEditingExit] = useState<EmoExam | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [createRecommendation, { isLoading: creatingRecommendation }] =
    useCreateEmoRecommendationMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [examOpen, setExamOpen] = useState(false);
  const [examForm, setExamForm] = useState(emptyExam);
  const [personQuery, setPersonQuery] = useState('');
  const [personSearch, setPersonSearch] = useState('');
  const [selectedPerson, setSelectedPerson] = useState<EmoPerson | null>(null);
  const [examFile, setExamFile] = useState<File | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPersonSearch(personQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [personQuery]);
  const { data: peopleData, isFetching: searchingPeople } = useGetEmoPeopleQuery(
    { search: personSearch },
    { skip: !examOpen || !canManage || personSearch.length < 2 },
  );
  const people = peopleData?.items ?? [];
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
  const { data: custodyData } = useGetSstStandardEvidenceQuery(
    { standard_code: '3.1.5' },
    { skip: !canViewClinical },
  );
  const [createCustody, { isLoading: savingCustody }] =
    useCreateSstStandardEvidenceMutation();
  const custodyEvidence = custodyData?.items ?? [];

  const exams = examsData?.items ?? EMPTY_LIST;
  const recommendations = recommendationsData?.items ?? EMPTY_LIST;
  const sites = sitesData?.items ?? [];
  const areaOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const exam of exams) {
      if (exam.area_id) {
        map.set(exam.area_id, exam.area_name ?? 'Sin área');
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  }, [exams]);
  const positionOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const exam of exams) {
      if (exam.position_id) {
        map.set(exam.position_id, exam.position_name ?? 'Sin cargo');
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  }, [exams]);
  const comparisonExams = useMemo(
    () =>
      exams.filter((exam) => {
        if (siteFilter && exam.site_id !== siteFilter) return false;
        if (areaFilter && exam.area_id !== areaFilter) return false;
        if (positionFilter && exam.position_id !== positionFilter) {
          return false;
        }
        const date = exam.performed_date ?? exam.scheduled_date;
        if (dateFrom && (!date || date < dateFrom)) return false;
        if (dateTo && (!date || date > dateTo)) return false;
        return true;
      }),
    [areaFilter, dateFrom, dateTo, exams, positionFilter, siteFilter],
  );
  const filteredExams = useMemo(
    () =>
      comparisonExams.filter((exam) => {
        if (!diagnosisFilter.trim()) return true;
        const term = diagnosisFilter.trim().toLowerCase();
        const haystack = [
          exam.result_summary ?? '',
          exam.notes ?? '',
          exam.concept ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(term);
      }),
    [comparisonExams, diagnosisFilter],
  );
  const visibleExams = showAll ? filteredExams : filteredExams.slice(0, 10);
  const visibleRecommendations = useMemo(() => {
    const term = recommendationSearch.trim().toLowerCase();
    if (!term) return recommendations;
    return recommendations.filter(
      (rec) =>
        rec.employee_name.toLowerCase().includes(term) ||
        rec.description.toLowerCase().includes(term),
    );
  }, [recommendationSearch, recommendations]);
  const hasRecommendationFilters = Boolean(
    recommendationSearch.trim() ||
      recommendationKind ||
      recommendationStatus !== 'active',
  );
  const hasActiveFilters = Boolean(
    filters.search.trim() ||
      filters.examType ||
      filters.outcome ||
      filters.pending ||
      filters.withRestrictions ||
      filters.withRecommendations ||
      siteFilter ||
      areaFilter ||
      positionFilter ||
      dateFrom ||
      dateTo ||
      diagnosisFilter.trim(),
  );
  const diagnosisSummary = useMemo(() => {
    const groups = new Map<
      string,
      {
        label: string;
        count: number;
        apto: number;
        restrictions: number;
        noApto: number;
        lastDate: string | null;
      }
    >();
    for (const exam of comparisonExams) {
      const label =
        (exam.result_summary ?? '').trim() || 'Sin hallazgo registrado';
      const entry = groups.get(label) ?? {
        label,
        count: 0,
        apto: 0,
        restrictions: 0,
        noApto: 0,
        lastDate: null,
      };
      entry.count += 1;
      if (exam.concept === 'apto') entry.apto += 1;
      if (exam.concept === 'apto_con_restricciones') entry.restrictions += 1;
      if (exam.concept === 'no_apto') entry.noApto += 1;
      const date = exam.performed_date ?? exam.scheduled_date;
      if (date && (!entry.lastDate || date > entry.lastDate)) {
        entry.lastDate = date;
      }
      groups.set(label, entry);
    }
    return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, 12);
  }, [comparisonExams]);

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
      withRecommendations: false,
    });
    const next = new URLSearchParams(searchParams);
    next.delete('egreso');
    next.delete('site');
    setSearchParams(next, { replace: true });
    setAreaFilter('');
    setPositionFilter('');
    setDateFrom('');
    setDateTo('');
    setDiagnosisFilter('');
    setShowAll(false);
  }

  function clearRecommendationFilters() {
    setRecommendationSearch('');
    setRecommendationKind('');
    setRecommendationStatus('active');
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

  async function uploadPdf(
    person: { employee_id?: string | null; candidate_id?: string | null },
    file: File,
  ): Promise<string> {
    const signed = await createUploadUrl(
      person.candidate_id
        ? {
            purpose: 'emo_candidate',
            candidate_id: person.candidate_id,
            file_name: file.name,
            mime_type: 'application/pdf',
            size_bytes: file.size,
          }
        : {
            purpose: 'compliance',
            employee_id: person.employee_id ?? '',
            file_name: file.name,
            mime_type: 'application/pdf',
            size_bytes: file.size,
          },
    ).unwrap();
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
        year: searchParams.get('year') ? Number(searchParams.get('year')) : undefined,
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
    if (!canManageClinical || rows.length === 0) return;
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

  async function sendUpcomingReminders() {
    setError(null);
    setReminderNotice(null);
    try {
      const result = await notifyUpcoming({ days: 30 }).unwrap();
      setReminderNotice(
        result.notified > 0
          ? `Se enviaron ${result.notified} aviso(s) a los colaboradores con EMO programado en los próximos 30 días.`
          : 'No hay exámenes programados en los próximos 30 días o los avisos ya fueron enviados en las últimas 24 horas.',
      );
    } catch {
      setError('No se pudieron enviar los avisos de próximos exámenes.');
    }
  }

  function selectExamPerson(person: EmoPerson) {
    setSelectedPerson(person);
    setExamForm((prev) => ({
      ...prev,
      employee_id: person.kind === 'employee' ? person.id : '',
      candidate_id: person.kind === 'candidate' ? person.id : '',
    }));
    setPersonQuery('');
    setPersonSearch('');
  }

  function clearExamPerson() {
    setSelectedPerson(null);
    setExamForm((prev) => ({ ...prev, employee_id: '', candidate_id: '' }));
    setPersonQuery('');
    setPersonSearch('');
  }

  const needsSchedule = examForm.exam_type === 'egreso' && examForm.status === 'scheduled';
  const needsPerformed = examForm.exam_type === 'egreso' &&
    ['performed', 'pending_result', 'finished'].includes(examForm.status);

  async function handleCreateExam(event: React.FormEvent) {
    event.preventDefault();
    if (savingExam) return;
    setError(null);
    if (exitId && (!canCreateExit || examForm.employee_id !== exitId ||
        examForm.candidate_id || examForm.exam_type !== 'egreso')) {
      setError('El seguimiento cambió. Cierra el formulario y revisa los exámenes del trabajador.');
      return;
    }
    if (!examForm.employee_id && !examForm.candidate_id) {
      setError(
        'Selecciona un colaborador o un candidato en proceso de selección.',
      );
      return;
    }
    const person = {
      employee_id: examForm.employee_id || null,
      candidate_id: examForm.candidate_id || null,
    };
    setSavingExam(true);
    try {
      if (exitId) {
        const latest = await followUp.refetch().unwrap();
        if (!latest.items.some(item => item.id === exitId && item.exam === 'missing')) {
          setError('El examen ya se registró o el retiro dejó de estar pendiente. Revisa el listado.');
          setExamOpen(false);
          return;
        }
      }
      let path: string | null = null;
      if (examFile) path = await uploadPdf(person, examFile);
      let recommendationsPath: string | null = null;
      if (recommendationFile) {
        recommendationsPath = await uploadPdf(person, recommendationFile);
      }
      await createExam({
        employee_id: person.employee_id,
        candidate_id: person.candidate_id,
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
      setSelectedPerson(null);
      setPersonQuery('');
      setPersonSearch('');
      setExamOpen(false);
      changeTab('exams');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear el examen.'));
    } finally {
      setSavingExam(false);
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
            { employee_id: recommendationExam.employee_id },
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
    const person = documentsExam.employee_id
      ? { employee_id: documentsExam.employee_id }
      : { candidate_id: documentsExam.candidate_id };
    try {
      const body: { id: string } & Record<string, unknown> = {
        id: documentsExam.id,
      };
      if (ipsFile) {
        body.document_path = await uploadPdf(person, ipsFile);
      }
      if (recommendationsPdfFile) {
        body.recommendations_document_path = await uploadPdf(
          person,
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
          'Cargo',
          'Tipo',
          'Estado',
          'Concepto',
          'Diagnóstico / hallazgo',
          'Programado',
          'Realizado',
          'Próximo examen',
          'Restricciones activas',
        ],
        ...filteredExams.map((exam) => [
          exam.employee_name,
          exam.document_number ?? '',
          exam.site_name ?? '',
          exam.area_name ?? '',
          exam.position_name ?? '',
          EXAM_TYPES[exam.exam_type] ?? exam.exam_type,
          STATUS_LABELS[exam.status] ?? exam.status,
          exam.concept ? CONCEPT_LABELS[exam.concept] ?? exam.concept : '',
          exam.result_summary ?? '',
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
        ...visibleRecommendations.map((rec) => [
          rec.employee_name,
          rec.kind === 'restriction' ? 'Restricción' : 'Recomendación',
          rec.description,
          rec.is_permanent ? 'Sí' : 'No',
          rec.start_date ?? '',
          rec.is_permanent ? 'Permanente' : rec.end_date ?? '',
          RECOMMENDATION_STATUS[rec.status] ?? rec.status,
        ]),
      ],
      `salidas-emo-${new Date().toISOString().slice(0, 10)}.csv`,
    );
  }

  function openExitEditor(exam: EmoExam, status = exam.status) {
    setEditError(null);
    setEditingExit(exam);
    setEditStatus(status);
  }

  async function saveExitDates(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingExit || updatingExam || !canManageClinical) return;
    const data = new FormData(event.currentTarget);
    const patch: Record<string, string | null> = {};
    if (editStatus !== editingExit.status) patch.status = editStatus;
    for (const field of ['scheduled_date', 'performed_date'] as const) {
      const value = String(data.get(field) || '') || null;
      if (value !== editingExit[field]) patch[field] = value;
    }
    setEditError(null);
    try {
      if (Object.keys(patch).length) {
        await updateExam({ id: editingExit.id, ...patch }).unwrap();
      }
      setEditingExit(null);
    } catch (err) {
      setEditError(queryErrorMessage(err, 'No se pudo actualizar el egreso.'));
    }
  }

  async function markExamFinished(exam: EmoExam) {
    if (exam.exam_type === 'egreso') {
      openExitEditor(exam, 'finished');
      return;
    }
    setError(null);
    try {
      await updateExam({ id: exam.id, status: 'finished' }).unwrap();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el examen.'));
    }
  }

  if (!canSeeMedicalStatus) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · EMO</span>
            <h2>Exámenes Médicos Ocupacionales</h2>
          </div>
        </div>
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            Tu rol no tiene permiso para consultar exámenes médicos. Pide
            acceso al administrador de la empresa.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module emo-page">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · EMO</span>
          <h2>Exámenes Médicos Ocupacionales</h2>
          <p>
            {canReadMedical
              ? 'Exámenes, restricciones y custodia en un solo tablero.'
              : isSelfOnly
                ? 'Aquí puedes consultar únicamente tu propio expediente médico y descargar los PDF que la empresa tenga cargados.'
                : 'Aquí puedes consultar el estado y las fechas de los exámenes. El concepto médico, las restricciones y los documentos solo los ve el responsable de SST o el propio trabajador.'}
          </p>
        </div>
      </div>

      <nav
        className="emo-module-nav emo-action-bar"
        aria-label="Acciones de salud ocupacional"
      >
        <Link
          to="/app/sst?seccion=ciclo"
          className="button button--ghost button--small"
        >
          Volver al Ciclo SG-SST
        </Link>
        {canReadMedical && (
          <Link
            to="/app/sst/salud?seccion=reubicaciones"
            className="button button--ghost button--small"
          >
            Reubicaciones
          </Link>
        )}
        <Link
          to="/app/sst/salud?seccion=profesiograma"
          className="button button--ghost button--small"
        >
          Profesiograma
        </Link>
        <button
          type="button"
          className={`button button--small ${filters.pending ? 'button--primary' : 'button--ghost'}`}
          aria-pressed={filters.pending}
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
        {canViewClinical && (
          <button
            type="button"
            className={`button button--small ${filters.withRestrictions ? 'button--primary' : 'button--ghost'}`}
            aria-pressed={filters.withRestrictions}
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                withRestrictions: !prev.withRestrictions,
              }))
            }
          >
            Con restricciones
          </button>
        )}
        {canViewClinical && (
          <button
            type="button"
            className={`button button--small ${filters.withRecommendations ? 'button--primary' : 'button--ghost'}`}
            aria-pressed={filters.withRecommendations}
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                withRecommendations: !prev.withRecommendations,
              }))
            }
          >
            Con recomendaciones
          </button>
        )}
        {canReadMedical && (
          <details className="emo-evidence-menu">
            <summary className="button button--ghost button--small">
              Evidencias
            </summary>
            <div className="emo-evidence-menu__panel">
              <Link to="/app/sst?seccion=estandares&estandar=3.1.4&tab=registro">
                Evidencia 3.1.4
              </Link>
              <Link to="/app/sst?seccion=estandares&estandar=3.1.6&tab=registro">
                Evidencia 3.1.6
              </Link>
              <Link to="/app/sst?seccion=mediciones#resultado">
                Indicadores 3.3
              </Link>
            </div>
          </details>
        )}
        {canManageClinical && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void sendUpcomingReminders()}
            disabled={notifyUpcomingState.isLoading}
          >
            {notifyUpcomingState.isLoading
              ? 'Enviando avisos…'
              : 'Avisar próximos exámenes'}
          </button>
        )}
        {canManageClinical && (!exitId || canCreateExit) && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => {
              setExamForm({ ...emptyExam, employee_id: exitId ?? '', exam_type: exitId ? 'egreso' : emptyExam.exam_type });
              setSelectedPerson(null);
              setPersonQuery('');
              setPersonSearch('');
              setExamFile(null);
              setRecommendationFile(null);
              setError(null);
              setExamOpen(true);
            }}
          >
            {exitId ? 'Registrar examen de egreso' : 'Nuevo EMO'}
          </button>
        )}
      </nav>

      {!canReadMedical && (
        <div className="emo-privacy-banner" role="status">
          <strong>
            {isSelfOnly
              ? 'Expediente propio'
              : 'Acceso limitado al estado del examen'}
          </strong>
          <span>
            {isSelfOnly
              ? 'Solo puedes ver tus exámenes y tus PDF. El resto de la empresa no ve tu detalle clínico.'
              : 'Tu rol puede ver trabajador, sede, fechas y estado. No puede ver el concepto médico, las restricciones ni los PDF.'}
          </span>
        </div>
      )}

      <div className="stats-grid emo-kpis">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Exámenes</span>
          <strong className="stat-value">{summary.total}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes / programados</span>
          <strong className="stat-value">{summary.pending}</strong>
        </article>
        {canViewClinical ? (
          <>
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
          </>
        ) : (
          <article className="stat-card stat-card--module stat-card--muted">
            <span className="stat-label">Detalle clínico</span>
            <strong className="stat-value">Restringido</strong>
            <span className="table-secondary">
              Solo el responsable de SST y el trabajador.
            </span>
          </article>
        )}
      </div>

      {error && !examOpen && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudieron cargar los exámenes.</Alert>
        </div>
      )}
      {reminderNotice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setReminderNotice(null)}>
            {reminderNotice}
          </Alert>
        </div>
      )}

      <div className="emo-dashboard-tabs">
        <div className="tab-row" role="tablist" aria-label="Tablero de EMO">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'exams'}
            className={`tab${activeTab === 'exams' ? ' tab--active' : ''}`}
            onClick={() => changeTab('exams')}
          >
            Exámenes
            <span className="tab-count">{summary.total}</span>
          </button>
          {canViewClinical && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'highRisk'}
                className={`tab${activeTab === 'highRisk' ? ' tab--active' : ''}`}
                onClick={() => changeTab('highRisk')}
              >
                Alto riesgo
                <span className="tab-count">{highRiskRows.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'recommendations'}
                className={`tab${activeTab === 'recommendations' ? ' tab--active' : ''}`}
                onClick={() => changeTab('recommendations')}
              >
                Recomendaciones y restricciones
                <span className="tab-count">{recommendations.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'custody'}
                className={`tab${activeTab === 'custody' ? ' tab--active' : ''}`}
                onClick={() => changeTab('custody')}
              >
                Custodia
                <span className="tab-count">{custodyEvidence.length}</span>
              </button>
            </>
          )}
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
                to="/app/sst?seccion=estandares&estandar=1.1.5&tab=registro"
                className="button button--ghost button--small"
              >
                Abrir 1.1.5
              </Link>
              {canManageClinical && pendingHighRisk.length > 0 && (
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
                        {canManageClinical && !row.covered ? (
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
          {canManageClinical && (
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
      {exitId && <Alert tone="info" title="Seguimiento de egreso">
          {exitWorker && <strong>{exitWorker.name} · Retiro {formatDateOnly(exitWorker.date)}. </strong>}
          {followUp.isError ? (
            <>No se pudo validar el pendiente. <button type="button" onClick={() => followUp.refetch()}>Reintentar</button></>
          ) : followUp.isFetching ? 'Validando el seguimiento…' :
            exitWorker?.exam === 'missing' ? 'Verifica los antecedentes antes de registrar el examen.' :
            'Consulta los exámenes de egreso del trabajador seleccionado.'}
          <button type="button" className="link-button" onClick={clearFilters}>Ver todos</button>
        </Alert>}
        <div className="form-section emo-filters">
        <div className="form-grid emo-filters__grid">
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
              disabled={Boolean(exitId)} value={exitId ? 'egreso' : filters.examType}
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
              {OUTCOME_GROUPS.filter(
                (group) => canViewClinical || group.label !== 'Concepto del examen',
              ).map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(e) => updateSiteFilter(e.target.value)}
            >
              <option value="">Todas</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>{site.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
            >
              <option value="">Todas</option>
              {areaOptions.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Cargo</span>
            <select
              className="input"
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
            >
              <option value="">Todos</option>
              {positionOptions.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Desde</span>
            <input
              className="input"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Hasta</span>
            <input
              className="input"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </label>
          {canViewClinical && (
            <label className="field">
              <span>Diagnóstico o hallazgo</span>
              <input
                className="input"
                type="search"
                value={diagnosisFilter}
                onChange={(e) => setDiagnosisFilter(e.target.value)}
                placeholder="Busca en el resultado del EMO"
              />
            </label>
          )}
        </div>
        <div className="row-actions emo-filter-actions">
          {canViewClinical && (
            <button
              type="button"
              className={`button button--small ${filters.withRestrictions ? 'button--primary' : 'button--ghost'}`}
              aria-pressed={filters.withRestrictions}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  withRestrictions: !prev.withRestrictions,
                }))
              }
            >
              Con restricciones
            </button>
          )}
          {canViewClinical && (
            <button
              type="button"
              className={`button button--small ${filters.withRecommendations ? 'button--primary' : 'button--ghost'}`}
              aria-pressed={filters.withRecommendations}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  withRecommendations: !prev.withRecommendations,
                }))
              }
            >
              Con recomendaciones
            </button>
          )}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={clearFilters}
          >
            Limpiar filtros
          </button>
          {canViewClinical && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={exportCsv}
            >
              Exportar lista CSV
            </button>
          )}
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
              <th>{canViewClinical ? 'Concepto' : 'Estado'}</th>
              {canViewClinical && <th>Restricciones</th>}
              {canViewClinical && <th>Documentos</th>}
              {canManageClinical && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visibleExams.map((exam) => (
              <tr key={exam.id}>
                <td>
                  <div className="table-primary">
                    {exam.employee_name}
                    {exam.person_kind === 'candidate' && (
                      <span
                        className="badge badge--pending"
                        style={{ marginLeft: 6 }}
                      >
                        En selección
                      </span>
                    )}
                  </div>
                  <div className="table-secondary">
                    {exam.document_number ?? '—'}
                    {exam.person_kind === 'candidate' && exam.vacancy_title
                      ? ` · ${exam.vacancy_title}`
                      : ''}
                  </div>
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
                {canViewClinical && (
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
                )}
                {canViewClinical && (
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
                      {canManageClinical && (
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
                )}
                {canManageClinical && (
                  <td className="table-actions">
                    <div className="row-actions">
                      {exam.exam_type === 'egreso' && (
                        <button type="button" className="button button--ghost button--small"
                          onClick={() => openExitEditor(exam)}>
                          Editar fechas y estado
                        </button>
                      )}
                      {exam.status !== 'finished' && !(exam.exam_type === 'egreso' && exam.status === 'cancelled') && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => void markExamFinished(exam)}
                        >
                          Finalizar
                        </button>
                      )}
                      {exam.person_kind !== 'candidate' && (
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
                )}
              </tr>
            ))}
            {visibleExams.length === 0 && (
              <tr>
                <td
                  colSpan={canViewClinical ? (canManageClinical ? 7 : 6) : 4}
                  className="table-empty"
                >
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

      {canViewClinical && diagnosisSummary.length > 0 && (
        <div className="form-section emo-diagnosis">
          <div className="form-section-heading">
            <div>
              <h3>Comparación por diagnóstico o hallazgo</h3>
              <p>
                Agrupa los EMO filtrados por el resultado registrado. Puedes
                usar una fila para volver a filtrar la lista y comparar
                conceptos, restricciones y fechas.
              </p>
            </div>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Diagnóstico / hallazgo</th>
                  <th className="table-number">Casos</th>
                  <th className="table-number">Apto</th>
                  <th className="table-number">Con restricciones</th>
                  <th className="table-number">No apto</th>
                  <th>Última fecha</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {diagnosisSummary.map((row) => (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td className="table-number">{row.count}</td>
                    <td className="table-number">{row.apto}</td>
                    <td className="table-number">{row.restrictions}</td>
                    <td className="table-number">{row.noApto}</td>
                    <td>{row.lastDate ?? '—'}</td>
                    <td>
                      {row.label !== 'Sin hallazgo registrado' && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => setDiagnosisFilter(row.label)}
                        >
                          Filtrar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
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
            <span>Buscar colaborador</span>
            <input
              className="input"
              type="search"
              placeholder="Nombre o descripción"
              value={recommendationSearch}
              onChange={(e) => setRecommendationSearch(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Tipo de salida</span>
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
          {hasRecommendationFilters && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={clearRecommendationFilters}
            >
              Limpiar filtros
            </button>
          )}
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
            {visibleRecommendations.map((rec) => (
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
            {visibleRecommendations.length === 0 && (
              <tr>
                <td colSpan={6} className="table-empty">
                  {hasRecommendationFilters
                    ? 'No hay restricciones o recomendaciones que coincidan con los filtros.'
                    : 'Sin recomendaciones o restricciones.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
        </>
      )}

      {canReadMedical && (
        <div className="emo-audit-footer">
          <MedicalAccessLogPanel />
        </div>
      )}

      <FullScreenView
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
      </FullScreenView>

      {editingExit && canManageClinical && (
        <FullScreenView open title="Actualizar examen de egreso" eyebrow="SST · EMO"
          onClose={() => { if (!updatingExam) setEditingExit(null); }}>
          <form className="form-section" onSubmit={saveExitDates}>
            <strong>{editingExit.employee_name}</strong>
            <label className="field"><span>Estado</span>
              <select className="input" value={editStatus} onChange={e => setEditStatus(e.target.value)}>
                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </label>
            <div className="form-grid form-grid--two">
              <label className="field"><span>Fecha programada{editStatus === 'scheduled' && ' *'}</span>
                <input className="input" type="date" name="scheduled_date"
                  defaultValue={editingExit.scheduled_date ?? ''} required={editStatus === 'scheduled'} />
              </label>
              <label className="field"><span>Fecha de realización{['performed', 'pending_result', 'finished'].includes(editStatus) && ' *'}</span>
                <input className="input" type="date" name="performed_date"
                  defaultValue={editingExit.performed_date ?? ''}
                  required={['performed', 'pending_result', 'finished'].includes(editStatus)} />
              </label>
            </div>
            {editError && <div role="alert"><Alert tone="error">{editError}</Alert></div>}
            <div className="form-actions">
              <button type="button" className="button button--ghost" disabled={updatingExam}
                onClick={() => setEditingExit(null)}>Cancelar</button>
              <button type="submit" className="button button--primary" disabled={updatingExam}>
                {updatingExam ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </FullScreenView>
      )}

      <FullScreenView open={examOpen} title="Nuevo examen médico ocupacional" eyebrow="SST · EMO" onClose={() => { setExamOpen(false); setExamFile(null); setRecommendationFile(null); setSelectedPerson(null); setPersonQuery(''); setPersonSearch(''); }} wide>
        <form className="form-section" onSubmit={handleCreateExam}>
          <div className="form-grid form-grid--two">
            <div className="field field--span-2 emo-person-picker">
              <span>Colaborador o candidato *</span>
              {exitId ? (
                <div className="emo-person-selected">
                  {exitWorker && examForm.employee_id === exitId && (canCreateExit || savingExam)
                    ? <strong>{exitWorker.name} · Retiro {formatDateOnly(exitWorker.date)}</strong>
                    : <span role="alert">Verifica el seguimiento antes de guardar.</span>}
                </div>
              ) : selectedPerson ? (
                <div className="emo-person-selected">
                  <div>
                    <strong>{selectedPerson.name}</strong>
                    <span className="table-secondary">
                      {selectedPerson.document_type ?? 'DOC'}{' '}
                      {selectedPerson.document_number ?? 'sin documento'}
                      {selectedPerson.kind === 'candidate'
                        ? ` · Candidato en selección${selectedPerson.vacancy_title ? ` · ${selectedPerson.vacancy_title}` : ''}`
                        : ` · ${selectedPerson.position_name ?? 'Sin cargo'} · ${selectedPerson.site_name ?? 'Sin sede'}`}
                    </span>
                    {selectedPerson.kind === 'candidate' && (
                      <span className="badge badge--pending">
                        No recibe aviso: aún no tiene cuenta
                      </span>
                    )}
                    {selectedPerson.kind === 'employee' &&
                      !selectedPerson.has_active_user && (
                        <span className="badge badge--inactive">
                          Colaborador sin cuenta activa
                        </span>
                      )}
                  </div>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={clearExamPerson}
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <>
                  <input
                    className="input"
                    type="search"
                    placeholder="Escribe nombre o documento (mínimo 2 caracteres)"
                    value={personQuery}
                    onChange={(event) => setPersonQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        if (people[0]) selectExamPerson(people[0]);
                      }
                    }}
                    autoFocus
                  />
                  <span className="field-hint">
                    Busca por nombre o documento. No se carga la lista completa
                    de colaboradores; también puedes elegir un candidato con
                    proceso de selección activo.
                  </span>
                  {personSearch.length >= 2 && (
                    <div className="emo-person-results" role="listbox">
                      {searchingPeople && (
                        <span className="table-secondary">Buscando…</span>
                      )}
                      {!searchingPeople && people.length === 0 && (
                        <span className="table-secondary">
                          Sin resultados. Verifica el nombre o documento, o
                          revisa que el candidato tenga una postulación activa.
                        </span>
                      )}
                      {people.map((person) => (
                        <button
                          key={`${person.kind}-${person.id}`}
                          type="button"
                          className="emo-person-result"
                          role="option"
                          aria-selected="false"
                          onClick={() => selectExamPerson(person)}
                        >
                          <span className="emo-person-result__name">
                            {person.name}
                          </span>
                          <span className="emo-person-result__meta">
                            {person.document_type ?? 'DOC'}{' '}
                            {person.document_number ?? 'sin documento'}
                            {person.kind === 'candidate'
                              ? ` · Candidato${person.vacancy_title ? ` · ${person.vacancy_title}` : ''}`
                              : `${person.position_name ? ` · ${person.position_name}` : ''}${person.site_name ? ` · ${person.site_name}` : ''}`}
                          </span>
                          <span
                            className={`badge ${person.kind === 'candidate' ? 'badge--pending' : person.has_active_user ? 'badge--active' : 'badge--inactive'}`}
                          >
                            {person.kind === 'candidate'
                              ? 'En selección'
                              : person.has_active_user
                                ? 'Colaborador'
                                : 'Sin cuenta'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
            <label className="field"><span>Tipo de evaluación</span>
              <select className="input" disabled={Boolean(exitId)} value={examForm.exam_type} onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })}>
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
            <label className="field"><span>Programado{needsSchedule && ' *'}</span>
              <input className="input" type="date" required={needsSchedule} value={examForm.scheduled_date} onChange={(e) => setExamForm({ ...examForm, scheduled_date: e.target.value })} />
            </label>
            <label className="field"><span>Realizado{needsPerformed && ' *'}</span>
              <input className="input" type="date" required={needsPerformed} value={examForm.performed_date} onChange={(e) => setExamForm({ ...examForm, performed_date: e.target.value })} />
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
          {error && <div role="alert"><Alert tone="error" onClose={() => setError(null)}>{error}</Alert></div>}
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => { setExamOpen(false); setExamFile(null); setRecommendationFile(null); setSelectedPerson(null); setPersonQuery(''); setPersonSearch(''); }}>Cancelar</button>
            <button type="submit" className="button button--primary" disabled={savingExam || creatingExam || (!!exitId && !canCreateExit)}>
              {savingExam || creatingExam ? 'Guardando…' : 'Crear examen'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView open={Boolean(recommendationExam)} title="Recomendación o restricción" eyebrow={recommendationExam?.employee_name} onClose={() => { setRecommendationExam(null); setRecommendationFile(null); }}>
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
      </FullScreenView>

      <FullScreenView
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
      </FullScreenView>
    </section>
  );
}
