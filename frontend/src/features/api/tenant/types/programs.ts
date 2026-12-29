export type SstCourseStatus =
  | 'pending'
  | 'uploaded'
  | 'approved'
  | 'rejected';

export type SstCourseOrigin = 'evidence' | 'sst_designation' | null;

export interface SstCourseRosterItem {
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  position_name: string | null;
  sources: string[];
  course: {
    id: string | null;
    status: SstCourseStatus;
    origin: SstCourseOrigin;
    file_path: string | null;
    file_name: string | null;
    issued_at: string | null;
    expires_at: string | null;
    certificate_number: string | null;
    hours: number | null;
    uploaded_at: string | null;
    approved_at: string | null;
    reviewed_by_name: string | null;
    review_notes: string | null;
  };
}

export interface SstCourseRosterResponse {
  year: number;
  items: SstCourseRosterItem[];
  summary: {
    total: number;
    approved: number;
    uploaded: number;
    pending: number;
    rejected: number;
  };
}

export interface SstCourseEvidenceInput {
  employee_id?: string;
  year?: number;
  file_name: string;
  storage_path: string;
  issued_at?: string | null;
  expires_at?: string | null;
  certificate_number?: string | null;
  hours?: number | null;
}

export interface SstCourseReviewInput {
  decision: 'approved' | 'rejected';
  notes?: string | null;
}

export type SstCampaignMissionStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'not_applicable'
  | 'overdue';

export interface SstCampaignMission {
  id: string;
  code: string;
  period_year: number;
  period_month: number;
  stage: string;
  category: string;
  target_type: string;
  target_value: string | null;
  title: string;
  description: string | null;
  standard_codes: string[];
  action_path: string | null;
  icon: string | null;
  status: SstCampaignMissionStatus;
  progress: number;
  target_count: number;
  completed_count: number;
  xp: number;
  due_date: string | null;
  completed_at: string | null;
  notes: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  metadata: Record<string, unknown>;
}

export interface SstCampaignProgress {
  xp: number;
  level: number;
  level_label: string;
  next_level_xp: number | null;
  streak: number;
  badges: string[];
}

export interface SstCampaignResponse {
  year: number;
  month: number;
  progress: SstCampaignProgress;
  summary: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    percent: number;
  };
  onboarding: SstCampaignMission[];
  monthly: SstCampaignMission[];
  inspection_round: {
    missions: SstCampaignMission[];
    total: number;
    completed: number;
    percent: number;
  };
  next_mission: SstCampaignMission | null;
}

export type SstMatrixColumnType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'percent'
  | 'date'
  | 'select'
  | 'checkbox'
  | 'formula';

export interface SstMatrixColumn {
  key: string;
  label: string;
  type: SstMatrixColumnType;
  width?: number;
  options?: string[];
  formula?: string | null;
  required?: boolean;
}

export type SstMatrixCell = string | number | boolean | null;

export interface SstMatrixAttachment {
  path: string;
  name: string;
  uploaded_at?: string | null;
}

export interface SstMatrixRow {
  id: string;
  cells: Record<string, SstMatrixCell>;
  source_ref?: string | null;
  attachment?: SstMatrixAttachment | null;
}

export interface SstMatrixSummary {
  id: string;
  name: string;
  description: string | null;
  source_key: string | null;
  source_label: string | null;
  column_count: number;
  row_count: number;
  created_at: string;
  updated_at: string;
}

export interface SstMatrixDetail extends SstMatrixSummary {
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
}

export interface SstMatrixSourceField {
  key: string;
  label: string;
  type: SstMatrixColumnType;
  width: number;
  options?: string[];
  default_selected: boolean;
}

export interface SstMatrixSource {
  key: 'risks' | 'employees' | 'epp' | 'standards';
  label: string;
  description: string;
  count: number;
  fields: SstMatrixSourceField[];
}

export interface SstMatrixSourcesResponse {
  year: number;
  sources: SstMatrixSource[];
}

export interface SstMatrixPreviewResponse {
  source_key: SstMatrixSource['key'];
  source_label: string;
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
  total: number;
  truncated: boolean;
}

