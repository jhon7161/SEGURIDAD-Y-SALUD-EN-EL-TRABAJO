import type {
  RiskLevel,
} from './organization';

export type SstResponsibilityAudience =
  | 'sst_responsible'
  | 'manager'
  | 'all_workers'
  | 'standard'
  | 'other'
  | 'arl'
  | 'copasst'
  | 'convivencia'
  | 'contractor'
  | 'management';

export interface SstDesignationInput {
  year: number;
  full_name: string;
  document_number: string;
  position_name: string;
  license_number: string;
  license_expires_at: string | null;
  license_file_path: string | null;
  course_date: string | null;
  course_expires_at: string | null;
  course_file_path: string | null;
  notes: string;
}

export interface SstRetirementInput {
  year: number;
  end_date: string;
  reason: 'Renuncia' | 'Terminación del contrato' | 'Reestructuración' | 'Cambio de responsable' | 'Otra causa';
  notes: string;
}

export interface SstResponsibility {
  full_name?: string | null;
  end_date?: string | null;
  change_reason?: string | null;
  change_notes?: string | null;
  license_number?: string | null;
  license_expires_at?: string | null;
  license_file_path?: string | null;
  course_date?: string | null;
  course_expires_at?: string | null;
  course_file_path?: string | null;
  id: string;
  standard_code: string | null;
  audience: SstResponsibilityAudience;
  user_id: string | null;
  employee_id: string | null;
  position_id: string | null;
  responsibility: string;
  evidence_path: string | null;
  signed_date: string | null;
  status: 'active' | 'inactive';
  created_at: string;
  updated_at: string;
  employee_name: string | null;
  document_number: string | null;
  position_name: string | null;
  site_name: string | null;
  user_email: string | null;
  user_name: string | null;
}

export interface SstStandardEvidence {
  id: string;
  standard_code: string;
  title: string;
  entity_name: string | null;
  file_path: string;
  file_name: string | null;
  mime_type: string;
  signed_date: string | null;
  expires_at?: string | null;
  year?: number | null;
  retention_until?: string | null;
  related_standard_codes?: string[] | null;
  source_type?: string | null;
  source_id?: string | null;
  validity?: 'valid' | 'expiring' | 'expired';
  verification_block?: 'missing_file' | 'future' | 'expired' | 'returned' | 'pending' | 'superseded' | null;
  notes: string | null;
  uploaded_by?: string | null;
  uploaded_by_name?: string | null;
  created_at: string;
}

export type SstEcosystemVerifiedStatus =
  | 'verified'
  | 'declared_only'
  | 'in_progress'
  | 'pending'
  | 'non_compliant'
  | 'not_applicable';

export interface SstEcosystemObjective {
  id: string;
  title: string;
  indicator: string;
  target: string;
  responsible: string;
  due_date: string;
}

export interface SstEcosystemReschedule {
  at: string;
  by?: string;
  previous: number[];
  months: number[];
  reason: string;
}

export type SstEcosystemActivityStatus = 'planned' | 'executed' | 'cancelled';

export interface SstEcosystemReevaluation {
  action_id: string;
  status: 'planned' | 'in_progress' | 'completed' | 'verified' | 'cancelled';
  effectiveness?: string;
  follow_up?: string;
  evidence_path?: string;
  evidence_name?: string;
  due_date?: string;
  responsible?: string;
  updated_at?: string;
}

export interface SstEcosystemPlanItem {
  id: string;
  activity: string;
  standards: string[];
  responsible: string;
  resource: string;
  months: number[];
  status: SstEcosystemActivityStatus;
  progress: number;
  source?: string;
  source_ref?: string;
  site_id?: string | null;
  area_id?: string | null;
  evidence_path?: string | null;
  evidence_name?: string | null;
  reschedules?: SstEcosystemReschedule[];
  cancel_reason?: string;
  cancelled_at?: string;
  cancel_source?: 'user' | 'origin';
  reevaluation?: SstEcosystemReevaluation;
}

export interface SstEcosystemTrainingItem {
  id: string;
  topic: string;
  population: string;
  standards: string[];
  facilitator: string;
  months: number[];
  status: SstEcosystemActivityStatus;
  source?: string;
  source_ref?: string;
  site_id?: string | null;
  area_id?: string | null;
  evidence_path?: string | null;
  evidence_name?: string | null;
  reschedules?: SstEcosystemReschedule[];
  cancel_reason?: string;
  cancelled_at?: string;
  cancel_source?: 'user' | 'origin';
  reevaluation?: SstEcosystemReevaluation;
}

