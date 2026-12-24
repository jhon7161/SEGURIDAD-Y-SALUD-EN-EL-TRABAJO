import { Alert } from '../../../../components/Alert';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import {
  getStandardMatrixTemplate,
  templateRows,
} from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';

const template = getStandardMatrixTemplate('3.1.2');

const BASIC_ACTIVITY_TYPES = [
  'Medicina del trabajo',
  'Promoción de la salud',
  'Prevención de enfermedades',
  'Vigilancia epidemiológica',
  'Salud mental',
  'Vacunación',
  'Reincorporación laboral',
  'Otro',
];

function Standard312Summary({
  context,
}: {
  context: StandardMatrixExtraContext;
}) {
  const rows = context.rows.filter((row) =>
    Object.values(row.cells).some(
      (value) => value !== null && value !== undefined && value !== '',
    ),
  );
  const countStatus = (value: string) =>
    rows.filter((row) => String(row.cells.status ?? '') === value).length;
  const countType = (value: string) =>
    rows.filter((row) => String(row.cells.activity_type ?? '') === value).length;
  const withLegalBasis = rows.filter((row) =>
    Boolean(String(row.cells.legal_basis ?? '').trim()),
  ).length;

  return (
    <section
      className="standard-312-summary"
      aria-labelledby="standard-312-summary-title"
    >
      <div className="form-section-heading">
        <div>
          <h3 id="standard-312-summary-title">
            Valoración del programa de salud
          </h3>
          <p>
            Las actividades básicas de ley se cargan como punto de partida.
            Puedes editarlas, eliminarlas o agregar las que necesite la empresa.
          </p>
        </div>
      </div>
      <div className="standard-312-summary__grid">
        <div>
          <span className="stat-label">Actividades registradas</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span className="stat-label">Ejecutadas</span>
          <strong>{countStatus('Ejecutada')}</strong>
        </div>
        <div>
          <span className="stat-label">Programadas</span>
          <strong>{countStatus('Programada')}</strong>
        </div>
        <div>
          <span className="stat-label">Con base legal</span>
          <strong>{withLegalBasis}</strong>
        </div>
      </div>
      <div className="standard-312-summary__types">
        <span className="stat-label">Actividades por tipo</span>
        <div className="standard-312-summary__chips">
          {BASIC_ACTIVITY_TYPES.map((type) => (
            <span key={type} className="badge badge--none">
              {type}: {countType(type)}
            </span>
          ))}
        </div>
      </div>
      {rows.length === 0 && (
        <Alert tone="info">
          Agrega la primera actividad o usa las actividades básicas de ley como
          plantilla.
        </Alert>
      )}
    </section>
  );
}

export function Standard312(props: StandardComponentProps) {
  if (!template) return null;
  const seedRows = templateRows(template).map((row, index) => ({
    ...row,
    source_ref: `basic-312:${index + 1}`,
  }));

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Actividades básicas de ley">
        El sistema carga las actividades mínimas de medicina del trabajo,
        prevención y promoción como punto de partida. Revisa la lista, ajusta
        fechas y responsables, elimina lo que no aplique o agrega actividades
        propias. Las columnas de tipo, frecuencia y estado son listas
        desplegables.
      </Alert>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      showExamples={false}
      seedRows={seedRows}
      seedLabel="las actividades básicas exigidas por ley"
      seedMatch={(row) =>
        row.source_ref?.startsWith('basic-312:')
          ? row.source_ref
          : String(row.cells.activity ?? '')
              .trim()
              .toLowerCase()
      }
      renderExtraContent={(context) => (
        <Standard312Summary context={context} />
      )}
    />
  );
}
