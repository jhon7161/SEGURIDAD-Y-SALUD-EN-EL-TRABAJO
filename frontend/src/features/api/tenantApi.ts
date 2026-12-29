import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { apiUrl, supabase } from '../../lib/supabase';

export type RiskLevel = 'I' | 'II' | 'III' | 'IV' | 'V';
export type SiteStatus = 'active' | 'inactive';

export interface TenantCompany {
  id: string;
  slug: string;
  legal_name: string;
  display_name: string;
  tax_id: string;
  tax_id_type: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  department: string | null;
  country_code: string;
  status: string;
  risk_level: string;
  worker_count: number;
  timezone: string;
  currency: string;
  logo_url: string | null;
  primary_color: string | null;
  created_at: string;
  updated_at: string;
}

export interface BrandingSettings {
  logo_url?: string | null;
  primary_color?: string | null;
  accent_color?: string | null;
  favicon_url?: string | null;
}

export interface ContactSettings {
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  department?: string | null;
}

export interface SocialSettings {
  website?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
  x?: string | null;
  youtube?: string | null;
  tiktok?: string | null;
  whatsapp?: string | null;
}

export interface NotificationSettings {
  email_enabled?: boolean;
  sms_enabled?: boolean;
  license_warning?: boolean;
  contract_expiry?: boolean;
}

export interface TenantSettings {
  branding: BrandingSettings;
  contact: ContactSettings;
  social: SocialSettings;
  security: Record<string, unknown>;
  notifications: NotificationSettings;
  login_message: string | null;
  employee_shift_board_scope: 'own_month' | 'area_month' | 'area_full';
  created_at: string;
  updated_at: string;
}

export interface TenantAccess {
  domain: string;
  domain_url: string;
  reserved_domain: string;
  public_url: string;
  login_url: string;
  local_public_path: string;
  local_login_path: string;
}

export interface TenantSettingsResponse {
  company: TenantCompany;
  settings: TenantSettings;
  access: TenantAccess;
}

export interface UpdateTenantSettingsInput {
  legal_name?: string;
  display_name?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  department?: string | null;
  logo_url?: string | null;
  primary_color?: string | null;
  branding?: BrandingSettings;
  contact?: ContactSettings;
  social?: SocialSettings;
  notifications?: NotificationSettings;
  login_message?: string | null;
  employee_shift_board_scope?: 'own_month' | 'area_month' | 'area_full';
}

