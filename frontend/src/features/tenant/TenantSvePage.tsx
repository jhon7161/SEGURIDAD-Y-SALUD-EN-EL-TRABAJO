import { appliesToWorker, currentMeasure, surveillanceYear } from './sst/sveScope';
import { SveFollowUp, colombiaToday } from './sst/SveFollowUp';
import { SveAbsence } from './sst/SveAbsence';
import { useGuides } from './sst/guideApi';
import { SurveillanceCoverage } from './sst/SurveillanceCoverage';
import { useGuideContext } from './sst/useGuideContext';
import { GuideSuggestions } from './sst/GuideSuggestions';
import { confirmAction } from '../../lib/confirm';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { useAppSelector } from '../../app/hooks';
import { queryErrorCode, queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import {
  useCreateSstManagementRecordMutation,
  useDeleteSstManagementRecordMutation,
  useGetEmoRecommendationsQuery,
  useGetProfesiogramsQuery,
  useGetSstManagementRecordsQuery,
  useGetSstResponsibilitiesQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
  type SstManagementRecordStatus,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';
import { SstEpidemiologicalOverview } from './sst/components/SstEpidemiologicalOverview';
import { SstPsychosocialBatteryPanel } from './sst/components/SstPsychosocialBatteryPanel';
import { useStandardEvidenceUpload } from './sst/useStandardEvidenceUpload';

const REVIEW_PROGRAMS = [
  { key: 'auditivo', label: 'SVE Auditivo', short: 'Auditivo',
    description: 'Ruido, exposición sonora y audiometrías.' },
  { key: 'respiratorio', label: 'SVE Respiratorio', short: 'Respiratorio',
    description: 'Polvos, humos, fibras y exposición respiratoria.' },
  { key: 'biologico', label: 'SVE Biológico', short: 'Biológico',
    description: 'Fluidos corporales, agentes infecciosos y cortopunzantes.' },
  { key: 'quimico', label: 'SVE Químico', short: 'Químico',
    description: 'Sustancias químicas, solventes, metales y plaguicidas.' },
  { key: 'dermatologico', label: 'SVE Dermatológico', short: 'Dermatológico',
    description: 'Contacto cutáneo con irritantes y sensibilizantes.' },
  { key: 'radiaciones', label: 'SVE Radiaciones ionizantes', short: 'Radiaciones ionizantes',
    description: 'Rayos X, fuentes radiactivas y dosimetría.' },
] as const;

const PROGRAMS = [
  {
    key: 'visual',
    label: 'SVE Visual',
    short: 'Visual',
    description:
      'Visiometría, optometría, iluminación y riesgos visuales del cargo.',
  },
  {
    key: 'cardiovascular',
    label: 'SVE Cardiovascular',
    short: 'Cardiovascular',
    description:
      'Electrocardiograma, prueba de esfuerzo y riesgos cardiovasculares.',
  },
  {
    key: 'osteomuscular',
    label: 'SVE Osteomuscular',
    short: 'Osteomuscular',
    description:
      'Riesgo biomecánico, ergonomía, posturas y restricciones osteomusculares.',
  },
  {
    key: 'psicosocial',
    label: 'SVE Psicosocial',
    short: 'Psicosocial',
    description:
      'Batería de riesgo psicosocial, resultados agregados, periodicidad y plan de intervención.',
  },
  ...REVIEW_PROGRAMS,
] as const;

type SveProgram = (typeof PROGRAMS)[number]['key'];

function buckets<T>() {
  return Object.fromEntries(PROGRAMS.map(({ key }) => [key, [] as T[]])) as Record<SveProgram, T[]>;
}

const PROGRAM_KEYWORDS: Record<SveProgram, RegExp> = {
  auditivo: /ruido|auditiv|audiometr|hipoacusia|presi[oó]n sonora/i,
  respiratorio: /respiratori|espirometr|polvo|s[ií]lice|asbesto|humos? met[aá]licos|neumoconiosis/i,
  biologico: /biol[oó]gic|infeccios|cortopunzante|fluidos? corporales|pat[oó]gen/i,
  quimico: /qu[ií]mic|solvente|plaguicida|pesticida|benceno|mercurio|plomo/i,
  dermatologico: /dermat|cut[aá]ne|irritaci[oó]n de piel|contacto con la piel/i,
  radiaciones: /rayos? x\b|radiactiv|dosimetr[ií]a personal|radiaci[oó]n ionizante|radiaciones ionizantes/i,
  visual: /visual|visi[oó]n|visiometr|optometr|oftalm|pantalla|ilumin/i,
  cardiovascular:
    /cardio|coraz|presi[oó]n|hipertens|ekg|electrocard|esfuerzo|vascular/i,
  osteomuscular:
    /osteom|musculo|ergon|postur|lumb|columna|hombro|biomec|túnel|tunel|carga f[ií]sica|manejo de carga|levantamiento/i,
  psicosocial:
    /psicosocial|psicosociales|estres|estrés|carga mental|acoso|jornada|turno|clima|violencia|salud mental|desconexi[oó]n/i,
};

const STATUS_LABELS: Record<SstManagementRecordStatus, string> = {
  planned: 'Por incluir',
  in_progress: 'En seguimiento',
  completed: 'Evaluado',
  verified: 'Cerrado',
  cancelled: 'Retirado',
};

const STATUS_CLASSES: Record<SstManagementRecordStatus, string> = {
  planned: 'badge badge--self-pending',
  in_progress: 'badge badge--self-partial',
  completed: 'badge badge--self-compliant',
  verified: 'badge badge--self-compliant',
  cancelled: 'badge badge--none',
};

interface SveCandidate {
  employee_id: string;
  employee_name: string;
  document_number: string;
  position_name: string;
  area_name: string;
  criteria: string;
  last_evaluation_date: string | null;
  next_evaluation_date: string | null;
  findings: string;
  restrictions: string;
}

interface SveForm {
  adjustment: string;
  owner: string;
  measure: string;
  verification: string;
  status: SstManagementRecordStatus;
  start_date: string;
  due_date: string;
  signed_date: string;
  findings: string;
  restrictions: string;
  recommendations: string;
  file: File | null;
}

function today(): string {
  return colombiaToday();
}

function metaText(record: SstManagementRecord, key: string): string {
  const value = record.metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function recordProgram(record: SstManagementRecord): SveProgram | null {
  const value = record.metadata?.sve_program;
  return PROGRAMS.some((program) => program.key === value)
    ? (value as SveProgram)
    : null;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function emptyForm(): SveForm {
  return {
    status: 'in_progress',
    start_date: today(),
    due_date: '',
    signed_date: '',
    adjustment: '', owner: '', measure: '', verification: '',
    findings: '',
    restrictions: '',
    recommendations: '',
    file: null,
  };
}

export function TenantSvePage() {
  const [params] = useSearchParams();
  if (params.get('vista') === 'seguimiento') return <SveFollowUp programs={PROGRAMS} />;
  if (params.get('vista') === 'ausentismo') return <SveAbsence />;
  return params.get('vista') === 'cobertura'
    ? <SurveillanceCoverage programs={PROGRAMS} />
    : <SvePrograms />;
}

function SvePrograms() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const guide = useGuideContext();
  const focused = searchParams.get('seguimiento');
  const employeeFilter = searchParams.get('empleado');
  const review = !!guide.id || !!focused || searchParams.get('revisionEmo') === '1';
  const guides = useGuides(guide.year);
  const requestedProgram = searchParams.get('program');
  const initialProgram = PROGRAMS.some(
    (item) => item.key === requestedProgram,
  )
    ? (requestedProgram as SveProgram)
    : 'visual';
  const [program, setProgram] = useState<SveProgram>(initialProgram);
  const day = today();
  const manual = REVIEW_PROGRAMS.some(p => p.key === program) ||
    (program !== 'psicosocial' && (guide.year !== Number(day.slice(0,4)) || !!employeeFilter));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | SstManagementRecordStatus
  >('all');
  const [editing, setEditing] = useState<SstManagementRecord | null>(null);
  const [form, setForm] = useState<SveForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const autoSyncedSignature = useRef<string | null>(null);
  const { uploadPdf } = useStandardEvidenceUpload();

  useEffect(() => {
    const requested = searchParams.get('program');
    setProgram(
      requested && PROGRAMS.some((item) => item.key === requested)
        ? (requested as SveProgram)
        : 'visual',
    );
  }, [searchParams]);

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only &&
    guides.board?.editable === true && !guides.q.isFetching && !guides.q.isError;

  const {
    data: profesiogramsData,
    isLoading: loadingProfesiograms,
    isError: errorProfesiograms,
  } = useGetProfesiogramsQuery();
  const { currentData: currentRecordsData, refetch: refetchRecords, isError: recordsError } =
    useGetSstManagementRecordsQuery({
      year: guide.year,
      record_type: 'otro',
      standard_code: '3.1.4',
    });
  const recordsData = recordsError ? undefined : currentRecordsData;
  const { data: recommendationsData } = useGetEmoRecommendationsQuery({
    status: 'active',
  });
  const { data: responsibleData } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });
  const [createRecord] = useCreateSstManagementRecordMutation();
  const [updateRecord] = useUpdateSstManagementRecordMutation();
  const [deleteRecord] = useDeleteSstManagementRecordMutation();

  const responsibleName = useMemo(() => {
    const active = responsibleData?.items.find(
      (item) => item.status === 'active',
    );
    return (
      active?.employee_name ??
      active?.user_name ??
      active?.position_name ??
      'Responsable SST'
    );
  }, [responsibleData?.items]);

  const candidatesByProgram = useMemo(() => {
    const result = buckets<SveCandidate>();
    if (!profesiogramsData) return result;

    const byRisk = new Map<string, { programs: string[]; label: string; position: string }>();
    const active = new Map((guides.board?.items ?? [])
      .filter(item => item.year === guide.year && item.data?.enabled)
      .map(item => [item.id, item]));
    for (const link of guides.board?.links ?? []) {
      const item = active.get(link.item_id);
      if (item?.data) byRisk.set(link.id, {
        programs: item.data.programs, label: item.label, position: link.position_id,
      });
    }
    const roster = new Map(profesiogramsData.compliance.map(worker => [worker.employee_id, worker]));
    const profiles = new Map(profesiogramsData.profesiograms.filter(profile =>
      ['vigente', 'active'].includes(profile.status) && (!profile.effective_from || profile.effective_from <= day) &&
      (!profile.effective_to || profile.effective_to >= day),
    ).map(profile => [profile.position_id, profile]));
    const positionCriteria = new Map<string, Record<SveProgram, string[]>>();
    const paraclinicalCategory = new Map(
      profesiogramsData.paraclinicals.map((item) => [item.id, item.category]),
    );
    const scopeKey = (worker: typeof profesiogramsData.compliance[number]) =>
      [worker.site_id, worker.area_id, worker.position_id].join('|');
    for (const worker of roster.values()) {
      if (!worker.position_id || positionCriteria.has(scopeKey(worker))) continue;
      const profesiogram = profiles.get(worker.position_id);
      if (!profesiogram) continue;
      const entry = buckets<string>();
      for (const exam of profesiogram.exams) {
        for (const paraclinical of exam.paraclinicals) {
          const category =
            paraclinicalCategory.get(paraclinical.id) ?? '';
          for (const { key } of REVIEW_PROGRAMS) {
            if (PROGRAM_KEYWORDS[key].test(paraclinical.name)) entry[key].push('Profesiograma · ' + paraclinical.name);
          }
          if (category === 'visual') {
            entry.visual.push(paraclinical.name);
          }
          if (category === 'cardiovascular') {
            entry.cardiovascular.push(paraclinical.name);
          }
        }
      }
      for (const risk of profesiogram.risks) {
        if (!appliesToWorker(risk, worker, day)) continue;
        const linked = byRisk.get(risk.id);
        for (const { key } of REVIEW_PROGRAMS) {
          if (linked?.position === profesiogram.position_id && linked.programs.includes(key)) {
            entry[key].push('Tablero maestro · ' + linked.label + ' · ' + risk.task);
          } else if (PROGRAM_KEYWORDS[key].test(risk.hazard_name) || risk.factor === key) {
            entry[key].push('Profesiograma · ' + risk.hazard_name + ' · ' + risk.task);
          }
        }
        if (
          risk.factor === 'biomecanico' ||
          PROGRAM_KEYWORDS.osteomuscular.test(risk.hazard_name)
        ) {
          entry.osteomuscular.push(
            `${risk.hazard_name} · ${risk.task}`,
          );
        }
        if (PROGRAM_KEYWORDS.visual.test(risk.hazard_name)) {
          entry.visual.push(risk.hazard_name);
        }
        if (PROGRAM_KEYWORDS.cardiovascular.test(risk.hazard_name)) {
          entry.cardiovascular.push(risk.hazard_name);
        }
        if (
          risk.factor === 'psicosocial' ||
          PROGRAM_KEYWORDS.psicosocial.test(risk.hazard_name)
        ) {
          entry.psicosocial.push(
            `${risk.hazard_name} · ${risk.task}`,
          );
        }
      }
      positionCriteria.set(scopeKey(worker), entry);
    }

    const positions = new Map(
      profesiogramsData.positions.map((position) => [
        position.id,
        position.name,
      ]),
    );
    const activeRecommendations = (recommendationsData?.items ?? []).filter(item =>
      roster.has(item.employee_id) && currentMeasure(item, day));
    const recommendationByEmployee = new Map<string, string[]>();
    for (const recommendation of activeRecommendations) {
      const current = recommendationByEmployee.get(recommendation.employee_id) ?? [];
      current.push(recommendation.description);
      recommendationByEmployee.set(recommendation.employee_id, current);
    }

    const seen = new Set<string>();
    const add = (target: SveProgram, candidate: SveCandidate) => {
      const key = `${target}:${candidate.employee_id}`;
      if (seen.has(key)) return;
      seen.add(key);
      result[target].push(candidate);
    };

    for (const compliance of profesiogramsData.compliance) {
      if (!compliance.position_id) continue;
      const criteria = positionCriteria.get(scopeKey(compliance));
      if (!criteria) continue;
      const restrictions = (recommendationByEmployee.get(compliance.employee_id) ?? []).join('; ');
      for (const programConfig of PROGRAMS) {
        const reasons = unique(criteria[programConfig.key]);
        if (reasons.length === 0) continue;
        add(programConfig.key, {
          employee_id: compliance.employee_id,
          employee_name: compliance.employee_name,
          document_number: compliance.document_number,
          position_name: positions.get(compliance.position_id) ?? '',
          area_name: compliance.area_name ?? '',
          criteria: reasons.join(' · '),
          last_evaluation_date: compliance.performed_date,
          next_evaluation_date: compliance.next_exam_date,
          findings: compliance.concept ?? compliance.exam_status,
          restrictions,
        });
      }
    }

    for (const recommendation of activeRecommendations) {
      for (const programConfig of PROGRAMS) {
        if (!PROGRAM_KEYWORDS[programConfig.key].test(recommendation.description)) {
          continue;
        }
        const compliance = roster.get(recommendation.employee_id);
        add(programConfig.key, {
          employee_id: recommendation.employee_id,
          employee_name:
            compliance?.employee_name ?? recommendation.employee_name,
          document_number: compliance?.document_number ?? '',
          position_name: compliance?.position_id
            ? (positions.get(compliance.position_id) ?? '')
            : '',
          area_name: compliance?.area_name ?? '',
          criteria: 'Recomendación EMO vigente',
          last_evaluation_date: compliance?.performed_date ?? null,
          next_evaluation_date: compliance?.next_exam_date ?? null,
          findings: compliance?.concept ?? 'Recomendación EMO',
          restrictions: unique(recommendationByEmployee.get(recommendation.employee_id) ?? []).join('; '),
        });
      }
    }

    return result;
  }, [profesiogramsData, recommendationsData?.items, guides.board, guide.year, day]);

  const records = useMemo(
    () => (recordsData?.items ?? []).filter((record) => recordProgram(record)),
    [recordsData?.items],
  );

  const recordsByProgram = useMemo(() => {
    const result = buckets<SstManagementRecord>();
    for (const record of records) {
      const key = recordProgram(record);
      if (!key) continue;
      if (surveillanceYear(record) !== guide.year) continue;
      result[key].push(record);
    }
    return result;
  }, [records, guide.year]);

  const programConfig =
    PROGRAMS.find((item) => item.key === program) ?? PROGRAMS[0];
  const candidates = candidatesByProgram[program];
  const currentRecords = recordsByProgram[program];
  const recordEmployeeId = (record: SstManagementRecord) =>
    metaText(record, 'employee_id') || record.responsible_employee_id || '';
  const employeeRecords = employeeFilter
    ? currentRecords.filter(
        (record) => recordEmployeeId(record) === employeeFilter,
      )
    : currentRecords;
  const employeeCandidates = employeeFilter
    ? candidates.filter((candidate) => candidate.employee_id === employeeFilter)
    : candidates;
  const employeeLabel =
    employeeRecords[0]?.metadata?.employee_name
      ? metaText(employeeRecords[0], 'employee_name')
      : employeeCandidates[0]?.employee_name ?? 'el colaborador seleccionado';

  const enrolled = new Set(currentRecords.map(recordEmployeeId));
  const pendingReview = employeeCandidates.filter(
    (c) => !enrolled.has(c.employee_id),
  );
  const visibleRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    return employeeRecords
      .filter((record) => {
        if (employeeFilter && recordEmployeeId(record) !== employeeFilter) {
          return false;
        }
        if (focused && record.id !== focused) return false;
        if (statusFilter !== 'all' && record.status !== statusFilter) {
          return false;
        }
        if (!term) return true;
        return [
          metaText(record, 'employee_name'),
          metaText(record, 'document_number'),
          metaText(record, 'position_name'),
          metaText(record, 'inclusion_criteria'),
          metaText(record, 'findings'),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => {
        const aDue = a.due_date ?? '';
        const bDue = b.due_date ?? '';
        if (aDue && bDue && aDue !== bDue) return aDue.localeCompare(bDue);
        return metaText(a, 'employee_name').localeCompare(
          metaText(b, 'employee_name'),
        );
      });
  }, [employeeFilter, employeeRecords, search, statusFilter, focused]);

  const stats = useMemo(() => {
    const included = employeeRecords.filter(
      (record) => record.status !== 'cancelled',
    ).length;
    const due = employeeRecords.filter(
      (record) =>
        (record.status === 'planned' || record.status === 'in_progress') &&
        record.due_date &&
        record.due_date < today(),
    ).length;
    return {
      candidates: employeeCandidates.length,
      included,
      due,
      evidence: employeeRecords.filter((record) => record.evidence_path).length,
    };
  }, [employeeCandidates.length, employeeRecords]);

  async function generateProgram(
    target: SveProgram,
    targetCandidates: SveCandidate[],
  ) {
    if (!canManage || !recordsData || !profesiogramsData) return;
    if (targetCandidates.length === 0) {
      setNotice('No hay candidatos detectados para este programa.');
      return;
    }
    setGenerating(true);
    setError(null);
    setNotice(null);
    const existing = new Set(
      recordsByProgram[target].map(
        (record) =>
          metaText(record, 'employee_id') ||
          record.responsible_employee_id ||
          '',
      ),
    );
    const pending = targetCandidates.filter(
      (candidate) => !existing.has(candidate.employee_id),
    );
    if (pending.length === 0) {
      setNotice('El programa ya tiene todos los candidatos detectados.');
      setGenerating(false);
      return;
    }
    const label =
      PROGRAMS.find((item) => item.key === target)?.short ?? 'SVE';
    try {
      let created = 0;
      for (const candidate of pending) {
        try {
          await createRecord({
            record_type: 'otro',
            standard_codes: ['3.1.4', '3.1.6'],
            title: `SVE ${label} · ${candidate.employee_name}`,
            description: candidate.criteria,
            responsible_employee_id: candidate.employee_id,
            start_date: today(),
            due_date: candidate.next_evaluation_date ?? null,
            status: 'in_progress',
            progress: 25,
            metadata: {
              sve: true,
              sve_program: target,
              year: guide.year,
              sve_year: guide.year,
              employee_id: candidate.employee_id,
              employee_name: candidate.employee_name,
              document_number: candidate.document_number,
              position_name: candidate.position_name,
              area_name: candidate.area_name,
              inclusion_criteria: candidate.criteria,
              last_evaluation_date: candidate.last_evaluation_date,
              next_evaluation_date: candidate.next_evaluation_date,
              findings: candidate.findings,
              restrictions: candidate.restrictions,
              sst_responsible: responsibleName,
            },
          }).unwrap();
          created++;
        } catch (error) {
          // Otra pestaña pudo completar la misma inscripción entre la lectura y el alta.
          if (queryErrorCode(error) !== 'sve_already_enrolled') throw error;
        }
      }
      setNotice(
        created === 0
          ? 'El programa ya tiene todos los candidatos detectados.'
          : `Se generaron ${created} registro(s) del ${label} desde el profesiograma y el EMO.`,
      );
      await refetchRecords();
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo generar el programa SVE.'),
      );
    } finally {
      setGenerating(false);
    }
  }

  useEffect(() => {
    if (review || !canManage || generating || !profesiogramsData || !recordsData) return;
    if (manual || program === 'psicosocial') return;
    const targetCandidates = candidatesByProgram[program];
    if (targetCandidates.length === 0) return;
    const existing = new Set(
      recordsByProgram[program].map(
        (record) =>
          metaText(record, 'employee_id') ||
          record.responsible_employee_id ||
          '',
      ),
    );
    const pending = targetCandidates.filter(
      (candidate) => !existing.has(candidate.employee_id),
    );
    if (pending.length === 0) {
      autoSyncedSignature.current = null;
      return;
    }
    const signature = `${guide.year}:${program}:${pending
      .map((candidate) => candidate.employee_id)
      .sort()
      .join('|')}`;
    if (autoSyncedSignature.current === signature) return;
    autoSyncedSignature.current = signature;
    void generateProgram(program, targetCandidates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    review,
    guide.year,
    manual,
    canManage,
    candidatesByProgram,
    generating,
    program,
    profesiogramsData,
    recordsByProgram,
    recordsData,
  ]);

  function openEdit(record: SstManagementRecord) {
    setForm({
      status: record.status,
      start_date: record.start_date ?? today(),
      due_date: record.due_date ?? '',
      signed_date: record.signed_date ?? '',
      adjustment: metaText(record, 'adjustment'),
      owner: metaText(record, 'adjustment_owner'),
      measure: metaText(record, 'adjustment_measure'),
      verification: metaText(record, 'adjustment_verification'),
      findings: metaText(record, 'findings'),
      restrictions: metaText(record, 'restrictions'),
      recommendations: metaText(record, 'recommendations'),
      file: null,
    });
    setFormError(null);
    setEditing(record);
  }

  const measures = (recommendationsData?.items ?? []).filter(m =>
    editing && m.employee_id === (metaText(editing, 'employee_id') || editing.responsible_employee_id)
    && currentMeasure(m, day));
  async function saveEdit() {
    if (!editing) return;
    if (!canManage || surveillanceYear(editing) !== guide.year) {
      setFormError('Revisa la vigencia y los permisos antes de guardar este seguimiento.');
      return;
    }
    const adjusting = Boolean(form.adjustment.trim() || form.owner.trim() || form.measure || form.verification.trim());
    if (!adjusting && metaText(editing, 'adjustment_measure')) {
      setFormError('Conserva el ajuste registrado y documenta su verificación antes de cerrar.');
      return;
    }
    if (adjusting && (!form.measure || !form.owner.trim() || !form.adjustment.trim() || !form.due_date)) {
      setFormError('Selecciona la medida e indica el ajuste, el responsable y la próxima fecha de seguimiento.');
      return;
    }
    if (adjusting && form.measure !== metaText(editing, 'adjustment_measure') && !measures.some(m=>m.id===form.measure)) {
      setFormError('La medida seleccionada ya no está vigente. Revisa el EMO.');
      return;
    }
    if (adjusting && ['completed','verified'].includes(form.status) && !form.verification.trim()) {
      setFormError('Describe cómo se verificó el ajuste antes de cerrar el seguimiento.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      let evidencePath = editing.evidence_path;
      let evidenceName = editing.evidence_name;
      if (form.file) {
        evidencePath = await uploadPdf(form.file);
        evidenceName = form.file.name;
      }
      const progress =
        form.status === 'completed' || form.status === 'verified'
          ? 100
          : form.status === 'in_progress'
            ? 25
            : 0;
      await updateRecord({
        id: editing.id,
        body: {
          status: form.status,
          start_date: form.start_date || null,
          due_date: form.due_date || null,
          signed_date: form.signed_date || null,
          progress,
          evidence_path: evidencePath,
          evidence_name: evidenceName,
          metadata: {
            ...editing.metadata,
            year: guide.year,
            sve_year: guide.year,
            adjustment: form.adjustment.trim() || null,
            adjustment_measure: form.measure || null,
            adjustment_owner: form.owner.trim() || null,
            adjustment_verification: form.verification.trim() || null,
            adjustment_status: adjusting ? (form.verification.trim() && ['completed','verified'].includes(form.status) ? 'verified' : 'pending') : null,
            findings: form.findings || null,
            restrictions: form.restrictions || null,
            recommendations: form.recommendations || null,
            last_evaluation_date:
              form.signed_date ||
              metaText(editing, 'last_evaluation_date') ||
              null,
            next_evaluation_date: form.due_date || null,
          },
        },
      }).unwrap();
      await refetchRecords();
      setEditing(null);
      setNotice('Seguimiento SVE actualizado.');
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo guardar el seguimiento SVE.'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeFromProgram() {
    if (!editing) return;
    if (!canManage || surveillanceYear(editing) !== guide.year) {
      setFormError('Revisa la vigencia y los permisos antes de guardar este seguimiento.');
      return;
    }
    if (
      !await confirmAction(
        '¿Retirar este trabajador del programa SVE? El registro quedará en la auditoría.',
      )
    ) {
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await deleteRecord(editing.id).unwrap();
      await refetchRecords();
      setEditing(null);
      setNotice('Trabajador retirado del programa SVE.');
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo retirar el registro del SVE.'),
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadingProfesiograms) {
    return (
      <section className="panel panel--module">
        <div className="table-loading">Cargando el SVE…</div>
      </section>
    );
  }

  if (errorProfesiograms) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar el profesiograma para alimentar el SVE. Revisa el
            módulo de Profesiograma.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Salud ocupacional</span>
          <h2>Vigilancia epidemiológica</h2>
          <p>
            SVE, perfil sociodemográfico, baterías de riesgo psicosocial y
            personal expuesto. Un solo tablero para caracterizar la población,
            priorizar los trabajadores expuestos y hacer seguimiento a los
            programas de vigilancia.
          </p>
        </div>
        <div className="row-actions">
          {context?.permissions.includes('sst.read') && context.permissions.includes('sst.medical.read') && (
            <Link className="button button--ghost button--small" to={'?seccion=sve&vista=ausentismo&year=' + guide.year}>
              Ausentismo y EL
            </Link>
          )}
          {context?.permissions.includes('sst.read') && context.permissions.includes('sst.medical.read') && (
            <Link className="button button--ghost button--small" to={'?seccion=sve&vista=seguimiento&year=' + guide.year + '&program=' + programConfig.key}>Seguimiento EMO y SVE</Link>
          )}
          <Link className="button button--primary button--small"
            to={'?' + new URLSearchParams({...Object.fromEntries(searchParams), vista: 'cobertura', year: String(guide.year)})}>
            Matriz de cobertura
          </Link>
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
        </div>
      </div>

      <GuideSuggestions kind="programs" accept={id => id === program} />
      {guide.year !== Number(day.slice(0,4)) && <p role="status">Los candidatos reflejan la plantilla actual. La inscripción automática está pausada para {guide.year}.</p>}
      {review && <div role="status">
        {focused ? 'Seguimiento seleccionado desde EMO. La inscripción automática está pausada.' : 'Consulta desde el tablero. La inscripción automática está pausada.'}
        {canManage && !manual && program !== 'psicosocial' && candidatesByProgram[program].length > 0 &&
          <button type="button" className="button button--ghost" disabled={generating || !recordsData || !profesiogramsData}
            onClick={() => { if (confirm('¿Incluir a los candidatos pendientes del profesiograma y EMO de todo el programa?')) void generateProgram(program, candidatesByProgram[program]); }}>
            Incluir candidatos del programa completo
          </button>}
      </div>}
      <SstEpidemiologicalOverview
        year={guide.year}
        programs={PROGRAMS.map((item) => ({
          key: item.key,
          label: item.label,
          short: item.short,
          candidates: candidatesByProgram[item.key].length,
          records: recordsByProgram[item.key].filter(record => record.status !== 'cancelled').length,
        }))}
      />

      {employeeFilter && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info">
            Mostrando el seguimiento individual de{' '}
            <strong>{employeeLabel}</strong> en {programConfig.label}.{' '}
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.delete('empleado');
                next.delete('seguimiento');
                setSearchParams(next, { replace: true });
              }}
            >
              Ver todo el programa
            </button>
          </Alert>
        </div>
      )}

      <div className="sve-programs" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,210px),1fr))', gap: 10 }}>
        {PROGRAMS.map((item) => {
          const itemRecords = recordsByProgram[item.key];
          const itemCandidates = candidatesByProgram[item.key];
          return (
            <button
              key={item.key}
              type="button"
              className={`sve-program${
                item.key === program ? ' sve-program--active' : ''
              }`}
              aria-pressed={item.key === program}
              onClick={() => {
                setProgram(item.key);
                const nextParams = new URLSearchParams(searchParams);
                if (focused) nextParams.set('revisionEmo', '1');
                nextParams.delete('seguimiento');
                if (item.key === 'visual') {
                  nextParams.delete('program');
                } else {
                  nextParams.set('program', item.key);
                }
                setSearchParams(nextParams, { replace: true });
                setNotice(null);
                setError(null);
              }}
            >
              <span className="eyebrow">Programa</span>
              <strong>{item.label}</strong>
              <small>{item.description}</small>
              <span className="sve-program__counts">
                {item.key === 'psicosocial'
                  ? `${itemCandidates.length} expuesto(s) · ${itemRecords.length} aplicación(es)`
                  : `${itemCandidates.length} candidato(s) · ${itemRecords.length} incluido(s)`}
              </span>
            </button>
          );
        })}
      </div>

      {program === 'psicosocial' ? (
        <SstPsychosocialBatteryPanel
          records={recordsByProgram.psicosocial}
          candidates={candidatesByProgram.psicosocial}
          canManage={canManage}
          responsibleName={responsibleName}
          onChanged={refetchRecords}
        />
      ) : (
        <>
      <div className="stats-grid" style={{ padding: '0 16px 14px' }}>
        <article className="stat-card">
          <span className="stat-label">Candidatos detectados</span>
          <strong className="stat-value">{stats.candidates}</strong>
          <span className="stat-hint">Según profesiograma y EMO</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Incluidos en el programa</span>
          <strong className="stat-value">{stats.included}</strong>
          <span className="stat-hint">Activos en seguimiento</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Evaluaciones vencidas</span>
          <strong className="stat-value">{stats.due}</strong>
          <span className="stat-hint">Requieren reprogramación</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Con evidencia</span>
          <strong className="stat-value">{stats.evidence}</strong>
          <span className="stat-hint">PDF de seguimiento cargado</span>
        </article>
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
      {context?.permissions.includes('sst.manage') && !manual && !canManage && (
        <p role="status">{guides.q.isError ? 'No se pudo consultar la vigencia.' : guides.q.isFetching ? 'Verificando vigencia…' : 'Vigencia en consulta.'}</p>
      )}
      {!context?.permissions.includes('sst.manage') && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info">
            Tienes acceso de consulta. Para incluir trabajadores, editar
            seguimientos o cargar evidencias necesitas el permiso{' '}
            <code>sst.manage</code>.
          </Alert>
        </div>
      )}

      <div className="row-actions" style={{ padding: '0 16px 12px' }}>
        {generating && (
          <span className="table-secondary" role="status">
            Sincronizando candidatos del programa…
          </span>
        )}
        <Link
          to="/app/sst?seccion=mapa"
          className="button button--ghost button--small"
        >
          Mapa PHVA
        </Link>
      </div>

      <div className="self-assessment-filters" style={{ padding: '0 16px 12px' }}>
        <input
          className="input"
          type="search"
          placeholder="Buscar por trabajador, cédula, cargo o hallazgo…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Buscar trabajador en el SVE"
        />
        <select
          className="input input--compact"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(
              event.target.value as 'all' | SstManagementRecordStatus,
            )
          }
          aria-label="Filtrar por estado del SVE"
        >
          <option value="all">Todos los estados</option>
          <option value="planned">Por incluir</option>
          <option value="in_progress">En seguimiento</option>
          <option value="completed">Evaluado</option>
          <option value="verified">Cerrado</option>
          <option value="cancelled">Retirado</option>
        </select>
        <span className="self-assessment-filter-count">
          {visibleRecords.length} de {employeeRecords.length}
        </span>
      </div>

      {manual && (
        <details open style={{ margin: '12px 16px' }}>
          <summary>Revisar candidatos · {pendingReview.length} · {guide.year}</summary>
          <p>Las coincidencias del cargo, el tablero y el EMO requieren revisión individual. Confirma la exposición antes de incluir a la persona.</p>
          {recordsError && <Alert tone="error">No se pudieron consultar los registros de esta vigencia. <button type="button" onClick={() => void refetchRecords()}>Reintentar</button></Alert>}
          {guides.q.isError && <Alert tone="error">No se pudo consultar el tablero maestro. <button onClick={() => guides.q.refetch()}>Reintentar</button></Alert>}
          {guides.board && !guides.board.editable && <p>La vigencia {guide.year} está en consulta.</p>}
          {pendingReview.filter(c => [c.employee_name, c.position_name, c.criteria, c.document_number].join(' ').toLowerCase().includes(search.trim().toLowerCase())).map(c => (
            <article key={c.employee_id} className="stat-card">
              <strong>{c.employee_name} · {c.position_name}</strong>
              <p>{c.criteria}</p>
              {canManage && <button type="button" className="button button--ghost button--small"
                disabled={generating || !recordsData}
                onClick={() => {
                  if (confirm('¿Incluir a ' + c.employee_name + ' en ' + programConfig.label + '?')) void generateProgram(program, [c]);
                }}>Incluir en el programa</button>}
            </article>
          ))}
        </details>
      )}
      {currentRecords.length === 0 && employeeCandidates.length === 0 && (
        <div style={{ padding: '0 16px 14px' }}>
          <Alert tone="info" title="Aún no hay candidatos para este programa">
            Configura el profesiograma del cargo con los exámenes o riesgos
            correspondientes, o registra una recomendación en el EMO. {review || manual ? 'Revisa los candidatos antes de incorporarlos.' : 'El SVE se alimentará automáticamente.'}
          </Alert>
        </div>
      )}

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Trabajador</th>
              <th>Cargo</th>
              <th>Criterio de inclusión</th>
              <th>Última evaluación</th>
              <th>Próxima evaluación</th>
              <th>Estado</th>
              <th>Hallazgos y restricciones</th>
              <th>Evidencia</th>
              {canManage && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visibleRecords.length === 0 && (
              <tr>
                <td colSpan={canManage ? 9 : 8} className="table-empty">
                  No hay trabajadores con los filtros seleccionados.
                </td>
              </tr>
            )}
            {visibleRecords.map((record) => {
              const due = record.due_date ?? metaText(record, 'next_evaluation_date');
              const overdue = Boolean(['planned', 'in_progress'].includes(record.status) && due && due < today());
              return (
                <tr key={record.id}>
                  <td>
                    <div className="table-primary">
                      {metaText(record, 'employee_name') ||
                        record.employee_name ||
                        'Trabajador'}
                    </div>
                    <div className="table-secondary">
                      {metaText(record, 'document_number') || 'Sin documento'}
                      {recordEmployeeId(record) &&
                        context?.permissions.includes('employee.read') && (
                          <>
                            {' · '}
                            <Link
                              to={`/app/colaboradores/${recordEmployeeId(record)}`}
                            >
                              Ver ficha
                            </Link>
                          </>
                        )}
                      {metaText(record, 'adjustment_status') && (
                        <p>Ajuste · {metaText(record, 'adjustment_status') === 'verified' ? 'Verificado' : 'Pendiente'} · {metaText(record, 'adjustment_owner')}</p>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="table-primary">
                      {metaText(record, 'position_name') || 'Sin cargo'}
                    </div>
                    <div className="table-secondary">
                      {metaText(record, 'area_name') || 'Toda la empresa'}
                    </div>
                  </td>
                  <td>
                    <div className="table-secondary">
                      {metaText(record, 'inclusion_criteria') ||
                        record.description ||
                        'Criterio del profesiograma'}
                    </div>
                  </td>
                  <td>
                    {formatDateOnly(metaText(record, 'last_evaluation_date'))}
                  </td>
                  <td>
                    <span className={overdue ? 'badge badge--self-non-compliant' : 'badge badge--none'}>
                      {formatDateOnly(due)}
                    </span>
                  </td>
                  <td>
                    <span className={STATUS_CLASSES[record.status]}>
                      {STATUS_LABELS[record.status]}
                    </span>
                  </td>
                  <td>
                    <div className="table-secondary">
                      {metaText(record, 'findings') || 'Sin hallazgos'}
                    </div>
                    {metaText(record, 'restrictions') && (
                      <div className="table-secondary">
                        Restricciones: {metaText(record, 'restrictions')}
                      </div>
                    )}
                  </td>
                  <td>
                    {record.evidence_path ? (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={record.evidence_path}
                        label="Abrir PDF"
                      />
                    ) : (
                      <span className="table-secondary">Sin PDF</span>
                    )}
                  </td>
                  {canManage && (
                    <td>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => openEdit(record)}
                      >
                        Editar
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={Boolean(editing)}
        title={
          editing
            ? metaText(editing, 'employee_name') || 'Seguimiento SVE'
            : 'Seguimiento SVE'
        }
        eyebrow={programConfig.label}
        wide
        onClose={() => {
          setEditing(null);
          setFormError(null);
        }}
      >
        {editing && (
          <>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={form.status}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      status: event.target.value as SstManagementRecordStatus,
                    }))
                  }
                >
                  {(Object.keys(STATUS_LABELS) as SstManagementRecordStatus[]).map(
                    (status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Fecha de inclusión</span>
                <input
                  className="input"
                  type="date"
                  value={form.start_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      start_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Próxima evaluación</span>
                <input
                  className="input"
                  type="date"
                  value={form.due_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      due_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de la evaluación realizada</span>
                <input
                  className="input"
                  type="date"
                  value={form.signed_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      signed_date: event.target.value,
                    }))
                  }
                />
              </label>
            </div>

            <label className="field">
              <span>Hallazgos</span>
              <textarea
                className="input"
                rows={4}
                value={form.findings}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    findings: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Restricciones o recomendaciones vigentes</span>
              <textarea
                className="input"
                rows={4}
                value={form.restrictions}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    restrictions: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Plan de seguimiento</span>
              <textarea
                className="input"
                rows={4}
                value={form.recommendations}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    recommendations: event.target.value,
                  }))
                }
              />
            </label>
            {(measures.length>0 || form.measure) && (
              <fieldset className="field" style={{gridColumn:'1 / -1', minWidth:0}}>
                <legend>Ajuste del puesto actual</legend>
                <p>Opcional. Registra la adaptación operativa sin diagnósticos. Usa el plazo del seguimiento SVE. Este registro no cambia el cargo.</p>
                <label>Medida EMO
                  <select className="input" value={form.measure} onChange={e=>setForm({...form,measure:e.target.value,verification:''})}>
                    <option value="">Sin ajuste vinculado</option>
                    {form.measure && !measures.some(m=>m.id===form.measure) && <option value={form.measure}>Medida previa sin vigencia confirmada</option>}
                    {measures.map(m=><option key={m.id} value={m.id}>{m.kind==='restriction'?'Restricción':'Recomendación'} · {m.description}</option>)}
                  </select>
                </label>
                <label>Ajuste acordado<input className="input" maxLength={500} value={form.adjustment} onChange={e=>setForm({...form,adjustment:e.target.value,verification:''})}/></label>
                <label>Responsable del ajuste<input className="input" maxLength={150} value={form.owner} onChange={e=>setForm({...form,owner:e.target.value})}/></label>
                <label>Verificación del ajuste<textarea className="input" maxLength={1000} value={form.verification} onChange={e=>setForm({...form,verification:e.target.value})}/></label>
              </fieldset>
            )}
            <label className="field">
              <span>PDF de seguimiento</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
            {editing.evidence_path && (
              <OpenFileButton
                bucket="sst-evidence"
                path={editing.evidence_path}
                label="Abrir PDF actual"
              />
            )}
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => void removeFromProgram()}
                disabled={saving}
              >
                Retirar del programa
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setEditing(null)}
                disabled={saving}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => void saveEdit()}
                disabled={saving}
              >
                {saving ? 'Guardando…' : 'Guardar seguimiento'}
              </button>
            </div>
          </>
        )}
      </FullScreenView>
        </>
      )}
    </section>
  );
}
