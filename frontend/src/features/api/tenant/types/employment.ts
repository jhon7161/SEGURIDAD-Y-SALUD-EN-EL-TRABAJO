import type {
  InductionKind,
} from './recruitment';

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