export interface TenantSite {
  id: string;
  code: string;
  name: string;
  address: string | null;
  city: string | null;
  department: string | null;
  risk_level: RiskLevel | null;
  is_main: boolean;
  status: SiteStatus;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// SST · GTC 45, profesiograma, EPP, inventario y entrega
// ---------------------------------------------------------------------------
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

export type EppCategory =
  | 'cabeza'
  | 'visual'
  | 'auditivo'
  | 'respiratorio'
  | 'manos'
  | 'pies'
  | 'cuerpo'
  | 'alturas'
  | 'electrico'
  | 'radiacion'
  | 'otro';

export interface EppCatalogItem {
  id: string;
  code: string;
  name: string;
  category: EppCategory;
  unit: string;
  is_special: boolean;
  is_returnable: boolean;
  requires_serial: boolean;
  requires_inspection: boolean;
  inspection_frequency_days: number | null;
  useful_life_days: number | null;
  min_stock: number;
  reorder_point: number;
  reference_unit_cost: string;
  notes: string | null;
}

export interface EppMatrixItem {
  id: string;
  position_id: string;
  area_id: string | null;
  epp_id: string;
  quantity: number;
  is_required: boolean;
  replacement_frequency_days: number | null;
  risk_assessment_id: string | null;
  notes: string | null;
  position_name: string;
  area_name: string | null;
  epp_code: string;
  epp_name: string;
  epp_category: EppCategory;
  is_special: boolean;
}

export interface EppInventoryItem {
  id: string;
  site_id: string;
  epp_id: string;
  is_returnable: boolean;
  batch: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  min_stock: number;
  reorder_point: number;
  unit_cost: string;
  last_movement_at: string | null;
  epp_code: string;
  epp_name: string;
  site_name: string;
  alert_level: 'ok' | 'reorden' | 'critico';
}

export interface EppSpecialItem {
  id: string;
  epp_id: string;
  site_id: string;
  serial_number: string;
  asset_tag: string | null;
  manufacture_date: string | null;
  expiration_date: string | null;
  inspection_frequency_days: number;
  last_inspection_at: string | null;
  next_inspection_at: string | null;
  state: string;
  assigned_employee_id: string | null;
  certificate_path: string | null;
  photo_path: string | null;
  notes: string | null;
  epp_code: string;
  epp_name: string;
  site_name: string;
  assigned_employee_name: string | null;
  inspection_status: string;
}

export interface EppPurchaseItem {
  id: string;
  request_id: string;
  epp_id: string;
  quantity: number;
  unit_cost: string;
  received_quantity: number;
  epp_code: string;
  epp_name: string;
}

export interface EppPurchase {
  id: string;
  request_number: string;
  status: string;
  site_id: string | null;
  supplier: string | null;
  quote_number: string | null;
  expected_delivery: string | null;
  total: string;
  notes: string | null;
  created_at: string;
  site_name: string | null;
  items: EppPurchaseItem[];
}

export interface EppBudget {
  id: string;
  year: number;
  category: string;
  projected_amount: string;
  executed_amount: string;
  currency: string;
  notes: string | null;
}

export interface EppChecklistTemplateItem {
  code: string;
  description: string;
}

export interface EppOverview {
  catalog: EppCatalogItem[];
  matrix: EppMatrixItem[];
  inventory: EppInventoryItem[];
  special_items: EppSpecialItem[];
  purchases: EppPurchase[];
  budget: EppBudget | null;
  checklist_template: EppChecklistTemplateItem[];
  alerts: {
    stock: EppInventoryItem[];
    inspections: EppSpecialItem[];
  };
}

export interface EppSpecialHistory {
  item: EppSpecialItem;
  inspections: Array<{
    id: string;
    inspection_type: string;
    inspected_at: string;
    inspector_name: string;
    result: string;
    findings: string | null;
    next_inspection_at: string | null;
    evidence_path: string | null;
    certificate_number: string | null;
    created_at: string;
  }>;
  deliveries: Array<{
    delivery_id: string;
    delivered_at: string;
    status: string;
    employee_name: string;
    document_number: string;
    receipt_number: string | null;
    condition: string | null;
    notes: string | null;
  }>;
}

export interface EppDeliverySpecialItem {
  id: string;
  epp_id: string;
  serial_number: string;
  expiration_date: string | null;
  next_inspection_at: string | null;
  state: string;
}

export interface EppWorkerSearchItem {
  id: string;
  employee_name: string;
  document_type: string;
  document_number: string;
  site_id: string;
  site_name: string;
  area_name: string | null;
  position_name: string | null;
  employment_status: string;
}

export interface EppDeliveryWorker {
  id: string;
  employee_name: string;
  document_number: string;
  has_user_account?: boolean;
  site_id: string;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  employment_status: string;
  gender: string | null;
  shirt_size: string | null;
  pants_size: string | null;
  boot_size: string | null;
}

export interface EppDeliveryContext {
  worker: EppDeliveryWorker;
  exam: {
    id: string;
    exam_type: string;
    status: string;
    concept: string | null;
    performed_date: string | null;
    next_exam_date: string | null;
  } | null;
  restrictions: Array<{
    id: string;
    description: string;
    max_risk_level: string | null;
    end_date: string | null;
  }>;
  profesiogram: { id: string; version: number } | null;
  epp_items: Array<{
    epp_id: string;
    code: string;
    name: string;
    category: EppCategory;
    is_special: boolean;
    is_returnable: boolean;
    requires_serial: boolean;
    requires_inspection: boolean;
    quantity: number;
    is_required: boolean;
    replacement_frequency_days: number | null;
    notes: string | null;
    stock: number;
    site_stock: number;
    special_items: EppDeliverySpecialItem[];
  }>;
  delivery_history: Array<{
    id: string;
    delivered_at: string;
    status: string;
    delivery_reason: string | null;
    receipt_number: string | null;
    worker_acceptance_method: string | null;
    items: Array<{
      epp_id: string;
      epp_name: string;
      quantity: number;
      serial_number: string | null;
    }> | null;
  }>;
  checklist_template: EppChecklistTemplateItem[];
  warnings: string[];
}

export interface EppBiometricIdentification {
  verification_id: string;
  employee: {
    id: string;
    employee_name: string;
    document_number: string;
    site_id: string;
  };
  provider: string;
  simulated: boolean;
}

export type EppReturnCondition = 'bueno' | 'regular' | 'malo';

export interface EppReturnContext {
  worker: {
    id: string;
    employee_name: string;
    document_number: string;
    email: string | null;
    site_id: string;
    site_name: string;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
    employment_status: string;
    termination_date: string | null;
    termination_reason: string | null;
  };
  outstanding: Array<{
    epp_id: string;
    code: string;
    name: string;
    category: EppCategory;
    unit: string;
    delivered_quantity: number;
    returned_quantity: number;
    pending_quantity: number;
    last_delivered_at: string | null;
  }>;
  returns: Array<{
    id: string;
    returned_at: string;
    notes: string | null;
    received_by_name: string | null;
    items: Array<{
      epp_id: string;
      epp_name: string;
      quantity: number;
      condition: EppReturnCondition;
      notes: string | null;
    }>;
  }>;
  clearance: {
    id: string;
    certificate_number: string;
    certificate_hash: string;
    certificate_html: string | null;
    issued_at: string;
    observations: string | null;
    status: string;
  } | null;
  can_issue_clearance: boolean;
}

export interface RegisterEppReturnInput {
  employee_id: string;
  returned_at?: string;
  notes?: string | null;
  items: Array<{
    epp_id: string;
    quantity: number;
    condition?: EppReturnCondition;
    notes?: string | null;
  }>;
}

export interface SstClearanceResponse {
  id: string;
  certificate_number: string;
  certificate_hash: string;
  certificate_html: string;
  issued_at: string;
}

export interface EppDeliveryReceipt {
  delivery_id: string;
  status?: string;
  receipt_number: string | null;
  receipt_hash: string | null;
  receipt_json: Record<string, unknown> | null;
  receipt_html: string | null;
  signed_at?: string;
  worker_accepted_at?: string | null;
  worker_acceptance_method?: string | null;
}

export interface EppMyDelivery {
  id: string;
  employee_id: string;
  site_id: string;
  site_name: string;
  delivered_at: string;
  status: string;
  delivery_reason: string | null;
  worker_accepted_at: string | null;
  worker_acceptance_method: string | null;
  receipt_number: string | null;
  receipt_hash: string | null;
  items: Array<{
    epp_name: string;
    quantity: number;
    serial_number: string | null;
  }> | null;
}

export interface EppDelivery {
  id: string;
  employee_id: string;
  site_id: string;
  position_id: string | null;
  delivered_at: string;
  status: string;
  device_id: string | null;
  emo_acknowledged: boolean;
  delivery_reason: string | null;
  employee_name: string;
  document_number: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_name: string | null;
  receipt_number: string | null;
  receipt_hash: string | null;
  item_count: number;
  items: Array<{
    epp_id?: string;
    epp_name: string;
    quantity: number;
    serial_number: string | null;
  }> | null;
  worker_accepted_at: string | null;
  worker_acceptance_method: string | null;
}

export interface CreateEppCatalogInput {
  code: string;
  name: string;
  category: EppCategory;
  unit?: string;
  is_special?: boolean;
  is_returnable?: boolean;
  requires_serial?: boolean;
  requires_inspection?: boolean;
  inspection_frequency_days?: number | null;
  useful_life_days?: number | null;
  min_stock?: number;
  reorder_point?: number;
  reference_unit_cost?: number;
  notes?: string | null;
}

export interface UpsertEppMatrixInput {
  position_id: string;
  area_id?: string | null;
  epp_id: string;
  quantity?: number;
  is_required?: boolean;
  replacement_frequency_days?: number | null;
  risk_assessment_id?: string | null;
  notes?: string | null;
}

export interface AdjustEppInventoryInput {
  site_id: string;
  epp_id: string;
  quantity: number;
  unit_cost?: number;
  movement_type?: 'entrada' | 'ajuste' | 'devolucion';
  notes?: string | null;
}

export interface CreateEppSpecialItemInput {
  epp_id: string;
  site_id: string;
  serial_number: string;
  asset_tag?: string | null;
  manufacture_date?: string | null;
  expiration_date?: string | null;
  inspection_frequency_days: number;
  next_inspection_at?: string | null;
  certificate_path?: string | null;
  photo_path?: string | null;
  notes?: string | null;
}

export interface UpdateEppSpecialItemInput {
  state?: 'operativo' | 'en_inspeccion' | 'retirado' | 'vencido';
  assigned_employee_id?: string | null;
  serial_number?: string;
  asset_tag?: string | null;
  manufacture_date?: string | null;
  expiration_date?: string | null;
  inspection_frequency_days?: number;
  next_inspection_at?: string | null;
  certificate_path?: string | null;
  photo_path?: string | null;
  notes?: string | null;
}

export interface EppInspectionInput {
  inspection_type: string;
  inspected_at?: string;
  inspector_name: string;
  result: string;
  findings?: string | null;
  next_inspection_at?: string | null;
  evidence_path?: string | null;
  certificate_number?: string | null;
}

export interface CreatePurchaseRequestInput {
  site_id?: string | null;
  budget_id?: string | null;
  supplier?: string | null;
  quote_number?: string | null;
  expected_delivery?: string | null;
  notes?: string | null;
  items: Array<{ epp_id: string; quantity: number; unit_cost: number }>;
}

export interface EppWorkerAcceptance {
  method: 'password' | 'biometric';
  identifier?: string;
  password?: string;
  biometric_verification_id?: string | null;
}

export interface VerifyEppWorkerAcceptanceInput {
  employee_id: string;
  identifier: string;
  password: string;
}

export interface VerifyEppWorkerAcceptanceResponse {
  employee_id: string;
  employee_name: string;
  document_number: string;
  method: 'password';
}

export interface CreateEppDeliveryInput {
  idempotency_key: string;
  employee_id: string;
  site_id: string;
  area_id?: string | null;
  position_id?: string | null;
  acceptance_mode?: 'immediate' | 'remote';
  biometric_verification_id?: string | null;
  delivery_reason: string;
  worker_acceptance?: EppWorkerAcceptance;
  device_id?: string | null;
  app_version?: string | null;
  emo_acknowledged?: boolean;
  notes?: string | null;
  items: Array<{
    epp_id: string;
    special_item_id?: string | null;
    quantity?: number;
  }>;
  checklist: Array<{ item_code: string; completed: boolean }>;
}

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

export interface HygieneArea {
  id: string;
  name: string;
  code: string | null;
  site_id: string | null;
  site_name: string | null;
  characterization_id: string | null;
  is_radiation_area: boolean;
  process_description: string | null;
  worker_count: number | null;
  work_schedule: string | null;
  hazards: string | null;
  last_inspection_at: string | null;
  characterization_status: string;
  evidence_count: number;
  measurement_count: number;
  last_measurement_at: string | null;
  open_alerts: number;
}

export interface AreaEvidenceItem {
  id: string;
  area_id: string;
  kind: string;
  title: string;
  description: string | null;
  file_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number | null;
  captured_at: string;
  created_at: string;
  uploaded_by: string;
}

export interface HygieneMeasurement {
  id: string;
  area_id: string;
  area_name: string;
  site_name: string | null;
  factor: string;
  value: number;
  unit: string;
  measured_at: string;
  measurement_point: string | null;
  instrument: string | null;
  method: string | null;
  duration_minutes: number | null;
  conditions: string | null;
  agent: string | null;
  limit_value: number | null;
  limit_reference: string | null;
  limits: Record<string, unknown>;
  result: string;
  evidence_path: string | null;
  notes: string | null;
  created_at: string;
}

export interface DosimetryRecord {
  id: string;
  area_id: string;
  area_name: string;
  site_name: string | null;
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  year: number;
  month: number;
  dose_msv: number;
  annual_accumulated_msv: number;
  limits: Record<string, unknown>;
  result: string;
  measured_at: string;
  provider: string | null;
  document_path: string | null;
  notes: string | null;
  created_at: string;
}

export interface HygieneAlert {
  id: string;
  source_type: string;
  source_id: string;
  area_id: string | null;
  area_name: string | null;
  site_name: string | null;
  employee_id: string | null;
  employee_name: string | null;
  factor: string;
  severity: string;
  title: string;
  message: string;
  protocol: string;
  measured_value: number | null;
  limit_value: number | null;
  status: string;
  corrective_action: string | null;
  acknowledged_at: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface HygieneDashboard {
  year: number;
  monthly: Array<{
    factor: string;
    month: number;
    count: number;
    avg_value: number;
    max_value: number;
    min_value: number;
    warnings: number;
    exceeded: number;
  }>;
  annual: Array<{
    factor: string;
    year: number;
    count: number;
    avg_value: number;
    max_value: number;
  }>;
  dosimetry_monthly: Array<{
    month: number;
    count: number;
    total_msv: number;
    max_msv: number;
  }>;
  dosimetry_annual: Array<{
    year: number;
    count: number;
    total_msv: number;
    max_annual_msv: number;
  }>;
  alerts: {
    open: number;
    acknowledged: number;
    closed: number;
    critical_open: number;
    warning_open: number;
  };
  recent_alerts: Array<{
    id: string;
    factor: string;
    severity: string;
    title: string;
    message: string;
    status: string;
    created_at: string;
    area_name: string | null;
  }>;
  areas: { total: number; characterized: number; radiation: number };
}

export interface HygieneLimitsResponse {
  factors: Record<
    string,
    {
      unit: string;
      warning_min: number | null;
      warning_max: number | null;
      limit_min: number | null;
      limit_max: number | null;
      reference: string;
      protocol_warning: string;
      protocol_critical: string;
      manual?: boolean;
      requires_agent?: boolean;
    }
  >;
  labels: Record<string, string>;
  dosimetry: Record<string, string | number>;
}

export interface HygieneConfigItem {
  code: string;
  label: string;
  unit: string;
  kind: 'environmental' | 'radiation';
  default_enabled: boolean;
  description: string;
  reference: string;
  enabled: boolean;
}

export interface HygieneConfigResponse {
  items: HygieneConfigItem[];
}

export interface MyAffiliation {
  id: string;
  entity_type: string;
  entity_name: string | null;
  affiliation_number: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  document_path: string | null;
}

export interface Affiliation {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string | null;
  email: string | null;
  has_account: boolean;
  contract_id: string | null;
  contract_number: string | null;
  entity_type: string;
  entity_name: string | null;
  affiliation_number: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  disaffiliation_due_date: string | null;
  document_path: string | null;
  notes: string | null;
}

export interface CompanyArlContract {
  id: string;
  provider_name: string;
  contract_number: string;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'retired';
  document_path: string | null;
  document_name: string | null;
  notes: string | null;
  created_at: string;
  retired_at: string | null;
}

export interface CompanyArlContractsResponse {
  current: CompanyArlContract | null;
  items: CompanyArlContract[];
}

export interface AssignCompanyArlContractInput {
  provider_name: string;
  contract_number: string;
  start_date: string;
  document_path?: string | null;
  document_name?: string | null;
  notes?: string | null;
}

export interface ShiftAssignment {
  id: string;
  employee_id: string;
  employee_name: string;
  site_id: string | null;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string | null;
  template_id: string | null;
  template_name: string | null;
  template_code: string | null;
  hours: number;
  break_minutes: number;
  shift_kind: string;
  absence_request_id: string | null;
  absence_type: string | null;
  is_holiday: boolean;
  is_additional: boolean;
  extra_hours: number;
  salary: number;
  hourly_rate: number;
  base_pay: number;
  ordinary_pay: number;
  extra_pay: number;
  day_hours: number;
  night_hours: number;
  extra_day_hours: number;
  extra_night_hours: number;
  holiday: boolean;
  payment_rule: string | null;
  payment_percentage: number;
  payer: string;
  day_number: number | null;
  minimum_wage_floor_applied: boolean;
  transport_allowance: number;
  estimated_pay: number;
  absence: boolean;
}

export interface IncapacityRule {
  from_day: number;
  to_day: number | null;
  payer: 'Empleador' | 'EPS' | 'Fondo de pensiones' | 'ARL';
  percentage: number;
}

export interface ShiftSettings {
  tenant_id?: string;
  smmlv: number;
  monthly_hours: number;
  transport_allowance: number;
  transport_salary_cap_smmlv: number;
  eps_incapacity_pct: number;
  eps_incapacity_alt_pct: number;
  arl_pct: number;
  license_pct: number;
  employer_first_days: number;
  employer_first_days_pct: number;
  night_start_time: string;
  night_end_time: string;
  night_surcharge_pct: number;
  extra_day_pct: number;
  extra_night_pct: number;
  sunday_day_pct: number;
  sunday_night_pct: number;
  extra_sunday_day_pct: number;
  extra_sunday_night_pct: number;
  ensure_minimum_wage: boolean;
  incapacity_rules: IncapacityRule[];
  notes: string | null;
}

export interface ShiftTemplate {
  id: string;
  code: string;
  name: string;
  kind: 'oficina' | 'operativo' | 'especial' | 'administrativo';
  start_time: string;
  end_time: string;
  break_minutes: number;
  hours: number;
  days_of_week: string;
  legal_basis: string | null;
  notes: string | null;
  is_active: boolean;
}

export interface ShiftAbsence {
  id: string;
  employee_id: string;
  employee_name: string;
  request_type: string;
  start_date: string;
  end_date: string | null;
  payment_rule: string | null;
  payment_percentage: number | null;
  incapacity_origin: string | null;
}

export interface ShiftBoardResponse {
  settings: ShiftSettings;
  items: ShiftAssignment[];
  absences: ShiftAbsence[];
  summary: {
    shifts: number;
    hours: number;
    transport_total: number;
    estimated_total: number;
    absences: number;
  };
}

export interface ShiftGroup {
  id: string;
  code: string;
  name: string;
  sequence: string;
  start_offset: number;
  color: string | null;
  member_count: number;
}

export type ShiftGridCode =
  | 'M'
  | 'T'
  | 'N'
  | 'ADM'
  | 'L'
  | 'A'
  | 'I'
  | 'LIC'
  | 'VAC'
  | 'PER';

export interface ShiftGridCell {
  date: string;
  code: ShiftGridCode;
  codes?: ShiftGridCode[];
  shift_id: string | null;
  absence_id: string | null;
  status: string | null;
  holiday: boolean;
  additional: boolean;
}

export interface ShiftGridRow {
  employee_id: string;
  employee_name: string;
  position_name: string | null;
  job_profile_name: string | null;
  group_id: string | null;
  group_code: string | null;
  group_name: string | null;
  rotation_start_date: string | null;
  contract_end_date: string | null;
  contract_days_remaining: number | null;
  contract_state: string;
  contract_blocked: boolean;
  shift_ready: boolean;
  shift_blockers: Array<{ code: string; label: string }>;
  published_at: string | null;
  cells: ShiftGridCell[];
}

export interface ShiftGridResponse {
  month: string;
  days: string[];
  area_published_at: string | null;
  groups: ShiftGroup[];
  rows: ShiftGridRow[];
}

export type ShiftBoardScope = 'own_month' | 'area_month' | 'area_full';

export interface MyShiftBoardRow {
  employee_id: string;
  employee_name: string;
  position_name: string | null;
  group_code: string | null;
  group_name: string | null;
  cells: ShiftGridCell[];
}

export interface MyShiftBoardResponse {
  scope: ShiftBoardScope;
  can_select_month: boolean;
  month: string;
  days: string[];
  area_name: string | null;
  rows: MyShiftBoardRow[];
}

export interface EmployeeSettlementItem {
  id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  template_name: string | null;
  template_code: string | null;
  status: string;
  is_holiday: boolean;
  is_additional: boolean;
  is_estimated_absence: boolean;
  shift_kind: string;
  extra_hours: number;
  notes: string | null;
  hours: number;
  salary: number;
  hourly_rate: number;
  base_pay: number;
  ordinary_pay: number;
  extra_pay: number;
  day_hours: number;
  night_hours: number;
  regular_day_hours: number;
  regular_night_hours: number;
  holiday_day_hours: number;
  holiday_night_hours: number;
  regular_day_pay: number;
  regular_night_pay: number;
  holiday_day_pay: number;
  holiday_night_pay: number;
  night_surcharge: number;
  holiday_day_surcharge: number;
  holiday_night_surcharge: number;
  holiday_surcharge: number;
  extra_day_hours: number;
  extra_night_hours: number;
  extra_regular_day_hours: number;
  extra_regular_night_hours: number;
  extra_holiday_day_hours: number;
  extra_holiday_night_hours: number;
  extra_regular_day_pay: number;
  extra_regular_night_pay: number;
  extra_holiday_day_pay: number;
  extra_holiday_night_pay: number;
  extra_regular_day_surcharge: number;
  extra_regular_night_surcharge: number;
  extra_holiday_day_surcharge: number;
  extra_holiday_night_surcharge: number;
  extra_day_pay: number;
  extra_night_pay: number;
  holiday: boolean;
  payment_rule: string | null;
  payment_percentage: number;
  payer: string;
  day_number: number | null;
  minimum_wage_floor_applied: boolean;
  transport_allowance: number;
  estimated_pay: number;
  absence: boolean;
}

export interface EmployeeSettlementAbsence {
  id: string;
  request_type: string;
  start_date: string;
  end_date: string | null;
  payment_rule: string | null;
  payment_percentage: number | null;
  incapacity_origin: string | null;
  days: number;
}

export interface EmployeeSettlementResponse {
  employee: {
    id: string;
    name: string;
    document_type: string;
    document_number: string;
    area_id: string | null;
    area_name: string | null;
    site_name: string | null;
    position_name: string | null;
    group_code: string | null;
    group_name: string | null;
    salary: number | null;
  };
  month: string;
  period: { start: string; end: string };
  items: EmployeeSettlementItem[];
  absences: EmployeeSettlementAbsence[];
  totals: {
    shifts: number;
    absence_items: number;
    hours: number;
    day_hours: number;
    night_hours: number;
    regular_day_hours: number;
    regular_night_hours: number;
    holiday_day_hours: number;
    holiday_night_hours: number;
    regular_day_pay: number;
    regular_night_pay: number;
    holiday_day_pay: number;
    holiday_night_pay: number;
    night_surcharge: number;
    holiday_day_surcharge: number;
    holiday_night_surcharge: number;
    holiday_surcharge: number;
    extra_hours: number;
    extra_day_hours: number;
    extra_night_hours: number;
    extra_regular_day_hours: number;
    extra_regular_night_hours: number;
    extra_holiday_day_hours: number;
    extra_holiday_night_hours: number;
    extra_regular_day_pay: number;
    extra_regular_night_pay: number;
    extra_holiday_day_pay: number;
    extra_holiday_night_pay: number;
    extra_regular_day_surcharge: number;
    extra_regular_night_surcharge: number;
    extra_holiday_day_surcharge: number;
    extra_holiday_night_surcharge: number;
    extra_day_pay: number;
    extra_night_pay: number;
    base_pay: number;
    ordinary_pay: number;
    extra_pay: number;
    absence_pay: number;
    transport_allowance: number;
    estimated_pay: number;
    absences: number;
    absence_days: number;
  };
  settings: {
    night_start_time: string;
    night_end_time: string;
    night_surcharge_pct: number;
    extra_day_pct: number;
    extra_night_pct: number;
    sunday_day_pct: number;
    sunday_night_pct: number;
    extra_sunday_day_pct: number;
    extra_sunday_night_pct: number;
  };
  acceptance: {
    id: string;
    accepted_at: string;
    accepted_by_name: string | null;
    totals: Record<string, unknown>;
  } | null;
}

export interface TenantUser {
  membership_id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  status: string;
  roles: { role_id: string; code: string; name: string; site_id: string | null }[];
  employee_id: string | null;
  document_number: string | null;
  employee_site_id: string | null;
  employee_site_name: string | null;
  created_at: string;
}

export interface PublicTenantPage {
  slug: string;
  title: string;
  description: string | null;
  content: unknown;
  seo: unknown;
  published_at: string | null;
  display_name: string;
  logo_url: string | null;
  primary_color: string | null;
  city: string | null;
  department: string | null;
  branding: unknown;
  contact: unknown;
  social: unknown;
  login_message: string | null;
}

export interface TenantEmployee {
  id: string;
  site_id: string;
  site_name: string;
  first_name: string;
  last_name: string | null;
  document_type: DocumentType;
  document_number: string;
  email: string | null;
  phone: string | null;
  hire_date: string | null;
  employment_status: EmploymentStatus;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  job_profile_id: string | null;
  job_profile_name: string | null;
  coordinator_employee_id: string | null;
  coordinator_name: string | null;
  user_id: string | null;
  membership_status: string | null;
  pending_requirements: number;
  has_auth_user: boolean;
  termination_date: string | null;
  termination_reason: string | null;
  created_at: string;
}

export interface TenantEmployeesResponse {
  items: TenantEmployee[];
  total: number;
}

export interface CreateTenantEmployeeInput {
  site_id: string;
  first_name: string;
  last_name?: string;
  document_type: DocumentType;
  document_number: string;
  email?: string | null;
  phone?: string | null;
  hire_date?: string | null;
  area_id?: string | null;
  position_id?: string | null;
  job_profile_id?: string | null;
  coordinator_employee_id?: string | null;
  employment_status?: EmploymentStatus;
}

export interface UpdateTenantEmployeeInput {
  site_id?: string;
  first_name?: string;
  last_name?: string | null;
  document_type?: DocumentType;
  document_number?: string;
  email?: string | null;
  phone?: string | null;
  hire_date?: string | null;
  area_id?: string | null;
  position_id?: string | null;
  job_profile_id?: string | null;
  coordinator_employee_id?: string | null;
  employment_status?: EmploymentStatus;
}

export interface EmployeeAccountCredentials {
  employee_id: string;
  email: string;
  user_id: string;
  membership_id: string;
}

export interface EmployeePasswordReset {
  employee_id: string;
  email: string;
}

export interface EmployeeProfileRequirement {
  id: string;
  name: string;
  kind: JobRequirementKind;
  description: string | null;
  is_required: boolean;
  validity_months: number | null;
  sort_order: number;
  document_id: string | null;
  file_name: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_at: string | null;
  issued_at: string | null;
  expires_at: string | null;
  expiry_status: 'pending' | 'date_pending' | 'valid' | 'expiring' | 'expired';
}

export interface EmployeeContractRecord {
  id: string;
  contract_number: string | null;
  contract_type: string;
  contract_type_code: string | null;
  contract_type_name: string | null;
  provider_name: string | null;
  start_date: string;
  end_date: string | null;
  base_salary_cop: number | null;
  status: string;
  document_path: string | null;
  created_at: string;
}

export type LegalContractCategory =
  | 'laboral'
  | 'prestacion_servicios'
  | 'tercerizada'
  | 'aprendizaje'
  | 'otro';

export type LegalContractState =
  | 'vigente'
  | 'proximo_vencer'
  | 'vencido_correccion'
  | 'bloqueado'
  | 'indefinido'
  | 'corregido';

export interface LegalContractType {
  id: string;
  code: string;
  name: string;
  category: LegalContractCategory;
  requires_end_date: boolean;
  max_term_months: number | null;
  is_system: boolean;
  is_active: boolean;
}

export interface LegalContract {
  id: string;
  employee_id: string;
  employee_name: string;
  document_type: string;
  document_number: string;
  employment_status: string;
  area_name: string | null;
  site_name: string | null;
  contract_number: string | null;
  contract_type_code: string;
  contract_type_name: string | null;
  contract_type_category: LegalContractCategory | null;
  provider_name: string | null;
  provider_nit: string | null;
  provider_contact: string | null;
  start_date: string;
  end_date: string | null;
  base_salary_cop: number | null;
  status: string;
  correction_status: 'none' | 'pending' | 'corrected' | 'exhausted';
  correction_deadline: string | null;
  alert_days: number;
  correction_days: number;
  last_correction_at: string | null;
  document_path: string | null;
  legal_notes: string | null;
  days_remaining: number | null;
  expiry_state: LegalContractState;
  blocks_shifts: boolean;
}

export interface LegalContractsSummary {
  total: number;
  vigentes: number;
  proximos: number;
  vencidos_correccion: number;
  bloqueados: number;
  indefinidos: number;
  corregidos: number;
}

export interface LegalContractsResponse {
  items: LegalContract[];
  summary: LegalContractsSummary;
  total: number;
}

export interface CreateLegalContractInput {
  employee_id: string;
  contract_type_code: string;
  contract_number?: string | null;
  start_date: string;
  end_date?: string | null;
  base_salary_cop?: number | null;
  provider_name?: string | null;
  provider_nit?: string | null;
  provider_contact?: string | null;
  alert_days?: number;
  correction_days?: number;
  document_path?: string | null;
  notes?: string | null;
}

export interface EmployeeLifecycleEvent {
  id: string;
  event_type: string;
  event_date: string;
  contract_id: string | null;
  site_name: string | null;
  area_name: string | null;
  position_name: string | null;
  base_salary_cop: number | null;
  reason: string | null;
  notes: string | null;
  created_at: string;
}

export interface EmployeeInductionCertificate {
  id: string;
  course_title: string;
  kind: InductionKind;
  certificate_number: string;
  score: number;
  issued_at: string;
  expires_at: string | null;
  file_path: string | null;
}

export interface EmployeeShiftReadiness {
  ready: boolean;
  blockers: Array<{ code: string; label: string }>;
}

export interface EmployeeDiscAssessment {
  id: string;
  profile_code: string;
  profile_name: string;
  scores: {
    raw?: Record<string, number>;
    percentages?: Record<string, number>;
  } & Record<string, unknown>;
  score: number | null;
  interpretation: string | null;
  strengths: string | null;
  risks: string | null;
  recommendation: 'advance' | 'hold' | 'reject' | null;
  interpreted_by_name: string | null;
  interpreted_at: string | null;
  completed_at: string;
}

export interface PayrollSettings {
  year: number;
  smmlv: number;
  transport_allowance: number;
  uvt: number;
  health_employee_pct: number;
  pension_employee_pct: number;
  solidarity_pct: number;
  solidarity_threshold_smmlv: number;
  health_employer_pct: number;
  pension_employer_pct: number;
  arl_rates: Record<string, number>;
  sena_pct: number;
  icbf_pct: number;
  caja_pct: number;
  prima_pct: number;
  cesantias_pct: number;
  intereses_cesantias_pct: number;
  vacaciones_pct: number;
  ibc_min_smmlv: number;
  ibc_max_smmlv: number;
  payroll_day: number;
  bank_format: string;
}

export type PayrollConceptType =
  | 'earning'
  | 'deduction'
  | 'employer_contribution'
  | 'provision';

export interface PayrollConcept {
  id: string;
  code: string;
  name: string;
  concept_type: PayrollConceptType;
  formula_type: 'fixed' | 'percentage' | 'quantity' | 'system';
  base: string | null;
  rate: number;
  amount: number;
  is_ibc: boolean;
  is_taxable: boolean;
  account_code: string | null;
  is_active: boolean;
}

export type PayrollPeriodStatus =
  | 'draft'
  | 'calculated'
  | 'reviewed'
  | 'approved'
  | 'paid'
  | 'closed';

export interface PayrollPeriod {
  id: string;
  year: number;
  month: number;
  status: PayrollPeriodStatus;
  start_date: string;
  end_date: string;
  calculated_at: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  paid_at: string | null;
  closed_at: string | null;
  totals: {
    employees?: number;
    total_earnings?: number;
    total_deductions?: number;
    total_employer_contributions?: number;
    total_provisions?: number;
    net_pay?: number;
    employer_cost?: number;
  };
  version: number;
}

export interface PayrollItem {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  contract_id: string | null;
  site_id: string | null;
  area_id: string | null;
  salary_base: number;
  days_worked: number;
  ibc: number;
  total_earnings: number;
  total_deductions: number;
  total_employer_contributions: number;
  total_provisions: number;
  net_pay: number;
  employer_cost: number;
  status: string;
}

export interface PayrollLine {
  id: string;
  item_id: string;
  concept_code: string;
  concept_name: string;
  concept_type: PayrollConceptType;
  quantity: number;
  rate: number;
  base: number;
  amount: number;
  source: string | null;
  metadata: Record<string, unknown>;
}

export interface PayrollAdjustment {
  id: string;
  employee_id: string;
  concept_code: string;
  amount: number;
  reason: string;
  evidence_path: string | null;
  status: string;
  created_at: string;
}

export interface PayrollApproval {
  id: string;
  action: string;
  from_status: string | null;
  to_status: string;
  user_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface PayrollPeriodDetail {
  period: PayrollPeriod;
  items: PayrollItem[];
  lines: PayrollLine[];
  adjustments: PayrollAdjustment[];
  approvals: PayrollApproval[];
}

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

export type EmergencyPlanStatus = 'draft' | 'approved' | 'active' | 'archived';
export type EmergencyBrigadeType =
  | 'evacuacion'
  | 'primeros_auxilios'
  | 'contra_incendios'
  | 'comunicaciones'
  | 'rescate'
  | 'mixta'
  | 'otra';
export type EmergencyBrigadeStatus = 'draft' | 'active' | 'inactive';
export type EmergencyMemberRole =
  | 'jefe_brigada'
  | 'subjefe'
  | 'coordinador'
  | 'brigadista'
  | 'suplente';
export type EmergencyDrillType = 'simulacro' | 'emergencia_real';
export type EmergencyDrillStatus = 'planned' | 'executed' | 'cancelled';
export type EmergencyEvidenceType =
  | 'plan_document'
  | 'brigade_act'
  | 'course_certificate'
  | 'drill_evidence'
  | 'real_emergency_evidence'
  | 'other';

export interface EmergencyPlan {
  id: string;
  site_id: string;
  site_name: string;
  title: string;
  version: string;
  status: EmergencyPlanStatus;
  scope: string | null;
  objectives: string | null;
  responsibilities: string | null;
  effective_date: string | null;
  review_date: string | null;
  approved_at: string | null;
  document_path: string | null;
  document_name: string | null;
  notes: string | null;
  evidence_count: number;
}

export interface EmergencyBrigade {
  id: string;
  site_id: string;
  site_name: string;
  plan_id: string | null;
  plan_title: string | null;
  name: string;
  brigade_type: EmergencyBrigadeType;
  status: EmergencyBrigadeStatus;
  formed_at: string | null;
  act_document_path: string | null;
  act_document_name: string | null;
  notes: string | null;
  member_count: number;
  evidence_count: number;
}

export interface EmergencyMember {
  id: string;
  brigade_id: string;
  brigade_name: string;
  site_id: string;
  employee_id: string;
  employee_name: string;
  document_type: string;
  document_number: string;
  area_name: string | null;
  role: EmergencyMemberRole;
  hierarchy_level: number;
  start_date: string | null;
  end_date: string | null;
  status: 'active' | 'inactive';
  notes: string | null;
  certificate_count: number;
  next_certificate_expiry: string | null;
}

export interface EmergencyDrill {
  id: string;
  site_id: string;
  site_name: string;
  plan_id: string | null;
  plan_title: string | null;
  brigade_id: string | null;
  brigade_name: string | null;
  drill_type: EmergencyDrillType;
  title: string;
  scheduled_date: string | null;
  executed_at: string | null;
  status: EmergencyDrillStatus;
  scenario: string | null;
  participants_count: number | null;
  objective: string | null;
  response_time_seconds: number | null;
  evacuation_time_seconds: number | null;
  expected_participants: number | null;
  findings: string | null;
  actions: string | null;
  notes: string | null;
  evidence_count: number;
}

export interface EmergencyEvidence {
  id: string;
  site_id: string | null;
  site_name: string | null;
  plan_id: string | null;
  brigade_id: string | null;
  member_id: string | null;
  drill_id: string | null;
  evidence_type: EmergencyEvidenceType;
  title: string;
  course_name: string | null;
  file_path: string;
  file_name: string;
  issued_at: string | null;
  expires_at: string | null;
  notes: string | null;
  created_at: string;
  employee_name: string | null;
}

export interface EmergencyOverview {
  plans: EmergencyPlan[];
  brigades: EmergencyBrigade[];
  members: EmergencyMember[];
  drills: EmergencyDrill[];
  evidence: EmergencyEvidence[];
  summary: {
    plans: number;
    active_plans: number;
    brigades: number;
    active_brigades: number;
    members: number;
    active_members: number;
    certificates: number;
    expiring_certificates: number;
    drills: number;
    executed_drills: number;
    planned_drills: number;
    evidence: number;
  };
}

export type EmergencyContactType =
  | 'arl'
  | 'eps'
  | 'bomberos'
  | 'policia'
  | 'ambulancia'
  | 'defensa_civil'
  | 'interno'
  | 'otro';

export interface EmergencyContact {
  id: string;
  site_id: string | null;
  site_name: string | null;
  name: string;
  contact_type: EmergencyContactType;
  phone: string;
  available_24h: boolean;
  sort_order: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateEmergencyContactInput {
  site_id?: string | null;
  name: string;
  contact_type?: EmergencyContactType;
  phone: string;
  available_24h?: boolean;
  sort_order?: number;
  notes?: string | null;
}

export interface CreateEmergencyPlanInput {
  site_id: string;
  title: string;
  version?: string;
  status?: EmergencyPlanStatus;
  scope?: string | null;
  objectives?: string | null;
  responsibilities?: string | null;
  effective_date?: string | null;
  review_date?: string | null;
  document_path?: string | null;
  document_name?: string | null;
  notes?: string | null;
}

export interface CreateEmergencyBrigadeInput {
  site_id: string;
  plan_id?: string | null;
  name: string;
  brigade_type?: EmergencyBrigadeType;
  status?: EmergencyBrigadeStatus;
  formed_at?: string | null;
  act_document_path?: string | null;
  act_document_name?: string | null;
  notes?: string | null;
}

export interface CreateEmergencyMemberInput {
  employee_id: string;
  role?: EmergencyMemberRole;
  hierarchy_level?: number;
  start_date?: string | null;
  end_date?: string | null;
  status?: 'active' | 'inactive';
  notes?: string | null;
}

export interface CreateEmergencyDrillInput {
  site_id: string;
  plan_id?: string | null;
  brigade_id?: string | null;
  drill_type?: EmergencyDrillType;
  title: string;
  scheduled_date?: string | null;
  executed_at?: string | null;
  status?: EmergencyDrillStatus;
  scenario?: string | null;
  participants_count?: number | null;
  objective?: string | null;
  response_time_seconds?: number | null;
  evacuation_time_seconds?: number | null;
  expected_participants?: number | null;
  findings?: string | null;
  actions?: string | null;
  notes?: string | null;
}

export interface CreateEmergencyEvidenceInput {
  plan_id?: string | null;
  brigade_id?: string | null;
  member_id?: string | null;
  drill_id?: string | null;
  evidence_type: EmergencyEvidenceType;
  title: string;
  course_name?: string | null;
  file_path: string;
  file_name: string;
  issued_at?: string | null;
  expires_at?: string | null;
  notes?: string | null;
}

export type StorageBucket =
  | 'job-profiles'
  | 'employee-documents'
  | 'sst-evidence';

export interface CreateUploadUrlInput {
  purpose:
    | 'job_profile_pdf'
    | 'requirement'
    | 'employee_request'
    | 'affiliation_certificate'
    | 'employee_photo'
    | 'induction_material'
    | 'contract'
    | 'compliance'
    | 'emo_candidate'
    | 'relocation'
    | 'area_evidence'
    | 'committee_candidate_photo'
    | 'committee_act'
    | 'committee_training_evidence'
    | 'committee_inspection_evidence'
    | 'standard_evidence'
    | 'course_evidence'
    | 'stability_support'
    | 'recruitment_evidence'
    | 'emergency_evidence'
    | 'epp_photo'
    | 'case_evidence'
    | 'compliance_evidence'
    | 'pesv_evidence';
  file_name: string;
  mime_type: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  size_bytes: number;
  requirement_id?: string;
  employee_id?: string;
  candidate_id?: string;
  course_id?: string;
  area_id?: string;
  application_id?: string;
  committee_id?: string;
  instance_id?: string;
  target_type?: 'plan' | 'brigade' | 'member' | 'drill';
  target_id?: string;
}

export interface SignedUploadUrl {
  bucket: StorageBucket;
  path: string;
  token: string;
  signed_url: string;
  expires_in: number;
}

export interface CreateDownloadUrlInput {
  bucket: StorageBucket;
  path: string;
  expires_in?: number;
}

export interface SignedDownloadUrl {
  signed_url: string;
  expires_in: number;
}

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
}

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
  context?: Partial<SstEcosystemDesign['context']>;
  direction?: Partial<SstEcosystemDesign['direction']>;
  plan?: SstEcosystemPlanItem[];
  training?: SstEcosystemTrainingItem[];
  raci?: Record<string, Record<string, string>>;
  sector_packages?: string[];
}

export type SstManagementRecordType =
  | 'capacitacion'
  | 'plan_anual'
  | 'objetivo'
  | 'evaluacion_inicial'
  | 'matriz_legal'
  | 'archivo'
  | 'rendicion'
  | 'comunicacion'
  | 'compra'
  | 'proveedor'
  | 'gestion_cambio'
  | 'bienestar'
  | 'inspeccion'
  | 'mantenimiento'
  | 'procedimiento'
  | 'atel'
  | 'indicador'
  | 'emergencia'
  | 'brigada'
  | 'auditoria'
  | 'revision_direccion'
  | 'mejora'
  | 'otro';

export type SstManagementRecordStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'verified'
  | 'cancelled';

export interface SstManagementRecord {
  id: string;
  record_type: SstManagementRecordType;
  standard_codes: string[];
  title: string;
  description: string | null;
  site_id: string | null;
  site_name: string | null;
  responsible_user_id: string | null;
  responsible_employee_id: string | null;
  employee_name: string | null;
  document_number: string | null;
  user_email: string | null;
  user_name: string | null;
  start_date: string | null;
  due_date: string | null;
  status: SstManagementRecordStatus;
  progress: number;
  evidence_path: string | null;
  evidence_name: string | null;
  signed_date: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type SstEquipmentStatus = 'active' | 'in_maintenance' | 'retired';

export type SstEquipmentRiskFactor =
  | 'vibration'
  | 'lighting'
  | 'radiation'
  | 'temperature'
  | 'noise'
  | 'electrical'
  | 'mechanical'
  | 'chemical'
  | 'biological'
  | 'ergonomic'
  | 'other';

export type SstEquipmentEventKind =
  | 'inspection'
  | 'maintenance'
  | 'movement'
  | 'retirement';

export interface SstEquipment {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  location_detail: string | null;
  acquisition_date: string | null;
  useful_life_years: number | null;
  status: SstEquipmentStatus;
  risk_level: string | null;
  risk_factors: SstEquipmentRiskFactor[];
  other_risks: string | null;
  technical_sheet_path: string | null;
  technical_sheet_name: string | null;
  notes: string | null;
  details: Record<string, unknown>;
  site_id: string | null;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  retired_at: string | null;
  retirement_reason: string | null;
  created_at: string;
  updated_at: string;
  inspection_count: number;
  last_inspection_at: string | null;
  next_inspection_at: string | null;
  maintenance_count: number;
  last_maintenance_at: string | null;
  next_maintenance_at: string | null;
  item_count: number;
  next_item_expiry: string | null;
}

export interface SstEquipmentItem {
  id: string;
  equipment_id: string;
  name: string;
  quantity: number;
  unit: string;
  expires_on: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SstEquipmentExpiration {
  id: string;
  equipment_id: string;
  equipment_name: string;
  category: string | null;
  site_id: string | null;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  location_detail: string | null;
  name: string;
  quantity: number;
  unit: string;
  expires_on: string;
  notes: string | null;
  days_to_expire: number;
}

export interface SstEquipmentEvent {
  id: string;
  equipment_id: string;
  equipment_name: string;
  kind: SstEquipmentEventKind;
  event_date: string;
  next_date: string | null;
  result: string | null;
  inspector_name: string | null;
  provider: string | null;
  cost: number | null;
  findings: string | null;
  actions: string | null;
  from_site_id: string | null;
  from_area_id: string | null;
  to_site_id: string | null;
  to_area_id: string | null;
  from_site_name: string | null;
  from_area_name: string | null;
  to_site_name: string | null;
  to_area_name: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  metadata: Record<string, unknown>;
  site_name: string | null;
  area_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSstEquipmentInput {
  site_id?: string | null;
  area_id?: string | null;
  name: string;
  code?: string | null;
  category?: string | null;
  brand?: string | null;
  model?: string | null;
  serial_number?: string | null;
  location_detail?: string | null;
  acquisition_date?: string | null;
  useful_life_years?: number | null;
  status?: SstEquipmentStatus;
  risk_level?: string | null;
  risk_factors?: SstEquipmentRiskFactor[];
  other_risks?: string | null;
  technical_sheet_path?: string | null;
  technical_sheet_name?: string | null;
  notes?: string | null;
  details?: Record<string, unknown>;
  retired_at?: string | null;
  retirement_reason?: string | null;
}

export interface CreateSstEquipmentItemInput {
  name: string;
  quantity?: number;
  unit?: string;
  expires_on?: string | null;
  notes?: string | null;
}

export interface SstEquipmentExpirationsQuery {
  within_days?: number;
  include_expired?: boolean;
  category?: string;
}

export interface CreateSstEquipmentEventInput {
  kind: SstEquipmentEventKind;
  event_date?: string;
  next_date?: string | null;
  result?: string | null;
  inspector_name?: string | null;
  provider?: string | null;
  cost?: number | null;
  findings?: string | null;
  actions?: string | null;
  from_site_id?: string | null;
  from_area_id?: string | null;
  to_site_id?: string | null;
  to_area_id?: string | null;
  evidence_path?: string | null;
  evidence_name?: string | null;
  metadata?: Record<string, unknown>;
}

export interface SstMonthlyWorkHours {
  month: string;
  total_hours: number;
  workers: number;
  shifts: number;
  scheduled_days: number;
  absences: number;
  common_incapacity_days: number;
  work_incapacity_days: number;
  soat_cases: number;
  license_cases: number;
  calamity_cases: number;
}

export interface SstYearWorkHours {
  year: number;
  months: SstMonthlyWorkHours[];
}

export interface SstSelfAssessmentResponse {
  assessment: {
    id: string;
    year: number;
    status: 'draft' | 'in_review' | 'finalized';
    risk_level: string;
    worker_count: number;
    standard_set: string;
    applicable_standard_count: number;
    applicable_weight: number;
    earned_score: number;
    compliance_pct: number;
    rating: string | null;
    auto_refreshed_at: string | null;
    finalized_at: string | null;
    independent_worker_count: number;
    cooperative_worker_count: number;
    student_worker_count: number;
    mission_worker_count: number;
    contractor_worker_count: number;
    external_worker_count: number;
    total_indicator_worker_count: number;
  };
  summary: {
    total: number;
    compliant: number;
    partial: number;
    non_compliant: number;
    pending: number;
    not_applicable: number;
    auto: number;
    manual: number;
    evaluated: number;
    compliance_pct: number;
    rating: string | null;
  };
  cycles: SstSelfAssessmentCycleSummary[];
  items: SstSelfAssessmentItem[];
}

export interface SstWorkerPopulationInput {
  independent_worker_count: number;
  cooperative_worker_count: number;
  student_worker_count: number;
  mission_worker_count: number;
  contractor_worker_count: number;
}

export interface UpdateSstSelfAssessmentItemInput {
  status: SstSelfAssessmentItemStatus;
  evidence?: string | null;
  evidence_url?: string | null;
  responsible?: string | null;
  due_date?: string | null;
  notes?: string | null;
}

export type CommitteeType = 'copasst' | 'convivencia';
export type CommitteeStatus =
  | 'draft'
  | 'nominations'
  | 'voting'
  | 'closed'
  | 'conformed'
  | 'cancelled';
export type CommitteeParty = 'employer' | 'worker';
export type CommitteeSeat = 'principal' | 'alternate';
export type CommitteeRole = 'president' | 'secretary' | 'member' | 'alternate';
export type CommitteeCandidateStatus =
  | 'nominated'
  | 'approved'
  | 'rejected'
  | 'withdrawn';

export interface CommitteeSeatsInfo {
  required: boolean;
  mode: 'legal' | 'voluntary' | 'vigia';
  principalsPerParty: number;
  alternatesPerParty: number;
  legalBasis: string;
  notice: string;
}

export interface CommitteeCandidate {
  id: string;
  employee_id: string;
  party: CommitteeParty;
  status: CommitteeCandidateStatus;
  photo_path: string | null;
  photo_file_name: string | null;
  photo_url: string | null;
  bio: string | null;
  motivation: string | null;
  votes_count: number;
  created_at: string;
  eligibility_declared: boolean;
  employee_name: string;
  document_number: string;
  position_name: string | null;
  area_name: string | null;
}

export interface CommitteeMember {
  id: string;
  employee_id: string;
  party: CommitteeParty;
  seat: CommitteeSeat;
  role: CommitteeRole;
  employee_name: string;
  document_number: string;
  position_name: string | null;
}

export interface CommitteeAct {
  id: string;
  act_number: string;
  act_type: string;
  act_date: string;
  title: string;
  content: string;
  file_path: string | null;
  file_name: string | null;
  file_url: string | null;
  integrity_hash: string | null;
  created_at: string;
}

export interface CommitteeMeetingAttendee {
  meeting_id: string;
  employee_id: string;
  attended: boolean;
  absence_reason: string | null;
  employee_name: string;
  party: CommitteeParty | null;
  seat: CommitteeSeat | null;
  role: CommitteeRole | null;
}

export interface CommitteeMeeting {
  id: string;
  act_id: string | null;
  act_number: string | null;
  meeting_date: string;
  start_time: string | null;
  end_time: string | null;
  place: string | null;
  meeting_type?: 'ordinary' | 'extraordinary';
  agenda: string;
  topics: string | null;
  conclusions: string | null;
  status: 'scheduled' | 'held' | 'cancelled';
  created_at: string;
  attendees: CommitteeMeetingAttendee[];
}

export interface CommitteeTraining {
  id: string;
  training_date: string;
  topic: string;
  trainer: string | null;
  modality: 'presencial' | 'virtual' | 'mixta';
  duration_hours: number;
  participant_count: number;
  evidence_path: string | null;
  evidence_file_name: string | null;
  notes: string | null;
  created_at: string;
}

export interface CommitteeInspection {
  id: string;
  inspection_date: string;
  scope: string;
  inspector_name: string | null;
  findings: string;
  risks_identified: string | null;
  recommendations: string | null;
  follow_up_date: string | null;
  status: 'open' | 'closed';
  evidence_path: string | null;
  evidence_file_name: string | null;
  created_at: string;
}

export interface CommitteeComplianceRequirement {
  code: string;
  label: string;
  legal_basis: string;
  status: 'complete' | 'partial' | 'pending';
  detail: string;
}

export interface CommitteeCompliance {
  meeting_frequency: 'monthly' | 'quarterly';
  meeting_frequency_label: string;
  meeting_legal_basis: string;
  meeting_requirement: string;
  expected_meetings: number;
  held_meetings: number;
  meetings_with_act: number;
  trainings_count: number;
  inspections_count: number;
  meeting_compliance_pct: number;
  last_meeting_date: string | null;
  next_meeting_date: string | null;
  period_ended: boolean;
  requirements: CommitteeComplianceRequirement[];
}

export interface CommitteeElection {
  id: string;
  nominations_open_at: string | null;
  nominations_close_at: string | null;
  voting_open_at: string | null;
  voting_close_at: string | null;
  voter_roll_count: number;
  votes_cast: number;
  turnout_pct: number;
  results: Record<string, unknown> | null;
}

export interface CommitteeMyStatus {
  employee_id: string;
  candidate: CommitteeCandidate | null;
  membership: CommitteeMember | null;
  has_voted: boolean;
  can_nominate: boolean;
  can_vote: boolean;
}

export interface Committee {
  id: string;
  type: CommitteeType;
  type_label: string;
  short_label: string;
  year: number;
  period_start: string;
  period_end: string;
  status: CommitteeStatus;
  worker_count: number;
  principals_per_party: number;
  alternates_per_party: number;
  legal_mode: 'legal' | 'voluntary' | 'vigia';
  legal_basis: string;
  legal_notice: string;
  notes: string | null;
  created_at: string;
  election: CommitteeElection | null;
  candidates: CommitteeCandidate[];
  members: CommitteeMember[];
  acts: CommitteeAct[];
  meetings: CommitteeMeeting[];
  trainings: CommitteeTraining[];
  inspections: CommitteeInspection[];
  compliance: CommitteeCompliance;
  voting_evidence: {
    integrity_hash: string | null;
    votes_cast: number;
    voter_roll_count: number;
    turnout_pct: number;
    participation: Array<{
      employee_id: string;
      employee_name: string;
      voted_at: string;
    }>;
  } | null;
  my: CommitteeMyStatus | null;
  permissions: { can_manage: boolean; can_read: boolean };
}

export interface CommitteesResponse {
  year: number;
  worker_count: number;
  voter_readiness: {
    active_workers: number;
    with_account: number;
    without_account: number;
    without_account_workers: Array<{ id: string; employee_name: string }>;
  };
  seats: {
    copasst: CommitteeSeatsInfo;
    convivencia: CommitteeSeatsInfo;
  };
  items: Committee[];
  permissions: { can_manage: boolean; can_read: boolean };
  my_employee_id: string | null;
}

export interface CreateCommitteeInput {
  type: CommitteeType;
  year: number;
  period_start?: string;
  period_end?: string;
  force_voluntary?: boolean;
  notes?: string | null;
}

export interface CreateCommitteeCandidateInput {
  employee_id?: string;
  photo_path?: string | null;
  photo_file_name?: string | null;
  bio?: string | null;
  motivation?: string | null;
  eligibility_declared?: boolean;
}

export interface ConformCommitteeInput {
  employer_members: Array<{ employee_id: string; seat: CommitteeSeat }>;
  president_employee_id: string;
  secretary_employee_id: string;
  act_date?: string;
  notes?: string | null;
}

export interface CreateCommitteeMeetingInput {
  meeting_date: string;
  start_time?: string | null;
  end_time?: string | null;
  place?: string | null;
  meeting_type?: 'ordinary' | 'extraordinary';
  agenda: string;
  topics?: string | null;
  conclusions?: string | null;
  status?: 'scheduled' | 'held';
  attendee_employee_ids?: string[];
}

export interface UpdateCommitteeMeetingInput
  extends Omit<Partial<CreateCommitteeMeetingInput>, 'status'> {
  status?: 'scheduled' | 'held' | 'cancelled';
}

export interface CreateCommitteeTrainingInput {
  training_date: string;
  topic: string;
  trainer?: string | null;
  modality?: 'presencial' | 'virtual' | 'mixta';
  duration_hours?: number;
  participant_count?: number;
  evidence_path?: string | null;
  evidence_file_name?: string | null;
  notes?: string | null;
}

export interface CreateCommitteeInspectionInput {
  inspection_date: string;
  scope: string;
  inspector_name?: string | null;
  findings: string;
  risks_identified?: string | null;
  recommendations?: string | null;
  follow_up_date?: string | null;
  status?: 'open' | 'closed';
  evidence_path?: string | null;
  evidence_file_name?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Cumplimiento anual, PESV y convivencia laboral                             */
/* -------------------------------------------------------------------------- */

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

export type PesvExpiryStatus = 'missing' | 'expired' | 'warning' | 'valid';

export interface PesvPlan {
  id: string;
  year: number;
  title: string;
  status: 'draft' | 'approved' | 'in_progress' | 'closed';
  scope: string | null;
  policy: string | null;
  objectives: string | null;
  methodology: string | null;
  responsible_user_id: string | null;
  responsible_employee_id: string | null;
  responsible_name: string | null;
  leader_name: string | null;
  budget_cop: number;
  start_date: string | null;
  end_date: string | null;
  approved_at: string | null;
  approval_act_number: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PesvPlanActivity {
  id: string;
  plan_id: string;
  component: 'diagnostico' | 'planeacion' | 'implementacion' | 'seguimiento' | 'evaluacion' | 'general';
  title: string;
  description: string | null;
  responsible_user_id: string | null;
  responsible_employee_id: string | null;
  responsible_name: string | null;
  due_date: string | null;
  budget_cop: number;
  status: 'pending' | 'in_progress' | 'done' | 'cancelled';
  progress: number;
  evidence_path: string | null;
  evidence_name: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PesvPlanResponse {
  year: number;
  plan: PesvPlan | null;
  activities: PesvPlanActivity[];
  progress: {
    total: number;
    done: number;
    in_progress: number;
    pending: number;
    pct: number;
  };
}

export interface PesvDriver {
  id: string;
  employee_id: string | null;
  full_name: string;
  document_type: string;
  document_number: string | null;
  phone: string | null;
  email: string | null;
  driver_type: 'interno' | 'externo' | 'contratista';
  status: 'active' | 'inactive' | 'suspended';
  license_number: string | null;
  license_categories: string[];
  license_issue_date: string | null;
  license_expiry_date: string | null;
  license_issuer: string | null;
  license_restrictions: string | null;
  license_file_path: string | null;
  license_file_name: string | null;
  medical_exam_date: string | null;
  medical_exam_expiry_date: string | null;
  medical_concept: string | null;
  medical_restrictions: string | null;
  arl_affiliation: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  notes: string | null;
  assigned_vehicles?: string | null;
  license_status: PesvExpiryStatus;
  license_days_remaining: number | null;
  medical_status: PesvExpiryStatus;
  medical_days_remaining: number | null;
  created_at: string;
  updated_at: string;
}

export interface PesvVehicle {
  id: string;
  site_id: string | null;
  site_name?: string | null;
  plate: string;
  internal_code: string | null;
  vehicle_type: string;
  brand: string | null;
  model: string | null;
  model_year: number | null;
  color: string | null;
  vin: string | null;
  engine_number: string | null;
  ownership: 'propio' | 'leasing' | 'arrendado' | 'tercero';
  status: 'active' | 'maintenance' | 'out_of_service' | 'retired';
  odometer_km: number;
  capacity: string | null;
  default_driver_id: string | null;
  default_driver_name?: string | null;
  gps_provider: string | null;
  notes: string | null;
  documents_expired?: number;
  documents_warning?: number;
  next_maintenance_date?: string | null;
  next_maintenance_km?: number | null;
  maintenance_status?: PesvExpiryStatus;
  maintenance_days_remaining?: number | null;
  created_at: string;
  updated_at: string;
}

export interface PesvVehicleDocument {
  id: string;
  vehicle_id: string;
  vehicle_plate?: string;
  vehicle_type?: string;
  brand?: string | null;
  model?: string | null;
  document_type:
    | 'soat'
    | 'tecnomecanica'
    | 'seguro_todo_riesgo'
    | 'seguro_responsabilidad_civil'
    | 'tarjeta_circulacion'
    | 'permiso_transporte'
    | 'otro';
  policy_number: string | null;
  issuer_name: string | null;
  coverage: string | null;
  start_date: string | null;
  expiry_date: string;
  file_path: string | null;
  file_name: string | null;
  notes: string | null;
  status: PesvExpiryStatus;
  days_remaining: number | null;
  created_at: string;
  updated_at: string;
}

export interface PesvMaintenance {
  id: string;
  vehicle_id: string;
  vehicle_plate?: string;
  vehicle_type?: string;
  brand?: string | null;
  model?: string | null;
  vehicle_odometer?: number | null;
  maintenance_type: 'preventivo' | 'correctivo' | 'inspeccion';
  performed_date: string;
  odometer_km: number | null;
  next_date: string | null;
  next_odometer_km: number | null;
  workshop: string | null;
  cost_cop: number;
  findings: string | null;
  actions: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  next_status: PesvExpiryStatus;
  next_days_remaining: number | null;
  created_at: string;
  updated_at: string;
}

export interface PesvInspection {
  id: string;
  vehicle_id: string;
  vehicle_plate?: string;
  vehicle_type?: string;
  driver_id: string | null;
  driver_name?: string | null;
  inspection_date: string;
  inspection_type: 'preoperacional' | 'periodica' | 'extraordinaria';
  result: 'approved' | 'with_findings' | 'rejected';
  odometer_km: number | null;
  checklist: Record<string, unknown>;
  findings: string | null;
  actions: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  inspected_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PesvRouteAssignment {
  id: string;
  route_id: string;
  driver_id: string;
  driver_name?: string;
  vehicle_id: string;
  vehicle_plate?: string;
  schedule: string | null;
  valid_from: string | null;
  valid_until: string | null;
  status: 'active' | 'inactive';
  notes: string | null;
  created_at: string;
}

export interface PesvRoute {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  route_type: 'urbana' | 'regional' | 'nacional' | 'rural';
  distance_km: number | null;
  estimated_duration_min: number | null;
  risk_level: 'bajo' | 'medio' | 'alto' | 'critico';
  road_conditions: string | null;
  security_conditions: string | null;
  speed_limits: string | null;
  rest_points: string | null;
  controls: string | null;
  emergency_contacts: string | null;
  approval_status: 'draft' | 'approved' | 'suspended';
  approved_at: string | null;
  approved_by: string | null;
  review_date: string | null;
  notes: string | null;
  assignments: PesvRouteAssignment[];
  created_at: string;
  updated_at: string;
}

export interface PesvTrip {
  id: string;
  route_id: string | null;
  route_code?: string | null;
  route_name?: string | null;
  vehicle_id: string;
  vehicle_plate?: string;
  driver_id: string;
  driver_name?: string;
  trip_date: string;
  departure_time: string | null;
  arrival_time: string | null;
  origin: string | null;
  destination: string | null;
  passengers: number;
  cargo: string | null;
  initial_odometer: number | null;
  final_odometer: number | null;
  checklist: Record<string, unknown>;
  status: 'planned' | 'in_progress' | 'completed' | 'cancelled';
  incidents: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PesvTraining {
  id: string;
  title: string;
  topic: string | null;
  training_date: string;
  hours: number;
  provider: string | null;
  modality: 'presencial' | 'virtual' | 'mixta';
  expiry_date: string | null;
  driver_ids: string[];
  driver_names?: string | null;
  certificate_path: string | null;
  certificate_name: string | null;
  notes: string | null;
  expiry_status: PesvExpiryStatus;
  expiry_days_remaining: number | null;
  created_at: string;
  updated_at: string;
}

export interface PesvIncident {
  id: string;
  vehicle_id: string | null;
  vehicle_plate?: string | null;
  driver_id: string | null;
  driver_name?: string | null;
  route_id: string | null;
  route_code?: string | null;
  route_name?: string | null;
  incident_date: string;
  incident_time: string | null;
  location: string | null;
  incident_type: 'colision' | 'atropello' | 'volcamiento' | 'varada' | 'otro';
  severity: 'leve' | 'grave' | 'mortal';
  description: string | null;
  injuries_count: number;
  fatalities: number;
  insurance_report_number: string | null;
  atel_record_id: string | null;
  status: 'open' | 'closed';
  actions: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface PesvAlert {
  severity: 'overdue' | 'warning' | 'info';
  category: string;
  title: string;
  detail: string;
  due_date: string | null;
  tab: string;
}

export interface PesvOverviewResponse {
  year: number;
  plan: PesvPlan | null;
  plan_progress: {
    total: number;
    done: number;
    in_progress: number;
    pending: number;
    pct: number;
  };
  activities: PesvPlanActivity[];
  counts: {
    drivers: {
      total: number;
      active: number;
      license_expired: number;
      license_warning: number;
      license_missing: number;
      medical_expired: number;
      medical_warning: number;
    };
    vehicles: { total: number; active: number; maintenance: number; out_of_service: number };
    documents: { total: number; valid: number; warning: number; expired: number };
    maintenance: { total: number; overdue: number; warning: number; odometer_due: number };
    inspections: { total: number; this_month: number; with_findings: number };
    routes: { total: number; approved: number; draft: number; suspended: number };
    trips: { total: number; planned: number; completed: number };
    trainings: { total: number; valid: number; warning: number; expired: number };
    incidents: { total: number; open: number; severe: number };
  };
  alerts: PesvAlert[];
  upcoming_documents: PesvVehicleDocument[];
  upcoming_maintenance: PesvMaintenance[];
}

// Invalidar una fuente operativa también refresca sus cifras en el ciclo y en las fichas.
const ecosystemSources = [
  'SstEcosystem', 'SstSelfAssessment', 'StandardWorkspace',
  'SstManagement', 'RiskMatrix', 'EppDeliveries',
] as const;

export const tenantApi = createApi({
  reducerPath: 'tenantApi',
  baseQuery: fetchBaseQuery({
    baseUrl: apiUrl,
    prepareHeaders: async (headers) => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        headers.set('authorization', `Bearer ${data.session.access_token}`);
      }
      return headers;
    },
  }),
  tagTypes: [
    'TenantSettings',
    'TenantSites',
    'TenantRoles',
    'TenantPermissions',
    'JobProfiles',
    'Employees',
    'EmployeeProfile',
    'Onboarding',
    'EmployeeRequests',
    'EmployeeRequestInbox',
    'Notifications',
    'TenantUsers',
    'Requisitions',
    'Vacancies',
    'Applications',
    'Interviews',
    'SelectionStages',
    'DiscAssessment',
    'Areas',
    'Positions',
    'PlantNeeds',
    'Compliance',
    'Induction',
    'SstCourses',
    'SstCampaign',
    'SstCommunication',
    'Shifts',
    'ContractTypes',
    'LegalContracts',
    'Affiliations',
    'EmoExams',
    'EmoRecommendations',
    'Relocations',
    'HygieneAreas',
    'HygieneEvidence',
    'HygieneMeasurements',
    'HygieneDosimetry',
    'HygieneAlerts',
    'HygieneDashboard',
    'HygieneConfig',
    'SstSelfAssessment',
    'SstEcosystem',
    'SstLegalEngine',
    'SstStandards',
    'SstManagement',
    'SstEquipment',
    'StandardWorkspace',
    'SstAudits',
    'SstMatrices',
    'SstPolicies',
    'SstCases',
    'SstAccountability',
    'EconomicActivity',
    'Sociodemographic',
    'Stability',
    'Committees',
    'RiskMatrix',
    'Sgsst',
    'Profesiograms',
    'EppOverview',
    'EppDeliveries',
    'EppReturns',
    'EmergencyPlan',
    'Payroll',
    'ComplianceAnnual',
    'ComplianceConvivencia',
    'Pesv',
  ],
  endpoints: (builder) => ({
    getPublicTenantPage: builder.query<PublicTenantPage, string>({
      query: (slug) => `/v1/public/tenants/${slug}`,
      providesTags: [],
    }),
    getTenantSettings: builder.query<TenantSettingsResponse, void>({
      query: () => '/v1/tenant/settings',
      providesTags: ['TenantSettings'],
    }),
    updateTenantSettings: builder.mutation<
      TenantSettingsResponse,
      UpdateTenantSettingsInput
    >({
      query: (body) => ({
        url: '/v1/tenant/settings',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['TenantSettings'],
    }),
    getTenantSites: builder.query<TenantSitesResponse, void>({
      query: () => '/v1/tenant/sites',
      providesTags: ['TenantSites'],
    }),
    createTenantSite: builder.mutation<TenantSite, CreateTenantSiteInput>({
      query: (body) => ({
        url: '/v1/tenant/sites',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['TenantSites'],
    }),
    updateTenantSite: builder.mutation<
      TenantSite,
      { id: string; body: UpdateTenantSiteInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sites/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['TenantSites'],
    }),
    getAreas: builder.query<{ items: Area[] }, void>({
      query: () => '/v1/tenant/th/areas',
      providesTags: ['Areas'],
    }),
    getOrganizationOverview: builder.query<OrganizationOverviewResponse, void>({
      query: () => '/v1/tenant/th/organization/overview',
      providesTags: ['Areas', 'Positions', 'Employees', 'RiskMatrix', 'EmoExams'],
    }),
    createArea: builder.mutation<{ id: string }, Partial<Area> & { name: string }>({
      query: (body) => ({ url: '/v1/tenant/th/areas', method: 'POST', body }),
      invalidatesTags: ['Areas'],
    }),
    getPositions: builder.query<{ items: Position[] }, void>({
      query: () => '/v1/tenant/th/positions',
      providesTags: ['Positions'],
    }),
    getPosition360: builder.query<Position360Response, string>({
      query: (id) => `/v1/tenant/th/positions/${id}/360`,
      providesTags: ['Positions', 'Employees', 'RiskMatrix', 'EppOverview'],
    }),
    createPosition: builder.mutation<{ id: string }, Partial<Position> & { name: string }>({
      query: (body) => ({ url: '/v1/tenant/th/positions', method: 'POST', body }),
      invalidatesTags: ['Positions'],
    }),
    getPlantNeeds: builder.query<{ items: PlantNeed[] }, void>({
      query: () => '/v1/tenant/th/plant-needs',
      providesTags: ['PlantNeeds'],
    }),
    upsertPlantNeed: builder.mutation<{ id: string }, { area_id: string; position_id: string; required_count: number; notes?: string | null }>({
      query: (body) => ({ url: '/v1/tenant/th/plant-needs', method: 'POST', body }),
      invalidatesTags: ['PlantNeeds'],
    }),
    deletePlantNeed: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/th/plant-needs/${id}`, method: 'DELETE' }),
      invalidatesTags: ['PlantNeeds'],
    }),
    getEmoPeople: builder.query<
      { items: EmoPerson[]; total: number },
      { search: string; limit?: number }
    >({
      query: ({ search, limit }) => ({
        url: '/v1/tenant/sst/occupational-exams/people',
        params: { search, limit },
      }),
    }),
    getEmoExams: builder.query<
      { items: EmoExam[]; access?: string },
      {
        employee_id?: string;
        status?: string;
        employee_search?: string;
        exam_type?: string;
        concept?: string;
        pending?: string;
        with_restrictions?: string;
        with_recommendations?: string;
        track_access?: string;
      } | void
    >({
      query: (args) => ({ url: '/v1/tenant/sst/occupational-exams', params: args ?? {} }),
      providesTags: ['EmoExams'],
    }),
    createEmoExam: builder.mutation<{ id: string }, Record<string, unknown>>({
      query: (body) => ({
        url: '/v1/tenant/sst/occupational-exams',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmoExams', 'Compliance'],
    }),
    updateEmoExam: builder.mutation<{ id: string }, { id: string } & Record<string, unknown>>({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/occupational-exams/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmoExams', 'Compliance'],
    }),
    notifyUpcomingEmoExams: builder.mutation<
      { total: number; notified: number },
      { days?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/occupational-exams/notify-upcoming',
        method: 'POST',
        params: args ?? {},
      }),
      invalidatesTags: ['Notifications'],
    }),
    getEmoRecommendations: builder.query<
      { items: EmoRecommendation[]; access?: string },
      {
        employee_id?: string;
        exam_id?: string;
        kind?: string;
        status?: string;
        track_access?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/occupational-recommendations',
        params: args ?? {},
      }),
      providesTags: ['EmoRecommendations'],
    }),
    getWorkerOccupationalHealth: builder.query<
      WorkerOccupationalHealth,
      {
        employeeId: string;
        year?: number;
        view?: 'summary' | 'year' | 'history' | 'current' | 'upcoming';
        page?: number;
        pageSize?: number;
      }
    >({
      query: ({ employeeId, year, view, page, pageSize }) => ({
        url: `/v1/tenant/sst/workers/${employeeId}/occupational-health`,
        params: {
          ...(year ? { year } : {}),
          ...(view ? { view } : {}),
          ...(page ? { page } : {}),
          ...(pageSize ? { pageSize } : {}),
        },
      }),
      providesTags: ['EmoExams', 'EmoRecommendations', 'SstManagement', 'RiskMatrix'],
    }),
    getMedicalAccessLog: builder.query<
      { items: MedicalAccessLogEntry[] },
      { limit?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/medical-access-log',
        params: args ?? {},
      }),
      providesTags: ['EmoExams'],
    }),
    createEmoRecommendation: builder.mutation<{ id: string }, Record<string, unknown>>({
      query: (body) => ({
        url: '/v1/tenant/sst/occupational-recommendations',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmoRecommendations', 'Compliance'],
    }),
    updateEmoRecommendation: builder.mutation<
      { id: string },
      { id: string } & Record<string, unknown>
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/occupational-recommendations/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmoRecommendations', 'Compliance'],
    }),
    getRelocations: builder.query<
      { items: JobRelocation[] },
      { status?: string; employee_id?: string; search?: string } | void
    >({
      query: (args) => ({ url: '/v1/tenant/relocations', params: args ?? {} }),
      providesTags: ['Relocations'],
    }),
    getRelocationContext: builder.query<
      RelocationContext,
      {
        employee_id: string;
        destination_site_id?: string;
        destination_area_id?: string;
        destination_position_id?: string;
      }
    >({
      query: (args) => ({
        url: '/v1/tenant/relocations/context',
        params: args,
      }),
      providesTags: ['Relocations'],
    }),
    createRelocation: builder.mutation<
      { id: string },
      {
        employee_id: string;
        destination_site_id: string;
        destination_area_id: string;
        destination_position_id: string;
        reason: string;
        effective_date?: string | null;
        compatibility_confirmed?: boolean;
        compatibility_notes?: string | null;
        document_path?: string | null;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/relocations',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Relocations'],
    }),
    applyRelocation: builder.mutation<{ id: string; status: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/relocations/${id}/apply`,
        method: 'POST',
      }),
      invalidatesTags: ['Relocations', 'Employees'],
    }),
    cancelRelocation: builder.mutation<{ id: string; status: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/relocations/${id}/cancel`,
        method: 'POST',
      }),
      invalidatesTags: ['Relocations'],
    }),
    getHygieneLimits: builder.query<HygieneLimitsResponse, void>({
      query: () => '/v1/tenant/sst/hygiene/limits',
      providesTags: [],
    }),
    getHygieneConfig: builder.query<HygieneConfigResponse, void>({
      query: () => '/v1/tenant/sst/hygiene/config',
      providesTags: ['HygieneConfig'],
    }),
    updateHygieneConfig: builder.mutation<
      HygieneConfigResponse,
      { enabled: string[] }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/hygiene/config',
        method: 'PUT',
        body,
      }),
      invalidatesTags: [
        'HygieneConfig',
        'HygieneDashboard',
        'HygieneMeasurements',
      ],
    }),
    getHygieneAreas: builder.query<
      { items: HygieneArea[] },
      { site_id?: string; search?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/hygiene/areas',
        params: args ?? {},
      }),
      providesTags: ['HygieneAreas'],
    }),
    updateHygieneCharacterization: builder.mutation<
      { id: string },
      { areaId: string; body: Record<string, unknown> }
    >({
      query: ({ areaId, body }) => ({
        url: `/v1/tenant/sst/hygiene/areas/${areaId}/characterization`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['HygieneAreas', 'HygieneDashboard', 'SstCampaign'],
    }),
    getHygieneEvidence: builder.query<
      { items: AreaEvidenceItem[] },
      string
    >({
      query: (areaId) => `/v1/tenant/sst/hygiene/areas/${areaId}/evidence`,
      providesTags: ['HygieneEvidence'],
    }),
    createHygieneEvidence: builder.mutation<
      { id: string },
      { areaId: string; body: Record<string, unknown> }
    >({
      query: ({ areaId, body }) => ({
        url: `/v1/tenant/sst/hygiene/areas/${areaId}/evidence`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HygieneEvidence', 'HygieneAreas'],
    }),
    getHygieneMeasurements: builder.query<
      { items: HygieneMeasurement[] },
      { area_id?: string; factor?: string; year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/hygiene/measurements',
        params: args ?? {},
      }),
      providesTags: ['HygieneMeasurements'],
    }),
    createHygieneMeasurement: builder.mutation<
      { id: string; result: string; severity: string | null; reasons: string[] },
      Record<string, unknown>
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/hygiene/measurements',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'HygieneMeasurements',
        'HygieneAreas',
        'HygieneAlerts',
        'HygieneDashboard',
      ],
    }),
    getHygieneDosimetry: builder.query<
      { items: DosimetryRecord[] },
      {
        area_id?: string;
        year?: number;
        employee_id?: string;
        search?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/hygiene/dosimetry',
        params: args ?? {},
      }),
      providesTags: ['HygieneDosimetry'],
    }),
    createHygieneDosimetry: builder.mutation<
      {
        id: string;
        result: string;
        severity: string | null;
        reasons: string[];
        annual_accumulated_msv: number;
      },
      Record<string, unknown>
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/hygiene/dosimetry',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'HygieneDosimetry',
        'HygieneAlerts',
        'HygieneDashboard',
      ],
    }),
    getHygieneAlerts: builder.query<
      { items: HygieneAlert[] },
      { status?: string; severity?: string; area_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/hygiene/alerts',
        params: args ?? {},
      }),
      providesTags: ['HygieneAlerts'],
    }),
    acknowledgeHygieneAlert: builder.mutation<
      { id: string; status: string },
      { id: string; corrective_action: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/hygiene/alerts/${id}/acknowledge`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HygieneAlerts', 'HygieneDashboard'],
    }),
    closeHygieneAlert: builder.mutation<
      { id: string; status: string },
      { id: string; resolution_notes: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/hygiene/alerts/${id}/close`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HygieneAlerts', 'HygieneDashboard'],
    }),
    getHygieneDashboard: builder.query<
      HygieneDashboard,
      { year?: number; area_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/hygiene/dashboard',
        params: args ?? {},
      }),
      providesTags: ['HygieneDashboard'],
    }),
    getSstSelfAssessment: builder.query<
      SstSelfAssessmentResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/self-assessment',
        params: args ?? {},
      }),
      providesTags: ['SstSelfAssessment'],
    }),
    updateSstSelfAssessmentItem: builder.mutation<
      SstSelfAssessmentResponse,
      { id: string; body: UpdateSstSelfAssessmentItemInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/self-assessment/items/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstSelfAssessment'],
    }),
    updateSstSelfAssessmentPopulation: builder.mutation<
      SstSelfAssessmentResponse,
      { year: number; body: SstWorkerPopulationInput }
    >({
      query: ({ year, body }) => ({
        url: '/v1/tenant/sst/self-assessment/population',
        method: 'PUT',
        params: { year },
        body,
      }),
      invalidatesTags: ['SstSelfAssessment'],
    }),
    recalculateSstSelfAssessment: builder.mutation<
      SstSelfAssessmentResponse,
      { year: number }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/self-assessment/recalculate',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstSelfAssessment'],
    }),
    finalizeSstSelfAssessment: builder.mutation<
      SstSelfAssessmentResponse,
      { year: number }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/self-assessment/finalize',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstSelfAssessment'],
    }),
    getSstEcosystemOverview: builder.query<
      SstEcosystemOverview,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/ecosystem/overview',
        params: args ?? {},
      }),
      providesTags: ecosystemSources,
    }),
    listSstEcosystemStandards: builder.query<
      SstEcosystemStandardsResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/ecosystem/standards',
        params: args ?? {},
      }),
      providesTags: ecosystemSources,
    }),
    getSstEcosystemCoverage: builder.query<
      SstEcosystemCoverageResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/ecosystem/coverage',
        params: args ?? {},
      }),
      providesTags: ecosystemSources,
    }),
    getSstEcosystemCoverageRules: builder.query<
      SstCoverageRulesResponse,
      void
    >({
      query: () => '/v1/tenant/sst/ecosystem/coverage-rules',
      providesTags: ['SstEcosystem'],
    }),
    saveSstEcosystemCoverageRule: builder.mutation<
      SstCoverageRule,
      {
        code: string;
        body: Partial<
          Pick<
            SstCoverageRule,
            | 'require_self_assessment'
            | 'require_verification'
            | 'require_plan_activity'
            | 'require_training_activity'
            | 'require_indicator'
            | 'notes'
          >
        >;
      }
    >({
      query: ({ code, body }) => ({
        url: `/v1/tenant/sst/ecosystem/coverage-rules/${code}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['SstEcosystem'],
    }),
    deleteSstEcosystemCoverageRule: builder.mutation<
      { ok: boolean },
      { code: string }
    >({
      query: ({ code }) => ({
        url: `/v1/tenant/sst/ecosystem/coverage-rules/${code}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstEcosystem'],
    }),
    getSstLegalEngine: builder.query<
      SstLegalEngineResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/legal-engine',
        params: args ?? {},
      }),
      providesTags: ['SstLegalEngine', 'SstEcosystem'],
    }),
    saveSstLegalOverride: builder.mutation<
      { target_type: string; target_key: string; applies: boolean },
      SstLegalEngineOverrideInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/legal-engine/overrides',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['SstLegalEngine', 'SstEcosystem'],
    }),
    deleteSstLegalOverride: builder.mutation<
      { ok: boolean },
      { target_type: 'norm' | 'requirement'; target_key: string }
    >({
      query: ({ target_type, target_key }) => ({
        url: `/v1/tenant/sst/legal-engine/overrides/${target_type}/${encodeURIComponent(target_key)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstLegalEngine', 'SstEcosystem'],
    }),
    getSstEcosystemStandard: builder.query<
      SstEcosystemStandardDetail,
      { code: string; year?: number }
    >({
      query: ({ code, year }) => ({
        url: `/v1/tenant/sst/ecosystem/standards/${code}`,
        params: year ? { year } : undefined,
      }),
      providesTags: ecosystemSources,
    }),
    saveSstEcosystemDesign: builder.mutation<
      SstEcosystemOverview,
      { year: number; body: SstEcosystemDesignInput }
    >({
      query: ({ year, body }) => ({
        url: `/v1/tenant/sst/ecosystem/cycles/${year}/design`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['SstEcosystem'],
    }),
    publishSstEcosystemCycle: builder.mutation<
      SstEcosystemOverview,
      { year: number }
    >({
      query: ({ year }) => ({
        url: `/v1/tenant/sst/ecosystem/cycles/${year}/publish`,
        method: 'POST',
      }),
      invalidatesTags: ['SstEcosystem'],
    }),
    closeSstEcosystemCycle: builder.mutation<
      {
        closedYear: number;
        nextYear: number;
        closure: Record<string, unknown>;
      },
      { year: number }
    >({
      query: ({ year }) => ({
        url: `/v1/tenant/sst/ecosystem/cycles/${year}/close`,
        method: 'POST',
      }),
      invalidatesTags: ['SstEcosystem', 'SstSelfAssessment'],
    }),
    getSstStandardEvidence: builder.query<
      { items: SstStandardEvidence[] },
      { standard_code?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/standard-evidence',
        params: args ?? {},
      }),
      providesTags: ['SstStandards'],
    }),
    createSstStandardEvidence: builder.mutation<
      { id: string },
      {
        standard_code: string;
        title: string;
        entity_name?: string | null;
        file_path: string;
        file_name?: string | null;
        signed_date?: string | null;
        expires_at?: string | null;
        notes?: string | null;
        related_standard_codes?: string[];
        source_type?: string | null;
        source_id?: string | null;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/standard-evidence',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
    }),
    deleteSstStandardEvidence: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/standard-evidence/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
    }),
    getSstStandardWorkspace: builder.query<
      SstStandardWorkspaceResponse,
      { code: string; year?: number }
    >({
      query: ({ code, year }) => ({
        url: `/v1/tenant/sst/standards/${code}/workspace`,
        params: year ? { year } : undefined,
      }),
      providesTags: ['StandardWorkspace'],
    }),
    saveSstStandardRecord: builder.mutation<
      SstStandardWorkspaceResponse,
      {
        code: string;
        year?: number;
        body: {
          payload: Record<string, unknown>;
          status?: 'draft' | 'in_progress' | 'complete' | 'verified';
          resource_approval?: SstResourceApprovalInput;
          summary?: string | null;
          responsible_user_id?: string | null;
          responsible_employee_id?: string | null;
          due_date?: string | null;
        };
      }
    >({
      query: ({ code, year, body }) => ({
        url: `/v1/tenant/sst/standards/${code}/record`,
        method: 'PUT',
        params: year ? { year } : undefined,
        body,
      }),
      invalidatesTags: [
        'StandardWorkspace',
        'SstSelfAssessment',
        'SstStandards',
        'SstPolicies',
      ],
    }),
    overrideSstStandardStatus: builder.mutation<
      SstStandardWorkspaceResponse,
      {
        code: string;
        year?: number;
        body: {
          status: SstStandardWorkspaceStatus | null;
          reason: string;
        };
      }
    >({
      query: ({ code, year, body }) => ({
        url: `/v1/tenant/sst/standards/${code}/override`,
        method: 'POST',
        params: year ? { year } : undefined,
        body: { ...body, year },
      }),
      invalidatesTags: [
        'StandardWorkspace',
        'SstSelfAssessment',
        'SstStandards',
      ],
    }),
    getSstAuditOverview: builder.query<
      SstAuditOverviewResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/audits/overview',
        params: args ?? {},
      }),
      providesTags: ['SstAudits'],
    }),
    getSstAudits: builder.query<
      { items: SstAuditReview[] },
      { year?: number; standard_code?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/audits',
        params: args ?? {},
      }),
      providesTags: ['SstAudits'],
    }),
    createSstAudit: builder.mutation<
      SstAuditReview,
      {
        standard_code: string;
        year?: number;
        audit_date?: string;
        result: SstAuditResult;
        severity?: SstAuditSeverity | null;
        findings: string;
        recommendation: string;
        due_date?: string | null;
        auditor_entity?: string;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/audits',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstAudits', 'StandardWorkspace'],
    }),
    updateSstAudit: builder.mutation<
      SstAuditReview,
      {
        id: string;
        body: Partial<{
          audit_date: string;
          result: SstAuditResult;
          severity: SstAuditSeverity | null;
          findings: string;
          recommendation: string;
          due_date: string | null;
          status: SstAuditStatus;
          auditor_entity: string;
        }>;
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/audits/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstAudits', 'StandardWorkspace'],
    }),
    getSstMinistryPackage: builder.query<
      SstStandardWorkspaceResponse & {
        generated_at: string;
        tenant_id: string;
      },
      { code: string; year?: number }
    >({
      query: ({ code, year }) => ({
        url: `/v1/tenant/sst/standards/${code}/ministry-package`,
        params: year ? { year } : undefined,
      }),
      providesTags: ['StandardWorkspace'],
    }),
    getSstResponsibilities: builder.query<
      { items: SstResponsibility[] },
      { standard_code?: string; audience?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/responsibilities',
        params: args ?? {},
      }),
      providesTags: ['SstStandards'],
    }),
    getMySstResponsibilities: builder.query<
      { items: SstResponsibility[] },
      void
    >({
      query: () => '/v1/tenant/sst/responsibilities/mine',
      providesTags: ['SstStandards'],
    }),
    createSstResponsibility: builder.mutation<
      { id: string },
      {
        standard_code?: string | null;
        audience: SstResponsibilityAudience;
        user_id?: string | null;
        employee_id?: string | null;
        position_id?: string | null;
        responsibility: string;
        evidence_path?: string | null;
        signed_date?: string | null;
        status?: 'active' | 'inactive';
        designation?: SstDesignationInput;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/responsibilities',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
    }),
    replaceSstCommitteeResponsibilities: builder.mutation<
      { deleted: number; inserted: number },
      {
        delete_ids: string[];
        responsibilities: Array<{
          standard_code?: string | null;
          audience: 'manager' | 'copasst' | 'convivencia';
          user_id?: string | null;
          employee_id?: string | null;
          position_id?: string | null;
          responsibility: string;
          signed_date?: string | null;
        }>;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/responsibilities/replace-committees',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
    }),
    updateSstResponsibility: builder.mutation<
      { id: string },
      {
        id: string;
        body: Partial<{
          standard_code: string | null;
          audience: SstResponsibilityAudience;
          user_id: string | null;
          employee_id: string | null;
          position_id: string | null;
          responsibility: string;
          evidence_path: string | null;
          signed_date: string | null;
          status: 'active' | 'inactive';
          designation: SstDesignationInput;
          retirement: SstRetirementInput;
        }>;
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/responsibilities/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
    }),
    deleteSstResponsibility: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/responsibilities/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment'],
    }),
    getSstMatrices: builder.query<
      { items: SstMatrixSummary[] },
      void
    >({
      query: () => '/v1/tenant/sst/matrices',
      providesTags: ['SstMatrices'],
    }),
    getSstMatrixSources: builder.query<
      SstMatrixSourcesResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/matrices/sources',
        params: args ?? {},
      }),
      providesTags: ['SstMatrices'],
    }),
    previewSstMatrix: builder.mutation<
      SstMatrixPreviewResponse,
      {
        source_key: SstMatrixSource['key'];
        fields: string[];
        search?: string;
        limit?: number;
        year?: number;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/matrices/preview',
        method: 'POST',
        body,
      }),
    }),
    getSstMatrix: builder.query<SstMatrixDetail, string>({
      query: (id) => `/v1/tenant/sst/matrices/${id}`,
      providesTags: ['SstMatrices'],
    }),
    createSstMatrix: builder.mutation<SstMatrixDetail, SstMatrixInput>({
      query: (body) => ({
        url: '/v1/tenant/sst/matrices',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstMatrices'],
    }),
    updateSstMatrix: builder.mutation<
      SstMatrixDetail,
      { id: string; body: Partial<SstMatrixInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/matrices/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstMatrices'],
    }),
    deleteSstMatrix: builder.mutation<{ id: string; deleted: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/matrices/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstMatrices'],
    }),
    getSstPolicyState: builder.query<SstPolicyState, void>({
      query: () => '/v1/tenant/sst/policies/current',
      providesTags: ['SstPolicies'],
    }),
    publishSstPolicy: builder.mutation<
      {
        publication: SstPolicyPublication;
        version: string;
        published_at: string;
      },
      {
        payload: Record<string, unknown>;
        summary?: string | null;
        status?: 'draft' | 'in_progress' | 'complete' | 'verified';
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/policies/publish',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstPolicies', 'StandardWorkspace'],
    }),
    acknowledgeSstPolicy: builder.mutation<
      { acknowledged_at: string; policy_version: string },
      void
    >({
      query: () => ({
        url: '/v1/tenant/sst/policies/acknowledge',
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['SstPolicies'],
    }),
    getSstPolicyAcknowledgements: builder.query<
      { policy: SstPolicyContent; items: SstPolicyAcknowledgement[] },
      void
    >({
      query: () => '/v1/tenant/sst/policies/acknowledgements',
      providesTags: ['SstPolicies'],
    }),
    getSstAccountability: builder.query<
      SstAccountability,
      { year: number }
    >({
      query: ({ year }) => ({
        url: '/v1/tenant/sst/accountability',
        params: { year },
      }),
      providesTags: ['SstAccountability'],
    }),
    getSstCases: builder.query<
      SstCaseListResponse,
      SstCaseFilters | void
    >({
      query: (filters) => ({
        url: '/v1/tenant/sst/cases',
        params: filters ?? undefined,
      }),
      providesTags: ['SstCases'],
    }),
    getSstCase: builder.query<SstCaseDetail, string>({
      query: (id) => `/v1/tenant/sst/cases/${id}`,
      providesTags: ['SstCases'],
    }),
    createSstCase: builder.mutation<SstCaseDetail, CreateSstCaseInput>({
      query: (body) => ({
        url: '/v1/tenant/sst/cases',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCases', 'SstAccountability', 'Notifications'],
    }),
    updateSstCase: builder.mutation<
      SstCaseDetail,
      { id: string; body: UpdateSstCaseInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/cases/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstCases', 'SstAccountability', 'Notifications'],
    }),
    transferSstCase: builder.mutation<
      SstCaseDetail,
      { id: string; body: TransferSstCaseInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/cases/${id}/transfers`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCases', 'SstAccountability', 'Notifications'],
    }),
    commentSstCase: builder.mutation<
      SstCaseDetail,
      { id: string; body: { body: string } }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/cases/${id}/comments`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCases', 'Notifications'],
    }),
    getSstMonthlyHours: builder.query<
      SstMonthlyWorkHours,
      { month: string }
    >({
      query: ({ month }) => ({
        url: '/v1/tenant/sst/indicators/monthly-hours',
        params: { month },
      }),
      providesTags: ['Shifts'],
    }),
    getSstYearHours: builder.query<SstYearWorkHours, { year: number }>({
      query: ({ year }) => ({
        url: '/v1/tenant/sst/indicators/monthly-hours',
        params: { year },
      }),
      providesTags: ['Shifts'],
    }),
    getSstManagementRecords: builder.query<
      { items: SstManagementRecord[] },
      {
        record_type?: string;
        status?: string;
        standard_code?: string;
        site_id?: string;
        search?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/management-records',
        params: args ?? {},
      }),
      providesTags: ['SstManagement'],
    }),
    createSstManagementRecord: builder.mutation<
      { id: string },
      {
        record_type: SstManagementRecordType;
        standard_codes?: string[];
        title: string;
        description?: string | null;
        site_id?: string | null;
        responsible_user_id?: string | null;
        responsible_employee_id?: string | null;
        start_date?: string | null;
        due_date?: string | null;
        status?: SstManagementRecordStatus;
        progress?: number;
        evidence_path?: string | null;
        evidence_name?: string | null;
        signed_date?: string | null;
        metadata?: Record<string, unknown>;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/management-records',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'SstManagement',
        'SstEcosystem',
        'SstSelfAssessment',
        'SstCampaign',
        'EmployeeRequestInbox',
        'EmployeeRequests',
        'Shifts',
      ],
    }),
    updateSstManagementRecord: builder.mutation<
      { id: string },
      {
        id: string;
        body: Partial<{
          record_type: SstManagementRecordType;
          standard_codes: string[];
          title: string;
          description: string | null;
          site_id: string | null;
          responsible_user_id: string | null;
          responsible_employee_id: string | null;
          start_date: string | null;
          due_date: string | null;
          status: SstManagementRecordStatus;
          progress: number;
          evidence_path: string | null;
          evidence_name: string | null;
          signed_date: string | null;
          metadata: Record<string, unknown>;
        }>;
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/management-records/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [
        'SstManagement',
        'SstEcosystem',
        'SstSelfAssessment',
        'SstCampaign',
        'EmployeeRequestInbox',
        'EmployeeRequests',
        'Shifts',
      ],
    }),
    deleteSstManagementRecord: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/management-records/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [
        'SstManagement',
        'SstEcosystem',
        'SstSelfAssessment',
        'SstCampaign',
        'EmployeeRequestInbox',
        'EmployeeRequests',
        'Shifts',
      ],
    }),
    getSstEquipment: builder.query<
      { items: SstEquipment[] },
      {
        search?: string;
        site_id?: string;
        area_id?: string;
        status?: SstEquipmentStatus;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/equipment',
        params: args ?? {},
      }),
      providesTags: ['SstEquipment'],
    }),
    getSstEquipmentItems: builder.query<
      { items: SstEquipmentItem[] },
      string
    >({
      query: (equipmentId) => ({
        url: `/v1/tenant/sst/equipment/${equipmentId}/items`,
      }),
      providesTags: ['SstEquipment'],
    }),
    createSstEquipmentItem: builder.mutation<
      { id: string },
      { equipmentId: string; body: CreateSstEquipmentItemInput }
    >({
      query: ({ equipmentId, body }) => ({
        url: `/v1/tenant/sst/equipment/${equipmentId}/items`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstEquipment'],
    }),
    updateSstEquipmentItem: builder.mutation<
      { id: string },
      {
        equipmentId: string;
        itemId: string;
        body: Partial<CreateSstEquipmentItemInput>;
      }
    >({
      query: ({ equipmentId, itemId, body }) => ({
        url: `/v1/tenant/sst/equipment/${equipmentId}/items/${itemId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstEquipment'],
    }),
    deleteSstEquipmentItem: builder.mutation<
      { ok: boolean },
      { equipmentId: string; itemId: string }
    >({
      query: ({ equipmentId, itemId }) => ({
        url: `/v1/tenant/sst/equipment/${equipmentId}/items/${itemId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstEquipment'],
    }),
    getSstEquipmentExpirations: builder.query<
      { items: SstEquipmentExpiration[] },
      SstEquipmentExpirationsQuery | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/equipment/expirations',
        params: args ?? {},
      }),
      providesTags: ['SstEquipment'],
    }),
    createSstEquipment: builder.mutation<
      { id: string },
      CreateSstEquipmentInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/equipment',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
    }),
    updateSstEquipment: builder.mutation<
      { id: string },
      { id: string; body: Partial<CreateSstEquipmentInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/equipment/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
    }),
    getSstEquipmentEvents: builder.query<
      { items: SstEquipmentEvent[] },
      {
        equipment_id?: string;
        kind?: SstEquipmentEventKind;
        limit?: number;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/equipment/events',
        params: args ?? {},
      }),
      providesTags: ['SstEquipment'],
    }),
    createSstEquipmentEvent: builder.mutation<
      { id: string },
      { equipmentId: string; body: CreateSstEquipmentEventInput }
    >({
      query: ({ equipmentId, body }) => ({
        url: `/v1/tenant/sst/equipment/${equipmentId}/events`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
    }),
    deleteSstEquipmentEvent: builder.mutation<
      { ok: boolean },
      { equipmentId: string; eventId: string }
    >({
      query: ({ equipmentId, eventId }) => ({
        url: `/v1/tenant/sst/equipment/${equipmentId}/events/${eventId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstEquipment', 'SstSelfAssessment', 'SstCampaign'],
    }),
    getSstEconomicActivities: builder.query<
      {
        items: SstEconomicActivity[];
        total: number;
        page: number;
        page_size: number;
      },
      {
        search?: string;
        risk?: SstRiskLevel;
        section?: string;
        division?: string;
        page?: number;
        page_size?: number;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/economic-activities',
        params: args ?? undefined,
      }),
      providesTags: ['EconomicActivity'],
    }),
    getSstEconomicActivity: builder.query<SstTenantActivityResponse, void>({
      query: () => '/v1/tenant/sst/economic-activity',
      providesTags: ['EconomicActivity'],
    }),
    updateSstEconomicActivity: builder.mutation<
      SstTenantActivityResponse,
      UpdateSstTenantActivityInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/economic-activity',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['EconomicActivity', 'SstSelfAssessment', 'SstStandards'],
    }),
    updateSstSiteEconomicActivity: builder.mutation<
      SstTenantActivityResponse,
      {
        siteId: string;
        body: {
          activity_code?: string | null;
          risk_override?: SstRiskLevel | null;
          risk_override_reason?: string | null;
        };
      }
    >({
      query: ({ siteId, body }) => ({
        url: `/v1/tenant/sst/economic-activity/sites/${siteId}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['EconomicActivity', 'SstSelfAssessment', 'SstStandards'],
    }),
    applySstActivityProfile: builder.mutation<
      ApplySstActivityProfileResponse,
      { site_id?: string | null }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/economic-activity/apply-profile',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EconomicActivity', 'SstSelfAssessment', 'SstStandards'],
    }),
    getSstEconomicActivityPreview: builder.query<
      {
        activity: SstEconomicActivity;
        profile: SstActivityProfile | null;
        profile_pending: boolean;
      },
      string
    >({
      query: (code) => `/v1/tenant/sst/economic-activity/preview/${code}`,
      providesTags: ['EconomicActivity'],
    }),
    getSstCriticalActivities: builder.query<
      {
        catalog: SstCriticalActivityCatalogItem[];
        registered: SstTenantCriticalActivity[];
      },
      void
    >({
      query: () => '/v1/tenant/sst/critical-activities',
      providesTags: ['EconomicActivity'],
    }),
    getSstHighRiskCandidates: builder.query<
      { items: SstHighRiskCandidate[] },
      void
    >({
      query: () => '/v1/tenant/sst/high-risk-candidates',
      providesTags: ['StandardWorkspace'],
    }),
    createSstCriticalActivity: builder.mutation<
      { id: string },
      {
        activity_code: string;
        site_id?: string | null;
        start_date?: string;
        end_date?: string | null;
        notes?: string | null;
        evidence_path?: string | null;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/critical-activities',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EconomicActivity', 'SstSelfAssessment'],
    }),
    deleteSstCriticalActivity: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/critical-activities/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EconomicActivity', 'SstSelfAssessment'],
    }),
    getCommittees: builder.query<CommitteesResponse, { year?: number } | void>({
      query: (args) => ({
        url: '/v1/tenant/committees',
        params: args ?? {},
      }),
      providesTags: ['Committees'],
    }),
    createCommittee: builder.mutation<Committee, CreateCommitteeInput>({
      query: (body) => ({
        url: '/v1/tenant/committees',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees', 'Notifications'],
    }),
    openCommitteeNominations: builder.mutation<Committee, string>({
      query: (id) => ({
        url: `/v1/tenant/committees/${id}/open-nominations`,
        method: 'POST',
      }),
      invalidatesTags: ['Committees', 'Notifications'],
    }),
    createCommitteeCandidate: builder.mutation<
      Committee,
      { id: string; body: CreateCommitteeCandidateInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/committees/${id}/candidates`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees'],
    }),
    updateCommitteeCandidate: builder.mutation<
      Committee,
      { id: string; candidateId: string; status: 'approved' | 'rejected' }
    >({
      query: ({ id, candidateId, status }) => ({
        url: `/v1/tenant/committees/${id}/candidates/${candidateId}`,
        method: 'PATCH',
        body: { status },
      }),
      invalidatesTags: ['Committees'],
    }),
    openCommitteeVoting: builder.mutation<Committee, string>({
      query: (id) => ({
        url: `/v1/tenant/committees/${id}/open-voting`,
        method: 'POST',
      }),
      invalidatesTags: ['Committees', 'Notifications'],
    }),
    castCommitteeVote: builder.mutation<
      { ok: boolean; candidate_id: string },
      { id: string; candidate_id: string }
    >({
      query: ({ id, candidate_id }) => ({
        url: `/v1/tenant/committees/${id}/vote`,
        method: 'POST',
        body: { candidate_id },
      }),
      invalidatesTags: ['Committees'],
    }),
    closeCommitteeVoting: builder.mutation<Committee, string>({
      query: (id) => ({
        url: `/v1/tenant/committees/${id}/close-voting`,
        method: 'POST',
      }),
      invalidatesTags: ['Committees'],
    }),
    conformCommittee: builder.mutation<
      Committee,
      { id: string; body: ConformCommitteeInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/committees/${id}/conform`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees', 'Notifications'],
    }),
    uploadCommitteeAct: builder.mutation<
      Committee,
      { id: string; body: { file_path: string; file_name?: string | null; act_id?: string } }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/committees/${id}/act`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees', 'ComplianceConvivencia'],
    }),
    createCommitteeMeeting: builder.mutation<
      Committee,
      { id: string; body: CreateCommitteeMeetingInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/committees/${id}/meetings`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees', 'ComplianceConvivencia'],
    }),
    updateCommitteeMeeting: builder.mutation<
      Committee,
      { id: string; meetingId: string; body: UpdateCommitteeMeetingInput }
    >({
      query: ({ id, meetingId, body }) => ({
        url: `/v1/tenant/committees/${id}/meetings/${meetingId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Committees', 'ComplianceConvivencia'],
    }),
    createCommitteeTraining: builder.mutation<
      Committee,
      { id: string; body: CreateCommitteeTrainingInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/committees/${id}/trainings`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees'],
    }),
    createCommitteeInspection: builder.mutation<
      Committee,
      { id: string; body: CreateCommitteeInspectionInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/committees/${id}/inspections`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Committees'],
    }),
    updateCommitteeInspection: builder.mutation<
      Committee,
      {
        id: string;
        inspectionId: string;
        body: {
          status?: 'open' | 'closed';
          follow_up_date?: string | null;
          recommendations?: string | null;
        };
      }
    >({
      query: ({ id, inspectionId, body }) => ({
        url: `/v1/tenant/committees/${id}/inspections/${inspectionId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Committees'],
    }),
    notifyCommittee: builder.mutation<
      { ok: boolean },
      { id: string; kind: 'nomination' | 'voting' }
    >({
      query: ({ id, kind }) => ({
        url: `/v1/tenant/committees/${id}/notify`,
        method: 'POST',
        body: { kind },
      }),
      invalidatesTags: ['Notifications'],
    }),
    getAffiliations: builder.query<
      { items: Affiliation[] },
      { employee_id?: string; status?: string } | void
    >({
      query: (args) => ({ url: '/v1/tenant/affiliations', params: args ?? {} }),
      providesTags: ['Affiliations'],
    }),
    getMyAffiliations: builder.query<{ items: MyAffiliation[] }, void>({
      query: () => ({ url: '/v1/tenant/affiliations/me' }),
      providesTags: ['Affiliations'],
    }),
    getCompanyArlContracts: builder.query<
      CompanyArlContractsResponse,
      void
    >({
      query: () => '/v1/tenant/affiliations/company-arl',
      providesTags: ['Affiliations'],
    }),
    assignCompanyArlContract: builder.mutation<
      { id: string },
      AssignCompanyArlContractInput
    >({
      query: (body) => ({
        url: '/v1/tenant/affiliations/company-arl',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Affiliations', 'SstCampaign', 'Compliance'],
    }),
    assignAffiliation: builder.mutation<
      { id: string },
      {
        employee_id: string;
        entity_type?: 'eps' | 'arl' | 'pension' | 'compensation_fund';
        entity_name: string;
        affiliation_number?: string | null;
        start_date?: string;
        document_path?: string | null;
        notes?: string | null;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/affiliations',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Affiliations', 'Compliance', 'SstCampaign'],
    }),
    updateAffiliation: builder.mutation<
      { id: string },
      { id: string } & Record<string, unknown>
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/affiliations/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Affiliations'],
    }),
    terminateAffiliation: builder.mutation<
      { id: string; status: string },
      { id: string; end_date?: string; notes?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/affiliations/${id}/terminate`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Affiliations'],
    }),
    getCompliance: builder.query<
      { items: ComplianceItem[] },
      { employee_id?: string; status?: string } | void
    >({
      query: (args) => ({ url: '/v1/tenant/compliance', params: args ?? {} }),
      providesTags: ['Compliance'],
    }),
    createCompliance: builder.mutation<
      { id: string },
      {
        employee_id: string;
        contract_id?: string | null;
        document_type: string;
        responsible_area?: string;
        is_required?: boolean;
        title: string;
        file_path?: string | null;
        issued_at?: string | null;
        expires_at?: string | null;
        notes?: string | null;
      }
    >({
      query: (body) => ({ url: '/v1/tenant/compliance', method: 'POST', body }),
      invalidatesTags: ['Compliance'],
    }),
    updateCompliance: builder.mutation<
      { id: string },
      { id: string } & Record<string, unknown>
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/compliance/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Compliance'],
    }),
    uploadOwnCompliance: builder.mutation<
      { id: string },
      { id: string; file_path: string; issued_at?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/compliance/${id}/self-upload`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Compliance'],
    }),
    unlockCompliance: builder.mutation<
      { id: string; expires_at: string; unlock_count: number },
      {
        id: string;
        expires_at: string;
        notes?: string | null;
        commitment_file_path?: string | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/compliance/${id}/unlock`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Compliance'],
    }),
    getInductionCourses: builder.query<{ items: InductionCourse[] }, void>({
      query: () => ({ url: '/v1/tenant/induction/courses' }),
      providesTags: ['Induction'],
    }),
    getInductionCertificates: builder.query<
      { items: InductionCertificate[] },
      { kind?: InductionKind; course_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/induction/certificates',
        params: args ?? {},
      }),
      providesTags: ['Induction'],
    }),
    createInductionCourse: builder.mutation<
      { id: string },
      Omit<InductionCourse, 'id' | 'attempts_count' | 'certificates_count'> & {
        material_path?: string | null;
        material_file_name?: string | null;
        questions: InductionQuestion[];
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/induction/courses',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Induction'],
    }),
    updateInductionCourse: builder.mutation<
      { id: string },
      { id: string } & Partial<InductionCourse>
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/induction/courses/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Induction'],
    }),
    deleteInductionCourse: builder.mutation<void, string>({
      query: (id) => ({
        url: `/v1/tenant/induction/courses/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Induction'],
    }),
    getMyInductionCourses: builder.query<
      { items: MyInductionCourse[] },
      void
    >({
      query: () => ({ url: '/v1/tenant/induction/my-courses' }),
      providesTags: ['Induction'],
    }),
    submitInductionAttempt: builder.mutation<
      InductionAttemptResult,
      {
        courseId: string;
        answers: Array<{ question_id: string; selected_index: number }>;
      }
    >({
      query: ({ courseId, answers }) => ({
        url: `/v1/tenant/induction/my-courses/${courseId}/attempts`,
        method: 'POST',
        body: { answers },
      }),
      invalidatesTags: ['Induction', 'Compliance', 'EmployeeProfile'],
    }),
    getMyInductionCertificates: builder.query<
      { items: InductionCertificate[] },
      void
    >({
      query: () => ({ url: '/v1/tenant/induction/my-certificates' }),
      providesTags: ['Induction'],
    }),
    getSstCourseRoster: builder.query<
      SstCourseRosterResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/courses',
        params: args ?? {},
      }),
      providesTags: ['SstCourses'],
    }),
    getMySstCourses: builder.query<
      SstCourseRosterResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/courses/mine',
        params: args ?? {},
      }),
      providesTags: ['SstCourses'],
    }),
    registerSstCourseEvidence: builder.mutation<
      { id: string },
      SstCourseEvidenceInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/courses/evidence',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCourses'],
    }),
    registerMySstCourseEvidence: builder.mutation<
      { id: string },
      Omit<SstCourseEvidenceInput, 'employee_id'>
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/courses/mine/evidence',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCourses'],
    }),
    reviewSstCourseEvidence: builder.mutation<
      { id: string; status: SstCourseStatus },
      { id: string } & SstCourseReviewInput
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/courses/${id}/review`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCourses'],
    }),
    getSstCampaign: builder.query<
      SstCampaignResponse,
      { year?: number; month?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/campaign',
        params: args ?? {},
      }),
      providesTags: ['SstCampaign'],
    }),
    completeSstMission: builder.mutation<
      { id: string; status: string },
      {
        id: string;
        year?: number;
        month?: number;
        notes?: string | null;
        evidence_path?: string | null;
        evidence_name?: string | null;
        checklist?: Array<{
          key: string;
          label: string;
          completed: boolean;
        }>;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/campaign/missions/${id}/complete`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCampaign'],
    }),
    skipSstMission: builder.mutation<
      { id: string; status: string },
      { id: string; reason?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/campaign/missions/${id}/skip`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCampaign'],
    }),
    getSstCommunicationChannels: builder.query<
      { items: SstCommunicationChannel[] },
      void
    >({
      query: () => ({ url: '/v1/tenant/sst/communication/channels' }),
      providesTags: ['SstCommunication'],
    }),
    createSstCommunicationChannel: builder.mutation<
      SstCommunicationChannel,
      {
        kind: SstCommunicationChannelKind;
        label: string;
        value: string;
        description?: string | null;
        sort_order?: number;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/communication/channels',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCommunication'],
    }),
    updateSstCommunicationChannel: builder.mutation<
      SstCommunicationChannel,
      {
        id: string;
        kind?: SstCommunicationChannelKind;
        label?: string;
        value?: string;
        description?: string | null;
        sort_order?: number;
        is_active?: boolean;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/communication/channels/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstCommunication'],
    }),
    deleteSstCommunicationChannel: builder.mutation<
      { ok: boolean },
      string
    >({
      query: (id) => ({
        url: `/v1/tenant/sst/communication/channels/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SstCommunication'],
    }),
    getMySstCommunicationReports: builder.query<
      { items: SstCommunicationReport[] },
      void
    >({
      query: () => ({ url: '/v1/tenant/sst/communication/my-reports' }),
      providesTags: ['SstCommunication'],
    }),
    createSstCommunicationReport: builder.mutation<
      SstCommunicationReport,
      {
        channel_id?: string | null;
        subject: string;
        description: string;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/communication/reports',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstCommunication'],
    }),
    getSstCommunicationReports: builder.query<
      { items: SstCommunicationReport[] },
      { status?: SstCommunicationReportStatus } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/communication/reports',
        params: args ?? {},
      }),
      providesTags: ['SstCommunication'],
    }),
    updateSstCommunicationReport: builder.mutation<
      SstCommunicationReport,
      {
        id: string;
        status?: SstCommunicationReportStatus;
        response?: string | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/communication/reports/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['SstCommunication'],
    }),
    getShifts: builder.query<
      ShiftBoardResponse,
      { date?: string; area_id?: string } | void
    >({
      query: (args) => ({ url: '/v1/tenant/nm/shifts', params: args ?? {} }),
      providesTags: ['Shifts'],
    }),
    getShiftSettings: builder.query<{ settings: ShiftSettings }, void>({
      query: () => '/v1/tenant/nm/shift-settings',
      providesTags: ['Shifts'],
    }),
    updateShiftSettings: builder.mutation<
      { settings: ShiftSettings },
      ShiftSettings
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shift-settings',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    getShiftTemplates: builder.query<{ items: ShiftTemplate[] }, void>({
      query: () => '/v1/tenant/nm/shift-templates',
      providesTags: ['Shifts'],
    }),
    assignShift: builder.mutation<
      { id: string; hours: number },
      {
        employee_id: string;
        site_id?: string | null;
        shift_date: string;
        template_id?: string | null;
        start_time: string;
        end_time: string;
        break_minutes?: number;
        shift_kind?: 'oficina' | 'operativo' | 'especial' | 'administrativo';
        is_holiday?: boolean;
        is_additional?: boolean;
        extra_hours?: number;
        notes?: string | null;
      }
    >({
      query: (body) => ({ url: '/v1/tenant/nm/shifts', method: 'POST', body }),
      invalidatesTags: ['Shifts'],
    }),
    getShiftGroups: builder.query<{ items: ShiftGroup[] }, void>({
      query: () => '/v1/tenant/nm/shift-groups',
      providesTags: ['Shifts'],
    }),
    autoAssignShiftGroups: builder.mutation<
      { assigned: number; groups: number; area_id: string | null },
      { area_id?: string } | void
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shift-groups/auto-assign',
        method: 'POST',
        body: body ?? {},
      }),
      invalidatesTags: ['Shifts'],
    }),
    assignShiftGroup: builder.mutation<
      { ok: boolean },
      {
        employee_id: string;
        group_id: string;
        rotation_start_date?: string;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shift-groups/assign',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    updateShiftGroup: builder.mutation<
      { id: string; code: string; sequence: string; start_offset: number },
      {
        id: string;
        name?: string;
        sequence?: string;
        start_offset?: number;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/nm/shift-groups/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    fillAreaShiftSequences: builder.mutation<
      {
        area_id: string;
        month: string;
        employees: number;
        created: number;
        skipped: number;
        replaced: number;
      },
      { area_id: string; month: string; replace_generated?: boolean }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shifts/fill-area',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    publishShiftBoard: builder.mutation<
      {
        id: string;
        scope: 'employee' | 'area';
        month: string;
        employee_id: string | null;
        area_id: string | null;
        published_at: string;
      },
      { month: string; employee_id?: string; area_id?: string }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shifts/publish',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    getShiftGrid: builder.query<
      ShiftGridResponse,
      { month: string; area_id?: string }
    >({
      query: (args) => ({
        url: '/v1/tenant/nm/shifts/grid',
        params: args,
      }),
      providesTags: ['Shifts'],
    }),
    getEmployeeSettlement: builder.query<
      EmployeeSettlementResponse,
      { employee_id: string; month: string; area_id?: string }
    >({
      query: (args) => ({
        url: '/v1/tenant/nm/shifts/settlement',
        params: args,
      }),
      providesTags: ['Shifts'],
    }),
    acceptPayrollSettlement: builder.mutation<
      {
        id: string;
        accepted_at: string;
        accepted_by_name: string | null;
        totals: Record<string, unknown>;
      },
      { employee_id: string; month: string }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shifts/settlement/accept',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    getMyShiftBoard: builder.query<
      MyShiftBoardResponse,
      { month?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employees/me/shift-board',
        params: args ?? {},
      }),
      providesTags: ['Shifts'],
    }),
    getMyPayroll: builder.query<
      EmployeeSettlementResponse,
      { month?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employees/me/payroll',
        params: args ?? {},
      }),
      providesTags: ['Shifts'],
    }),
    getPayrollSettings: builder.query<
      { settings: PayrollSettings },
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/nm/payroll/settings',
        params: args ?? undefined,
      }),
      providesTags: ['Payroll'],
    }),
    updatePayrollSettings: builder.mutation<
      { settings: PayrollSettings },
      PayrollSettings
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/payroll/settings',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['Payroll'],
    }),
    getPayrollConcepts: builder.query<
      { items: PayrollConcept[] },
      {
        concept_type?: PayrollConceptType;
        include_inactive?: boolean;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/nm/payroll/concepts',
        params: args ?? undefined,
      }),
      providesTags: ['Payroll'],
    }),
    createPayrollConcept: builder.mutation<
      { id: string },
      Omit<PayrollConcept, 'id'>
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/payroll/concepts',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Payroll'],
    }),
    updatePayrollConcept: builder.mutation<
      { ok: boolean },
      { id: string; body: Partial<Omit<PayrollConcept, 'id'>> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/nm/payroll/concepts/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Payroll'],
    }),
    getPayrollPeriods: builder.query<
      { items: PayrollPeriod[] },
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/nm/payroll/periods',
        params: args ?? undefined,
      }),
      providesTags: ['Payroll'],
    }),
    createPayrollPeriod: builder.mutation<
      { id: string },
      { year: number; month: number }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/payroll/periods',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Payroll'],
    }),
    getPayrollPeriod: builder.query<PayrollPeriodDetail, string>({
      query: (id) => `/v1/tenant/nm/payroll/periods/${id}`,
      providesTags: ['Payroll'],
    }),
    calculatePayrollPeriod: builder.mutation<
      { ok: boolean; totals: PayrollPeriod['totals'] },
      string
    >({
      query: (id) => ({
        url: `/v1/tenant/nm/payroll/periods/${id}/calculate`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Payroll'],
    }),
    reviewPayrollPeriod: builder.mutation<{ status: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/nm/payroll/periods/${id}/review`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Payroll'],
    }),
    approvePayrollPeriod: builder.mutation<{ status: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/nm/payroll/periods/${id}/approve`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Payroll'],
    }),
    payPayrollPeriod: builder.mutation<{ status: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/nm/payroll/periods/${id}/pay`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Payroll'],
    }),
    closePayrollPeriod: builder.mutation<{ status: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/nm/payroll/periods/${id}/close`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Payroll'],
    }),
    reopenPayrollPeriod: builder.mutation<
      { status: string },
      { id: string; reason: string }
    >({
      query: ({ id, reason }) => ({
        url: `/v1/tenant/nm/payroll/periods/${id}/reopen`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Payroll'],
    }),
    addPayrollAdjustment: builder.mutation<
      { id: string },
      {
        periodId: string;
        employee_id: string;
        concept_code: string;
        amount: number;
        reason: string;
        evidence_path?: string | null;
      }
    >({
      query: ({ periodId, ...body }) => ({
        url: `/v1/tenant/nm/payroll/periods/${periodId}/adjustments`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Payroll'],
    }),
    getPayrollItem: builder.query<
      {
        item: PayrollItem;
        lines: PayrollLine[];
      },
      string
    >({
      query: (id) => `/v1/tenant/nm/payroll/items/${id}`,
      providesTags: ['Payroll'],
    }),
    fillShiftSequence: builder.mutation<
      {
        group: string;
        created: number;
        skipped: number;
        replaced: number;
        days: number;
        anchor: string;
      },
      {
        employee_id: string;
        month: string;
        group_id?: string;
        replace_generated?: boolean;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shifts/fill',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    fillAdministrativeMonth: builder.mutation<
      {
        template: string;
        created: number;
        skipped: number;
        replaced: number;
        days: number;
      },
      { employee_id: string; month: string; replace_generated?: boolean }
    >({
      query: (body) => ({
        url: '/v1/tenant/nm/shifts/admin-fill',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Shifts'],
    }),
    getLegalContractTypes: builder.query<{ items: LegalContractType[] }, void>({
      query: () => '/v1/tenant/legal/contract-types',
      providesTags: ['ContractTypes'],
    }),
    createLegalContractType: builder.mutation<
      { id: string },
      {
        code: string;
        name: string;
        category: LegalContractCategory;
        requires_end_date: boolean;
        max_term_months?: number | null;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/legal/contract-types',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ContractTypes'],
    }),
    updateLegalContractType: builder.mutation<
      { id: string },
      {
        id: string;
        body: {
          name?: string;
          category?: LegalContractCategory;
          requires_end_date?: boolean;
          max_term_months?: number | null;
          is_active?: boolean;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/legal/contract-types/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['ContractTypes'],
    }),
    getLegalContracts: builder.query<
      LegalContractsResponse,
      {
        search?: string;
        expiry_state?: LegalContractState | 'all';
        contract_type_code?: string;
        employee_id?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/legal/contracts',
        params: args ?? undefined,
      }),
      providesTags: ['LegalContracts'],
    }),
    createLegalContract: builder.mutation<
      { id: string; blocked: boolean },
      CreateLegalContractInput
    >({
      query: (body) => ({
        url: '/v1/tenant/legal/contracts',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'LegalContracts',
        'Employees',
        'EmployeeProfile',
        'Shifts',
      ],
    }),
    updateLegalContract: builder.mutation<
      { id: string; blocked: boolean },
      {
        id: string;
        body: {
          contract_type_code?: string;
          contract_number?: string | null;
          start_date?: string;
          end_date?: string | null;
          base_salary_cop?: number | null;
          provider_name?: string | null;
          provider_nit?: string | null;
          provider_contact?: string | null;
          alert_days?: number;
          correction_days?: number;
          document_path?: string | null;
          notes?: string | null;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/legal/contracts/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [
        'LegalContracts',
        'Employees',
        'EmployeeProfile',
        'Shifts',
      ],
    }),
    finalizeLegalContract: builder.mutation<
      { id: string; end_date: string; blocked: boolean },
      { id: string; end_date?: string; notes?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/legal/contracts/${id}/finalize`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['LegalContracts', 'Employees', 'EmployeeProfile', 'Shifts'],
    }),
    exhaustLegalContract: builder.mutation<
      { id: string; blocked: boolean },
      string
    >({
      query: (id) => ({
        url: `/v1/tenant/legal/contracts/${id}/exhaust`,
        method: 'POST',
      }),
      invalidatesTags: ['LegalContracts', 'Shifts'],
    }),
    reopenLegalContract: builder.mutation<
      { id: string; blocked: boolean },
      string
    >({
      query: (id) => ({
        url: `/v1/tenant/legal/contracts/${id}/reopen`,
        method: 'POST',
      }),
      invalidatesTags: ['LegalContracts', 'Shifts'],
    }),
    getRequisitions: builder.query<{ items: Requisition[] }, void>({
      query: () => '/v1/tenant/recruitment/requisitions',
      providesTags: ['Requisitions'],
    }),
    createRequisition: builder.mutation<
      { id: string },
      {
        title: string;
        site_id: string;
        area_id: string;
        position_id: string;
        job_profile_id?: string | null;
        description?: string | null;
        positions_requested: number;
        need_type: string;
        requested_date?: string | null;
        salary_min?: number | null;
        salary_max?: number | null;
        justification?: string | null;
      }
    >({
      query: (body) => ({ url: '/v1/tenant/recruitment/requisitions', method: 'POST', body }),
      invalidatesTags: ['Requisitions', 'PlantNeeds'],
    }),
    updateRequisition: builder.mutation<{ id: string }, { id: string } & Record<string, unknown>>({
      query: ({ id, ...body }) => ({ url: `/v1/tenant/recruitment/requisitions/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Requisitions'],
    }),
    approveRequisition: builder.mutation<{ id: string; status: string; vacancy_id?: string | null }, string>({
      query: (id) => ({ url: `/v1/tenant/recruitment/requisitions/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['Requisitions', 'Vacancies'],
    }),
    rejectRequisition: builder.mutation<{ id: string; status: string }, string>({
      query: (id) => ({ url: `/v1/tenant/recruitment/requisitions/${id}/reject`, method: 'POST' }),
      invalidatesTags: ['Requisitions'],
    }),
    getVacancies: builder.query<{ items: Vacancy[] }, void>({
      query: () => '/v1/tenant/recruitment/vacancies',
      providesTags: ['Vacancies'],
    }),
    createVacancy: builder.mutation<{ id: string }, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/recruitment/vacancies', method: 'POST', body }),
      invalidatesTags: ['Vacancies'],
    }),
    publishVacancy: builder.mutation<{ id: string; status: string }, string>({
      query: (id) => ({ url: `/v1/tenant/recruitment/vacancies/${id}/publish`, method: 'POST' }),
      invalidatesTags: ['Vacancies'],
    }),
    unpublishVacancy: builder.mutation<{ id: string; status: string }, string>({
      query: (id) => ({ url: `/v1/tenant/recruitment/vacancies/${id}/unpublish`, method: 'POST' }),
      invalidatesTags: ['Vacancies'],
    }),
    getApplications: builder.query<{ items: Application[] }, { vacancy_id?: string } | void>({
      query: (args) => ({ url: '/v1/tenant/recruitment/applications', params: args ?? {} }),
      providesTags: ['Applications'],
    }),
    getRecruitmentMetrics: builder.query<
      RecruitmentMetricsResponse,
      { from?: string; to?: string; month?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/recruitment/metrics',
        params: args ?? {},
      }),
      providesTags: ['Applications', 'Interviews'],
    }),
    getApplicationStages: builder.query<
      { items: SelectionStage[] },
      string
    >({
      query: (applicationId) => ({
        url: `/v1/tenant/recruitment/applications/${applicationId}/stages`,
      }),
      providesTags: ['SelectionStages', 'Applications'],
    }),
    addStage: builder.mutation<
      { id: string },
      { applicationId: string } & CreateSelectionStageInput
    >({
      query: ({ applicationId, ...body }) => ({
        url: `/v1/tenant/recruitment/applications/${applicationId}/stages`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Applications', 'SelectionStages', 'Interviews'],
    }),
    updateSelectionStage: builder.mutation<
      { id: string },
      { id: string; body: UpdateSelectionStageInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/recruitment/selection-stages/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Applications', 'SelectionStages'],
    }),
    getDiscAssessment: builder.query<DiscAssessmentResponse, string>({
      query: (applicationId) => ({
        url: `/v1/tenant/recruitment/applications/${applicationId}/disc`,
      }),
      providesTags: ['DiscAssessment', 'SelectionStages'],
    }),
    submitDiscAssessment: builder.mutation<
      DiscAssessment,
      { applicationId: string; answers: DiscAnswer[] }
    >({
      query: ({ applicationId, answers }) => ({
        url: `/v1/tenant/recruitment/applications/${applicationId}/disc`,
        method: 'POST',
        body: { answers },
      }),
      invalidatesTags: ['DiscAssessment', 'SelectionStages', 'Applications'],
    }),
    interpretDiscAssessment: builder.mutation<
      DiscAssessment,
      { applicationId: string; body: InterpretDiscInput }
    >({
      query: ({ applicationId, body }) => ({
        url: `/v1/tenant/recruitment/applications/${applicationId}/disc/interpretation`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['DiscAssessment', 'SelectionStages', 'Applications'],
    }),
    decideApplication: builder.mutation<{ ok: boolean; status: string }, { applicationId: string; decision: string; reason?: string | null }>({
      query: ({ applicationId, ...body }) => ({ url: `/v1/tenant/recruitment/applications/${applicationId}/decide`, method: 'POST', body }),
      invalidatesTags: ['Applications', 'Interviews'],
    }),
    getSelectionInterviews: builder.query<
      { items: SelectionInterview[] },
      {
        application_id?: string;
        status?: string;
        from?: string;
        to?: string;
        upcoming?: boolean;
        search?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/recruitment/interviews',
        params: args
          ? {
              ...args,
              upcoming:
                args.upcoming === undefined ? undefined : String(args.upcoming),
            }
          : undefined,
      }),
      providesTags: ['Interviews', 'Applications'],
    }),
    createSelectionInterview: builder.mutation<
      { id: string },
      { applicationId: string; body: CreateSelectionInterviewInput }
    >({
      query: ({ applicationId, body }) => ({
        url: `/v1/tenant/recruitment/applications/${applicationId}/interviews`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Interviews', 'Applications'],
    }),
    updateSelectionInterview: builder.mutation<
      { id: string },
      { id: string; body: UpdateSelectionInterviewInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/recruitment/interviews/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Interviews', 'Applications'],
    }),
    deleteSelectionInterview: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/recruitment/interviews/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Interviews', 'Applications'],
    }),
    hireApplication: builder.mutation<
      { ok: boolean; employee_id: string; contract_id: string },
      {
        applicationId: string;
        employee_id?: string | null;
        employee?: {
          site_id: string;
          area_id?: string | null;
          position_id?: string | null;
          job_profile_id?: string | null;
          document_type: string;
          document_number: string;
          first_name: string;
          last_name?: string | null;
          email?: string | null;
          phone?: string | null;
          hire_date?: string | null;
        };
        contract_type: string;
        contract_file_path: string;
        start_date: string;
        end_date?: string | null;
        salary?: number | null;
      }
    >({
      query: ({ applicationId, ...body }) => ({ url: `/v1/tenant/recruitment/applications/${applicationId}/hire`, method: 'POST', body }),
      invalidatesTags: ['Applications', 'Employees', 'Compliance'],
    }),
    getResumeUrl: builder.query<{ signed_url: string; expires_in: number }, string>({
      query: (applicationId) => `/v1/tenant/recruitment/applications/${applicationId}/resume-url`,
    }),
    getPublicVacancies: builder.query<{ items: Record<string, unknown>[] }, string>({
      query: (slug) => `/v1/public/tenants/${slug}/vacancies`,
      providesTags: [],
    }),
    applyToVacancy: builder.mutation<
      { id: string },
      {
        slug: string;
        vacancySlug: string;
        full_name?: string;
        document_type: string;
        document_number: string;
        first_name: string;
        last_name: string;
        email: string;
        phone?: string | null;
        resume_path?: string | null;
        references?: CandidateReferenceInput[];
      }
    >({
      query: ({ slug, vacancySlug, ...body }) => ({
        url: `/v1/public/tenants/${slug}/vacancies/${vacancySlug}/apply`,
        method: 'POST',
        body,
      }),
    }),
    uploadResume: builder.mutation<{ path: string; signed_url: string; token: string }, { slug: string }>({
      query: ({ slug }) => ({
        url: `/v1/public/tenants/${slug}/upload-resume`,
        method: 'POST',
        body: {},
      }),
    }),
    getTenantUsers: builder.query<{ items: TenantUser[] }, void>({
      query: () => '/v1/tenant/users',
      providesTags: ['TenantUsers'],
    }),
    createTenantUser: builder.mutation<
      { membership_id: string; user_id: string; email: string; full_name: string },
      {
        email: string;
        full_name: string;
        password: string;
        role_id: string;
        site_id?: string | null;
        employee_id?: string | null;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/users',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['TenantUsers', 'Employees'],
    }),
    setTenantUserPassword: builder.mutation<
      { membership_id: string; email: string },
      { membershipId: string; password: string }
    >({
      query: ({ membershipId, password }) => ({
        url: `/v1/tenant/users/${membershipId}/password`,
        method: 'POST',
        body: { password },
      }),
      invalidatesTags: ['TenantUsers'],
    }),
    getRoles: builder.query<TenantRole[], void>({
      query: () => '/v1/tenant/roles',
      providesTags: ['TenantRoles'],
    }),
    getRolePermissions: builder.query<TenantPermission[], void>({
      query: () => '/v1/tenant/roles/permissions',
      providesTags: ['TenantPermissions'],
    }),
    createRole: builder.mutation<TenantRole, CreateRoleInput>({
      query: (body) => ({
        url: '/v1/tenant/roles',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['TenantRoles'],
    }),
    updateRole: builder.mutation<
      TenantRole,
      { id: string; body: UpdateRoleInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/roles/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['TenantRoles'],
    }),
    deleteRole: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/roles/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['TenantRoles'],
    }),
    getJobProfiles: builder.query<JobProfile[], void>({
      query: () => '/v1/tenant/job-profiles',
      providesTags: ['JobProfiles'],
    }),
    getJobProfile: builder.query<JobProfile, string>({
      query: (id) => `/v1/tenant/job-profiles/${id}`,
      providesTags: ['JobProfiles'],
    }),
    createJobProfile: builder.mutation<JobProfile, CreateJobProfileInput>({
      query: (body) => ({
        url: '/v1/tenant/job-profiles',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['JobProfiles', 'Employees', 'EmployeeProfile'],
    }),
    updateJobProfile: builder.mutation<
      JobProfile,
      { id: string; body: UpdateJobProfileInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/job-profiles/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['JobProfiles', 'Employees', 'EmployeeProfile'],
    }),
    deleteJobProfile: builder.mutation<void, string>({
      query: (id) => ({
        url: `/v1/tenant/job-profiles/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['JobProfiles', 'Employees'],
    }),
    getEmployees: builder.query<
      TenantEmployeesResponse,
      { search?: string; site_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employees',
        params: args ?? undefined,
      }),
      providesTags: ['Employees'],
    }),
    getTeamEmployees: builder.query<
      { items: TeamHistoryEmployee[] },
      { search?: string; area_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employees/team',
        params: args ?? undefined,
      }),
      providesTags: ['Employees'],
    }),
    getEmployeeMonthlyHistory: builder.query<
      TeamHistoryResponse,
      { employeeId: string; months: string[] }
    >({
      query: ({ employeeId, months }) => ({
        url: `/v1/tenant/employees/${employeeId}/monthly-history`,
        params: { months: months.join(',') },
      }),
      providesTags: ['EmployeeProfile'],
    }),
    createEmployee: builder.mutation<
      TenantEmployee,
      CreateTenantEmployeeInput
    >({
      query: (body) => ({
        url: '/v1/tenant/employees',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Employees', 'JobProfiles', 'EmployeeProfile'],
    }),
    updateEmployee: builder.mutation<
      TenantEmployee,
      { id: string; body: UpdateTenantEmployeeInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/employees/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Employees', 'JobProfiles', 'EmployeeProfile'],
    }),
    updateMyEmployeePhoto: builder.mutation<
      { photo_path: string; photo_file_name: string },
      { storage_path: string; file_name: string }
    >({
      query: (body) => ({
        url: '/v1/tenant/employees/me/photo',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmployeeProfile'],
    }),
    terminateEmployee: builder.mutation<
      TenantEmployee,
      {
        id: string;
        body: {
          termination_date: string;
          termination_reason: string;
          notes?: string | null;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/employees/${id}/terminate`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'Employees',
        'EmployeeProfile',
        'Compliance',
        'Affiliations',
        'Shifts',
      ],
    }),
    rehireEmployee: builder.mutation<
      {
        employee_id: string;
        contract_id: string;
        user_id: string | null;
        membership_reactivated: boolean;
      },
      {
        id: string;
        body: {
          site_id: string;
          area_id?: string | null;
          position_id: string;
          job_profile_id?: string | null;
          coordinator_employee_id?: string | null;
          contract_type: string;
          contract_number?: string | null;
          start_date: string;
          end_date?: string | null;
          salary?: number | null;
          contract_file_path: string;
          contract_file_name?: string | null;
          notes?: string | null;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/employees/${id}/rehire`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'Employees',
        'EmployeeProfile',
        'Compliance',
        'JobProfiles',
        'Affiliations',
        'Shifts',
      ],
    }),
    createEmployeeAccount: builder.mutation<
      EmployeeAccountCredentials,
      { id: string; password: string }
    >({
      query: ({ id, password }) => ({
        url: `/v1/tenant/employees/${id}/create-account`,
        method: 'POST',
        body: { password },
      }),
      invalidatesTags: ['Employees', 'EmployeeProfile', 'JobProfiles'],
    }),
    resetEmployeePassword: builder.mutation<
      EmployeePasswordReset,
      { id: string; password: string }
    >({
      query: ({ id, password }) => ({
        url: `/v1/tenant/employees/${id}/reset-password`,
        method: 'POST',
        body: { password },
      }),
      invalidatesTags: ['Employees'],
    }),
    getMyEmployeeProfile: builder.query<EmployeeProfileResponse, void>({
      query: () => '/v1/tenant/employees/me/profile',
      providesTags: ['EmployeeProfile'],
    }),
    getMyPhoto: builder.query<
      {
        photo_path: string | null;
        photo_file_name: string | null;
        photo_url: string | null;
      },
      void
    >({
      query: () => '/v1/tenant/employees/me/photo',
      providesTags: ['EmployeeProfile'],
    }),
    getEmployeeProfile: builder.query<EmployeeProfileResponse, string>({
      query: (id) => `/v1/tenant/employees/${id}/profile`,
      providesTags: ['EmployeeProfile'],
    }),
    getOnboarding: builder.query<
      OnboardingResponse,
      {
        search?: string;
        site_id?: string;
        area_id?: string;
        status?: OnboardingEmployeeStatus;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/onboarding',
        params: args ?? {},
      }),
      providesTags: ['Onboarding', 'Employees'],
    }),
    getEmployeeOnboarding: builder.query<OnboardingDetailResponse, string>({
      query: (id) => `/v1/tenant/onboarding/${id}`,
      providesTags: ['Onboarding', 'EmployeeProfile'],
    }),
    registerMyDocument: builder.mutation<
      { id: string; requirement_id: string; storage_path: string },
      RegisterEmployeeDocumentInput
    >({
      query: (body) => ({
        url: '/v1/tenant/employees/me/documents',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmployeeProfile', 'Employees', 'JobProfiles'],
    }),
    registerEmployeeDocument: builder.mutation<
      { id: string; requirement_id: string; storage_path: string },
      { id: string; body: RegisterEmployeeDocumentInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/employees/${id}/documents`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmployeeProfile', 'Employees', 'JobProfiles'],
    }),
    getSociodemographicProfiles: builder.query<
      SociodemographicListResponse,
      {
        search?: string;
        site_id?: string;
        area_id?: string;
        position_id?: string;
        gender?: string;
        completion?: 'all' | 'complete' | 'pending';
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employees/sociodemographic',
        params: args ?? undefined,
      }),
      providesTags: ['Sociodemographic', 'Employees'],
    }),
    getMySociodemographic: builder.query<SociodemographicProfile, void>({
      query: () => '/v1/tenant/employees/me/sociodemographic',
      providesTags: ['Sociodemographic', 'EmployeeProfile'],
    }),
    updateMySociodemographic: builder.mutation<
      SociodemographicProfile,
      UpdateSociodemographicProfileInput
    >({
      query: (body) => ({
        url: '/v1/tenant/employees/me/sociodemographic',
        method: 'PUT',
        body,
      }),
      invalidatesTags: [
        'Sociodemographic',
        'Stability',
        'EmployeeProfile',
        'Employees',
      ],
    }),
    updateEmployeeSociodemographic: builder.mutation<
      SociodemographicProfile,
      { employeeId: string; body: UpdateSociodemographicProfileInput }
    >({
      query: ({ employeeId, body }) => ({
        url: `/v1/tenant/employees/${employeeId}/sociodemographic`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [
        'Sociodemographic',
        'Stability',
        'EmployeeProfile',
        'Employees',
      ],
    }),
    getSociodemographicFields: builder.query<
      { items: SociodemographicField[] },
      void
    >({
      query: () => '/v1/tenant/employees/sociodemographic-fields',
      providesTags: ['Sociodemographic'],
    }),
    createSociodemographicField: builder.mutation<
      { id: string },
      CreateSociodemographicFieldInput
    >({
      query: (body) => ({
        url: '/v1/tenant/employees/sociodemographic-fields',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sociodemographic', 'EmployeeProfile'],
    }),
    updateSociodemographicField: builder.mutation<
      { id: string },
      { id: string; body: Partial<CreateSociodemographicFieldInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/employees/sociodemographic-fields/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Sociodemographic', 'EmployeeProfile'],
    }),
    deleteSociodemographicField: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/employees/sociodemographic-fields/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Sociodemographic', 'EmployeeProfile'],
    }),
    getEmployeeSizes: builder.query<
      { items: EmployeeSizeRow[] },
      {
        search?: string;
        site_id?: string;
        area_id?: string;
        position_id?: string;
        gender?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employees/sizes',
        params: args ?? undefined,
      }),
      providesTags: ['Sociodemographic', 'Employees'],
    }),
    getStabilityTypes: builder.query<{ items: StabilityType[] }, void>({
      query: () => '/v1/tenant/stability-types',
      providesTags: ['Stability'],
    }),
    getStabilityCases: builder.query<
      StabilityListResponse,
      {
        status?: string;
        case_type?: string;
        employee_id?: string;
        site_id?: string;
        search?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/stability-cases',
        params: args ?? undefined,
      }),
      providesTags: ['Stability'],
    }),
    getMyStabilityCases: builder.query<{ items: StabilityCase[] }, void>({
      query: () => '/v1/tenant/stability-cases/mine',
      providesTags: ['Stability'],
    }),
    createStabilityCase: builder.mutation<
      { id: string },
      CreateStabilityCaseInput
    >({
      query: (body) => ({
        url: '/v1/tenant/stability-cases',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Stability', 'EmployeeProfile'],
    }),
    createMyStabilityCase: builder.mutation<
      { id: string },
      CreateStabilityCaseInput
    >({
      query: (body) => ({
        url: '/v1/tenant/stability-cases/mine',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Stability', 'EmployeeProfile'],
    }),
    updateStabilityCase: builder.mutation<
      { id: string },
      { id: string; body: UpdateStabilityCaseInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/stability-cases/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Stability', 'EmployeeProfile'],
    }),
    updateMyStabilityCase: builder.mutation<
      { id: string },
      { id: string; body: UpdateStabilityCaseInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/stability-cases/mine/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Stability', 'EmployeeProfile'],
    }),
    deleteStabilityCase: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/stability-cases/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Stability', 'EmployeeProfile'],
    }),
    getMyEmployeeRequests: builder.query<
      EmployeeRequestsResponse,
      ListEmployeeRequestsArgs | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employee-requests/mine',
        params: args ?? undefined,
      }),
      providesTags: ['EmployeeRequests'],
    }),
    getEmployeeRequestInbox: builder.query<
      EmployeeRequestsResponse,
      ListEmployeeRequestsArgs | void
    >({
      query: (args) => ({
        url: '/v1/tenant/employee-requests/inbox',
        params: args ?? undefined,
      }),
      providesTags: ['EmployeeRequestInbox'],
    }),
    createEmployeeRequest: builder.mutation<
      TenantEmployeeRequest,
      CreateEmployeeRequestInput
    >({
      query: (body) => ({
        url: '/v1/tenant/employee-requests',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'EmployeeRequests',
        'EmployeeRequestInbox',
        'Notifications',
      ],
    }),
    reviewEmployeeRequest: builder.mutation<
      TenantEmployeeRequest,
      { id: string; body: ReviewEmployeeRequestInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/employee-requests/${id}/review`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        'EmployeeRequestInbox',
        'EmployeeRequests',
        'Notifications',
        'Shifts',
      ],
    }),
    getNotifications: builder.query<NotificationsResponse, void>({
      query: () => '/v1/tenant/notifications?limit=40',
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<void, string>({
      query: (id) => ({
        url: `/v1/tenant/notifications/${id}/read`,
        method: 'POST',
      }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation<{ updated: number }, void>({
      query: () => ({
        url: '/v1/tenant/notifications/read-all',
        method: 'POST',
      }),
      invalidatesTags: ['Notifications'],
    }),
    getRiskMatrix: builder.query<
      SstRiskMatrixResponse,
      {
        area_id?: string;
        position_id?: string;
        level?: string;
        factor?: string;
        search?: string;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/risk-matrix',
        params: args ?? {},
      }),
      providesTags: ['RiskMatrix'],
    }),
    createRiskAssessment: builder.mutation<
      SstRiskAssessment,
      SstRiskAssessmentInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/risk-assessments',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['RiskMatrix', 'Profesiograms', 'StandardWorkspace'],
    }),
    updateRiskAssessment: builder.mutation<
      SstRiskAssessment,
      { id: string; body: Partial<SstRiskAssessmentInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/risk-assessments/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['RiskMatrix', 'Profesiograms', 'StandardWorkspace'],
    }),
    deleteRiskAssessment: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/risk-assessments/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['RiskMatrix', 'Profesiograms', 'StandardWorkspace'],
    }),
    getRiskControls: builder.query<
      { items: SstRiskControl[] },
      string
    >({
      query: (assessmentId) =>
        `/v1/tenant/sst/risk-assessments/${assessmentId}/controls`,
      providesTags: ['RiskMatrix'],
    }),
    getAllRiskControls: builder.query<
      { items: SstRiskControlOverview[] },
      void
    >({
      query: () => '/v1/tenant/sst/risk-controls',
      providesTags: ['RiskMatrix'],
    }),
    getSgsstCatalog: builder.query<
      { components: SgsstComponent[]; services: SgsstComponent[] },
      void
    >({
      query: () => '/v1/tenant/sgsst/catalog',
      providesTags: ['Sgsst'],
    }),
    getSgsstComponent: builder.query<
      { component: SgsstComponent },
      string
    >({
      query: (code) => `/v1/tenant/sgsst/components/${code}`,
      providesTags: ['Sgsst'],
    }),
    getSgsstRecords: builder.query<
      { items: SgsstRecord[] },
      {
        component: string;
        section?: string;
        search?: string;
        status?: string;
      }
    >({
      query: (params) => ({
        url: '/v1/tenant/sgsst/records',
        params,
      }),
      providesTags: ['Sgsst'],
    }),
    createSgsstRecord: builder.mutation<SgsstRecord, SgsstRecordInput>({
      query: (body) => ({
        url: '/v1/tenant/sgsst/records',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sgsst'],
    }),
    updateSgsstRecord: builder.mutation<
      SgsstRecord,
      { id: string; body: SgsstRecordUpdateInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sgsst/records/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Sgsst'],
    }),
    deleteSgsstRecord: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sgsst/records/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Sgsst'],
    }),
    syncSgsstComponent: builder.mutation<SgsstSyncResult, string>({
      query: (code) => ({
        url: `/v1/tenant/sgsst/components/${code}/sync`,
        method: 'POST',
      }),
      invalidatesTags: ['Sgsst'],
    }),
    getSgsstCatalogs: builder.query<
      { items: SgsstCatalogDefinition[] },
      void
    >({
      query: () => '/v1/tenant/sgsst/catalogs',
      providesTags: ['Sgsst'],
    }),
    getSgsstCatalogItems: builder.query<
      { items: SgsstCatalogItem[] },
      string
    >({
      query: (code) => `/v1/tenant/sgsst/catalogs/${code}/items`,
      providesTags: ['Sgsst'],
    }),
    createSgsstCatalogItem: builder.mutation<
      SgsstCatalogItem,
      { code: string; body: SgsstCatalogItemInput }
    >({
      query: ({ code, body }) => ({
        url: `/v1/tenant/sgsst/catalogs/${code}/items`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sgsst'],
    }),
    updateSgsstCatalogItem: builder.mutation<
      SgsstCatalogItem,
      { id: string; body: Partial<SgsstCatalogItemInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sgsst/catalog-items/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Sgsst'],
    }),
    deleteSgsstCatalogItem: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sgsst/catalog-items/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Sgsst'],
    }),
    getSgsstComponentSettings: builder.query<
      { items: SgsstComponentSetting[] },
      void
    >({
      query: () => '/v1/tenant/sgsst/settings/components',
      providesTags: ['Sgsst'],
    }),
    updateSgsstComponentSetting: builder.mutation<
      { component_code: string; is_active: boolean },
      { code: string; is_active: boolean }
    >({
      query: ({ code, is_active }) => ({
        url: `/v1/tenant/sgsst/settings/components/${code}`,
        method: 'PATCH',
        body: { is_active },
      }),
      invalidatesTags: ['Sgsst'],
    }),
    createRiskControl: builder.mutation<
      { id: string },
      { assessmentId: string; body: SstRiskControlInput }
    >({
      query: ({ assessmentId, body }) => ({
        url: `/v1/tenant/sst/risk-assessments/${assessmentId}/controls`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['RiskMatrix', 'StandardWorkspace', 'SstEcosystem'],
    }),
    updateRiskControl: builder.mutation<
      { id: string },
      { id: string; body: Partial<SstRiskControlInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/risk-controls/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['RiskMatrix', 'StandardWorkspace', 'SstEcosystem'],
    }),
    getProfesiograms: builder.query<
      SstProfesiogramOverview,
      { position_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/profesiograms',
        params: args ?? {},
      }),
      providesTags: ['Profesiograms'],
    }),
    saveProfesiogram: builder.mutation<
      SstProfesiogram | null,
      SaveProfesiogramInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/profesiograms',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Profesiograms', 'EmoExams'],
    }),
    createSstParaclinical: builder.mutation<
      SstParaclinical,
      { name: string; category?: string | null }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/profesiograms/paraclinicals',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Profesiograms'],
    }),
    getEppOverview: builder.query<EppOverview, { site_id?: string } | void>({
      query: (args) => ({
        url: '/v1/tenant/sst/epp/overview',
        params: args ?? {},
      }),
      providesTags: ['EppOverview'],
    }),
    getEppReturnContext: builder.query<EppReturnContext, string>({
      query: (employeeId) =>
        `/v1/tenant/sst/epp/returns/context/${employeeId}`,
      providesTags: ['EppReturns', 'EppOverview'],
    }),
    registerEppReturn: builder.mutation<
      { id: string },
      RegisterEppReturnInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/returns',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppReturns', 'EppOverview', 'EppDeliveries'],
    }),
    issueSstClearance: builder.mutation<
      SstClearanceResponse,
      { employeeId: string; observations?: string | null }
    >({
      query: ({ employeeId, ...body }) => ({
        url: `/v1/tenant/sst/epp/returns/clearance/${employeeId}`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppReturns'],
    }),
    createEppCatalogItem: builder.mutation<
      { id: string },
      CreateEppCatalogInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/catalog',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    setEppCatalogReturnable: builder.mutation<
      { id: string; is_returnable: boolean },
      { eppId: string; is_returnable: boolean }
    >({
      query: ({ eppId, is_returnable }) => ({
        url: `/v1/tenant/sst/epp/catalog/${eppId}/returnable`,
        method: 'PATCH',
        body: { is_returnable },
      }),
      invalidatesTags: ['EppOverview', 'EppReturns'],
    }),
    upsertEppMatrix: builder.mutation<{ id: string }, UpsertEppMatrixInput>({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/matrix',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    adjustEppInventory: builder.mutation<
      { id: string },
      AdjustEppInventoryInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/inventory/adjust',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    createEppSpecialItem: builder.mutation<
      { id: string },
      CreateEppSpecialItemInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/special-items',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    updateEppSpecialItem: builder.mutation<
      { id: string },
      { id: string; body: UpdateEppSpecialItemInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/epp/special-items/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    createEppInspection: builder.mutation<
      { id: string; next_inspection_at: string },
      { id: string; body: EppInspectionInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/epp/special-items/${id}/inspections`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    getEppSpecialHistory: builder.query<EppSpecialHistory, string>({
      query: (id) => `/v1/tenant/sst/epp/special-items/${id}/history`,
      providesTags: ['EppOverview'],
    }),
    createPurchaseRequest: builder.mutation<
      { id: string; request_number: string; total: number },
      CreatePurchaseRequestInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/purchase-requests',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    updatePurchaseStatus: builder.mutation<
      { id: string; status: string },
      {
        id: string;
        status: string;
        site_id?: string | null;
        notes?: string | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/v1/tenant/sst/epp/purchase-requests/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    upsertEppBudget: builder.mutation<
      { id: string },
      { year: number; projected_amount: number; notes?: string | null }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/budget',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['EppOverview'],
    }),
    getEppDeliveryContext: builder.query<EppDeliveryContext, string>({
      query: (employeeId) =>
        `/v1/tenant/sst/epp/delivery-context/${employeeId}`,
      providesTags: ['EppOverview'],
    }),
    searchEppWorkers: builder.query<
      { items: EppWorkerSearchItem[] },
      { search: string }
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/epp/worker-search',
        params: args,
      }),
      providesTags: ['EppOverview'],
    }),
    identifyEppBiometric: builder.mutation<
      EppBiometricIdentification,
      {
        employee_id?: string;
        document_number?: string;
        device_id: string;
        device_model?: string | null;
        app_version?: string | null;
        provider?: 'mock';
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/biometric/identify',
        method: 'POST',
        body,
      }),
    }),
    verifyEppWorkerAcceptance: builder.mutation<
      VerifyEppWorkerAcceptanceResponse,
      VerifyEppWorkerAcceptanceInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/worker-acceptance/verify',
        method: 'POST',
        body,
      }),
    }),
    createEppDelivery: builder.mutation<
      EppDeliveryReceipt,
      CreateEppDeliveryInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/epp/deliveries',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EppOverview', 'EppDeliveries'],
    }),
    getEppDeliveries: builder.query<
      { items: EppDelivery[] },
      { employee_id?: string; site_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/epp/deliveries',
        params: args ?? {},
      }),
      providesTags: ['EppDeliveries'],
    }),
    getMyEppDeliveries: builder.query<{ items: EppMyDelivery[] }, void>({
      query: () => '/v1/tenant/sst/epp/my-deliveries',
      providesTags: ['EppDeliveries'],
    }),
    acceptEppDelivery: builder.mutation<EppDeliveryReceipt, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/epp/deliveries/${id}/accept`,
        method: 'POST',
      }),
      invalidatesTags: ['EppDeliveries', 'EppOverview'],
    }),
    getEppReceipt: builder.query<EppDeliveryReceipt, string>({
      query: (deliveryId) =>
        `/v1/tenant/sst/epp/deliveries/${deliveryId}/receipt`,
      providesTags: ['EppDeliveries'],
    }),
    getEmergencyOverview: builder.query<
      EmergencyOverview,
      { site_id?: string } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/sst/emergency',
        params: args ?? undefined,
      }),
      providesTags: ['EmergencyPlan'],
    }),
    getEmergencyContacts: builder.query<
      { items: EmergencyContact[] },
      void
    >({
      query: () => '/v1/tenant/sst/emergency/contacts',
      providesTags: ['EmergencyPlan'],
    }),
    createEmergencyContact: builder.mutation<
      { id: string },
      CreateEmergencyContactInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/emergency/contacts',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    updateEmergencyContact: builder.mutation<
      { id: string },
      { id: string; body: Partial<CreateEmergencyContactInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/emergency/contacts/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    deleteEmergencyContact: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/emergency/contacts/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    createEmergencyPlan: builder.mutation<
      { id: string },
      CreateEmergencyPlanInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/emergency/plans',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    updateEmergencyPlan: builder.mutation<
      { id: string },
      { id: string; body: Partial<CreateEmergencyPlanInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/emergency/plans/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    deleteEmergencyPlan: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/emergency/plans/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    createEmergencyBrigade: builder.mutation<
      { id: string },
      CreateEmergencyBrigadeInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/emergency/brigades',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    updateEmergencyBrigade: builder.mutation<
      { id: string },
      { id: string; body: Partial<CreateEmergencyBrigadeInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/emergency/brigades/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    deleteEmergencyBrigade: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/emergency/brigades/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    createEmergencyMember: builder.mutation<
      { id: string },
      { brigadeId: string; body: CreateEmergencyMemberInput }
    >({
      query: ({ brigadeId, body }) => ({
        url: `/v1/tenant/sst/emergency/brigades/${brigadeId}/members`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    updateEmergencyMember: builder.mutation<
      { id: string },
      {
        brigadeId: string;
        memberId: string;
        body: Partial<CreateEmergencyMemberInput>;
      }
    >({
      query: ({ brigadeId, memberId, body }) => ({
        url: `/v1/tenant/sst/emergency/brigades/${brigadeId}/members/${memberId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    deleteEmergencyMember: builder.mutation<
      { id: string },
      { brigadeId: string; memberId: string }
    >({
      query: ({ brigadeId, memberId }) => ({
        url: `/v1/tenant/sst/emergency/brigades/${brigadeId}/members/${memberId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    createEmergencyDrill: builder.mutation<
      { id: string },
      CreateEmergencyDrillInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/emergency/drills',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    updateEmergencyDrill: builder.mutation<
      { id: string },
      { id: string; body: Partial<CreateEmergencyDrillInput> }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/sst/emergency/drills/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    deleteEmergencyDrill: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/emergency/drills/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    createEmergencyEvidence: builder.mutation<
      { id: string },
      CreateEmergencyEvidenceInput
    >({
      query: (body) => ({
        url: '/v1/tenant/sst/emergency/evidence',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    deleteEmergencyEvidence: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/v1/tenant/sst/emergency/evidence/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['EmergencyPlan'],
    }),
    getComplianceSummary: builder.query<
      ComplianceSummaryResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/compliance/summary',
        params: args ?? {},
      }),
      providesTags: ['ComplianceAnnual'],
    }),
    getComplianceInstances: builder.query<
      ComplianceListResponse,
      {
        year?: number;
        area?: ComplianceArea;
        status?: ComplianceEffectiveStatus;
        responsible_user_id?: string;
        site_id?: string;
        search?: string;
        from?: string;
        to?: string;
        limit?: number;
      } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/compliance/instances',
        params: args ?? {},
      }),
      providesTags: ['ComplianceAnnual'],
    }),
    getComplianceInstance: builder.query<
      ComplianceInstanceDetailResponse,
      string
    >({
      query: (id) => `/v1/tenant/compliance/instances/${id}`,
      providesTags: ['ComplianceAnnual'],
    }),
    createComplianceInstance: builder.mutation<
      ComplianceInstanceDetailResponse,
      CreateComplianceInstanceInput
    >({
      query: (body) => ({
        url: '/v1/tenant/compliance/instances',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceAnnual', 'Notifications'],
    }),
    deleteComplianceInstance: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({
        url: `/v1/tenant/compliance/instances/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['ComplianceAnnual', 'Notifications'],
    }),
    updateComplianceInstance: builder.mutation<
      ComplianceInstanceDetailResponse,
      { id: string; body: UpdateComplianceInstanceInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/compliance/instances/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [
        'ComplianceAnnual',
        'Notifications',
        'SstManagement',
        'SstSelfAssessment',
      ],
    }),
    addComplianceEvidence: builder.mutation<
      ComplianceInstanceDetailResponse,
      { id: string; body: ComplianceEvidenceInput }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/compliance/instances/${id}/evidence`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceAnnual'],
    }),
    addComplianceComment: builder.mutation<
      ComplianceInstanceDetailResponse,
      { id: string; body: { body: string } }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/compliance/instances/${id}/comments`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceAnnual'],
    }),
    getComplianceYearClose: builder.query<
      ComplianceYearCloseResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/compliance/year-close',
        params: args ?? {},
      }),
      providesTags: ['ComplianceAnnual'],
    }),
    closeComplianceYear: builder.mutation<
      ComplianceCloseResponse,
      { year: number; body: ComplianceCloseInput }
    >({
      query: ({ year, body }) => ({
        url: `/v1/tenant/compliance/years/${year}/close`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceAnnual', 'Notifications'],
    }),
    getComplianceMy: builder.query<
      ComplianceListResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/compliance/my',
        params: args ?? {},
      }),
      providesTags: ['ComplianceAnnual'],
    }),
    getConvivenciaOverview: builder.query<
      ConvivenciaOverviewResponse,
      { year?: number } | void
    >({
      query: (args) => ({
        url: '/v1/tenant/compliance/convivencia/overview',
        params: args ?? {},
      }),
      providesTags: ['ComplianceConvivencia'],
    }),
    createConvivenciaCase: builder.mutation<
      ConvivenciaCase,
      {
        case_type: 'acoso_laboral' | 'conflicto' | 'otro';
        description: string;
        opened_at?: string;
      }
    >({
      query: (body) => ({
        url: '/v1/tenant/compliance/convivencia/cases',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceConvivencia'],
    }),
    updateConvivenciaCase: builder.mutation<
      ConvivenciaCase,
      {
        id: string;
        body: {
          status?: 'open' | 'in_followup' | 'closed';
          description?: string;
          assigned_to?: string | null;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/compliance/convivencia/cases/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['ComplianceConvivencia'],
    }),
    createSexualHarassmentReport: builder.mutation<
      {
        report_code: string;
        status: string;
        created_at: string;
        message: string;
      },
      { description: string; contact_preference?: string | null }
    >({
      query: (body) => ({
        url: '/v1/tenant/compliance/convivencia/sexual-harassment-report',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ComplianceConvivencia', 'Notifications'],
    }),
    updateSexualHarassmentReport: builder.mutation<
      {
        id: string;
        report_code: string;
        status: string;
        created_at: string;
        updated_at: string;
      },
      { id: string; body: { status: 'received' | 'in_review' | 'closed' } }
    >({
      query: ({ id, body }) => ({
        url: `/v1/tenant/compliance/convivencia/sexual-harassment-reports/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['ComplianceConvivencia'],
    }),
    getPesvOverview: builder.query<PesvOverviewResponse, { year?: number } | void>({
      query: (args) => ({ url: '/v1/tenant/pesv/overview', params: args ?? {} }),
      providesTags: ['Pesv'],
    }),
    getPesvPlan: builder.query<PesvPlanResponse, { year?: number } | void>({
      query: (args) => ({ url: '/v1/tenant/pesv/plan', params: args ?? {} }),
      providesTags: ['Pesv'],
    }),
    savePesvPlan: builder.mutation<PesvPlan, { year: number } & Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/plan', method: 'PUT', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
    }),
    createPesvActivity: builder.mutation<PesvPlanActivity, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/plan/activities', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
    }),
    updatePesvActivity: builder.mutation<PesvPlanActivity, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/plan/activities/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
    }),
    deletePesvActivity: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/plan/activities/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual', 'SstManagement', 'SstSelfAssessment'],
    }),
    getPesvDrivers: builder.query<{ items: PesvDriver[] }, void>({
      query: () => '/v1/tenant/pesv/drivers',
      providesTags: ['Pesv'],
    }),
    createPesvDriver: builder.mutation<PesvDriver, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/drivers', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    updatePesvDriver: builder.mutation<PesvDriver, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/drivers/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    deletePesvDriver: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/drivers/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    getPesvVehicles: builder.query<{ items: PesvVehicle[] }, void>({
      query: () => '/v1/tenant/pesv/vehicles',
      providesTags: ['Pesv'],
    }),
    createPesvVehicle: builder.mutation<PesvVehicle, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/vehicles', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    updatePesvVehicle: builder.mutation<PesvVehicle, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/vehicles/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    deletePesvVehicle: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/vehicles/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    getPesvVehicleDocuments: builder.query<{ items: PesvVehicleDocument[] }, void>({
      query: () => '/v1/tenant/pesv/vehicle-documents',
      providesTags: ['Pesv'],
    }),
    createPesvVehicleDocument: builder.mutation<PesvVehicleDocument, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/vehicle-documents', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    updatePesvVehicleDocument: builder.mutation<PesvVehicleDocument, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/vehicle-documents/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    deletePesvVehicleDocument: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/vehicle-documents/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    getPesvMaintenance: builder.query<{ items: PesvMaintenance[] }, void>({
      query: () => '/v1/tenant/pesv/maintenance',
      providesTags: ['Pesv'],
    }),
    createPesvMaintenance: builder.mutation<PesvMaintenance, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/maintenance', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    updatePesvMaintenance: builder.mutation<PesvMaintenance, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/maintenance/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    deletePesvMaintenance: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/maintenance/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    getPesvInspections: builder.query<{ items: PesvInspection[] }, void>({
      query: () => '/v1/tenant/pesv/inspections',
      providesTags: ['Pesv'],
    }),
    createPesvInspection: builder.mutation<PesvInspection, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/inspections', method: 'POST', body }),
      invalidatesTags: ['Pesv'],
    }),
    updatePesvInspection: builder.mutation<PesvInspection, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/inspections/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv'],
    }),
    deletePesvInspection: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/inspections/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv'],
    }),
    getPesvRoutes: builder.query<{ items: PesvRoute[] }, void>({
      query: () => '/v1/tenant/pesv/routes',
      providesTags: ['Pesv'],
    }),
    createPesvRoute: builder.mutation<PesvRoute, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/routes', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    updatePesvRoute: builder.mutation<PesvRoute, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/routes/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    deletePesvRoute: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/routes/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    createPesvRouteAssignment: builder.mutation<PesvRouteAssignment, { routeId: string; body: Record<string, unknown> }>({
      query: ({ routeId, body }) => ({ url: `/v1/tenant/pesv/routes/${routeId}/assignments`, method: 'POST', body }),
      invalidatesTags: ['Pesv'],
    }),
    deletePesvRouteAssignment: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/route-assignments/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv'],
    }),
    getPesvTrips: builder.query<{ items: PesvTrip[] }, void>({
      query: () => '/v1/tenant/pesv/trips',
      providesTags: ['Pesv'],
    }),
    createPesvTrip: builder.mutation<PesvTrip, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/trips', method: 'POST', body }),
      invalidatesTags: ['Pesv'],
    }),
    updatePesvTrip: builder.mutation<PesvTrip, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/trips/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv'],
    }),
    deletePesvTrip: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/trips/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv'],
    }),
    getPesvTrainings: builder.query<{ items: PesvTraining[] }, void>({
      query: () => '/v1/tenant/pesv/trainings',
      providesTags: ['Pesv'],
    }),
    createPesvTraining: builder.mutation<PesvTraining, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/trainings', method: 'POST', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    updatePesvTraining: builder.mutation<PesvTraining, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/trainings/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    deletePesvTraining: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/trainings/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv', 'ComplianceAnnual'],
    }),
    getPesvIncidents: builder.query<{ items: PesvIncident[] }, void>({
      query: () => '/v1/tenant/pesv/road-incidents',
      providesTags: ['Pesv'],
    }),
    createPesvIncident: builder.mutation<PesvIncident, Record<string, unknown>>({
      query: (body) => ({ url: '/v1/tenant/pesv/road-incidents', method: 'POST', body }),
      invalidatesTags: ['Pesv'],
    }),
    updatePesvIncident: builder.mutation<PesvIncident, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/v1/tenant/pesv/road-incidents/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pesv'],
    }),
    deletePesvIncident: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/v1/tenant/pesv/road-incidents/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Pesv'],
    }),
    createUploadUrl: builder.mutation<SignedUploadUrl, CreateUploadUrlInput>({
      query: (body) => ({
        url: '/v1/tenant/storage/upload-url',
        method: 'POST',
        body,
      }),
    }),
    createDownloadUrl: builder.mutation<
      SignedDownloadUrl,
      CreateDownloadUrlInput
    >({
      query: (body) => ({
        url: '/v1/tenant/storage/download-url',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const {
  useCreateTenantSiteMutation,
  useGetPublicTenantPageQuery,
  useGetTenantSettingsQuery,
  useGetTenantSitesQuery,
  useUpdateTenantSettingsMutation,
  useUpdateTenantSiteMutation,
  useGetTenantUsersQuery,
  useCreateTenantUserMutation,
  useGetEmoPeopleQuery,
  useGetEmoExamsQuery,
  useGetWorkerOccupationalHealthQuery,
  useCreateEmoExamMutation,
  useNotifyUpcomingEmoExamsMutation,
  useUpdateEmoExamMutation,
  useGetEmoRecommendationsQuery,
  useGetMedicalAccessLogQuery,
  useCreateEmoRecommendationMutation,
  useUpdateEmoRecommendationMutation,
  useGetRelocationsQuery,
  useGetRelocationContextQuery,
  useCreateRelocationMutation,
  useApplyRelocationMutation,
  useCancelRelocationMutation,
  useGetHygieneLimitsQuery,
  useGetHygieneConfigQuery,
  useUpdateHygieneConfigMutation,
  useGetHygieneAreasQuery,
  useUpdateHygieneCharacterizationMutation,
  useGetHygieneEvidenceQuery,
  useCreateHygieneEvidenceMutation,
  useGetHygieneMeasurementsQuery,
  useCreateHygieneMeasurementMutation,
  useGetHygieneDosimetryQuery,
  useCreateHygieneDosimetryMutation,
  useGetHygieneAlertsQuery,
  useAcknowledgeHygieneAlertMutation,
  useCloseHygieneAlertMutation,
  useGetHygieneDashboardQuery,
  useGetSstSelfAssessmentQuery,
  useGetSstEcosystemOverviewQuery,
  useListSstEcosystemStandardsQuery,
  useGetSstEcosystemCoverageQuery,
  useGetSstEcosystemCoverageRulesQuery,
  useSaveSstEcosystemCoverageRuleMutation,
  useDeleteSstEcosystemCoverageRuleMutation,
  useGetSstLegalEngineQuery,
  useSaveSstLegalOverrideMutation,
  useDeleteSstLegalOverrideMutation,
  useGetSstEcosystemStandardQuery,
  useSaveSstEcosystemDesignMutation,
  usePublishSstEcosystemCycleMutation,
  useCloseSstEcosystemCycleMutation,
  useGetSstEconomicActivitiesQuery,
  useGetSstEconomicActivityQuery,
  useUpdateSstEconomicActivityMutation,
  useUpdateSstSiteEconomicActivityMutation,
  useApplySstActivityProfileMutation,
  useGetSstEconomicActivityPreviewQuery,
  useGetSstCriticalActivitiesQuery,
  useGetSstHighRiskCandidatesQuery,
  useCreateSstCriticalActivityMutation,
  useDeleteSstCriticalActivityMutation,
  useUpdateSstSelfAssessmentItemMutation,
  useUpdateSstSelfAssessmentPopulationMutation,
  useRecalculateSstSelfAssessmentMutation,
  useFinalizeSstSelfAssessmentMutation,
  useGetSstStandardEvidenceQuery,
  useCreateSstStandardEvidenceMutation,
  useDeleteSstStandardEvidenceMutation,
  useGetSstStandardWorkspaceQuery,
  useSaveSstStandardRecordMutation,
  useOverrideSstStandardStatusMutation,
  useGetSstMinistryPackageQuery,
  useGetSstAuditOverviewQuery,
  useGetSstAuditsQuery,
  useCreateSstAuditMutation,
  useUpdateSstAuditMutation,
  useGetSstResponsibilitiesQuery,
  useGetMySstResponsibilitiesQuery,
  useCreateSstResponsibilityMutation,
  useUpdateSstResponsibilityMutation,
  useDeleteSstResponsibilityMutation,
  useReplaceSstCommitteeResponsibilitiesMutation,
  useGetSstMatricesQuery,
  useGetSstMatrixSourcesQuery,
  usePreviewSstMatrixMutation,
  useGetSstMatrixQuery,
  useCreateSstMatrixMutation,
  useUpdateSstMatrixMutation,
  useDeleteSstMatrixMutation,
  useGetSstPolicyStateQuery,
  usePublishSstPolicyMutation,
  useAcknowledgeSstPolicyMutation,
  useGetSstAccountabilityQuery,
  useGetSstCasesQuery,
  useGetSstCaseQuery,
  useCreateSstCaseMutation,
  useUpdateSstCaseMutation,
  useTransferSstCaseMutation,
  useCommentSstCaseMutation,
  useGetSstPolicyAcknowledgementsQuery,
  useGetSstMonthlyHoursQuery,
  useGetSstYearHoursQuery,
  useGetSstManagementRecordsQuery,
  useCreateSstManagementRecordMutation,
  useUpdateSstManagementRecordMutation,
  useDeleteSstManagementRecordMutation,
  useGetSstEquipmentQuery,
  useCreateSstEquipmentMutation,
  useUpdateSstEquipmentMutation,
  useGetSstEquipmentItemsQuery,
  useCreateSstEquipmentItemMutation,
  useUpdateSstEquipmentItemMutation,
  useDeleteSstEquipmentItemMutation,
  useGetSstEquipmentExpirationsQuery,
  useGetSstEquipmentEventsQuery,
  useCreateSstEquipmentEventMutation,
  useDeleteSstEquipmentEventMutation,
  useGetCommitteesQuery,
  useCreateCommitteeMutation,
  useOpenCommitteeNominationsMutation,
  useCreateCommitteeCandidateMutation,
  useUpdateCommitteeCandidateMutation,
  useOpenCommitteeVotingMutation,
  useCastCommitteeVoteMutation,
  useCloseCommitteeVotingMutation,
  useConformCommitteeMutation,
  useUploadCommitteeActMutation,
  useCreateCommitteeMeetingMutation,
  useUpdateCommitteeMeetingMutation,
  useCreateCommitteeTrainingMutation,
  useCreateCommitteeInspectionMutation,
  useUpdateCommitteeInspectionMutation,
  useNotifyCommitteeMutation,
  useGetAffiliationsQuery,
  useGetMyAffiliationsQuery,
  useGetCompanyArlContractsQuery,
  useAssignCompanyArlContractMutation,
  useGetInductionCoursesQuery,
  useGetInductionCertificatesQuery,
  useCreateInductionCourseMutation,
  useUpdateInductionCourseMutation,
  useDeleteInductionCourseMutation,
  useGetMyInductionCoursesQuery,
  useSubmitInductionAttemptMutation,
  useGetMyInductionCertificatesQuery,
  useGetSstCourseRosterQuery,
  useGetMySstCoursesQuery,
  useRegisterSstCourseEvidenceMutation,
  useRegisterMySstCourseEvidenceMutation,
  useReviewSstCourseEvidenceMutation,
  useGetSstCampaignQuery,
  useCompleteSstMissionMutation,
  useSkipSstMissionMutation,
  useGetSstCommunicationChannelsQuery,
  useCreateSstCommunicationChannelMutation,
  useUpdateSstCommunicationChannelMutation,
  useDeleteSstCommunicationChannelMutation,
  useGetMySstCommunicationReportsQuery,
  useCreateSstCommunicationReportMutation,
  useGetSstCommunicationReportsQuery,
  useUpdateSstCommunicationReportMutation,
  useAssignAffiliationMutation,
  useUpdateAffiliationMutation,
  useTerminateAffiliationMutation,
  useGetComplianceQuery,
  useCreateComplianceMutation,
  useUpdateComplianceMutation,
  useUploadOwnComplianceMutation,
  useUnlockComplianceMutation,
  useGetShiftsQuery,
  useGetShiftSettingsQuery,
  useUpdateShiftSettingsMutation,
  useGetShiftTemplatesQuery,
  useAssignShiftMutation,
  useGetShiftGroupsQuery,
  useAutoAssignShiftGroupsMutation,
  useAssignShiftGroupMutation,
  useUpdateShiftGroupMutation,
  useFillAreaShiftSequencesMutation,
  usePublishShiftBoardMutation,
  useGetShiftGridQuery,
  useGetEmployeeSettlementQuery,
  useAcceptPayrollSettlementMutation,
  useGetMyShiftBoardQuery,
  useGetMyPayrollQuery,
  useGetPayrollSettingsQuery,
  useUpdatePayrollSettingsMutation,
  useGetPayrollConceptsQuery,
  useCreatePayrollConceptMutation,
  useUpdatePayrollConceptMutation,
  useGetPayrollPeriodsQuery,
  useCreatePayrollPeriodMutation,
  useGetPayrollPeriodQuery,
  useCalculatePayrollPeriodMutation,
  useReviewPayrollPeriodMutation,
  useApprovePayrollPeriodMutation,
  usePayPayrollPeriodMutation,
  useClosePayrollPeriodMutation,
  useReopenPayrollPeriodMutation,
  useAddPayrollAdjustmentMutation,
  useGetPayrollItemQuery,
  useFillShiftSequenceMutation,
  useFillAdministrativeMonthMutation,
  useGetLegalContractsQuery,
  useGetLegalContractTypesQuery,
  useCreateLegalContractMutation,
  useUpdateLegalContractMutation,
  useFinalizeLegalContractMutation,
  useCreateLegalContractTypeMutation,
  useUpdateLegalContractTypeMutation,
  useExhaustLegalContractMutation,
  useReopenLegalContractMutation,
  useGetAreasQuery,
  useGetOrganizationOverviewQuery,
  useCreateAreaMutation,
  useGetPositionsQuery,
  useGetPosition360Query,
  useCreatePositionMutation,
  useGetPlantNeedsQuery,
  useUpsertPlantNeedMutation,
  useDeletePlantNeedMutation,
  useGetRequisitionsQuery,
  useCreateRequisitionMutation,
  useUpdateRequisitionMutation,
  useApproveRequisitionMutation,
  useRejectRequisitionMutation,
  useGetVacanciesQuery,
  useCreateVacancyMutation,
  usePublishVacancyMutation,
  useUnpublishVacancyMutation,
  useGetApplicationsQuery,
  useGetRecruitmentMetricsQuery,
  useGetPublicVacanciesQuery,
  useApplyToVacancyMutation,
  useUploadResumeMutation,
  useAddStageMutation,
  useGetApplicationStagesQuery,
  useUpdateSelectionStageMutation,
  useGetDiscAssessmentQuery,
  useSubmitDiscAssessmentMutation,
  useInterpretDiscAssessmentMutation,
  useDecideApplicationMutation,
  useGetSelectionInterviewsQuery,
  useCreateSelectionInterviewMutation,
  useUpdateSelectionInterviewMutation,
  useDeleteSelectionInterviewMutation,
  useHireApplicationMutation,
  useGetResumeUrlQuery,
  useLazyGetResumeUrlQuery,
  useSetTenantUserPasswordMutation,
  useGetRolesQuery,
  useGetRolePermissionsQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  useGetJobProfilesQuery,
  useGetJobProfileQuery,
  useCreateJobProfileMutation,
  useUpdateJobProfileMutation,
  useDeleteJobProfileMutation,
  useGetEmployeesQuery,
  useGetTeamEmployeesQuery,
  useGetEmployeeMonthlyHistoryQuery,
  useCreateEmployeeMutation,
  useUpdateEmployeeMutation,
  useUpdateMyEmployeePhotoMutation,
  useTerminateEmployeeMutation,
  useRehireEmployeeMutation,
  useCreateEmployeeAccountMutation,
  useResetEmployeePasswordMutation,
  useGetMyEmployeeProfileQuery,
  useGetMyPhotoQuery,
  useGetEmployeeProfileQuery,
  useGetOnboardingQuery,
  useGetEmployeeOnboardingQuery,
  useRegisterMyDocumentMutation,
  useRegisterEmployeeDocumentMutation,
  useGetSociodemographicProfilesQuery,
  useGetMySociodemographicQuery,
  useUpdateMySociodemographicMutation,
  useUpdateEmployeeSociodemographicMutation,
  useGetSociodemographicFieldsQuery,
  useCreateSociodemographicFieldMutation,
  useUpdateSociodemographicFieldMutation,
  useDeleteSociodemographicFieldMutation,
  useGetEmployeeSizesQuery,
  useGetStabilityTypesQuery,
  useGetStabilityCasesQuery,
  useGetMyStabilityCasesQuery,
  useCreateStabilityCaseMutation,
  useCreateMyStabilityCaseMutation,
  useUpdateStabilityCaseMutation,
  useUpdateMyStabilityCaseMutation,
  useDeleteStabilityCaseMutation,
  useGetMyEmployeeRequestsQuery,
  useGetEmployeeRequestInboxQuery,
  useCreateEmployeeRequestMutation,
  useReviewEmployeeRequestMutation,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useCreateUploadUrlMutation,
  useCreateDownloadUrlMutation,
  useGetRiskMatrixQuery,
  useCreateRiskAssessmentMutation,
  useUpdateRiskAssessmentMutation,
  useDeleteRiskAssessmentMutation,
  useGetRiskControlsQuery,
  useGetAllRiskControlsQuery,
  useGetSgsstCatalogQuery,
  useGetSgsstComponentQuery,
  useGetSgsstRecordsQuery,
  useCreateSgsstRecordMutation,
  useUpdateSgsstRecordMutation,
  useDeleteSgsstRecordMutation,
  useSyncSgsstComponentMutation,
  useGetSgsstCatalogsQuery,
  useGetSgsstCatalogItemsQuery,
  useCreateSgsstCatalogItemMutation,
  useUpdateSgsstCatalogItemMutation,
  useDeleteSgsstCatalogItemMutation,
  useGetSgsstComponentSettingsQuery,
  useUpdateSgsstComponentSettingMutation,
  useCreateRiskControlMutation,
  useUpdateRiskControlMutation,
  useGetProfesiogramsQuery,
  useSaveProfesiogramMutation,
  useCreateSstParaclinicalMutation,
  useGetEppOverviewQuery,
  useCreateEppCatalogItemMutation,
  useSetEppCatalogReturnableMutation,
  useUpsertEppMatrixMutation,
  useAdjustEppInventoryMutation,
  useCreateEppSpecialItemMutation,
  useUpdateEppSpecialItemMutation,
  useCreateEppInspectionMutation,
  useGetEppSpecialHistoryQuery,
  useCreatePurchaseRequestMutation,
  useUpdatePurchaseStatusMutation,
  useUpsertEppBudgetMutation,
  useGetEppDeliveryContextQuery,
  useSearchEppWorkersQuery,
  useIdentifyEppBiometricMutation,
  useVerifyEppWorkerAcceptanceMutation,
  useCreateEppDeliveryMutation,
  useGetEppDeliveriesQuery,
  useGetEppReturnContextQuery,
  useRegisterEppReturnMutation,
  useIssueSstClearanceMutation,
  useGetMyEppDeliveriesQuery,
  useAcceptEppDeliveryMutation,
  useGetEppReceiptQuery,
  useGetEmergencyOverviewQuery,
  useGetEmergencyContactsQuery,
  useCreateEmergencyContactMutation,
  useUpdateEmergencyContactMutation,
  useDeleteEmergencyContactMutation,
  useCreateEmergencyPlanMutation,
  useUpdateEmergencyPlanMutation,
  useDeleteEmergencyPlanMutation,
  useCreateEmergencyBrigadeMutation,
  useUpdateEmergencyBrigadeMutation,
  useDeleteEmergencyBrigadeMutation,
  useCreateEmergencyMemberMutation,
  useUpdateEmergencyMemberMutation,
  useDeleteEmergencyMemberMutation,
  useCreateEmergencyDrillMutation,
  useUpdateEmergencyDrillMutation,
  useDeleteEmergencyDrillMutation,
  useCreateEmergencyEvidenceMutation,
  useDeleteEmergencyEvidenceMutation,
  useGetComplianceSummaryQuery,
  useGetComplianceInstancesQuery,
  useGetComplianceInstanceQuery,
  useCreateComplianceInstanceMutation,
  useDeleteComplianceInstanceMutation,
  useUpdateComplianceInstanceMutation,
  useAddComplianceEvidenceMutation,
  useAddComplianceCommentMutation,
  useGetComplianceYearCloseQuery,
  useCloseComplianceYearMutation,
  useGetComplianceMyQuery,
  useGetConvivenciaOverviewQuery,
  useCreateConvivenciaCaseMutation,
  useUpdateConvivenciaCaseMutation,
  useCreateSexualHarassmentReportMutation,
  useUpdateSexualHarassmentReportMutation,
  useGetPesvOverviewQuery,
  useGetPesvPlanQuery,
  useSavePesvPlanMutation,
  useCreatePesvActivityMutation,
  useUpdatePesvActivityMutation,
  useDeletePesvActivityMutation,
  useGetPesvDriversQuery,
  useCreatePesvDriverMutation,
  useUpdatePesvDriverMutation,
  useDeletePesvDriverMutation,
  useGetPesvVehiclesQuery,
  useCreatePesvVehicleMutation,
  useUpdatePesvVehicleMutation,
  useDeletePesvVehicleMutation,
  useGetPesvVehicleDocumentsQuery,
  useCreatePesvVehicleDocumentMutation,
  useUpdatePesvVehicleDocumentMutation,
  useDeletePesvVehicleDocumentMutation,
  useGetPesvMaintenanceQuery,
  useCreatePesvMaintenanceMutation,
  useUpdatePesvMaintenanceMutation,
  useDeletePesvMaintenanceMutation,
  useGetPesvInspectionsQuery,
  useCreatePesvInspectionMutation,
  useUpdatePesvInspectionMutation,
  useDeletePesvInspectionMutation,
  useGetPesvRoutesQuery,
  useCreatePesvRouteMutation,
  useUpdatePesvRouteMutation,
  useDeletePesvRouteMutation,
  useCreatePesvRouteAssignmentMutation,
  useDeletePesvRouteAssignmentMutation,
  useGetPesvTripsQuery,
  useCreatePesvTripMutation,
  useUpdatePesvTripMutation,
  useDeletePesvTripMutation,
  useGetPesvTrainingsQuery,
  useCreatePesvTrainingMutation,
  useUpdatePesvTrainingMutation,
  useDeletePesvTrainingMutation,
  useGetPesvIncidentsQuery,
  useCreatePesvIncidentMutation,
  useUpdatePesvIncidentMutation,
  useDeletePesvIncidentMutation,
} = tenantApi;
