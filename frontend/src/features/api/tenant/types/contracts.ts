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
