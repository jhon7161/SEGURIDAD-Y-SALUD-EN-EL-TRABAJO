import type {
  EmployeeContractRecord,
  EmployeeProfileRequirement,
} from './employees';
import type {
  EmployeeDiscAssessment,
  EmployeeInductionCertificate,
  EmployeeLifecycleEvent,
  EmployeeShiftReadiness,
} from './employment';
import type {
  DocumentType,
  EmploymentStatus,
} from './staffing';

export type TeamHistoryCategory =
  | 'affiliation'
  | 'contract'
  | 'request'
  | 'document'
  | 'shift'
  | 'epp'
  | 'exam'
  | 'induction'
  | 'lifecycle'
  | 'payroll';

export interface TeamHistoryEvent {
  category: TeamHistoryCategory;
  event_type: string;
  event_date: string;
  title: string;
  detail: string | null;
  status: string | null;
  amount: number | null;
}

export interface TeamHistoryMonth {
  month: string;
  events: TeamHistoryEvent[];
  summary: {
    events: number;
    affiliations: number;
    contracts: number;
    requests: number;
    documents: number;
    shifts: number;
    hours: number;
    epp: number;
    exams: number;
    induction: number;
    lifecycle: number;
    payroll: number;
  };
}

export interface TeamHistoryEmployee {
  id: string;
  employee_name: string;
  document_type: string;
  document_number: string;
  area_id: string | null;
  area_name: string | null;
  position_name: string | null;
  site_id: string;
  site_name: string;
  employment_status: string;
  hire_date: string | null;
  termination_date: string | null;
}

export interface TeamHistoryResponse {
  employee: TeamHistoryEmployee;
  months: TeamHistoryMonth[];
}

export interface EmployeeProfileResponse {
  employee: {
    id: string;
    first_name: string;
    last_name: string | null;
    email: string | null;
    site_id: string;
    site_name: string;
    employment_status: EmploymentStatus;
    job_profile_id: string | null;
    termination_date: string | null;
    termination_reason: string | null;
    photo_path: string | null;
    photo_file_name: string | null;
  };
  profile: {
    id: string;
    name: string;
    description: string | null;
    pdf_path: string | null;
    pdf_file_name: string | null;
  } | null;
  requirements: EmployeeProfileRequirement[];
  contracts: EmployeeContractRecord[];
  lifecycle: EmployeeLifecycleEvent[];
  sociodemographic: SociodemographicProfile;
  stability_cases: StabilityCase[];
  disc_assessments: EmployeeDiscAssessment[];
  induction_certificates: EmployeeInductionCertificate[];
  shift_readiness: EmployeeShiftReadiness;
}

export type SociodemographicFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'boolean';

