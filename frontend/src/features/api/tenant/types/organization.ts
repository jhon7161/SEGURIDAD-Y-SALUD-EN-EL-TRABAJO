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
