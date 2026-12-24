import { useCallback, useEffect, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import {
  getStandardMatrixTemplate,
  templateRows,
} from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import {
  DEFAULT_COLLECTION_COMPANIES,
  WasteCompaniesPanel,
  companiesInitialized,
  readCollectionCompanies,
  type CollectionCompany,
} from './WasteCompaniesPanel';
import { WasteSummary } from './WasteSummary';

const template = getStandardMatrixTemplate('3.1.9');

const BIN_GUIDE = [
  ['Roja', 'Infecciosos, cortopunzantes y anatomopatológicos', 'roja'],
  ['Amarilla', 'Químicos, farmacéuticos y especiales', 'amarilla'],
  ['Verde', 'Ordinarios y no aprovechables', 'verde'],
  ['Azul', 'Aprovechables limpios', 'azul'],
  ['Gris', 'Especiales, líquidos y gaseosos', 'gris'],
  ['Naranja', 'RAEE, pilas y baterías', 'naranja'],
  ['Morada', 'Radiactivos', 'morada'],
  ['Café', 'Orgánicos y restos de alimentos', 'cafe'],
] as const;

function initialCompanies(
  payload: Record<string, unknown> | undefined,
  canEdit: boolean,
): CollectionCompany[] {
  if (!payload) return canEdit ? DEFAULT_COLLECTION_COMPANIES : [];
  const stored = readCollectionCompanies(payload);
  if (stored.length > 0 || companiesInitialized(payload) || !canEdit) {
    return stored;
  }
  return DEFAULT_COLLECTION_COMPANIES;
}

export function Standard319(props: StandardComponentProps) {
  const canEdit = props.canManage && props.workspace.can_edit;
  const [companies, setCompanies] = useState<CollectionCompany[]>(() =>
    initialCompanies(props.workspace.record?.payload, canEdit),
  );

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setCompanies(initialCompanies(props.workspace.record?.payload, canEdit));
  }, [
    canEdit,
    props.workspace.record?.updated_at,
    props.workspace.record?.payload,
  ]);

  const getColumnOptions = useCallback(
    (column: { key: string }) =>
      column.key === 'collection_company'
        ? companies
            .filter((company) => company.status === 'Activa')
            .map((company) => company.name)
        : undefined,
    [companies],
  );

  if (!template) return null;

  const seedRows = templateRows(template);
  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Gestión integral de residuos">
        Registra los residuos sólidos, líquidos y gaseosos que produce la
        empresa. Selecciona el grupo, la clase, el estado físico y el color de
        la caneca o bolsa; asigna la empresa que los recoge y conserva el
        manifiesto o acta. Puedes agregar residuos propios de una clínica
        (biosanitarios, cortopunzantes, restos anatómicos, medicamentos,
        guantes y EPP usado), de oficina (ordinarios, papel, cartón, RAEE) o de
        cualquier otra operación.
      </Alert>
      <div className="waste-bin-guide">
        <span className="stat-label">Guía visual de colores</span>
        <div className="waste-bin-guide__list">
          {BIN_GUIDE.map(([color, description, slug]) => (
            <span key={color} className="waste-bin-guide__item">
              <span
                className={`waste-color-dot waste-color-dot--${slug}`}
                aria-hidden="true"
              />
              <strong>{color}:</strong> {description}
            </span>
          ))}
        </div>
        <p className="table-secondary">
          Los colores son una guía de apoyo. Prevalece el código interno de la
          empresa, el contrato con el gestor y la normativa aplicable.
        </p>
      </div>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      showExamples={false}
      seedRows={seedRows}
      seedLabel="los residuos de ejemplo"
      seedMatch={(row) =>
        String(row.cells.waste ?? '')
          .trim()
          .toLowerCase()
      }
      getColumnOptions={getColumnOptions}
      renderExtraContent={(context) => (
        <>
          <WasteSummary context={context} companies={companies} />
          <WasteCompaniesPanel
            context={context}
            companies={companies}
            onCompaniesChange={setCompanies}
          />
        </>
      )}
    />
  );
}
