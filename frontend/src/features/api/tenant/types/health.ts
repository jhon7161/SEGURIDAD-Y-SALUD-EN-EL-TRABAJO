export interface EmoExam {
  id: string;
  employee_id: string | null;
  candidate_id: string | null;
  person_kind: 'employee' | 'candidate';
  employee_name: string;
  vacancy_title: string | null;
  application_status: string | null;
  document_number: string | null;
  site_id: string | null;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  exam_type: string;
  status: string;
  scheduled_date: string | null;
  performed_date: string | null;
  provider_name: string | null;
  concept: string | null;
  result_summary: string | null;
  document_path: string | null;
  recommendations_document_path: string | null;
  next_exam_date: string | null;
  notes: string | null;
  active_restrictions: number;
  created_at: string;
}

export interface EmoPerson {
  id: string;
  kind: 'employee' | 'candidate';
  name: string;
  document_type: string | null;
  document_number: string | null;
  site_id: string | null;
  site_name: string | null;
  position_id: string | null;
  position_name: string | null;
  employment_status: string | null;
  has_active_user: boolean;
  vacancy_title: string | null;
  application_status: string | null;
}

export interface EmoRecommendation {
  id: string;
  exam_id: string | null;
  employee_id: string;
  employee_name: string;
  kind: string;
  description: string;
  is_permanent: boolean;
  start_date: string | null;
  end_date: string | null;
  max_risk_level: string | null;
  status: string;
  notes: string | null;
  ips_document_path: string | null;
  recommendations_document_path: string | null;
  created_at: string;
}

export interface WorkerOccupationalExam {
  id: string;
  exam_type: string;
  status: string;
  scheduled_date: string | null;
  performed_date: string | null;
  provider_name: string | null;
  concept: string | null;
  result_summary: string | null;
  document_path: string | null;
  recommendations_document_path: string | null;
  next_exam_date: string | null;
  notes: string | null;
  created_at: string;
  paraclinicals: Array<{
    name: string;
    result: string | null;
    abnormal: boolean;
    performed_at: string | null;
    document_path: string | null;
  }>;
}

export interface WorkerOccupationalRecommendation {
  id: string;
  exam_id: string | null;
  kind: 'restriction' | 'recommendation';
  description: string;
  is_permanent: boolean;
  start_date: string | null;
  end_date: string | null;
  max_risk_level: string | null;
  status: string;
  notes: string | null;
  created_at: string;
}

export interface WorkerSveRecord {
  id: string;
  program: string;
  record_kind: string | null;
  sve_year: number | null;
  status: string;
  progress: number;
  title: string;
  description: string | null;
  start_date: string | null;
  due_date: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  inclusion_criteria: string | null;
  last_evaluation_date: string | null;
  next_evaluation_date: string | null;
  findings: string | null;
  restrictions: string | null;
  recommendations: string | null;
  application_date: string | null;
  next_application_date: string | null;
  risk_level: string | null;
  coverage: string | null;
  provider: string | null;
  sst_responsible: string | null;
  intervention_plan: string | null;
  created_at: string;
}

export interface WorkerConfirmedExposure {
  assessment_id: string;
  hazard: string;
  factor: string;
  task: string;
  exposure_route: string | null;
  risk_score: number | null;
  decision: string;
  frequency: string | null;
  minutes: number | null;
  rationale: string;
  revision: number;
  recorded_at: string;
}

export interface WorkerOccupationalHealth {
  year: number;
  today: string;
  employee: {
    id: string;
    name: string;
    document_number: string | null;
    employment_status: string | null;
    site_id: string | null;
    site_name: string | null;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
  };
  exams: WorkerOccupationalExam[];
  recommendations: WorkerOccupationalRecommendation[];
  exposure: { confirmed: WorkerConfirmedExposure[]; count: number };
  summary: {
    latest_exam_date: string | null;
    latest_exam_concept: string | null;
    latest_exam_status: string | null;
    next_exam_date: string | null;
    total_exams: number;
    performed_exams: number;
    pending_exams: number;
    active_restrictions: number;
    active_recommendations: number;
    sve_active: number;
    sve_programs: string[];
    sve_due: number;
    confirmed_exposures: number;
    gaps: string[];
  };
  view?: 'summary' | 'year' | 'history' | 'current' | 'upcoming';
  pagination?: { page: number; page_size: number };
  sve: { records: WorkerSveRecord[]; total?: number };
  views?: {
    year: {
      year: number;
      exams: WorkerOccupationalExam[];
      sve: WorkerSveRecord[];
      exposures: WorkerConfirmedExposure[];
      summary: WorkerOccupationalHealth['summary'];
    };
    history: {
      exams: {
        items: WorkerOccupationalExam[];
        total: number;
        page: number;
        page_size: number;
        has_more: boolean;
      };
      sve: {
        items: WorkerSveRecord[];
        total: number;
        page: number;
        page_size: number;
        has_more: boolean;
      };
      exposures: {
        items: WorkerConfirmedExposure[];
        total: number;
        page: number;
        page_size: number;
        has_more: boolean;
      };
    };
    current: {
      restrictions: WorkerOccupationalRecommendation[];
      recommendations: WorkerOccupationalRecommendation[];
      active: WorkerOccupationalRecommendation[];
    };
    upcoming: {
      exams: WorkerOccupationalExam[];
      sve: WorkerSveRecord[];
    };
  };
}

export interface MedicalAccessLogEntry {
  id: string;
  occurred_at: string;
  access_kind: string;
  document_kind: string | null;
  actor_email: string | null;
  actor_name: string | null;
  employee_name: string | null;
  employee_document: string | null;
  exam_type: string | null;
  metadata: Record<string, unknown> | null;
}

export interface RelocationRestriction {
  id: string;
  description: string;
  is_permanent: boolean;
  end_date: string | null;
  max_risk_level: string | null;
}

export interface RelocationContext {
  employee: {
    id: string;
    full_name: string;
    document_number: string;
    employment_status: string;
    site_id: string;
    site_name: string;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
    risk_level: string | null;
  };
  restrictions: RelocationRestriction[];
  destination: {
    site_id: string;
    site_name: string;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
    risk_level: string | null;
  } | null;
  compatibility: {
    blocked: boolean;
    reasons: string[];
    risk_increase: boolean;
    requires_confirmation: boolean;
  };
}

export interface JobRelocation {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  origin_site_name: string | null;
  origin_area_name: string | null;
  origin_position_name: string | null;
  destination_site_name: string | null;
  destination_area_name: string | null;
  destination_position_name: string | null;
  restriction_count: number;
  origin_snapshot: {
    site_name?: string | null;
    area_name?: string | null;
    position_name?: string | null;
    risk_level?: string | null;
  };
  destination_snapshot: {
    site_name?: string | null;
    area_name?: string | null;
    position_name?: string | null;
    risk_level?: string | null;
  };
  restriction_snapshot: RelocationRestriction[];
  risk_increase: boolean;
  compatibility_confirmed: boolean;
  compatibility_notes: string | null;
  reason: string;
  document_path: string | null;
  status: string;
  effective_date: string;
  applied_at: string | null;
  created_at: string;
}
