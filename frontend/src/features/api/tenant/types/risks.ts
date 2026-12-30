export type GtcRiskFactor =
  | 'biologico'
  | 'fisico'
  | 'quimico'
  | 'psicosocial'
  | 'biomecanico'
  | 'seguridad'
  | 'fenomenos_naturales';

export type GtcRiskLevel =
  | 'aceptable'
  | 'tolerable'
  | 'moderado'
  | 'importante'
  | 'intolerable';

export type GtcControlType =
  | 'eliminacion'
  | 'sustitucion'
  | 'ingenieria'
  | 'administrativo'
  | 'epp';

export interface SstRiskLevelBand {
  level: GtcRiskLevel;
  min_score: number;
  max_score: number;
  color: string;
  interpretation: string | null;
  requires_action: boolean;
}

export interface SstHazard {
  id: string;
  code: string;
  name: string;
  factor: GtcRiskFactor;
  description: string | null;
}

export interface SstRiskAssessment {
  id: string;
  site_id: string | null;
  area_id: string | null;
  position_id: string | null;
  hazard_id: string;
  hazard_code: string;
  hazard_name: string;
  factor: GtcRiskFactor;
  area_name: string | null;
  position_name: string | null;
  site_name: string | null;
  process: string | null;
  task: string;
  exposure_route: string | null;
  workers_exposed: number;
  probability: number;
  consequence: number;
  risk_score: number;
  risk_level: GtcRiskLevel;
  existing_controls: string | null;
  evaluation_date: string;
  review_date: string | null;
  status: string;
  notes: string | null;
  control_count: number;
}