export interface SstEcosystemDesign {
  context: {
    scope: string;
    sites: string[];
    processes: string[];
    worker_count: number;
    risk_level: RiskLevel;
    standard_set: 'small_7' | 'medium_21' | 'large_60';
    responsible_name: string;
    notes: string;
  };
  direction: {
    policy: string;
    policy_date: string;
    responsible_name: string;
    budget_cop: number;
    resources_notes: string;
    objectives: SstEcosystemObjective[];
  };
  plan: SstEcosystemPlanItem[];
  training: SstEcosystemTrainingItem[];
  raci: Record<string, Record<string, string>>;
  sector_packages: string[];
}

export interface SstEcosystemCycleSummary {
  id: string | null;
  exists: boolean;
  year: number;
  status: 'draft' | 'active' | 'closing' | 'closed';
  standard_set: 'small_7' | 'medium_21' | 'large_60';
  risk_level: RiskLevel;
  worker_count: number;
  published_at: string | null;
  closed_at: string | null;
  design: SstEcosystemDesign;
  closure: Record<string, unknown>;
}

export interface SstEcosystemSummary {
  totalStandards: number;
  totalWeight: number;
  declaredEarned: number;
  declaredPct: number;
  declaredRating: string;
  declaredRatingLabel: string;
  verifiedEarned: number;
  verifiedPct: number;
  verifiedRating: string;
  verifiedRatingLabel: string;
  verifiedCount: number;
  notApplicableCount: number;
  declaredOnlyCount: number;
  inProgressCount: number;
  pendingCount: number;
  nonCompliantCount: number;
  missingEvidenceCount: number;
  withoutEvidenceCount: number;
  evidenceValid: number;
  evidenceExpiring: number;
  evidenceExpired: number;
  openActions: number;
  overdueActions: number;
  closedActions: number;
  planCompliancePct: number;
  trainingCompliancePct: number;
  planActivities: number;
  trainingActivities: number;
  planThisMonth: number;
  trainingThisMonth: number;
  today: string;
}

export interface SstEcosystemDesignProgress {
  pct: number;
  sections: Array<{
    key: string;
    label: string;
    complete: boolean;
    optional?: boolean;
    detail: string;
  }>;
}

export interface SstEcosystemPhase {
  key: string;
  label: string;
  total: number;
  verified: number;
  weight: number;
  verifiedWeight: number;
  pct: number;
}

export interface SstEcosystemItem {
  code: string;
  title: string;
  description: string;
  cycle: string;
  cycleLabel: string;
  weight: number;
  sort_order: number;
  declaredStatus: string;
  declaredScore: number;
  declaredPct: number;
  verifiedStatus: SstEcosystemVerifiedStatus;
  verifiedLabel: string;
  verifiedScore: number;
  verifiedPct: number;
  evidenceValid: number;
  evidenceExpiring: number;
  evidenceExpired: number;
  evidenceTotal: number;
  hasValidEvidence: boolean;
  hasAutoEvidence: boolean;
  autoEvidence: { status: string; summary: string; metrics: Record<string, number> } | null;
  openActions: number;
  overdueActions: number;
  dueDate: string | null;
  periodicityType: string;
  periodicityDetail: string;
  monthlyFocus: string;
  annualFocus: string;
  responsible: string;
  evidenceHint: string;
  retention: string;
  whatToDo: string;
  howOften: string;
  when: string;
  legalNorm: string;
  receivesFrom: string[];
  feedsTo: string[];
  actionPath: string | null;
  actionLabel: string | null;
  modulePath: string | null;
  missingEvidence: boolean;
  standardLink: string;
}

export interface SstEcosystemAlert {
  id: string;
  tone: 'info' | 'warning' | 'error' | 'success';
  title: string;
  detail: string;
  link?: string;
  linkLabel?: string;
}

export interface SstEcosystemNextStep {
  title: string;
  detail: string;
  link: string;
  linkLabel: string;
}

export interface SstEcosystemSectorPackage {
  id: string;
  name: string;
  triggeredWhen: string;
  norm: string;
  standards: string[];
  evidenceHint: string;
  applied: boolean;
}

