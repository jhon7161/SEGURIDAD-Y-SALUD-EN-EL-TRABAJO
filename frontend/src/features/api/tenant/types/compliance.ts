export type ComplianceArea =
  | 'sst'
  | 'th'
  | 'nm'
  | 'jr'
  | 'convivencia'
  | 'pesv'
  | 'general';

export type ComplianceStoredStatus =
  | 'pending'
  | 'in_progress'
  | 'done'
  | 'not_applicable';

export type ComplianceEffectiveStatus =
  | ComplianceStoredStatus
  | 'overdue'
  | 'due_soon';

export interface ComplianceInstance {
  id: string;
  template_code: string;
  period_key: string;
  year: number;
  site_id: string | null;
  area: ComplianceArea;
  category: string | null;
  title: string;
  description: string | null;
  legal_norm: string | null;
  legal_article: string | null;
  legal_url: string | null;
  source_type: string;
  source_key: string | null;
  action_path: string | null;
  steps: string[];
  evidence_hint: string | null;
  due_date: string;
  original_due_date: string;
  responsible_user_id: string | null;
  responsible_employee_id: string | null;
  responsible_name: string | null;
  status: ComplianceStoredStatus;
  justification: string | null;
  notes: string | null;
  completed_at: string | null;
  completed_by: string | null;
  created_at: string;
  updated_at: string;
  effective_status: ComplianceEffectiveStatus;
  days_remaining: number;
  evidence_count: number;
}

export interface ComplianceCounts {
  total: number;
  overdue: number;
  due_soon: number;
  done: number;
  not_applicable: number;
  open: number;
  completion_pct: number;
}

export interface ComplianceAreaSummary extends ComplianceCounts {
  area: ComplianceArea;
}

export interface ComplianceSelfAssessment {
  compliance_pct: number;
  rating: string | null;
  status: string;
  finalized_at?: string | null;
  updated_at?: string | null;
}

