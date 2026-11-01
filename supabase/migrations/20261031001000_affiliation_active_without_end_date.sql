-- ============================================================================
-- Afiliaciones activas sin fecha de fin
-- La fecha de terminación pertenece al contrato, no a la afiliación vigente.
-- Solo se registra en la afiliación cuando inicia la desafiliación.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.sync_contract_affiliations(p_contract_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_contract hr.contracts%ROWTYPE;
  v_entity app.affiliation_entity;
  v_status app.affiliation_status;
  v_end date;
BEGIN
  SELECT * INTO v_contract FROM hr.contracts
   WHERE id = p_contract_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_contract.status IN ('terminated', 'expired')
     OR (v_contract.end_date IS NOT NULL AND v_contract.end_date < current_date) THEN
    v_status := 'pending_disaffiliation';
    v_end := COALESCE(v_contract.end_date, current_date);
  ELSIF v_contract.start_date > current_date THEN
    v_status := 'scheduled';
    v_end := NULL;
  ELSE
    v_status := 'active';
    v_end := NULL;
  END IF;

  FOREACH v_entity IN ARRAY ARRAY['eps','arl','pension','compensation_fund']::app.affiliation_entity[]
  LOOP
    INSERT INTO hr.social_security_affiliations (
      tenant_id, employee_id, contract_id, entity_type,
      start_date, end_date, status, disaffiliation_due_date
    ) VALUES (
      v_contract.tenant_id, v_contract.employee_id, v_contract.id, v_entity,
      v_contract.start_date, v_end, v_status,
      CASE WHEN v_status = 'pending_disaffiliation' THEN v_end ELSE NULL END
    )
    ON CONFLICT (contract_id, entity_type) DO UPDATE
      SET start_date = EXCLUDED.start_date,
          end_date = EXCLUDED.end_date,
          status = CASE
            WHEN hr.social_security_affiliations.status = 'terminated' THEN 'terminated'
            ELSE EXCLUDED.status
          END,
          disaffiliation_due_date = CASE
            WHEN hr.social_security_affiliations.status = 'terminated'
              THEN hr.social_security_affiliations.disaffiliation_due_date
            ELSE EXCLUDED.disaffiliation_due_date
          END,
          updated_at = now();
  END LOOP;

  IF v_status = 'pending_disaffiliation' THEN
    INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
    SELECT DISTINCT v_contract.tenant_id, m.user_id,
           'affiliation.pending_disaffiliation',
           'Desafiliación de seguridad social pendiente',
           'El contrato del colaborador terminó el ' || COALESCE(v_end::text, 'hoy') ||
           '. Gestiona la desafiliación inmediata de EPS, ARL, pensión y caja.',
           'contract', v_contract.id
      FROM core.memberships m
      JOIN core.membership_roles mr ON mr.membership_id = m.id
      JOIN core.roles r ON r.id = mr.role_id
     WHERE m.tenant_id = v_contract.tenant_id
       AND m.status = 'active'
       AND m.deleted_at IS NULL
       AND r.code IN ('company_admin','th_manager','hr_manager')
       AND NOT EXISTS (
         SELECT 1 FROM hr.notifications n
          WHERE n.entity_id = v_contract.id
            AND n.kind = 'affiliation.pending_disaffiliation'
            AND n.created_at::date = current_date
       );
  END IF;
END $$;

-- Limpiar fechas de fin proyectadas en afiliaciones que siguen vigentes.
UPDATE hr.social_security_affiliations a
   SET end_date = NULL,
       disaffiliation_due_date = NULL,
       updated_at = now()
  FROM hr.contracts c
 WHERE a.contract_id = c.id
   AND a.deleted_at IS NULL
   AND a.status IN ('active', 'scheduled')
   AND c.status NOT IN ('terminated', 'expired')
   AND (c.end_date IS NULL OR c.end_date >= current_date);

COMMIT;
