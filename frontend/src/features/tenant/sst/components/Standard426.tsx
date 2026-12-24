import { Link } from 'react-router-dom';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('4.2.6');

export function Standard426(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      headerContent={
        <div className="row-actions" style={{ marginBottom: 12 }}>
          <Link
            to="/app/sst/operacion/epp?tab=deliver"
            className="button button--primary button--small"
          >
            Entregar EPP
          </Link>
          <Link
            to="/app/sst/operacion/epp?tab=special"
            className="button button--ghost button--small"
          >
            Inspecciones de EPP
          </Link>
          <span className="table-secondary">
            La entrega se hace desde el celular con identificación del
            trabajador y comprobante con hash.
          </span>
        </div>
      }
    />
  );
}
