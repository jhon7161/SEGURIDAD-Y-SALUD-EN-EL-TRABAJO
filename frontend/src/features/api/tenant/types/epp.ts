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
  year?: number;
  budget_id?: string | null;
  budget_applied_at?: string | null;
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
  cycle_closed?: boolean;
  year?: number;
  catalog: EppCatalogItem[];
  matrix: EppMatrixItem[];
  inventory: EppInventoryItem[];
  special_items: EppSpecialItem[];
  purchases: EppPurchase[];
  budget: EppBudget | null;
  reconciliation?: {
    received: string;
    marked: string;
    executed: string;
    difference: string;
    pending: number;
    invalid_links: number;
    needs_review: boolean;
  };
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

export interface EppDeliveriesResponse {
  items: EppDelivery[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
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
  year?: number;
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
