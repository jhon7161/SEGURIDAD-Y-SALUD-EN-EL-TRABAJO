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
