import type {
  SstStandardEvidence,
} from './ecosystem';

export type SstSelfAssessmentItemStatus =
  | 'pending'
  | 'compliant'
  | 'partial'
  | 'non_compliant'
  | 'not_applicable';

export type SstSelfAssessmentCycle =
  | 'planear'
  | 'hacer'
  | 'verificar'
  | 'actuar';

export type SstRiskLevel = 'I' | 'II' | 'III' | 'IV' | 'V';

export interface SstEconomicActivity {
  code: string;
  ciiu_class: string;
  risk_class: number;
  risk_level: SstRiskLevel;
  additional_code: string;
  description: string;
  section_code: string;
  section_name: string;
  division_code: string;
  division_name: string;
  class_name: string;
}

export interface SstActivityProfile {
  id: string;
  profile_key: string;
  name: string;
  description: string;
  source: string;
  source_url: string | null;
  hazards: Array<{
    code: string;
    name: string;
    factor: string;
    is_primary: boolean;
    notes: string | null;
  }>;
  epp: Array<{
    code: string;
    name: string;
    category: string | null;
    configured: boolean;
    notes: string | null;
  }>;
  exams: Array<{
    code: string;
    name: string;
    category: string;
    frequency_months: number | null;
    notes: string | null;
  }>;
  critical_activities: Array<{
    code: string;
    name: string;
    measurement_type: string | null;
    frequency: string;
    unit: string | null;
    notes: string | null;
  }>;
  standards: Array<{
    code: string;
    title: string;
    group_name: string | null;
    cycle: string;
    priority: number;
    notes: string | null;
  }>;
}

export interface SstTenantActivitySite {
  id: string;
  code: string;
  name: string;
  is_main: boolean;
  worker_count: number;
  base_risk: SstRiskLevel | null;
  activity_code: string | null;
  activity_description: string | null;
  activity_risk: SstRiskLevel | null;
  effective_risk: SstRiskLevel | null;
  risk_source: 'override' | 'activity' | 'site' | 'tenant';
  risk_override: SstRiskLevel | null;
  risk_override_reason: string | null;
}

export interface SstCriticalActivityCatalogItem {
  code: string;
  name: string;
  measurement_type: string | null;
  frequency: string;
  unit: string | null;
  description: string | null;
}

export interface SstHighRiskCandidate {
  periodic_months: number | null;
  arl_class: string | null;
  assessment_id: string;
  task: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  position_id: string | null;
  position_name: string | null;
  area_id: string | null;
  area_name: string | null;
  critical_activity_code: string;
  critical_activity_name: string;
  risk_level: string;
  hazard_name: string;
}

export interface SstTenantCriticalActivity {
  id: string;
  activity_code: string;
  name: string;
  measurement_type: string | null;
  frequency: string;
  unit: string | null;
  site_id: string | null;
  site_name: string | null;
  source: 'profile' | 'manual';
  is_active: boolean;
  start_date: string;
  end_date: string | null;
  notes: string | null;
  evidence_path: string | null;
}

export interface SstTenantActivityResponse {
  settings: {
    main_activity_code: string | null;
    use_activity_risk: boolean;
    risk_override: SstRiskLevel | null;
    risk_override_reason: string | null;
    force_full_set_on_critical: boolean;
  };
  main_activity: SstEconomicActivity | null;
  secondary_activities: SstEconomicActivity[];
  sites: SstTenantActivitySite[];
  risk: {
    level: SstRiskLevel;
    source: 'activity' | 'override' | 'legacy' | 'manual';
    rationale: string;
  };
  standard_set: {
    code: string;
    count: number;
    label: string;
  };
  profile: SstActivityProfile | null;
  profile_pending: boolean;
  critical_activities: SstTenantCriticalActivity[];
  critical_catalog: SstCriticalActivityCatalogItem[];
}

export interface UpdateSstTenantActivityInput {
  main_activity_code?: string | null;
  use_activity_risk?: boolean;
  risk_override?: SstRiskLevel | null;
  risk_override_reason?: string | null;
  force_full_set_on_critical?: boolean;
  secondary_activity_codes?: string[];
  sites?: Array<{
    site_id: string;
    activity_code?: string | null;
    risk_override?: SstRiskLevel | null;
    risk_override_reason?: string | null;
  }>;
}

