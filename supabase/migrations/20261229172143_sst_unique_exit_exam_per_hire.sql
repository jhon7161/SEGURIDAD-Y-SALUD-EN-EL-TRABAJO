-- No backfill: preserve historical exams, including those from earlier contracts.
SET LOCAL lock_timeout = '3s';
ALTER TABLE sst.occupational_exams ADD COLUMN exit_hire_date date;

CREATE FUNCTION sst.assign_exit_hire_date() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  hired date;
  effective date;
BEGIN
  IF NEW.exam_type <> 'egreso' OR NEW.employee_id IS NULL THEN
    NEW.exit_hire_date := NULL;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.exam_type = 'egreso' AND OLD.employee_id = NEW.employee_id AND OLD.tenant_id = NEW.tenant_id THEN
      NEW.exit_hire_date := OLD.exit_hire_date;
      -- Keep the original contract on ordinary edits, including after rehire.
      IF OLD.exit_hire_date IS NOT NULL OR
         (OLD.deleted_at IS NULL AND OLD.status <> 'cancelled' AND
          OLD.scheduled_date IS NOT DISTINCT FROM NEW.scheduled_date AND
          OLD.performed_date IS NOT DISTINCT FROM NEW.performed_date) THEN
        RETURN NEW;
      END IF;
    END IF;
  END IF;
  NEW.exit_hire_date := NULL;
  IF NEW.deleted_at IS NOT NULL OR NEW.status = 'cancelled' THEN RETURN NEW; END IF;
  SELECT e.hire_date INTO hired FROM hr.employees e
    WHERE e.tenant_id = NEW.tenant_id AND e.id = NEW.employee_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  effective := coalesce(NEW.performed_date, NEW.scheduled_date,
                         (NEW.created_at AT TIME ZONE 'America/Bogota')::date);
  IF effective < hired THEN RETURN NEW; END IF;
  NEW.exit_hire_date := coalesce(hired, '-infinity'::date);
  -- Older rows have no contract key. Compare only exams from the current period.
  IF EXISTS (
    SELECT 1 FROM sst.occupational_exams x
    WHERE x.tenant_id = NEW.tenant_id AND x.employee_id = NEW.employee_id
      AND x.id IS DISTINCT FROM NEW.id AND x.exam_type = 'egreso'
      AND x.status <> 'cancelled' AND x.deleted_at IS NULL AND x.exit_hire_date IS NULL
      AND coalesce(x.performed_date,x.scheduled_date,
          (x.created_at AT TIME ZONE 'America/Bogota')::date) >= NEW.exit_hire_date
  ) THEN
    RAISE EXCEPTION 'exit_exam_exists' USING ERRCODE = '23505', CONSTRAINT = 'uq_exit_exam_hire';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION sst.assign_exit_hire_date() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER assign_exit_hire_date BEFORE INSERT OR UPDATE ON sst.occupational_exams
  FOR EACH ROW EXECUTE FUNCTION sst.assign_exit_hire_date();

CREATE UNIQUE INDEX uq_exit_exam_hire
  ON sst.occupational_exams (tenant_id, employee_id, exit_hire_date)
  WHERE exam_type = 'egreso' AND status <> 'cancelled' AND deleted_at IS NULL
    AND exit_hire_date IS NOT NULL;
