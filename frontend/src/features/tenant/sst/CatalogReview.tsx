import { useState } from 'react';
import {
  useUpdateRiskAssessmentMutation,
  type SgsstCatalogItem,
} from '../../api/tenantApi';
import { queryErrorMessage } from '../../../lib/api';
import {
  proposalOf,
  mergeProposal,
  isPending,
  type LinkedAssessment,
} from './catalogLink';
export function CatalogReview({
  row,
  item,
  manage,
  onSaved,
}: {
  row: LinkedAssessment;
  item?: SgsstCatalogItem;
  manage: boolean;
  onSaved: (updated: LinkedAssessment) => void;
}) {
  const history = row.catalog_history ?? [];
  const proposal = proposalOf(item);
  const [editing, edit] = useState<string>();
  const [message, notify] = useState('');
  const [update, state] = useUpdateRiskAssessmentMutation();
  if (!history.length && !item) return null;
  const suggested = mergeProposal(row, proposal);
  const notes = editing ?? suggested;
  const prev = history[0];
  async function accept() {
    if (
      !item ||
      !manage ||
      !notes.trim() ||
      notes.length > 4000 ||
      state.isLoading
    )
      return;
    try {
      const body = {
        notes,

        catalog_link: {
          id: item.id,
          proposal,
          revision: prev?.revision ?? 0,
          expected_notes: row.notes,
        },
      };
      const result = await update({ id: row.id, body }).unwrap();
      onSaved(result);
      notify(
        'Propuesta aceptada. Los controles registrados y la valoración se conservan.',
      );
      edit(undefined);
    } catch (e) {
      notify(
        queryErrorMessage(e, 'No se pudo guardar. Revisa la versión vigente.'),
      );
    }
  }
  return (
    <section className="form-section">
      <h3>Ficha de empresa · {item?.item_code ?? prev?.code}</h3>
      {!item || !item.is_active ? (
        <p>Ficha retirada o no disponible. Se conserva la última propuesta.</p>
      ) : isPending(row, item) ? (
        <>
          <h4>
            {prev ? 'Cambios pendientes' : 'Vincular valoración anterior'}
          </h4>
          <div className="form-grid form-grid--two">
            <div>
              <b>Notas actuales de la matriz</b>
              <p style={{ whiteSpace: 'pre-wrap' }}>{row.notes}</p>
            </div>
            <div>
              <b>Propuesta vigente en el catálogo</b>
              <p style={{ whiteSpace: 'pre-wrap' }}>{proposal}</p>
            </div>
          </div>
          {manage && (
            <>
              {suggested.includes('Propuesta actualizada por revisar') && (
                <p>
                  Hay texto propio o anterior. Revisa las dos versiones y
                  conserva solo las medidas pertinentes.
                </p>
              )}
              <label className="field">
                Notas que quedarán al aceptar · {notes.length}/4000
                <textarea
                  className="input textarea"
                  rows={10}
                  value={notes}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <p>
                Se conservará la versión anterior. Puedes cerrar sin aceptar.
              </p>
              <button
                type="button"
                className="button button--primary"
                disabled={
                  state.isLoading || !notes.trim() || notes.length > 4000
                }
                onClick={() => void accept()}
              >
                {prev ? 'Aceptar actualización' : 'Confirmar vínculo'}
              </button>
            </>
          )}
        </>
      ) : (
        <p>Sin cambios pendientes en el catálogo.</p>
      )}
      {message && <p role="status">{message}</p>}
      {history.length > 0 && (
        <details>
          <summary>Historial de propuestas · {history.length}</summary>
          {history.map((v) => (
            <details key={v.revision}>
              <summary>
                Versión {v.revision} ·{' '}
                {new Date(v.at).toLocaleString('es-CO', {
                  timeZone: 'America/Bogota',
                })}
              </summary>
              <small>Usuario · {v.author}</small>
              <p style={{ whiteSpace: 'pre-wrap' }}>
                Antes · {v.before || 'Registro inicial'}
              </p>
              <p style={{ whiteSpace: 'pre-wrap' }}>Propuesta · {v.proposal}</p>
              <p style={{ whiteSpace: 'pre-wrap' }}>Aceptada · {v.after}</p>
            </details>
          ))}
        </details>
      )}
    </section>
  );
}
