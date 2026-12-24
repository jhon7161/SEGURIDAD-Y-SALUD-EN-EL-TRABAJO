import { OpenFileButton } from '../OpenFileButton';
import {
  buildPayloadFields,
  payloadFileBucket,
} from './standardPayloadDisplay';

interface StandardPayloadViewProps {
  payload: Record<string, unknown> | null | undefined;
  fieldSchema?: Array<{ key: string; label: string; type: string }>;
  emptyLabel?: string;
}

/**
 * Presenta el payload de un estándar como ficha legible. No muestra IDs
 * internos ni rutas técnicas; los archivos se abren con su nombre funcional.
 */
export function StandardPayloadView({
  payload,
  fieldSchema = [],
  emptyLabel = 'Sin datos legibles.',
}: StandardPayloadViewProps) {
  const fields = buildPayloadFields(payload, fieldSchema);
  if (fields.length === 0) {
    return <p className="table-secondary">{emptyLabel}</p>;
  }

  return (
    <dl className="standard-payload">
      {fields.map((field) => (
        <div key={field.key} className="standard-payload__row">
          <dt>{field.label}</dt>
          <dd>
            {field.kind === 'file' && field.filePath ? (
              <OpenFileButton
                bucket={payloadFileBucket(field.filePath)}
                path={field.filePath}
                label={`Abrir ${field.label.toLowerCase()}`}
              />
            ) : field.kind === 'long' ? (
              <span className="standard-payload__long">{field.value}</span>
            ) : (
              field.value || '—'
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
