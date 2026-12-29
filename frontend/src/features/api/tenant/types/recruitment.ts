export interface Requisition {
  id: string;
  title: string;
  status: string;
  site_id: string | null;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  positions_requested: number;
  need_type: string;
  requested_date: string | null;
  required_count: number;
  current_count: number;
  deficit: number;
  salary_min: number | null;
  salary_max: number | null;
  created_at: string;
}

export interface Vacancy {
  id: string;
  slug: string;
  title: string;
  status: string;
  published_at: string | null;
  closes_at: string | null;
}

export interface CandidateReference {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  relationship: string | null;
}

export interface CandidateReferenceInput {
  name: string;
  company?: string | null;
  phone?: string | null;
  relationship?: string | null;
}

export interface Application {
  id: string;
  status: string;
  applied_at: string;
  full_name: string;
  email: string;
  phone: string | null;
  vacancy_id: string;
  vacancy_title?: string | null;
  company_name?: string | null;
  document_type: string | null;
  document_number: string | null;
  first_name: string | null;
  last_name: string | null;
  site_id?: string | null;
  site_name?: string | null;
  area_id?: string | null;
  area_name?: string | null;
  position_id?: string | null;
  position_name?: string | null;
  position_risk_level?: string | null;
  position_risk_count?: number | null;
  job_profile_id?: string | null;
  job_profile_name?: string | null;
  next_interview_at?: string | null;
  next_interview_platform?: string | null;
  next_interview_url?: string | null;
  next_interview_status?: string | null;
  references?: CandidateReference[];
}

export interface MonthlyHrIndicators {
  month: string;
  applications: number;
  selected: number;
  hired: number;
  terminated: number;
  resignations: number;
  contract_end: number;
  areas_with_employees: number;
  areas_with_resignations: number;
  resignation_area_pct: number;
}

export type InductionKind = 'induccion' | 'reinduccion';

export interface InductionQuestion {
  id?: string;
  question: string;
  options: string[];
  correct_index?: number;
  sort_order?: number;
}

export interface InductionCourse {
  id: string;
  title: string;
  description: string | null;
  kind: InductionKind;
  passing_score: number;
  validity_months: number;
  material_path: string | null;
  material_file_name: string | null;
  is_active: boolean;
  attempts_count: number;
  certificates_count: number;
  questions: InductionQuestion[];
}

export interface MyInductionCourse {
  id: string;
  title: string;
  description: string | null;
  kind: InductionKind;
  passing_score: number;
  validity_months: number;
  material_path: string | null;
  material_file_name: string | null;
  is_active: boolean;
  questions: Array<{
    id: string;
    question: string;
    options: string[];
    sort_order: number;
  }>;
  certificate: {
    certificate_number: string;
    score: number;
    issued_at: string;
    expires_at: string | null;
  } | null;
}

export interface InductionCertificate {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  position_name: string | null;
  area_name: string | null;
  site_name: string | null;
  course_id: string;
  course_title: string;
  kind: InductionKind;
  certificate_number: string;
  score: number;
  issued_at: string;
  expires_at: string | null;
  file_path: string | null;
}

export type SstCommunicationChannelKind =
  | 'email'
  | 'whatsapp'
  | 'phone'
  | 'internal'
  | 'other';

