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
