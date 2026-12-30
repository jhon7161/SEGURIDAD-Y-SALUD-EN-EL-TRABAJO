import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';

const PROVIDER_CRITERIA = [
  'Afiliaciones y seguridad social vigentes.',
  'SG-SST, ARL, Cámara de Comercio y RUT verificados.',
  'Plan de trabajo del contratista: actividades, riesgos, controles, responsables y cronograma.',
  'Registro sanitario, permiso o certificado del producto cuando aplique.',
  'Producto y empresa legales, con documentación vigente.',
  'EPP, capacitación e inducción del personal.',
  'Desempeño, accidentalidad y cumplimiento del servicio.',
  'Contrato, supervisión y seguimiento periódico.',
];

function normalized(value: unknown): string {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function bool(value: unknown): boolean {
  return value === true || value === 'true';
}

function providerType(document: Record<string, unknown>): string {
  const type = text(document.provider_type);
  if (
    type === 'Proveedor' ||
    type === 'Contratista' ||
    type === 'Proveedor y contratista'
  ) {
    return type;
  }
  return text(document.document_type) === 'Factura'
    ? 'Proveedor'
    : 'Contratista';
}

function isContractor(type: string): boolean {
  return type === 'Contratista' || type === 'Proveedor y contratista';
}

function isSupplier(type: string): boolean {
  return type === 'Proveedor' || type === 'Proveedor y contratista';
}

function legalKinds(document: Record<string, unknown>): Set<string> {
  if (!Array.isArray(document.legal_documents)) return new Set();
  return new Set(
    document.legal_documents
      .map((item) =>
        item && typeof item === 'object' && text((item as Record<string, unknown>).path)
          ? text((item as Record<string, unknown>).kind)
          : '',
      )
      .filter(Boolean),
  );
}

function missingRequirementCount(document: Record<string, unknown>): number {
  const legal = legalKinds(document);
  const type = providerType(document);
  let missing = 0;
  for (const kind of ['chamber', 'rut', 'sgsst']) {
    if (!legal.has(kind)) missing += 1;
  }
  if (!text(document.provider_legal_name)) missing += 1;
  if (!text(document.provider_tax_id)) missing += 1;
  if (isContractor(type)) {
    if (!legal.has('arl')) missing += 1;
    if (!text(document.work_plan_path)) missing += 1;
    if (!text(document.social_security_path)) missing += 1;
  }
  if (isSupplier(type) && bool(document.product_registration_required)) {
    if (!text(document.product_registration_path)) missing += 1;
    if (!text(document.product_registration_number)) missing += 1;
    if (!text(document.product_registration_entity)) missing += 1;
  }
  return missing;
}

export function Standard2101Evaluation({
  context, year,
}: {
  year: number;
  context: StandardMatrixExtraContext;
}) {
  const rows = context.rows.filter((row) =>
    Object.values(row.cells).some(
      (value) => value !== null && value !== undefined && value !== '',
    ),
  );
  const resultCount = (value: string) =>
    rows.filter((row) => String(row.cells.result ?? '') === value).length;
  const approved = resultCount('Aprobado');
  const conditional = resultCount('Aprobado con condiciones');
  const rejected = resultCount('Rechazado');
  const rawDocuments = context.form.payload.procurement_documents;
  const documents = Array.isArray(rawDocuments)
    ? (rawDocuments as Array<Record<string, unknown>>)
    : [];
  const key = (name: unknown, number: unknown) =>
    JSON.stringify([normalized(name), normalized(number)]);
  const indexed = new Map<string, Record<string, unknown> | null>();
  for (const document of documents) {
    const id = key(document.provider_legal_name, document.document_number);
    indexed.set(id, indexed.has(id) ? null : document);
  }
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date()));
  const cutoff = today < year + '-12-31' ? today : year + '-12-31';
  const validDate = (value: unknown) => {
    const day = text(value);
    const parsed = new Date(day);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
  };
  const approvedRows = rows.filter((row) =>
    ['Aprobado', 'Aprobado con condiciones'].includes(
      String(row.cells.result ?? ''),
    ),
  );
  const approvedWithoutLegal = approvedRows.filter(({ cells }) => {
    const doc = indexed.get(key(cells.provider, cells.contract));
    if (!text(cells.contract) || !doc || doc.legal_status !== 'Verificado' ||
      !text(doc.file_path) || missingRequirementCount(doc) ||
      !validDate(doc.document_date) || text(doc.document_date) > cutoff ||
      !validDate(doc.legal_verified_at) || text(doc.legal_verified_at) > cutoff) return true;
    const expiry = text(doc.product_registration_valid_until);
    return isSupplier(providerType(doc)) && bool(doc.product_registration_required) &&
      Boolean(expiry) && (!validDate(expiry) || expiry < cutoff);
  }).length;

  const contractorDocuments = documents.filter((document) =>
    isContractor(providerType(document)),
  );
  const contractorsWithPlan = contractorDocuments.filter((document) =>
    Boolean(text(document.work_plan_path)),
  ).length;
  const suppliersRequiringRegistration = documents.filter(
    (document) =>
      isSupplier(providerType(document)) &&
      bool(document.product_registration_required),
  );
  const productsRegistered = suppliersRequiringRegistration.filter(
    (document) => Boolean(text(document.product_registration_path)),
  ).length;
  const contractorsMissingPlan =
    contractorDocuments.length - contractorsWithPlan;
  const productsMissingRegistration =
    suppliersRequiringRegistration.length - productsRegistered;
  const requirementsComplete = documents.filter(
    (document) => missingRequirementCount(document) === 0,
  ).length;

  return (
    <section
      className="standard-2101-evaluation"
      aria-labelledby="standard-2101-evaluation-title"
    >
      <div className="form-section-heading">
        <div>
          <h3 id="standard-2101-evaluation-title">
            Valoración del proveedor o contratista
          </h3>
          <p>
            El estándar 2.10.1 evalúa criterios de SST, verifica la
            documentación legal y registra la selección, el contrato y el
            seguimiento. La necesidad y la evaluación de la compra están en el
            estándar 2.9.1.
          </p>
        </div>
        <Link
          to="/app/sst?seccion=estandares&estandar=2.9.1&tab=registro"
          className="button button--ghost button--small"
        >
          Ir a compras 2.9.1
        </Link>
      </div>

      <div className="standard-2101-evaluation__summary">
        <div>
          <span className="stat-label">Proveedores evaluados</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span className="stat-label">Aprobados</span>
          <strong>{approved}</strong>
        </div>
        <div>
          <span className="stat-label">Con condiciones</span>
          <strong>{conditional}</strong>
        </div>
        <div>
          <span className="stat-label">Rechazados</span>
          <strong>{rejected}</strong>
        </div>
        <div>
          <span className="stat-label">Verificación legal</span>
          <strong>{approvedRows.length - approvedWithoutLegal} / {approvedRows.length}</strong>
        </div>
        <div>
          <span className="stat-label">Contratistas con plan</span>
          <strong>
            {contractorsWithPlan} / {contractorDocuments.length}
          </strong>
        </div>
        <div>
          <span className="stat-label">Productos registrados</span>
          <strong>
            {productsRegistered} / {suppliersRequiringRegistration.length}
          </strong>
        </div>
        <div>
          <span className="stat-label">Requisitos completos</span>
          <strong>{requirementsComplete}</strong>
        </div>
      </div>

      <div className="standard-2101-evaluation__criteria">
        <span className="stat-label">Criterios mínimos de evaluación</span>
        <ul>
          {PROVIDER_CRITERIA.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
      </div>

      {approvedWithoutLegal > 0 && (
        <Alert tone="warning">
          Hay {approvedWithoutLegal} proveedor(es) aprobado(s) sin verificación
          legal completa. Comprueba que la razón social y el contrato u orden coincidan
          con un único expediente verificado y revisa sus fechas y soportes.
        </Alert>
      )}

      {contractorsMissingPlan > 0 && (
        <Alert tone="warning">
          Hay {contractorsMissingPlan} contratista(s) sin plan de trabajo. Para
          actividades tercerizadas debes adjuntar el plan de las actividades que
          realizarán dentro de la empresa, con riesgos, controles, responsables
          y cronograma.
        </Alert>
      )}

      {productsMissingRegistration > 0 && (
        <Alert tone="warning">
          Hay {productsMissingRegistration} proveedor(es) con producto que
          requiere registro sanitario, permiso o certificado legal y aún no
          tienen el soporte. Verifica también que la empresa vendedora sea legal
          y que el producto esté debidamente registrado.
        </Alert>
      )}

      {rows.length === 0 && (
        <Alert tone="info">
          Agrega el primer proveedor o contratista en la matriz. Evalúa criterios
          de SST, registra el resultado y verifica sus documentos legales antes
          de seleccionarlo.
        </Alert>
      )}
    </section>
  );
}
