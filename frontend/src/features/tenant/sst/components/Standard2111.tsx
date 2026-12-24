import { Alert } from '../../../../components/Alert';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';

const template = getStandardMatrixTemplate('2.11.1');

const CHANGE_CRITERIA = [
  'Identificar el cambio, su origen y las áreas o procesos afectados.',
  'Evaluar el impacto en SST: personas, instalaciones, equipos, procesos y emergencias.',
  'Definir acciones, controles, responsables y fechas.',
  'Aprobar el cambio por la alta dirección o el nivel competente.',
  'Comunicar, implementar y verificar la eficacia del cambio.',
];

function Standard2111Summary({
  context,
}: {
  context: StandardMatrixExtraContext;
}) {
  const rows = context.rows.filter((row) =>
    Object.values(row.cells).some(
      (value) => value !== null && value !== undefined && value !== '',
    ),
  );
  const count = (key: string, value: string) =>
    rows.filter((row) => String(row.cells[key] ?? '') === value).length;
  const highImpact = count('impact_level', 'Alto');
  const mediumImpact = count('impact_level', 'Medio');
  const lowImpact = count('impact_level', 'Bajo');
  const open = count('status', 'Abierto');
  const inProgress = count('status', 'En ejecución');
  const closed = count('status', 'Cerrado');
  const cancelled = count('status', 'Cancelado');
  const pendingApproval = count('approval_status', 'Pendiente');
  const approved = count('approval_status', 'Aprobado');
  const approvedWithConditions = count(
    'approval_status',
    'Aprobado con condiciones',
  );
  const rejected = count('approval_status', 'Rechazado');
  const highImpactWithGaps = rows.filter(
    (row) =>
      String(row.cells.impact_level ?? '') === 'Alto' &&
      (!String(row.cells.actions ?? '').trim() ||
        String(row.cells.approval_status ?? '') === 'Pendiente'),
  ).length;

  return (
    <section
      className="standard-2111-summary"
      aria-labelledby="standard-2111-summary-title"
    >
      <div className="form-section-heading">
        <div>
          <h3 id="standard-2111-summary-title">Valoración del cambio</h3>
          <p>
            Cada cambio debe evaluarse antes de implementarlo. Los cambios de
            alto impacto requieren acciones, responsables y aprobación previa.
          </p>
        </div>
      </div>
      <div className="standard-2111-summary__grid">
        <div>
          <span className="stat-label">Cambios registrados</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span className="stat-label">Impacto alto</span>
          <strong>{highImpact}</strong>
        </div>
        <div>
          <span className="stat-label">Impacto medio</span>
          <strong>{mediumImpact}</strong>
        </div>
        <div>
          <span className="stat-label">Impacto bajo</span>
          <strong>{lowImpact}</strong>
        </div>
        <div>
          <span className="stat-label">Abiertos</span>
          <strong>{open}</strong>
        </div>
        <div>
          <span className="stat-label">En ejecución</span>
          <strong>{inProgress}</strong>
        </div>
        <div>
          <span className="stat-label">Cerrados</span>
          <strong>{closed}</strong>
        </div>
        <div>
          <span className="stat-label">Cancelados</span>
          <strong>{cancelled}</strong>
        </div>
        <div>
          <span className="stat-label">Aprobación pendiente</span>
          <strong>{pendingApproval}</strong>
        </div>
        <div>
          <span className="stat-label">Aprobados</span>
          <strong>{approved}</strong>
        </div>
        <div>
          <span className="stat-label">Aprobados con condiciones</span>
          <strong>{approvedWithConditions}</strong>
        </div>
        <div>
          <span className="stat-label">Rechazados</span>
          <strong>{rejected}</strong>
        </div>
      </div>
      <div className="standard-2111-summary__criteria">
        <span className="stat-label">Criterios para gestionar el cambio</span>
        <ul>
          {CHANGE_CRITERIA.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
      </div>
      {highImpactWithGaps > 0 && (
        <Alert tone="warning">
          Hay {highImpactWithGaps} cambio(s) de alto impacto sin acciones
          definidas o sin aprobación. Completa el análisis antes de
          implementarlo.
        </Alert>
      )}
      {rows.length === 0 && (
        <Alert tone="info">
          Registra el primer cambio con las listas desplegables de tipo,
          origen, impacto, aprobación y estado.
        </Alert>
      )}
    </section>
  );
}

export function Standard2111(props: StandardComponentProps) {
  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Gestión del cambio">
        Usa las listas desplegables para clasificar el cambio, su origen, el
        nivel de impacto, la aprobación y el estado. Los cambios de alto impacto
        deben tener acciones y aprobación antes de ejecutarse.
      </Alert>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      renderExtraContent={(context) => (
        <Standard2111Summary context={context} />
      )}
    />
  );
}