export interface ApplySstActivityProfileResponse {
  inserted: number;
  skipped: number;
  total: number;
  site_id: string | null;
  standard_set: string;
  applicable_standard_count: number;
  outside_set: string[];
  missing_epp: string[];
  set_preserved: boolean;
}

export interface SstSelfAssessmentAutoDetail {
  rule?: string;
  summary?: string;
  metrics?: Record<string, number>;
  generated_at?: string;
}

export interface SstSelfAssessmentItem {
  id: string;
  standard_id: string;
  code: string;
  title: string;
  description: string;
  verification_criteria: string | null;
  cycle: SstSelfAssessmentCycle;
  group_code: string;
  group_name: string;
  weight: number;
  sort_order: number;
  verification_mode: 'auto' | 'mixed' | 'manual';
  auto_rule: string | null;
  module_hint: string | null;
  action_path: string | null;
  action_label: string | null;
  evidence_kind: string;
  status: SstSelfAssessmentItemStatus;
  score: number;
  evidence: string | null;
  evidence_url: string | null;
  responsible: string | null;
  due_date: string | null;
  source: 'auto' | 'manual';
  manual_override: boolean;
  auto_detail: SstSelfAssessmentAutoDetail | null;
  notes: string | null;
  evaluated_at: string | null;
}

export interface SstSelfAssessmentCycleSummary {
  cycle: SstSelfAssessmentCycle;
  label: string;
  weight: number;
  earned: number;
  compliance_pct: number;
  total: number;
  compliant: number;
  partial: number;
  non_compliant: number;
  pending: number;
}

export type SstAuditResult =
  | 'conforme'
  | 'conforme_con_observaciones'
  | 'no_conforme'
  | 'no_aplica';

export type SstAuditSeverity = 'baja' | 'media' | 'alta' | 'critica';
export type SstAuditStatus = 'issued' | 'closed';

export interface SstAuditReview {
  id: string;
  standard_code: string;
  year: number;
  auditor_user_id: string;
  auditor_name: string;
  auditor_email: string | null;
  auditor_entity: string;
  audit_date: string;
  result: SstAuditResult;
  severity: SstAuditSeverity | null;
  findings: string;
  recommendation: string;
  due_date: string | null;
  status: SstAuditStatus;
  created_at: string;
  updated_at: string;
}

export interface SstAuditOverviewItem {
  code: string;
  title: string;
  description: string;
  group_name: string | null;
  cycle: string;
  sort_order: number;
  assessment_status: SstStandardWorkspaceStatus;
  record_status: string | null;
  evidence_count: number;
  audit_count: number;
  latest_result: SstAuditResult | null;
  latest_severity: SstAuditSeverity | null;
  latest_audit_date: string | null;
  latest_recommendation: string | null;
  latest_due_date: string | null;
  latest_status: SstAuditStatus | null;
}

export interface SstAuditOverviewResponse {
  year: number;
  items: SstAuditOverviewItem[];
  summary: {
    total: number;
    audited: number;
    conformes: number;
    no_conformes: number;
    observations: number;
    pending: number;
    open_recommendations: number;
  };
}

export type SstStandardWorkspaceStatus =
  | 'pending'
  | 'compliant'
  | 'partial'
  | 'non_compliant'
  | 'not_applicable';

export interface SstStandardWorkspaceRecord {
  id: string;
  status: 'draft' | 'in_progress' | 'complete' | 'verified';
  payload: Record<string, unknown>;
  summary: string | null;
  responsible_user_id: string | null;
  responsible_employee_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  manual_override: boolean;
  override_status: SstStandardWorkspaceStatus | null;
  override_reason: string | null;
  override_by: string | null;
  override_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SstStandardField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'number' | 'select' | 'checkbox';
  required: boolean;
  options?: string[];
}

export interface SstStandardWorkspaceStandard {
  id: string;
  code: string;
  title: string;
  description: string;
  group_name: string | null;
  cycle: string;
  weight: number;
  verification_criteria: string | null;
  evidence_kind: string | null;
  auto_rule: string | null;
  module_hint: string | null;
  action_path: string | null;
  action_label: string | null;
  sort_order: number;
  component_key: string;
  workspace_type: 'record' | 'responsible' | 'resources' | 'high_risk';
  module_path: string;
  required_fields: string[];
  field_schema: SstStandardField[];
  phase: number;
}

