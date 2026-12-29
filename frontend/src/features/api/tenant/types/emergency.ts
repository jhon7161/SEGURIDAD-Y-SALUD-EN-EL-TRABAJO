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
