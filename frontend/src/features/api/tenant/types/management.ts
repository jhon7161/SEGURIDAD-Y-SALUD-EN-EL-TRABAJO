import type {
  SstSelfAssessmentCycleSummary,
  SstSelfAssessmentItem,
  SstSelfAssessmentItemStatus,
} from './standards';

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
  /** Vigencia resuelta por el servidor, disponible desde la actualización del ciclo. */
  year?: number;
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
    cycle_locked?: boolean;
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