export interface ComplianceClosure {
  id: string;
  year: number;
  status: 'draft' | 'closed';
  checklist: Record<string, unknown>;
  summary: Record<string, unknown>;
  notes: string | null;
  closed_at: string | null;
  closed_by: string | null;
  radicated_at: string | null;
  radication_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComplianceSummaryResponse {
  year: number;
  counts: ComplianceCounts;
  byArea: ComplianceAreaSummary[];
  upcoming: ComplianceInstance[];
  previousYear: { year: number; counts: ComplianceCounts } | null;
  selfAssessment: ComplianceSelfAssessment | null;
  closure: ComplianceClosure | null;
}

export interface ComplianceListResponse {
  year: number;
  items: ComplianceInstance[];
  total: number;
}

export interface ComplianceEvidence {
  id: string;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  notes: string | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface ComplianceActivity {
  id: string;
  kind: 'comment' | 'status' | 'evidence' | 'closure' | 'alert' | 'created';
  body: string | null;
  metadata: Record<string, unknown>;
  author_user_id: string | null;
  author_name: string | null;
  created_at: string;
}

export interface ComplianceInstanceDetailResponse {
  instance: ComplianceInstance;
  evidence: ComplianceEvidence[];
  activities: ComplianceActivity[];
}

export interface UpdateComplianceInstanceInput {
  status?: ComplianceStoredStatus;
  justification?: string | null;
  notes?: string | null;
  responsible_user_id?: string | null;
  responsible_employee_id?: string | null;
  responsible_name?: string | null;
  due_date?: string;
}

export interface CreateComplianceInstanceInput {
  title: string;
  description?: string | null;
  area: ComplianceArea;
  category?: string | null;
  due_date: string;
  legal_norm?: string | null;
  legal_article?: string | null;
  legal_url?: string | null;
  action_path?: string | null;
  evidence_hint?: string | null;
  steps?: string[];
  site_id?: string | null;
  responsible_user_id?: string | null;
  responsible_employee_id?: string | null;
  responsible_name?: string | null;
  notes?: string | null;
}

export interface ComplianceEvidenceInput {
  file_path: string;
  file_name: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  notes?: string | null;
}

export interface ComplianceYearCloseResponse {
  year: number;
  counts: ComplianceCounts;
  missingJustification: number;
  canClose: boolean;
  selfAssessment: ComplianceSelfAssessment | null;
  closure: ComplianceClosure | null;
}

export interface ComplianceCloseInput {
  confirm_self_assessment?: boolean;
  confirm_next_plan?: boolean;
  notes?: string | null;
  radicated_at?: string | null;
  radication_number?: string | null;
}

export interface ComplianceCloseResponse {
  year: number;
  counts: ComplianceCounts;
  closure: ComplianceClosure | null;
  updatedRadication?: boolean;
}

export interface ComplianceTemplate {
  id: string;
  code: string;
  area: ComplianceArea;
  category: string | null;
  title: string;
  description: string | null;
  legal_norm: string | null;
  legal_article: string | null;
  legal_url: string | null;
  source_type: string;
  source_key: string | null;
  responsible_role: string | null;
  default_due_month: number | null;
  default_due_day: number | null;
  recurrence: 'annual' | 'monthly' | 'one_time';
  evidence_hint: string | null;
  action_path: string | null;
  steps: string[];
  active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ComplianceTemplateInput {
  code: string;
  area: ComplianceArea;
  category?: string | null;
  title: string;
  description?: string | null;
  legal_norm?: string | null;
  legal_article?: string | null;
  legal_url?: string | null;
  source_type?: string;
  source_key?: string | null;
  responsible_role?: string | null;
  default_due_month?: number | null;
  default_due_day?: number | null;
  recurrence?: 'annual' | 'monthly' | 'one_time';
  evidence_hint?: string | null;
  action_path?: string | null;
  steps?: string[];
  active?: boolean;
  sort_order?: number;
}

export interface ComplianceTemplateUpdateInput
  extends Partial<ComplianceTemplateInput> {}

export interface ConvivenciaMeeting {
  id: string;
  act_id: string | null;
  act_number: string | null;
  meeting_date: string;
  start_time: string | null;
  end_time: string | null;
  place: string | null;
  meeting_type: 'ordinary' | 'extraordinary';
  agenda: string;
  topics: string | null;
  conclusions: string | null;
  status: 'scheduled' | 'held' | 'cancelled';
  created_at: string;
  attendees_count: number;
  invitees_count: number;
  attendee_employee_ids: string[];
}

export interface ConvivenciaAct {
  id: string;
  act_number: string;
  act_type: string;
  act_date: string;
  title: string;
  content: string;
  file_path: string | null;
  file_name: string | null;
  integrity_hash: string | null;
  created_at: string;
}

export interface ConvivenciaCase {
  id: string;
  case_code: string;
  case_type: 'acoso_laboral' | 'conflicto' | 'otro';
  description: string;
  status: 'open' | 'in_followup' | 'closed';
  opened_at: string;
  closed_at: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
}

export interface SexualHarassmentReport {
  id: string;
  report_code: string;
  description: string;
  contact_preference: string | null;
  status: 'received' | 'in_review' | 'closed';
  created_at: string;
  updated_at: string;
}

export interface ConvivenciaOverviewResponse {
  access: boolean;
  year: number;
  can_report_harassment: boolean;
  permissions: {
    can_manage: boolean;
    can_view_harassment_reports: boolean;
  };
  committee: {
    id: string;
    type: string;
    year: number;
    period_start: string;
    period_end: string;
    status: string;
    worker_count: number;
    legal_mode: string | null;
    legal_basis?: string | null;
    legal_notice?: string | null;
    notes: string | null;
  } | null;
  members: Array<{
    employee_id: string;
    party: string;
    seat: string;
    role: string;
    employee_name: string;
    document_number: string | null;
    position_name: string | null;
  }>;
  meetings: ConvivenciaMeeting[];
  acts: ConvivenciaAct[];
  cases: ConvivenciaCase[];
  harassment_reports: SexualHarassmentReport[];
  stats: {
    expected_meetings: number;
    held_meetings: number;
    held_ordinary_meetings: number;
    ordinary_compliance_pct: number;
    meetings_with_act: number;
    open_cases: number;
  } | null;
}

/* -------------------------------------------------------------------------- */
/* PESV · Plan Estratégico de Seguridad Vial                                  */
/* -------------------------------------------------------------------------- */
