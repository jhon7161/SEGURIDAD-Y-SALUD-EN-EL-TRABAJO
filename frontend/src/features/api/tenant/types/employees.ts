import type {
  DocumentType,
  EmploymentStatus,
  JobRequirementKind,
} from './staffing';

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