export interface SstCommunicationChannel {
  id: string;
  kind: SstCommunicationChannelKind;
  label: string;
  value: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export type SstCommunicationReportStatus =
  | 'open'
  | 'in_progress'
  | 'closed';

export interface SstCommunicationReport {
  id: string;
  channel_id: string | null;
  channel_label: string | null;
  channel_kind: SstCommunicationChannelKind | null;
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  site_id: string | null;
  site_name: string | null;
  subject: string;
  description: string;
  status: SstCommunicationReportStatus;
  response: string | null;
  created_at: string;
  updated_at: string;
  responded_at: string | null;
  closed_at: string | null;
}

export interface InductionAttemptResult {
  attempt_id: string;
  score: number;
  passed: boolean;
  passing_score: number;
  certificate: {
    id: string;
    certificate_number: string;
    issued_at: string;
    expires_at: string | null;
    file_path: string | null;
  } | null;
}

export interface RecruitmentMetricsResponse {
  summary: {
    applications: number;
    active: number;
    hired: number;
    rejected: number;
    conversion_rate: number;
    avg_time_to_hire_days: number | null;
    median_time_to_hire_days: number | null;
    min_time_to_hire_days: number | null;
    max_time_to_hire_days: number | null;
    open_vacancies: number;
  };
  funnel: Array<{
    key: string;
    label: string;
    count: number;
    pct_of_total: number;
    conversion_from_previous: number;
  }>;
  by_position: Array<{
    position: string;
    applications: number;
    hired: number;
    rejected: number;
    conversion_pct: number;
    avg_days_to_hire: number | null;
  }>;
  by_month: Array<{
    month: string;
    applications: number;
    hires: number;
  }>;
  interviews: {
    scheduled: number;
    completed: number;
    canceled: number;
    no_show: number;
  };
  recent_hires: Array<{
    application_id: string;
    full_name: string;
    position_name: string | null;
    vacancy_title: string;
    site_name: string | null;
    applied_at: string;
    hired_at: string | null;
    days_to_hire: number | null;
  }>;
  monthly: MonthlyHrIndicators;
  monthly_series: MonthlyHrIndicators[];
}

export type SelectionInterviewPlatform =
  | 'google_meet'
  | 'zoom'
  | 'teams'
  | 'whatsapp'
  | 'telefono'
  | 'presencial'
  | 'otra';

export type SelectionInterviewStatus =
  | 'scheduled'
  | 'completed'
  | 'canceled'
  | 'no_show';

export interface SelectionInterview {
  id: string;
  application_id: string;
  stage_id: string | null;
  interview_type: string;
  platform: SelectionInterviewPlatform;
  meeting_url: string | null;
  meeting_code: string | null;
  meeting_password: string | null;
  location: string | null;
  scheduled_at: string;
  duration_minutes: number;
  interviewer_user_id: string | null;
  interviewer_user_name: string | null;
  interviewer_employee_id: string | null;
  interviewer_employee_name: string | null;
  status: SelectionInterviewStatus;
  candidate_confirmed: boolean;
  score: number | null;
  recommendation: 'advance' | 'hold' | 'reject' | null;
  strengths: string | null;
  concerns: string | null;
  feedback: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string | null;
  document_type: string;
  document_number: string;
  application_status: string;
  company_name: string;
  vacancy_id: string;
  vacancy_title: string;
  site_id: string | null;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  position_risk_level: string | null;
  position_risk_count: number;
  job_profile_id: string | null;
  job_profile_name: string | null;
}

export interface CreateSelectionInterviewInput {
  interview_type?: string;
  platform: SelectionInterviewPlatform;
  meeting_url?: string | null;
  meeting_code?: string | null;
  meeting_password?: string | null;
  location?: string | null;
  scheduled_at: string;
  duration_minutes?: number;
  interviewer_user_id?: string | null;
  interviewer_employee_id?: string | null;
  notes?: string | null;
}

export interface UpdateSelectionInterviewInput
  extends Partial<CreateSelectionInterviewInput> {
  status?: SelectionInterviewStatus;
  candidate_confirmed?: boolean;
  score?: number | null;
  recommendation?: 'advance' | 'hold' | 'reject' | null;
  strengths?: string | null;
  concerns?: string | null;
  feedback?: string | null;
}

export type SelectionStageType =
  | 'screening'
  | 'interview'
  | 'tests'
  | 'references'
  | 'offer'
  | 'selected'
  | 'other';

export interface SelectionStage {
  id: string;
  stage_name: string;
  stage_type: SelectionStageType;
  stage_order: number;
  status: 'pending' | 'passed' | 'failed';
  score: number | null;
  scheduled_at: string | null;
  completed_at: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  reviewer_id: string | null;
  reviewer_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSelectionStageInput {
  stage_name: string;
  stage_type?: SelectionStageType;
  stage_order?: number;
  status?: 'pending' | 'passed' | 'failed';
  score?: number | null;
  scheduled_at?: string | null;
  completed_at?: string | null;
  evidence_path?: string | null;
  evidence_name?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown>;
}

export interface UpdateSelectionStageInput
  extends Partial<CreateSelectionStageInput> {}

export type DiscDimension = 'D' | 'I' | 'S' | 'C';

export interface DiscOption {
  value: DiscDimension;
  label: string;
}

export interface DiscQuestion {
  id: number;
  prompt: string;
  options: DiscOption[];
}

export interface DiscDimensionInfo {
  label: string;
  description: string;
}

export interface DiscAnswer {
  question_id: number;
  most: DiscDimension;
  least: DiscDimension;
}

export interface DiscAssessment {
  id: string;
  application_id: string;
  stage_id: string | null;
  answers: DiscAnswer[];
  scores: {
    raw?: Record<DiscDimension, number>;
    percentages?: Record<DiscDimension, number>;
  } & Record<string, unknown>;
  profile_code: string;
  profile_name: string;
  status: 'completed' | 'reviewed';
  interpretation: string | null;
  strengths: string | null;
  risks: string | null;
  recommendation: 'advance' | 'hold' | 'reject' | null;
  score: number | null;
  interpreted_by: string | null;
  interpreted_by_name: string | null;
  interpreted_at: string | null;
  completed_at: string;
  created_at: string;
  updated_at: string;
}

export interface DiscAssessmentResponse {
  questions: DiscQuestion[];
  dimensions: Record<DiscDimension, DiscDimensionInfo>;
  assessment: DiscAssessment | null;
}

export interface InterpretDiscInput {
  interpretation: string;
  strengths?: string | null;
  risks?: string | null;
  recommendation: 'advance' | 'hold' | 'reject';
  score?: number | null;
}

export interface ComplianceItem {
  id: string;
  employee_id: string;
  employee_name: string;
  contract_id: string | null;
  document_type: string;
  responsible_area: string;
  is_required: boolean;
  unlock_count: number;
  commitment_file_path: string | null;
  title: string;
  file_path: string | null;
  issued_at: string | null;
  expires_at: string | null;
  grace_ends_at: string | null;
  status: string;
  last_uploaded_at: string | null;
  unlocked_until: string | null;
  notes: string | null;
  days_remaining: number | null;
}
