export type ErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'unprocessable_entity'
  | 'invitation_expired'
  | 'invitation_invalid'
  | 'auth_not_configured'
  | 'auth_unavailable'
  | 'tenant_read_only'
  | 'license_limit_reached'
  | 'plan_upgrade_required'
  | 'site_risk_not_allowed'
  | 'site_limit_reached'
  | 'subscription_required'
  | 'plan_eligibility_missing'
  | 'sst_profile_missing'
  | 'sst_standards_missing'
  | 'self_assessment_not_found'
  | 'self_assessment_item_not_found'
  | 'self_assessment_finalized'
  | 'self_assessment_pending'
  | 'committee_not_found'
  | 'committee_invalid_status'
  | 'committee_vigia_required'
  | 'committee_vote_already_cast'
  | 'committee_not_enough_candidates'
  | 'committee_invalid_conformation'
  | 'committee_no_voters'
  | 'risk_assessment_not_found'
  | 'epp_item_not_found'
  | 'epp_stock_insufficient'
  | 'epp_biometric_required'
  | 'epp_checklist_incomplete'
  | 'epp_special_item_unavailable'
  | 'internal_error';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode = 400,
    details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