export interface SociodemographicField {
  id: string;
  code: string;
  label: string;
  field_type: SociodemographicFieldType;
  options: string[];
  help_text: string | null;
  is_required: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface SociodemographicProfile {
  employee_id: string;
  employee_name: string;
  document_number: string;
  gender: 'M' | 'F' | 'OTHER' | 'UNSPECIFIED' | null;
  birth_date: string | null;
  phone: string | null;
  home_address: string | null;
  city: string | null;
  department: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  data: Record<string, unknown>;
  shirt_size: string | null;
  pants_size: string | null;
  boot_size: string | null;
  completion_pct: number;
  missing_fields: string[];
  completed_at: string | null;
  updated_at: string | null;
  fields: SociodemographicField[];
}

export interface SociodemographicSummary {
  total: number;
  complete: number;
  pending: number;
  with_sizes: number;
  with_disability: number;
  average_completion: number;
  by_gender: Record<string, number>;
  by_age: Record<string, number>;
  by_site: Record<string, number>;
}

export interface SociodemographicListResponse {
  items: SociodemographicProfile[];
  fields: SociodemographicField[];
  summary: SociodemographicSummary;
}

export interface EmployeeSizeRow {
  employee_id: string;
  employee_name: string;
  document_number: string;
  gender: 'M' | 'F' | 'OTHER' | 'UNSPECIFIED' | null;
  position_name: string | null;
  area_name: string | null;
  site_name: string;
  shirt_size: string | null;
  pants_size: string | null;
  boot_size: string | null;
  sizes_complete: boolean;
}

export type OnboardingCheckStatus =
  | 'complete'
  | 'pending'
  | 'warning'
  | 'not_applicable';

export type OnboardingEmployeeStatus = 'complete' | 'in_progress' | 'pending';

export interface OnboardingCheck {
  key: string;
  label: string;
  description: string;
  required: boolean;
  status: OnboardingCheckStatus;
  detail: string;
  action_path: string;
  action_label: string;
}

export interface OnboardingItem {
  employee: {
    id: string;
    employee_name: string;
    document_number: string;
    hire_date: string | null;
    employment_status: string;
    site_id: string;
    site_name: string;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
  };
  summary: {
    status: OnboardingEmployeeStatus;
    completed: number;
    required_total: number;
    pending: number;
    warnings: number;
    pct: number;
    missing: string[];
  };
  checks: OnboardingCheck[];
}

export interface OnboardingCheckSummary {
  key: string;
  label: string;
  required: boolean;
  complete: number;
  pending: number;
  warning: number;
  not_applicable: number;
}

export interface OnboardingResponse {
  items: OnboardingItem[];
  summary: {
    employees: number;
    complete: number;
    in_progress: number;
    pending: number;
    average_pct: number;
    by_check: OnboardingCheckSummary[];
  };
}

export interface OnboardingRelated {
  contracts: Array<{
    id: string;
    contract_number: string | null;
    contract_type: string;
    start_date: string;
    end_date: string | null;
    status: string;
    document_path: string | null;
    signed_at: string | null;
  }>;
  compliance_documents: Array<{
    id: string;
    document_type: string;
    title: string;
    file_path: string | null;
    status: string;
    expires_at: string | null;
  }>;
  affiliations: Array<{
    id: string;
    entity_type: string;
    entity_name: string | null;
    affiliation_number: string | null;
    status: string;
    start_date: string | null;
    end_date: string | null;
    document_path: string | null;
  }>;
  occupational_exam: {
    id: string;
    exam_type: string;
    status: string;
    concept: string | null;
    performed_date: string | null;
    next_exam_date: string | null;
    provider_name: string | null;
    document_path: string | null;
    is_current: boolean;
  } | null;
  epp_deliveries: Array<{
    id: string;
    status: string;
    delivered_at: string;
    items: number;
  }>;
  stability_cases: Array<{
    id: string;
    case_type: string;
    title: string | null;
    status: string;
    start_date: string;
    expected_end_date: string | null;
    protection_end_date: string | null;
    support_document_path: string | null;
  }>;
  committees: Array<{
    committee_id: string;
    type: string;
    year: number;
    status: string;
  }>;
}

export interface OnboardingDetailResponse extends OnboardingItem {
  related: OnboardingRelated;
}

export interface UpdateSociodemographicProfileInput {
  core?: {
    birth_date?: string | null;
    gender?: 'M' | 'F' | 'OTHER' | 'UNSPECIFIED' | null;
    phone?: string | null;
    home_address?: string | null;
    city?: string | null;
    department?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
  };
  data?: Record<string, unknown>;
  shirt_size?: string | null;
  pants_size?: string | null;
  boot_size?: string | null;
}

export interface StabilityType {
  code: string;
  label: string;
  description: string | null;
  legal_basis: string | null;
  default_duration_days: number | null;
  requires_support: boolean;
  sort_order: number;
}

export type StabilityCaseStatus =
  | 'reported'
  | 'under_review'
  | 'protected'
  | 'closed'
  | 'rejected';

export interface StabilityCase {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  case_type: string;
  case_label: string;
  requires_support: boolean;
  title: string | null;
  description: string | null;
  start_date: string;
  expected_end_date: string | null;
  protection_start_date: string | null;
  protection_end_date: string | null;
  pregnancy_due_date: string | null;
  pension_expected_date: string | null;
  disability_type: string | null;
  disability_percentage: number | null;
  status: StabilityCaseStatus;
  support_document_path: string | null;
  support_document_name: string | null;
  support_document_mime: string | null;
  support_document_size: number | null;
  reported_by: string | null;
  reported_by_name: string | null;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  alerts: string[];
  months_to_pension: number | null;
}

export interface StabilitySummary {
  total: number;
  active: number;
  pregnancy: number;
  prepension: number;
  disability: number;
  pending_review: number;
  ending_soon: number;
  support_pending: number;
}

export interface StabilityListResponse {
  items: StabilityCase[];
  summary: StabilitySummary;
}

export interface CreateStabilityCaseInput {
  employee_id?: string;
  case_type: string;
  title?: string | null;
  description?: string | null;
  start_date?: string;
  expected_end_date?: string | null;
  protection_start_date?: string | null;
  protection_end_date?: string | null;
  pregnancy_due_date?: string | null;
  pension_expected_date?: string | null;
  disability_type?: string | null;
  disability_percentage?: number | null;
  support_document_path?: string | null;
  support_document_name?: string | null;
  support_document_mime?: string | null;
  support_document_size?: number | null;
  metadata?: Record<string, unknown>;
}

export interface UpdateStabilityCaseInput
  extends Partial<CreateStabilityCaseInput> {
  status?: StabilityCaseStatus;
  review_notes?: string | null;
}

export interface CreateSociodemographicFieldInput {
  code: string;
  label: string;
  field_type: SociodemographicFieldType;
  options?: string[];
  help_text?: string | null;
  is_required?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

export interface RegisterEmployeeDocumentInput {
  requirement_id: string;
  file_name: string;
  storage_path: string;
  mime_type: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  size_bytes: number;
  issued_at?: string | null;
}

export type EmployeeRequestType =
  | 'incapacidad'
  | 'licencia'
  | 'permiso'
  | 'vacaciones'
  | 'soat'
  | 'calamidad'
  | 'otro';

export type EmployeeRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'canceled';

export interface TenantEmployeeRequest {
  id: string;
  tenant_id: string;
  employee_id: string;
  site_id: string;
  request_type: EmployeeRequestType;
  subject: string | null;
  description: string | null;
  start_date: string;
  end_date: string | null;
  document_path: string | null;
  document_name: string | null;
  document_mime: string | null;
  document_size: number | null;
  status: EmployeeRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  incapacity_origin: 'eps' | 'arl' | null;
  payment_rule:
    | 'eps_66'
    | 'eps_50'
    | 'arl_100'
    | 'license_100'
    | 'license_unpaid'
    | null;
  payment_percentage: number | null;
  employee_name: string;
  employee_document_type: DocumentType;
  employee_document_number: string;
  site_name: string | null;
  job_profile_name: string | null;
  sst_event_id: string | null;
  is_own: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmployeeRequestsResponse {
  items: TenantEmployeeRequest[];
  total: number;
}

export interface ListEmployeeRequestsArgs {
  status?: EmployeeRequestStatus;
  request_type?: EmployeeRequestType;
  request_types?: string;
  month?: string;
}

export interface CreateEmployeeRequestInput {
  employee_id?: string;
  request_type: EmployeeRequestType;
  subject?: string;
  description?: string;
  start_date: string;
  end_date?: string | null;
  document_path?: string | null;
  document_name?: string | null;
  document_mime?: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp' | null;
  document_size?: number | null;
  incapacity_origin?: 'eps' | 'arl';
}

export interface ReviewEmployeeRequestInput {
  decision: 'approved' | 'rejected';
  review_notes?: string;
  incapacity_origin?: 'eps' | 'arl';
  payment_rule?:
    | 'eps_66'
    | 'eps_50'
    | 'arl_100'
    | 'license_100'
    | 'license_unpaid';
}

export interface EmployeeNotification {
  id: string;
  kind: string;
  title: string;
  message: string | null;
  entity_type: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsResponse {
  items: EmployeeNotification[];
  unread_count: number;
}
