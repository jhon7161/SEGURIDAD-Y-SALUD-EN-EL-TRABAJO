-- ============================================================================
-- OPTIMUS SST - Reconciliacion canonica del catalogo SG-SST integral
-- Actualiza solo metadatos de sst.sg_components (secciones y campos) para
-- eliminar campos duplicados, incorporar population_type y alinear opciones.
-- No modifica sg_records, sg_record_history ni sg_links.
-- ============================================================================
BEGIN;

LOCK TABLE sst.sg_components IN ACCESS EXCLUSIVE MODE;

DO $migration$
DECLARE
  patch record;
  current_sections jsonb;
  updated jsonb;
  records_before bigint;
  records_after bigint;
  history_before bigint;
  history_after bigint;
BEGIN
  SELECT count(*) INTO records_before FROM sst.sg_records;
  SELECT count(*) INTO history_before FROM sst.sg_record_history;

  FOR patch IN
    SELECT * FROM jsonb_to_recordset($patch$[{"comp_code":"03","section_code":"externos","new_section":{"code":"externos","title":"Personal externo","description":"Contratistas, trabajadores cooperados, en misión, aprendices y temporales.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En proceso","Completado","Vencido","No aplica"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Fecha de vencimiento","type":"date","column":true},{"key":"company","label":"Empresa","type":"text"},{"key":"document_number","label":"Cédula","type":"text"},{"key":"population_type","label":"Tipo de población","type":"select","options":["Contratista","Cooperado","En misión","Aprendiz","Temporal","Otro"]},{"key":"position","label":"Cargo","type":"text"},{"key":"site","label":"Sede","type":"text"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"08","section_code":"matriz","new_section":{"code":"matriz","title":"Matriz legal","description":"Requisito, obligación, aplicabilidad, responsable y evidencia.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En proceso","Completado","Vencido","No aplica"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Fecha de vencimiento","type":"date","column":true},{"key":"requirement","label":"Requisito","type":"textarea"},{"key":"applicability","label":"Aplicabilidad","type":"textarea"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"08","section_code":"planes","new_section":{"code":"planes","title":"Planes de acción","description":"Acciones para cerrar brechas legales, responsables y fechas.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En proceso","Completado","Vencido","No aplica"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Compromiso","type":"date","column":true},{"key":"action","label":"Acción","type":"textarea"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"09","section_code":"controles","new_section":{"code":"controles","title":"Controles y jerarquía","description":"Eliminación, sustitución, ingeniería, administrativo y EPP.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En ejecución","Implementado","Cerrado"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Fecha de vencimiento","type":"date","column":true},{"key":"control_type","label":"Tipo de control","type":"select","options":["Eliminación","Sustitución","Ingeniería","Administrativo","EPP"]},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"12","section_code":"seguimiento","new_section":{"code":"seguimiento","title":"Seguimiento de casos","description":"Casos, controles, remisiones y evolución.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["En seguimiento","Cerrado","Remitido"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Fecha de vencimiento","type":"date","column":true},{"key":"worker","label":"Trabajador","type":"text"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"13","section_code":"acciones","new_section":{"code":"acciones","title":"Acciones y seguimiento","description":"Acciones, responsables, fechas y verificación.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En proceso","Completado","Vencido","No aplica"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Fecha de vencimiento","type":"date","column":true},{"key":"action","label":"Acción","type":"textarea"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"15","section_code":"planes","new_section":{"code":"planes","title":"Planes de intervención","description":"Controles, responsables, fechas y seguimiento.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En proceso","Completado","Vencido","No aplica"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Compromiso","type":"date","column":true},{"key":"action","label":"Acción","type":"textarea"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}},{"comp_code":"22","section_code":"acciones","new_section":{"code":"acciones","title":"Acciones correctivas y preventivas","description":"Acción, causa, responsable, recursos y fechas.","fields":[{"key":"title","label":"Nombre del registro","type":"text","required":true,"column":true,"placeholder":"Escribe el nombre o la referencia principal"},{"key":"description","label":"Descripción","type":"textarea","placeholder":"Describe el alcance, el contenido o el resultado esperado"},{"key":"responsible","label":"Responsable","type":"text","column":true,"placeholder":"Nombre, cargo o área responsable"},{"key":"status","label":"Estado","type":"select","required":true,"column":true,"options":["Pendiente","En proceso","Completado","Vencido","No aplica"]},{"key":"start_date","label":"Fecha de inicio","type":"date"},{"key":"due_date","label":"Fecha de vencimiento","type":"date","column":true},{"key":"action_type","label":"Tipo de acción","type":"select","options":["Correctiva","Preventiva","Mejora"]},{"key":"cause","label":"Causa","type":"textarea"},{"key":"evidence","label":"Evidencia o soporte","type":"text","placeholder":"Nombre del documento, acta, certificado o enlace interno"},{"key":"notes","label":"Observaciones","type":"textarea"}]}}]$patch$::jsonb)
      AS x(comp_code text, section_code text, new_section jsonb)
  LOOP
    SELECT g.sections INTO current_sections
      FROM sst.sg_components g
     WHERE g.code = patch.comp_code
     FOR UPDATE;
    IF current_sections IS NULL THEN
      RAISE EXCEPTION 'Componente canonico ausente: %', patch.comp_code;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(current_sections) item
       WHERE item->>'code' = patch.section_code
    ) THEN
      RAISE EXCEPTION 'Seccion canonica ausente: %', patch.section_code;
    END IF;

    SELECT jsonb_agg(
             CASE WHEN value->>'code' = patch.section_code
                  THEN patch.new_section ELSE value END
             ORDER BY ordinality
           )
      INTO updated
      FROM jsonb_array_elements(current_sections) WITH ORDINALITY AS item(value, ordinality);

    UPDATE sst.sg_components
       SET sections = updated,
           updated_at = now()
     WHERE code = patch.comp_code;
  END LOOP;

  SELECT count(*) INTO records_after FROM sst.sg_records;
  SELECT count(*) INTO history_after FROM sst.sg_record_history;
  IF records_before <> records_after OR history_before <> history_after THEN
    RAISE EXCEPTION 'La reconciliacion no debe alterar registros historicos.';
  END IF;
END
$migration$;

COMMIT;
