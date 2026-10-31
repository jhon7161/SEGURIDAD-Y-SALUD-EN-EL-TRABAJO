-- ============================================================================
-- VAMOSTIO · Reglas automáticas de estándares desde módulos existentes
-- Presupuesto, metodología GTC 45, controles y entrega de EPP.
-- ============================================================================
BEGIN;

UPDATE sst.standards_catalog
   SET action_path = '/app/sst/gestion?standard=1.1.3&type=compra',
       action_label = 'Abrir presupuesto y compras',
       evidence_kind = 'module',
       module_hint = 'Presupuesto SST, compras y asignación de recursos.',
       verification_mode = 'mixed',
       auto_rule = 'management_record:1.1.3'
 WHERE code = '1.1.3'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET action_path = '/app/sst/gestion?standard=6.1.4&type=auditoria',
       action_label = 'Abrir auditorías',
       evidence_kind = 'module',
       module_hint = 'Auditorías del SG-SST con participación del COPASST.',
       verification_mode = 'mixed',
       auto_rule = 'management_record:6.1.4'
 WHERE code = '6.1.4'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET verification_mode = 'auto',
       auto_rule = 'risk_methodology'
 WHERE code = '4.1.1'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET verification_mode = 'auto',
       auto_rule = 'risk_controls'
 WHERE code = '4.2.1'
   AND deleted_at IS NULL;

UPDATE sst.standards_catalog
   SET verification_mode = 'auto',
       auto_rule = 'epp_delivery'
 WHERE code = '4.2.6'
   AND deleted_at IS NULL;

COMMIT;