export interface SstMatrixInput {
  name: string;
  description?: string | null;
  source_key?: string | null;
  source_label?: string | null;
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
}

export interface SstPolicyContent {
  exists: boolean;
  title: string;
  summary: string | null;
  policy_date: string | null;
  signed_by: string | null;
  published_at: string | null;
  version: string | null;
  objectives?: Array<{
    code?: string;
    objective: string;
    indicator?: string;
    target?: string;
    responsible?: string;
  }>;
}

export interface SstPolicyPublication {
  id: string;
  version: string;
  summary: string | null;
  policy_date: string | null;
  signed_by: string | null;
  published_at: string;
  published_by: string | null;
  published_by_name: string | null;
}

export interface SstPolicyState {
  policy: SstPolicyContent;
  my_acknowledged_at: string | null;
  summary: {
    acknowledged: number;
    eligible: number;
    pending: number;
  };
  publications: SstPolicyPublication[];
}

export interface SstPolicyAcknowledgement {
  id: string;
  user_id: string;
  employee_id: string | null;
  employee_name: string | null;
  document_number: string | null;
  user_name: string | null;
  user_email: string | null;
  policy_version: string;
  acknowledged_at: string;
}

export type SstCaseArea =
  | 'sst'
  | 'tic'
  | 'mantenimiento'
  | 'activos_fijos'
  | 'compras';

export type SstCaseStatus =
  | 'open'
  | 'in_progress'
  | 'waiting'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export type SstCasePriority = 'low' | 'medium' | 'high' | 'critical';

export type SstCaseCategory =
  | 'infraestructura'
  | 'equipo'
  | 'tecnologia'
  | 'seguridad'
  | 'compras'
  | 'otro';

export interface SstCase {
  id: string;
  case_number: string;
  title: string;
  description: string;
  category: string;
  priority: SstCasePriority;
  status: SstCaseStatus;
  origin_area: SstCaseArea;
  current_area: SstCaseArea;
  requester_user_id: string | null;
  requester_employee_id: string | null;
  site_id: string | null;
  area_id: string | null;
  asset_name: string | null;
  asset_tag: string | null;
  photo_path: string | null;
  photo_name: string | null;
  assigned_user_id: string | null;
  resolution: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  requester_name: string | null;
  requester_employee_name: string | null;
  site_name: string | null;
  area_name: string | null;
  activity_count: number;
  last_activity_at: string | null;
}

export interface SstCaseActivity {
  id: string;
  kind:
    | 'creation'
    | 'comment'
    | 'transfer'
    | 'status'
    | 'resolution'
    | 'assignment';
  body: string | null;
  from_area: string | null;
  to_area: string | null;
  from_status: string | null;
  to_status: string | null;
  author_user_id: string | null;
  author_name: string | null;
  created_at: string;
}

export interface SstCaseTransfer {
  id: string;
  from_area: string;
  to_area: string;
  reason: string;
  notes: string | null;
  transferred_by: string | null;
  transferred_by_name: string | null;
  created_at: string;
}

export interface SstCasePermissions {
  can_manage: boolean;
  can_transfer: boolean;
  can_comment: boolean;
}

export interface SstCaseAccess {
  can_manage_all: boolean;
  can_read_all?: boolean;
  areas: SstCaseArea[];
}

export interface SstCaseDetail {
  case: SstCase;
  activities: SstCaseActivity[];
  transfers: SstCaseTransfer[];
  permissions: SstCasePermissions;
  access: SstCaseAccess;
}

export interface SstCaseListResponse {
  items: SstCase[];
  total: number;
  permissions: {
    can_manage_all: boolean;
    can_read_all: boolean;
    areas: SstCaseArea[];
  };
}

export interface SstCaseFilters {
  area?: SstCaseArea;
  origin_area?: SstCaseArea;
  status?: SstCaseStatus;
  priority?: SstCasePriority;
  site_id?: string;
  search?: string;
  year?: number;
  month?: string;
  mine?: boolean;
}

export interface CreateSstCaseInput {
  title: string;
  description: string;
  current_area?: SstCaseArea;
  category?: SstCaseCategory;
  priority?: SstCasePriority;
  site_id?: string | null;
  area_id?: string | null;
  asset_name?: string | null;
  asset_tag?: string | null;
  photo_path?: string | null;
  photo_name?: string | null;
}

