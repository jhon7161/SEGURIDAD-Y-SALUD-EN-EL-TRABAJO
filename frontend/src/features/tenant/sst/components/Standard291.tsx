import { Alert } from '../../../../components/Alert';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';
import { Standard291Acquisitions } from './Standard291Acquisitions';

const template = getStandardMatrixTemplate('2.9.1');

export function Standard291(props: StandardComponentProps) {
  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Qué evalúa el 2.9.1">
        Aquí se identifica la necesidad de compra y se evalúan las
        especificaciones de seguridad y salud del bien o servicio, las
        alternativas y la decisión de adquisición. La verificación legal del
        proveedor, los contratos y las facturas se registran en el estándar
        2.10.1.
      </Alert>
    </div>
  );

  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={headerContent}
      renderExtraContent={(context) => (
        <Standard291Acquisitions context={context} />
      )}
    />
  );
}