export interface SstEcosystemOverview {
  designRevision?: string;
  year: number;
  cycle: SstEcosystemCycleSummary;
  profile: {
    risk_level: RiskLevel;
    worker_count: number;
    standard_set: 'small_7' | 'medium_21' | 'large_60';
    applicable_standard_count: number;
  } | null;
  assessment: Record<string, unknown> | null;
  design: SstEcosystemDesign;
  summary: SstEcosystemSummary;
  designProgress: SstEcosystemDesignProgress;
  phases: SstEcosystemPhase[];
  attention: SstEcosystemItem[];
  alerts: SstEcosystemAlert[];
  nextSteps: SstEcosystemNextStep[];
  availableYears: number[];
  closureInfo: {
    missingStandards?: boolean;
    missingActions?: boolean;
    canClose: boolean;
    alreadyClosed: boolean;
    closedAt: string | null;
    nextYear: number;
    gaps: Array<{
      code: string;
      title: string;
      declaredStatus: string;
      verifiedStatus: SstEcosystemVerifiedStatus;
      verifiedLabel: string;
      weight: number;
      evidenceExpired: number;
      openActions: number;
    }>;
    closure: Record<string, unknown>;
  };
  sectorPackages: SstEcosystemSectorPackage[];
  counts: { items: number; actions: number };
}

export interface SstEcosystemStandardsResponse {
  year: number;
  cycle: {
    id: string | null;
    status: string;
    standard_set: string;
  };
  summary: SstEcosystemSummary;
  phases: SstEcosystemPhase[];
  items: SstEcosystemItem[];
}

export interface SstEcosystemCoverageRow {
  code: string;
  title: string;
  description: string;
  cycle: string;
  cycleLabel: string;
  weight: number;
  sort_order: number;
  moduleHint: string | null;
  actionPath: string | null;
  actionLabel: string | null;
  modulePath: string | null;
  legalNorm: string;
  hasWorkspace: boolean;
  hasGuide: boolean;
  applicable: boolean;
  declaredStatus: string;
  declaredLabel: string;
  verifiedStatus: SstEcosystemVerifiedStatus;
  verifiedLabel: string;
  verifiedScore: number;
  verifiedPct: number;
  evidenceValid: number;
  evidenceExpiring: number;
  evidenceExpired: number;
  evidenceTotal: number;
  hasValidEvidence: boolean;
  hasAutoEvidence: boolean;
  openActions: number;
  overdueActions: number;
  dueDate: string | null;
  missingEvidence: boolean;
  planActivities: number;
  planExecuted: number;
  trainingActivities: number;
  trainingExecuted: number;
  standardLink: string;
  coverage: {
    evaluated: boolean;
    verified: boolean;
    planned: boolean;
    trained: boolean;
    indicator?: boolean;
    criteria?: Array<{ key: string; label: string; met: boolean }>;
    rule?: {
      selfAssessment: boolean;
      verification: boolean;
      planActivity: boolean;
      trainingActivity: boolean;
      indicator: boolean;
    };
    pct: number;
    status: 'complete' | 'partial' | 'gap' | 'not_applicable';
    statusLabel: string;
    gaps: string[];
  };
}

export interface SstCoverageRule {
  standard_code: string;
  title?: string;
  inherited?: boolean;
  require_self_assessment: boolean;
  require_verification: boolean;
  require_plan_activity: boolean;
  require_training_activity: boolean;
  require_indicator: boolean;
  notes: string | null;
}

export interface SstCoverageRulesResponse {
  items: SstCoverageRule[];
}

export interface SstEcosystemCoverageResponse {
  coverageSource?: 'snapshot' | 'reconstructed' | 'live';
  year: number;
  cycle: { id: string | null; status: string; standard_set: string };
  summary: {
    totalStandards: number;
    applicableStandards: number;
    notApplicable: number;
    evaluated: number;
    verified: number;
    withPlan: number;
    withTraining: number;
    withIndicator?: number;
    withOpenActions: number;
    withOverdueActions: number;
    withoutEvidence: number;
    complete: number;
    partial: number;
    gap: number;
    workspaceCovered: number;
    guideCovered: number;
    coveragePct: number;
  };
  rows: SstEcosystemCoverageRow[];
}