export interface UpdateSstCaseInput {
  title?: string;
  description?: string;
  category?: SstCaseCategory;
  priority?: SstCasePriority;
  status?: SstCaseStatus;
  site_id?: string | null;
  area_id?: string | null;
  asset_name?: string | null;
  asset_tag?: string | null;
  photo_path?: string | null;
  photo_name?: string | null;
  resolution?: string | null;
  assigned_user_id?: string | null;
}

export interface TransferSstCaseInput {
  to_area: SstCaseArea;
  reason: string;
  notes?: string | null;
}

export interface SstAccountabilityMonth {
  month: string;
  workers: number;
  hours: number;
  scheduled_days: number;
  absences: number;
  at_count: number;
  lost_days: number;
  el_new: number;
  incapacity_count: number;
  incapacity_days: number;
  common_incapacity_days: number;
  work_incapacity_days: number;
  pending_incapacities: number;
  other_absence_days: number;
  absence_rate: number | null;
  trainings_executed: number;
  epp_deliveries: number;
  epp_items: number;
  cases_opened: number;
  cases_closed: number;
}

export interface SstAccountabilityEvent {
  id: string;
  type: 'AT' | 'EL' | 'Incidente';
  title: string;
  date: string;
  month: string;
  worker: string;
  diagnosis: string;
  severity: string;
  lost_days: number;
  charged_days: number;
  fatal: boolean;
  case_status: string;
  closed_date: string | null;
  status: string;
}

export interface SstAccountability {
  year: number;
  generated_at: string;
  workers: { count: number; source: string; average_count: number };
  compliance: {
    status: string;
    compliance_pct: number;
    rating: string | null;
    worker_count: number;
    finalized_at: string | null;
    total: number;
    compliant: number;
    partial: number;
    non_compliant: number;
    pending: number;
    auto: number;
  } | null;
  indicators: {
    frequency: number;
    severity: number;
    mortality: number;
    prevalence: number;
    incidence: number;
    absence_rate: number;
    at_count: number;
    fatal_at_count: number;
    lost_days: number;
    charged_days: number;
    severity_days: number;
    new_el_count: number;
    prevalent_el_count: number;
    common_incapacity_days: number;
    work_incapacity_days: number;
    incapacity_days: number;
    pending_incapacities: number;
    scheduled_days: number;
  };
  months: SstAccountabilityMonth[];
  events: SstAccountabilityEvent[];
  committees: { total: number; conformed: number };
  training: {
    source: string;
    total: number;
    executed: number;
    programmed: number;
    cancelled: number;
    by_month: Record<string, number>;
    management_total: number;
    management_completed: number;
  };
  epp: {
    deliveries: number;
    items: number;
    pending_acceptance: number;
  };
  hygiene: {
    measurements: number;
    dosimetry: number;
    open_alerts: number;
    critical_alerts: number;
  };
  emergency: { total: number; executed: number };
  management: {
    by_type: Record<
      string,
      {
        total: number;
        completed: number;
        in_progress: number;
        pending: number;
        cancelled: number;
      }
    >;
    plan_anual: {
      total: number;
      completed: number;
      in_progress: number;
      pending: number;
      cancelled: number;
    };
    improvements: {
      total: number;
      completed: number;
      in_progress: number;
      pending: number;
      cancelled: number;
    };
  };
  budget: {
    mode: 'simple' | 'legacy';
    approved_total: number;
    executed_total: number;
    remaining_total: number;
    execution_pct: number;
    next_year_projection: number;
    expenses_count: number;
  } | null;
  cases: {
    total: number;
    open: number;
    resolved: number;
    closed: number;
    cancelled: number;
    avg_resolution_days: number;
    by_status: Record<string, number>;
    by_area: Array<{
      area: SstCaseArea;
      total: number;
      open: number;
      closed: number;
      participated: number;
    }>;
  };
  policy: {
    version: string;
    published_at: string;
    acknowledged: number;
    eligible: number;
    pending: number;
  } | null;
  emo: { performed: number; pending: number; due_soon: number };
  sources: string[];
}
