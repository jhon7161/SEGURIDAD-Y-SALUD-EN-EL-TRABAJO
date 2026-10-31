-- ============================================================================
-- OPTIMUS · Licencia o permiso no remunerado
-- ============================================================================
BEGIN;

ALTER TABLE hr.employee_requests
  DROP CONSTRAINT IF EXISTS employee_requests_payment_rule_check;

ALTER TABLE hr.employee_requests
  ADD CONSTRAINT employee_requests_payment_rule_check
  CHECK (
    payment_rule IS NULL
    OR payment_rule IN (
      'eps_66',
      'eps_50',
      'arl_100',
      'license_100',
      'license_unpaid'
    )
  );

COMMIT;
