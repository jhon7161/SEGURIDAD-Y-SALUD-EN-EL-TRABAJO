-- ============================================================================
-- VAMOSTIO · Escalamiento de alertas de cumplimiento
-- Las obligaciones vencidas con responsable asignado notifican al responsable
-- y escalan a los usuarios con compliance.manage. Las no asignadas ya se
-- notifican a compliance.manage. La función sigue siendo idempotente por día.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.compliance_sync_alerts(p_tenant_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  rec record;
  v_user uuid;
  v_kind text;
  v_title text;
  v_message text;
  v_log uuid;
  v_inserted integer := 0;
  v_days integer;
BEGIN
  FOR rec IN
    SELECT i.id, i.tenant_id, i.title, i.area, i.due_date, i.responsible_user_id,
           i.responsible_employee_id, e.user_id AS employee_user_id
      FROM compliance.instances i
      LEFT JOIN hr.employees e ON e.id = i.responsible_employee_id
     WHERE i.status IN ('pending', 'in_progress')
       AND i.due_date <= CURRENT_DATE + 15
       AND i.year >= EXTRACT(YEAR FROM CURRENT_DATE)::integer - 1
       AND (p_tenant_id IS NULL OR i.tenant_id = p_tenant_id)
  LOOP
    v_days := rec.due_date - CURRENT_DATE;
    v_kind := CASE WHEN v_days < 0 THEN 'overdue' ELSE 'due_soon' END;
    -- En convivencia no se exponen casos ni nombres en notificaciones.
    v_title := CASE WHEN rec.area = 'convivencia'
                    THEN 'Obligación de convivencia pendiente'
                    ELSE rec.title END;
    v_message := CASE WHEN v_days < 0
                      THEN 'Venció el ' || to_char(rec.due_date, 'DD/MM/YYYY') || '. Ingresa a Cumplimiento anual para gestionarla.'
                      ELSE 'Vence el ' || to_char(rec.due_date, 'DD/MM/YYYY') || '. Ingresa a Cumplimiento anual para gestionarla.' END;
    v_user := COALESCE(rec.responsible_user_id, rec.employee_user_id);
    IF v_user IS NOT NULL THEN
      v_log := NULL;
      INSERT INTO compliance.notification_log (tenant_id, instance_id, alert_type, alert_date, recipient_user_id)
      VALUES (rec.tenant_id, rec.id, v_kind, CURRENT_DATE, v_user)
      ON CONFLICT (tenant_id, instance_id, alert_type, alert_date, recipient_user_id) DO NOTHING
      RETURNING id INTO v_log;
      IF v_log IS NOT NULL THEN
        INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
        VALUES (rec.tenant_id, v_user, 'compliance.' || v_kind, v_title, v_message, 'compliance_instance', rec.id);
        v_inserted := v_inserted + 1;
      END IF;

      -- Escalamiento a líderes con gestión cuando la obligación asignada venció.
      IF v_kind = 'overdue' THEN
        FOR v_user IN
          SELECT DISTINCT m.user_id
            FROM core.memberships m
            JOIN core.membership_roles mr ON mr.membership_id = m.id
            JOIN core.role_permissions rp ON rp.role_id = mr.role_id
           WHERE m.tenant_id = rec.tenant_id
             AND m.status = 'active'
             AND m.deleted_at IS NULL
             AND rp.permission_code = 'compliance.manage'
             AND m.user_id IS NOT NULL
             AND m.user_id <> COALESCE(rec.responsible_user_id, rec.employee_user_id)
        LOOP
          v_log := NULL;
          INSERT INTO compliance.notification_log (tenant_id, instance_id, alert_type, alert_date, recipient_user_id)
          VALUES (rec.tenant_id, rec.id, 'overdue', CURRENT_DATE, v_user)
          ON CONFLICT (tenant_id, instance_id, alert_type, alert_date, recipient_user_id) DO NOTHING
          RETURNING id INTO v_log;
          IF v_log IS NOT NULL THEN
            INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
            VALUES (
              rec.tenant_id,
              v_user,
              'compliance.escalated',
              v_title,
              'Escalamiento: la obligación venció el ' || to_char(rec.due_date, 'DD/MM/YYYY') || ' y sigue abierta. Ingresa a Cumplimiento anual para hacer seguimiento.',
              'compliance_instance',
              rec.id
            );
            v_inserted := v_inserted + 1;
          END IF;
        END LOOP;
      END IF;
    ELSE
      FOR v_user IN
        SELECT DISTINCT m.user_id
          FROM core.memberships m
          JOIN core.membership_roles mr ON mr.membership_id = m.id
          JOIN core.role_permissions rp ON rp.role_id = mr.role_id
         WHERE m.tenant_id = rec.tenant_id
           AND m.status = 'active'
           AND m.deleted_at IS NULL
           AND rp.permission_code = 'compliance.manage'
           AND m.user_id IS NOT NULL
      LOOP
        v_log := NULL;
        INSERT INTO compliance.notification_log (tenant_id, instance_id, alert_type, alert_date, recipient_user_id)
        VALUES (rec.tenant_id, rec.id, v_kind, CURRENT_DATE, v_user)
        ON CONFLICT (tenant_id, instance_id, alert_type, alert_date, recipient_user_id) DO NOTHING
        RETURNING id INTO v_log;
        IF v_log IS NOT NULL THEN
          INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
          VALUES (rec.tenant_id, v_user, 'compliance.' || v_kind, v_title, v_message, 'compliance_instance', rec.id);
          v_inserted := v_inserted + 1;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
  RETURN v_inserted;
END;
$$;

GRANT EXECUTE ON FUNCTION app.compliance_sync_alerts(uuid) TO app_backend;

COMMIT;
