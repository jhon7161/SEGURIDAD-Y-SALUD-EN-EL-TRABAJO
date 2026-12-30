import { Alert } from '../../../../components/Alert';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { Standard2101Documents } from './Standard2101Documents';
import { Standard2101Evaluation } from './Standard2101Evaluation';

const template = getStandardMatrixTemplate('2.10.1');

export function Standard2101(props: StandardComponentProps) {
  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Qué evalúa el 2.10.1">
        Aquí se evalúa y selecciona al proveedor o contratista: criterios de
        SST, documentos legales, resultado, contrato y seguimiento. La
        necesidad y la evaluación de la compra se registran en el estándar
        2.9.1.
      </Alert>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      renderExtraContent={(context) => (
        <>
          <Standard2101Evaluation context={context} year={props.workspace.year} />
          <Standard2101Documents context={context} />
        </>
      )}
    />
  );
}
