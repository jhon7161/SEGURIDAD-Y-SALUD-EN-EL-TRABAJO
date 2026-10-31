-- SST: solo ARL, exámenes ocupacionales y recomendaciones/restricciones.
-- EPS, pensión, caja, inducción y certificado pasan a TH.

ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'recommendation';
ALTER TYPE app.compliance_document_type ADD VALUE IF NOT EXISTS 'restriction';

UPDATE hr.document_compliance
   SET responsible_area = 'th'
 WHERE document_type = 'eps'
   AND deleted_at IS NULL;
