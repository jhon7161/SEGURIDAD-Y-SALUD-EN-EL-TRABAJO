import type {
  RiskLevel,
  SiteStatus,
  TenantSite,
} from './organization';

export interface SitePlanLimits {
  plan_code: string;
  plan_name: string;
  max_sites: number;
  site_count: number;
  remaining_sites: number;
  allowed_risk_levels: RiskLevel[];
}

export interface TenantSitesResponse {
  items: TenantSite[];
  total: number;
  limits: SitePlanLimits | null;
}

export type RoleScope = 'tenant' | 'site';

export interface TenantRole {
  id: string;
  tenant_id: string | null;
  code: string;
  name: string;
  description: string | null;
  scope: RoleScope;
  is_system: boolean;
  is_read_only: boolean;
  permission_codes: string[];
  member_count: number;
}

export interface TenantPermission {
  code: string;
  module: string;
  action: string;
  description: string;
  scope: RoleScope;
  is_system: boolean;
}

export interface CreateRoleInput {
  code: string;
  name: string;
  description?: string;
  scope: RoleScope;
  is_read_only?: boolean;
  permission_codes: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string | null;
  scope?: RoleScope;
  is_read_only?: boolean;
  permission_codes?: string[];
}

export interface CreateTenantSiteInput {
  code: string;
  name: string;
  address?: string | null;
  city?: string | null;
  department?: string | null;
  risk_level?: RiskLevel | null;
  status?: SiteStatus;
}

export interface UpdateTenantSiteInput {
  name?: string;
  address?: string | null;
  city?: string | null;
  department?: string | null;
  risk_level?: RiskLevel | null;
  status?: SiteStatus;
  is_main?: boolean;
}

export type JobRequirementKind =
  | 'diploma'
  | 'curso'
  | 'certificado'
  | 'experiencia'
  | 'otro';

export interface JobProfileRequirement {
  id: string;
  job_profile_id: string;
  name: string;
  kind: JobRequirementKind;
  description: string | null;
  is_required: boolean;
  validity_months: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface JobProfile {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  pdf_path: string | null;
  pdf_file_name: string | null;
  pdf_size_bytes: number | null;
  pdf_uploaded_at: string | null;
  requirement_count: number;
  employee_count: number;
  requirements: JobProfileRequirement[];
  created_at: string;
  updated_at: string;
}

export interface JobProfileRequirementInput {
  id?: string;
  name: string;
  kind: JobRequirementKind;
  description?: string;
  is_required: boolean;
  validity_months?: number | null;
  sort_order?: number;
}

export interface CreateJobProfileInput {
  name: string;
  description?: string;
  is_active?: boolean;
  pdf_path?: string;
  pdf_file_name?: string;
  pdf_size_bytes?: number;
  requirements: JobProfileRequirementInput[];
}

export interface UpdateJobProfileInput {
  name?: string;
  description?: string | null;
  is_active?: boolean;
  pdf_path?: string | null;
  pdf_file_name?: string | null;
  pdf_size_bytes?: number | null;
  requirements?: JobProfileRequirementInput[];
}

export type DocumentType = 'CC' | 'CE' | 'NIT' | 'PASSPORT' | 'OTHER';

export type EmploymentStatus =
  | 'active'
  | 'on_leave'
  | 'suspended'
  | 'terminated'
  | 'inactive';

export interface Area {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  status: string;
  site_id: string;
  site_name: string | null;
  manager_employee_id: string | null;
  manager_name: string | null;
  parent_area_id: string | null;
}

export interface OrganizationOverviewSite {
  id: string;
  code: string;
  name: string;
  city: string | null;
  department: string | null;
  risk_level: string | null;
  status: string;
  is_main: boolean;
  managers: string[];
  areas: number;
  employees: number;
  positions: number;
  emo_current: number;
  emo_total: number;
  risks: number;
  high_risks: number;
  controls: number;
  implemented_controls: number;
}

export interface OrganizationOverviewArea {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  status: string;
  site_id: string;
  site_name: string;
  manager_employee_id: string | null;
  manager_name: string | null;
  employees: number;
  positions: number;
  emo_current: number;
  emo_total: number;
  risks: number;
  high_risks: number;
  controls: number;
  implemented_controls: number;
}

export interface OrganizationOverviewResponse {
  summary: {
    sites: number;
    areas: number;
    employees: number;
    managers: number;
    areas_without_manager: number;
  };
  sites: OrganizationOverviewSite[];
  areas: OrganizationOverviewArea[];
}

export interface Position {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  risk_level: string | null;
  status: string;
  job_profile_id: string | null;
  job_profile_name: string | null;
}

export interface Position360Risk {
  id: string;
  hazard_code: string;
  hazard_name: string;
  factor: string;
  risk_level: string;
  risk_score: number;
  task: string;
  process: string | null;
  existing_controls: string | null;
  evaluation_date: string | null;
  status: string;
  area_name: string | null;
  controls_count: number;
  implemented_controls: number;
}

export interface Position360Control {
  id: string;
  risk_assessment_id: string;
  hazard_name: string;
  control_type: string;
  hierarchy_order: number;
  description: string;
  responsible: string | null;
  due_date: string | null;
  status: string;
  evidence_path: string | null;
}

export interface Position360Epp {
  id: string;
  epp_id: string;
  code: string;
  name: string;
  category: string;
  quantity: number;
  is_required: boolean;
  replacement_frequency_days: number | null;
  notes: string | null;
  is_special: boolean;
  requires_serial: boolean;
  requires_inspection: boolean;
}

export interface Position360Employee {
  id: string;
  employee_name: string;
  document_number: string;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  employment_status: string;
  emo_current: boolean;
  pending_requirements: number;
}

export interface Position360Response {
  position: Position & {
    description: string | null;
    job_profile_description: string | null;
    job_profile_pdf_path: string | null;
  };
  summary: {
    employees: number;
    risks: number;
    high_risks: number;
    controls: number;
    implemented_controls: number;
    epp_items: number;
    emo_current: number;
    emo_total: number;
    areas: number;
    sites: number;
  };
  employees: Position360Employee[];
  site_areas: Array<{ site_name: string; area_name: string; employees: number }>;
  risks: Position360Risk[];
  controls: Position360Control[];
  epp: Position360Epp[];
  job_profile: {
    id: string;
    name: string | null;
    description: string | null;
    pdf_path: string | null;
    requirements: Array<{
      id: string;
      name: string;
      kind: string;
      description: string | null;
      is_required: boolean;
      sort_order: number;
    }>;
  } | null;
  profesiogram: {
    id: string;
    version: number;
    status: string;
    effective_from: string;
    effective_to: string | null;
    notes: string | null;
    exams: Array<{
      id: string;
      exam_type: string;
      frequency_months: number | null;
      is_required: boolean;
      paraclinicals: Array<{
        id: string;
        code: string;
        name: string;
        category: string;
        frequency_months: number | null;
        is_required: boolean;
      }>;
    }>;
  } | null;
  standards: Array<{
    code: string;
    title: string;
    action_path: string | null;
    action_label: string | null;
    evidence_kind: string;
    module_hint: string | null;
  }>;
}

export interface PlantNeed {
  id: string;
  area_id: string;
  area_name: string;
  site_name: string | null;
  position_id: string;
  position_name: string;
  required_count: number;
  current_count: number;
  deficit: number;
  notes: string | null;
  status: string;
}