export interface SstStandardWorkspaceHistory {
  id: string;
  status: string;
  summary: string | null;
  payload: Record<string, unknown>;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
}

export interface SstStandardWorkspaceAssessmentItem {
  id: string;
  status: SstStandardWorkspaceStatus;
  score: number;
  evidence: string | null;
  evidence_url: string | null;
  responsible: string | null;
  notes: string | null;
  source: string;
  manual_override: boolean;
  override_reason: string | null;
  due_date: string | null;
  evaluated_at: string | null;
  assessment_status: string;
}

export interface SstResourceBudgetRow {
  id: string;
  source: 'manual' | 'epp';
  category: string;
  name: string;
  approved: number;
  executed: number;
  committed: number;
  responsible: string;
  start_date: string;
  end_date: string;
  evidence_path: string;
  notes: string;
}

export interface SstResourceApprovalInput {
  approved_by_name: string;
  approved_date: string;
  evidence_id: string;
}

export interface SstResourceSimpleBudget {
  approved_total: number;
  approved_date: string;
  responsible_name: string;
  evidence_path: string;
  notes: string;
}

export interface SstResourceExpense {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  provider: string;
  support_path: string;
  invoice_path: string;
  invoice_name: string;
  contract_path: string;
  contract_name: string;
  notes: string;
}

export interface SstResourceNextYear {
  base: 'approved' | 'executed' | 'epp';
  adjustment_pct: number;
  base_amount: number;
  projected_total: number;
}

export interface SstResourceBudget {
  mode?: 'simple' | 'legacy';
  budget?: SstResourceSimpleBudget | null;
  expenses?: SstResourceExpense[];
  approved_total?: number;
  executed_total?: number;
  remaining_total?: number;
  execution_pct?: number;
  next_year?: SstResourceNextYear | null;
  rows: SstResourceBudgetRow[];
  epp_budget: { id: string; year: number; projected_amount: number; executed_amount: number; notes: string | null } | null;
  epp_committed: number;
  projection: { items: { code: string; name: string; quantity: number; workers: number; unit_cost: number; total: number }[]; total: number; active_workers: number };
  approval: (SstResourceApprovalInput & {
    registered_by: string;
    registered_at: string;
    approved_total: number;
    plan: { year: number; responsible_name: string; resources: Omit<SstResourceBudgetRow, 'source' | 'executed' | 'committed' | 'notes' | 'evidence_path'>[] };
  }) | null;
  approval_current: boolean;
}

export interface SstHighRiskWorkerMeasurement {
  id: string;
  type: string;
  date: string;
  next_date: string | null;
  provider: string | null;
  result: string | null;
  concept: string | null;
  notes: string | null;
  evidence_path: string | null;
}

export interface SstHighRiskWorker {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  position_name: string | null;
  area_name: string | null;
  area_id?: string | null;
  critical_activity_code: string;
  critical_activity_name: string;
  risk_level: string;
  start_date: string;
  end_date: string | null;
  closure_reason?: string | null;
  closure_notes?: string | null;
  pension_scheme: string | null;
  pension_entity: string | null;
  pension_evidence_path: string | null;
  notes: string | null;
  measurements: SstHighRiskWorkerMeasurement[];
}

export interface SstStandardWorkspaceResponse {
  unassigned_record?: SstStandardWorkspaceRecord | null;
  resource_budget?: SstResourceBudget | null;
  high_risk_workers?: SstHighRiskWorker[] | null;
  year: number;
  definition: Record<string, unknown> | null;
  standard: SstStandardWorkspaceStandard;
  record: SstStandardWorkspaceRecord | null;
  assessment_item: SstStandardWorkspaceAssessmentItem | null;
  evidence: SstStandardEvidence[];
  history: SstStandardWorkspaceHistory[];
  audits: SstAuditReview[];
  auto_evidence: {
    status: SstStandardWorkspaceStatus;
    summary: string;
    metrics: Record<string, number>;
  } | null;
  effective_status: SstStandardWorkspaceStatus;
  assessment_finalized: boolean;
  can_edit: boolean;
  cycle_closed?: boolean;
  historical_source?: 'record' | 'history' | 'unavailable' | null;
  historical_cutoff?: string | null;
}
