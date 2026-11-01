-- ============================================================================
-- La aceptación de nómina se invalida si cambian turnos o contrato
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION nm.invalidate_payroll_acceptance_by_shift()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM nm.payroll_acceptances
   WHERE tenant_id = NEW.tenant_id
     AND employee_id = NEW.employee_id
     AND month = date_trunc('month', NEW.shift_date)::date;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_shift_invalidate_payroll_acceptance
  ON nm.shift_assignments;
CREATE TRIGGER trg_shift_invalidate_payroll_acceptance
  AFTER INSERT OR UPDATE OF shift_date, start_time, end_time, hours,
    extra_hours, status, is_additional, deleted_at
  ON nm.shift_assignments
  FOR EACH ROW EXECUTE FUNCTION nm.invalidate_payroll_acceptance_by_shift();

CREATE OR REPLACE FUNCTION nm.invalidate_payroll_acceptance_by_contract()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM nm.payroll_acceptances
   WHERE tenant_id = NEW.tenant_id
     AND employee_id = NEW.employee_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contract_invalidate_payroll_acceptance
  ON hr.contracts;
CREATE TRIGGER trg_contract_invalidate_payroll_acceptance
  AFTER INSERT OR UPDATE OF base_salary_cop, start_date, end_date, status
  ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION nm.invalidate_payroll_acceptance_by_contract();

COMMIT;