export type SstLegalEngineCategory =
  | 'marco'
  | 'comites'
  | 'riesgos'
  | 'peligrosas'
  | 'salud'
  | 'emergencias'
  | 'ambiente'
  | 'conexas';

export interface SstLegalEngineApplicability {
  applies: boolean;
  reason: string;
  source: 'override' | 'rule' | 'base' | 'always' | 'requirement';
  matchedBy: string;
  forced?: boolean;
}

export interface SstLegalEngineItem {
  id: string;
  normKey: string;
  norm: string;
  year: number;
  article: string;
  requirement: string;
  appliesTo: string;
  responsible: string;
  evidence: string;
  category: SstLegalEngineCategory;
  status: 'vigente' | 'vigente_modificada' | 'guia';
  base?: boolean;
  officialUrl?: string;
  sourceLabel: string;
  note?: string;
  tags?: string[];
  appliesRule: Record<string, unknown>;
  applicability: SstLegalEngineApplicability;
}

export interface SstLegalEngineNorm extends SstLegalEngineItem {
  requirementCount: number;
  requirements?: Array<{ article: string; requirement: string }>;
}

export interface SstLegalEngineAlert {
  id: string;
  date: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  summary: string;
  norm: string;
  sourceUrl: string;
  action?: string;
}

export interface SstLegalEngineResponse {
  year: number;
  reviewedAt: string;
  profile: {
    worker_count: number;
    risk_level: string;
    sector_packages: string[];
    features: string[];
  };
  summary: {
    norms: number;
    requirements: number;
    applicable: number;
    notApplicable: number;
    overrides: number;
    alerts: number;
    groups: number;
  };
  catalog: SstLegalEngineItem[];
  norms: SstLegalEngineNorm[];
  alerts: SstLegalEngineAlert[];
}

export interface SstLegalEngineOverrideInput {
  target_type: 'norm' | 'requirement';
  target_key: string;
  applies: boolean;
  reason?: string;
}

export interface SstEcosystemAction {
  id: string;
  title: string;
  description: string | null;
  record_type: string;
  status: string;
  is_open: boolean;
  overdue: boolean;
  due_date: string | null;
  start_date: string | null;
  progress: number;
  evidence_path: string | null;
  evidence_name: string | null;
  metadata: Record<string, unknown>;
}

export interface SstEcosystemLinkedStandard {
  code: string;
  title: string;
  direction: 'receives' | 'feeds';
  declaredStatus: string;
  verifiedStatus: SstEcosystemVerifiedStatus;
  verifiedLabel: string;
  weight: number;
  evidenceValid: number;
  openActions: number;
  standardLink: string;
}

export interface SstEcosystemFlow {
  id: string;
  name: string;
  trigger: string;
  chainText: string;
  chain: string[];
  logic: string;
  expectedResult: string;
}

export interface SstEcosystemStandardDetail {
  operation?: { label: string; href: string; permission?: string } | null;
  reviews?: Array<{
    kind: 'legal' | 'threat' | 'residual';
    label: string;
    total: number;
    pending: number;
    overdue: number;
    link: string;
  }>;
  year: number;
  item: SstEcosystemItem;
  guide: Record<string, unknown> | null;
  evidenceRestricted: boolean;
  evidence: SstStandardEvidence[];
  actions: SstEcosystemAction[];
  connections: {
    receivesFrom: SstEcosystemLinkedStandard[];
    feedsTo: SstEcosystemLinkedStandard[];
    flows: SstEcosystemFlow[];
  };
  designMentions: {
    plan: SstEcosystemPlanItem[];
    training: SstEcosystemTrainingItem[];
  };
  sectorPackages: SstEcosystemSectorPackage[];
  nextStep: {
    label: string;
    detail: string;
    link: string;
    actionLabel: string;
  };
}

export interface SstEcosystemDesignInput {
  expected_revision?: string;
  plan_changes?: { order: string[]; rows: SstEcosystemPlanItem[] };
  training_changes?: { order: string[]; rows: SstEcosystemTrainingItem[] };
  context?: Partial<SstEcosystemDesign['context']>;
  direction?: Partial<SstEcosystemDesign['direction']>;
  plan?: SstEcosystemPlanItem[];
  training?: SstEcosystemTrainingItem[];
  raci?: Record<string, Record<string, string>>;
  sector_packages?: string[];
}