export interface SstRiskControl {
  id: string;
  control_type: GtcControlType;
  description: string;
  hierarchy_order: number;
  responsible: string | null;
  due_date: string | null;
  status: string;
  evidence_path: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface SstRiskMatrixResponse {
  levels: SstRiskLevelBand[];
  hazards: SstHazard[];
  assessments: SstRiskAssessment[];
  summary: {
    total: number;
    by_level: Array<{ level: GtcRiskLevel; color: string; count: number }>;
    by_factor: Array<{ factor: GtcRiskFactor; count: number }>;
  };
}

export interface SstRiskAssessmentInput {
  site_id?: string | null;
  area_id?: string | null;
  position_id?: string | null;
  hazard_id: string;
  process?: string | null;
  task: string;
  exposure_route?: string | null;
  workers_exposed?: number;
  probability: number;
  consequence: number;
  existing_controls?: string | null;
  evaluation_date?: string;
  review_date?: string | null;
  status?: string;
  notes?: string | null;
}

export interface SstRiskControlOverview extends SstRiskControl {
  risk_assessment_id: string;
  process: string | null;
  task: string;
  probability: number;
  consequence: number;
  risk_level: GtcRiskLevel;
  evaluation_date: string;
  hazard_name: string;
  factor: GtcRiskFactor;
  area_name: string | null;
  position_name: string | null;
  site_name: string | null;
}

export type SgsstFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'checkbox';

export interface SgsstFieldDefinition {
  key: string;
  label: string;
  type: SgsstFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  help?: string;
  column?: boolean;
}

export interface SgsstSectionDefinition {
  code: string;
  title: string;
  description: string;
  fields: SgsstFieldDefinition[];
}

export interface SgsstComponent {
  code: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  kind: 'functional' | 'service';
  sort_order: number;
  sync_key: string | null;
  sections: SgsstSectionDefinition[];
  record_count: number;
  completed_count: number;
  pending_count: number;
  last_update: string | null;
}

export interface SgsstRecord {
  id: string;
  component_code: string;
  section_code: string;
  title: string;
  status: string;
  data: Record<string, unknown>;
  source_type: string | null;
  source_id: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  updated_by_name: string | null;
}

export interface SgsstRecordInput {
  component_code: string;
  section_code: string;
  title: string;
  status: string;
  data: Record<string, unknown>;
}

export interface SgsstRecordUpdateInput {
  section_code?: string;
  title?: string;
  status?: string;
  data?: Record<string, unknown>;
}

export interface SgsstSyncResult {
  component_code: string;
  sync_key: string;
  inserted: number;
  updated: number;
  total: number;
}

export interface SgsstCatalogDefinition {
  code: string;
  title: string;
  description: string;
  sort_order: number;
  item_count: number;
}

export interface SgsstCatalogItem {
  id: string;
  tenant_id: string | null;
  catalog_code: string;
  item_code: string;
  label: string;
  parent_code: string | null;
  metadata: Record<string, unknown>;
  sort_order: number;
  is_active: boolean;
}

export interface SgsstCatalogItemInput {
  item_code: string;
  label: string;
  parent_code?: string | null;
  metadata?: Record<string, unknown>;
  sort_order?: number;
  is_active?: boolean;
}

export interface SgsstComponentSetting {
  code: string;
  title: string;
  description: string;
  category: string;
  kind: string;
  sort_order: number;
  is_active: boolean;
}

export interface SstRiskControlInput {
  control_type: GtcControlType;
  description: string;
  hierarchy_order: number;
  responsible?: string | null;
  due_date?: string | null;
  status?: string;
  evidence_path?: string | null;
}

export type SstExamType =
  | 'ingreso'
  | 'periodica'
  | 'egreso'
  | 'post_incapacidad'
  | 'reubicacion';

export interface SstParaclinical {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string | null;
  reference_range: string | null;
  tenant_id: string | null;
}

export interface SstProfesiogramExam {
  id: string;
  exam_type: SstExamType;
  frequency_months: number | null;
  is_required: boolean;
  paraclinicals: Array<{
    id: string;
    code: string;
    name: string;
    frequency_months: number | null;
    is_required: boolean;
  }>;
}

export interface SstProfesiogram {
  id: string;
  position_id: string;
  version: number;
  effective_from: string;
  effective_to: string | null;
  status: string;
  notes: string | null;
  approved_at: string | null;
  exams: SstProfesiogramExam[];
  risks: Array<{
    id: string;
    site_id: string | null;
    area_id: string | null;
    position_id: string | null;
    status: string;
    evaluation_date: string;
    hazard_name: string;
    factor: GtcRiskFactor;
    risk_level: GtcRiskLevel;
    risk_score: number;
    task: string;
    area_name: string | null;
    position_name: string | null;
  }>;
}

export interface SstProfesiogramCompliance {
  site_id: string | null;
  area_id: string | null;
  area_name: string | null;
  employee_id: string;
  employee_name: string;
  document_number: string;
  position_id: string | null;
  exam_id: string | null;
  performed_date: string | null;
  next_exam_date: string | null;
  concept: string | null;
  exam_status: string;
  has_restriction: boolean;
}

export interface SstProfesiogramOverview {
  company?: {
    legal_name: string;
    display_name: string;
    tax_id: string;
    address: string | null;
    city: string | null;
    department: string | null;
    phone: string | null;
    email: string | null;
  } | null;
  positions: Array<{
    id: string;
    name: string;
    risk_level: string | null;
    status: string;
  }>;
  paraclinicals: SstParaclinical[];
  risks: Array<{
    id: string;
    position_id: string | null;
    hazard_name: string;
    factor: GtcRiskFactor;
    risk_level: GtcRiskLevel;
    risk_score: number;
    task: string;
    area_name: string | null;
    position_name: string | null;
  }>;
  profesiograms: SstProfesiogram[];
  compliance: SstProfesiogramCompliance[];
}

export interface SaveProfesiogramInput {
  position_id: string;
  effective_from?: string;
  notes?: string | null;
  exams: Array<{
    exam_type: SstExamType;
    frequency_months?: number | null;
    is_required?: boolean;
    paraclinical_ids?: string[];
  }>;
  risk_ids?: string[];
}
