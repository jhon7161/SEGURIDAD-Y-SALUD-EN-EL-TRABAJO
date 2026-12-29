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
