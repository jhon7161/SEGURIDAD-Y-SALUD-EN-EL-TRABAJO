import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';

const SST_CRITERIA = [
  '¿La compra se puede evitar o sustituir por una alternativa más segura?',
  '¿La ficha técnica incluye especificaciones de seguridad y salud?',
  '¿Cumple requisitos legales, certificaciones y etiquetado?',
  '¿Se evaluaron los riesgos de instalación, uso y mantenimiento?',
  '¿Se definieron capacitación, EPP y señalización?',
  '¿Se previó la disposición final o el retiro seguro?',
];

export function Standard291Acquisitions({
  context,
}: {
  context: StandardMatrixExtraContext;
}) {
  const rows = context.rows.filter((row) =>
    Object.values(row.cells).some(
      (value) => value !== null && value !== undefined && value !== '',
    ),
  );
  const decision = (value: string) =>
    rows.filter((row) => String(row.cells.decision ?? '') === value).length;
  const approved = decision('Aprobada');
  const conditional = decision('Aprobada con condiciones');
  const rejected = decision('Rechazada');
  const pending = decision('Pendiente');
  const missingSpecs = rows.filter(
    (row) => !String(row.cells.sst_specifications ?? '').trim(),
  ).length;

  return (
    <section
      className="standard-291-acquisitions"
      aria-labelledby="standard-291-acquisitions-title"
    >
      <div className="form-section-heading">
        <div>
          <h3 id="standard-291-acquisitions-title">
            Valoración de la adquisición
          </h3>
          <p>
            El estándar 2.9.1 evalúa la necesidad y las especificaciones de SST
            del bien o servicio antes de comprar. La evaluación legal y la
            selección del proveedor se registran en el estándar 2.10.1.
          </p>
        </div>
        <Link
          to="/app/sst?seccion=estandares&estandar=2.10.1&tab=registro"
          className="button button--ghost button--small"
        >
          Ir a proveedores 2.10.1
        </Link>
      </div>

      <div className="standard-291-acquisitions__summary">
        <div>
          <span className="stat-label">Adquisiciones registradas</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span className="stat-label">Aprobadas</span>
          <strong>{approved}</strong>
        </div>
        <div>
          <span className="stat-label">Con condiciones</span>
          <strong>{conditional}</strong>
        </div>
        <div>
          <span className="stat-label">Rechazadas</span>
          <strong>{rejected}</strong>
        </div>
        <div>
          <span className="stat-label">Pendientes</span>
          <strong>{pending}</strong>
        </div>
      </div>

      <div className="standard-291-acquisitions__criteria">
        <span className="stat-label">Criterios mínimos de SST para compras</span>
        <ul>
          {SST_CRITERIA.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
      </div>

      {missingSpecs > 0 && (
        <Alert tone="warning">
          Hay {missingSpecs} adquisición(es) sin especificaciones de SST. Antes
          de aprobar la compra, describe los requisitos de seguridad y salud del
          bien o servicio.
        </Alert>
      )}

      {rows.length === 0 && (
        <Alert tone="info">
          Agrega la primera adquisición en la matriz. Registra la necesidad, las
          especificaciones de SST, las alternativas y la decisión de compra.
        </Alert>
      )}
    </section>
  );
}
