import { Alert } from '../../../../components/Alert';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';
import type { CollectionCompany } from './WasteCompaniesPanel';

const BIN_COLORS = [
  'Roja',
  'Amarilla',
  'Verde',
  'Azul',
  'Gris',
  'Negra',
  'Blanca',
  'Naranja',
  'Morada',
  'Café',
  'Otra',
];

function cellText(
  row: StandardMatrixExtraContext['rows'][number],
  key: string,
): string {
  const value = row.cells[key];
  return value === null || value === undefined ? '' : String(value);
}

function rowHasData(row: StandardMatrixExtraContext['rows'][number]): boolean {
  return Object.values(row.cells).some(
    (value) => value !== null && value !== undefined && value !== '',
  );
}

function colorClass(color: string): string {
  return color
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function WasteSummary({
  context,
  companies,
}: {
  context: StandardMatrixExtraContext;
  companies: CollectionCompany[];
}) {
  const rows = context.rows.filter(rowHasData);
  const countGroup = (value: string) =>
    rows.filter((row) => cellText(row, 'waste_group') === value).length;
  const activeCompanies = companies.filter(
    (company) => company.status === 'Activa',
  ).length;
  const pending = rows.filter((row) =>
    ['Pendiente', 'Programada', 'Vencida'].includes(
      cellText(row, 'status'),
    ),
  ).length;
  const withoutCompany = rows.filter(
    (row) => !cellText(row, 'collection_company').trim(),
  ).length;
  const hazardousWithoutManifest = rows.filter((row) => {
    const group = cellText(row, 'waste_group');
    return (
      (group === 'Peligroso' || group === 'Especial') &&
      !cellText(row, 'manifest_number').trim()
    );
  }).length;
  const colorCounts = BIN_COLORS.map((color) => ({
    color,
    count: rows.filter((row) => cellText(row, 'bin_color') === color).length,
  })).filter((item) => item.count > 0);

  return (
    <section className="waste-summary" aria-labelledby="waste-summary-title">
      <div className="waste-panel-heading">
        <div>
          <h3 id="waste-summary-title">Resumen de residuos</h3>
          <p className="table-secondary">
            Vista rápida de los residuos registrados, su grupo, el color de la
            caneca o bolsa y las empresas que los recogen. Los residuos
            peligrosos y especiales deben tener manifiesto o acta de entrega.
          </p>
        </div>
        <span className="table-secondary">
          {rows.length} residuo(s) · {companies.length} empresa(s)
        </span>
      </div>

      <div className="waste-summary__grid">
        <div>
          <span className="stat-label">Residuos registrados</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span className="stat-label">Normales</span>
          <strong>{countGroup('Normal')}</strong>
        </div>
        <div>
          <span className="stat-label">Especiales</span>
          <strong>{countGroup('Especial')}</strong>
        </div>
        <div>
          <span className="stat-label">Peligrosos</span>
          <strong>{countGroup('Peligroso')}</strong>
        </div>
        <div>
          <span className="stat-label">Empresas activas</span>
          <strong>{activeCompanies}</strong>
        </div>
        <div>
          <span className="stat-label">Pendientes de recolección</span>
          <strong>{pending}</strong>
        </div>
        <div>
          <span className="stat-label">Sin empresa asignada</span>
          <strong>{withoutCompany}</strong>
        </div>
      </div>

      {colorCounts.length > 0 && (
        <div className="waste-summary__colors">
          <span className="stat-label">Canecas y bolsas por color</span>
          <div className="waste-color-list">
            {colorCounts.map(({ color, count }) => (
              <span key={color} className="waste-color-chip">
                <span
                  className={`waste-color-dot waste-color-dot--${colorClass(color)}`}
                  aria-hidden="true"
                />
                {color}: {count}
              </span>
            ))}
          </div>
        </div>
      )}

      {withoutCompany > 0 && (
        <Alert tone="warning">
          Hay {withoutCompany} residuo(s) sin empresa recolectora asignada.
          Selecciona una empresa en la columna <strong>Empresa
          recolectora</strong> o agrégala en el panel de empresas.
        </Alert>
      )}
      {hazardousWithoutManifest > 0 && (
        <Alert tone="warning">
          Hay {hazardousWithoutManifest} residuo(s) peligroso(s) o especial(es)
          sin manifiesto o acta. Registra el número de manifiesto y conserva el
          certificado de disposición.
        </Alert>
      )}
      {rows.length === 0 && (
        <Alert tone="info">
          Agrega los residuos que produce la empresa. Los residuos de ejemplo
          de clínica y empresa general se cargan automáticamente como punto de
          partida; puedes ajustarlos o crear una fila nueva.
        </Alert>
      )}
    </section>
  );
}
