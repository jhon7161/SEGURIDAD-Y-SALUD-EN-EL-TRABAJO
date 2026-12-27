import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useCreateRequisitionMutation,
  useGetRequisitionsQuery,
  type PlantNeed,
  type HygieneArea,
} from '../../api/tenantApi';
import { RecordViews } from '../RecordViews';
import { queryErrorMessage } from '../../../lib/api';
import { totals } from './areaData';
export function AreaStaff({
  area,
  needs,
  canCreate,
}: {
  area: HygieneArea;
  needs: PlantNeed[];
  canCreate: boolean;
}) {
  const [chosen, select] = useState('');
  const drafts = useGetRequisitionsQuery(undefined, {
    skip: !canCreate,
    refetchOnMountOrArgChange: true,
  });
  const [create, status] = useCreateRequisitionMutation();
  const [message, notify] = useState('');

  const summary = totals(needs);
  const chosenNeed = needs.find((n) => n.id === chosen);
  function available(n: PlantNeed) {
    const pending =
      drafts.currentData?.items
        .filter(
          (r) =>
            r.area_id === area.id &&
            r.position_id === n.position_id &&
            r.status === 'draft',
        )
        .reduce((sum, r) => sum + Number(r.positions_requested), 0) ?? 0;
    return Math.max(0, n.required_count - n.current_count - pending);
  }
  if (!needs.length)
    return (
      <p>
        Sin planta registrada para esta área.{' '}
        <Link to="/app/estructura">Consultar estructura y cargos</Link>
      </p>
    );
  return (
    <>
      <p>
        Planta requerida <b>{summary.required}</b> · Actual{' '}
        <b>{summary.current}</b> · Faltantes <b>{summary.missing}</b> ·
        Cobertura por cargo <b>{summary.coverage}</b>
      </p>
      {message && <p role="status">{message}</p>}
      {drafts.isError && (
        <p role="alert">No se pudieron consultar las solicitudes existentes.</p>
      )}
      <RecordViews
        title="Planta por cargo"
        columns={[
          'Cargo',
          'Requeridos',
          'Actuales',
          'Faltantes',
          'Cobertura',
          'Solicitud',
        ]}
        grid="area-cards"
      >
        {(matrix) =>
          needs.map((n) => {
            const { missing, coverage } = totals([n]);
            const action =
              canCreate && missing > 0 && area.site_id ? (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  disabled={
                    !drafts.currentData ||
                    drafts.isFetching ||
                    drafts.isError ||
                    !available(n) ||
                    status.isLoading
                  }
                  onClick={() => {
                    select(n.id);
                    notify('');
                  }}
                >
                  {!available(n) ? 'Solicitado' : 'Solicitar personal'}
                </button>
              ) : (
                '—'
              );
            return matrix ? (
              <tr key={n.id}>
                <th>{n.position_name}</th>
                <td>{n.required_count}</td>
                <td>{n.current_count}</td>
                <td>{missing}</td>
                <td>{coverage}</td>
                <td>{action}</td>
              </tr>
            ) : (
              <article key={n.id}>
                <strong>{n.position_name}</strong>
                <p>
                  {n.current_count} de {n.required_count} · {coverage}
                </p>
                <p>Faltantes {missing}</p>
                {action}
              </article>
            );
          })
        }
      </RecordViews>
      {chosenNeed && (
        <form
          key={chosen}
          className="area-editor"
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget),
              count = Number(fields.get('count'));
            if (
              !area.site_id ||
              !count ||
              count > available(chosenNeed) ||
              status.isLoading
            )
              return;
            try {
              await create({
                site_id: area.site_id,
                area_id: area.id,
                position_id: chosenNeed.position_id,
                positions_requested: count,
                title: (chosenNeed.position_name + ' · ' + area.name).slice(
                  0,
                  150,
                ),
                need_type: 'vacante',
                justification: String(fields.get('reason')),
              }).unwrap();

              select('');
              notify(
                'Requisición creada. Continúa la gestión en Reclutamiento.',
              );
            } catch (err) {
              notify(
                queryErrorMessage(err, 'No se pudo guardar la requisición.'),
              );
            }
          }}
        >
          <strong>Nueva requisición · {chosenNeed.position_name}</strong>
          <small>
            Faltantes sin requisición en borrador · {available(chosenNeed)}
          </small>
          <label>
            Cantidad
            <input
              className="input"
              name="count"
              type="number"
              required
              min={1}
              max={available(chosenNeed)}
              defaultValue={available(chosenNeed)}
            />
          </label>
          <label>
            Justificación
            <input
              required
              className="input"
              minLength={5}
              maxLength={500}
              name="reason"
            />
          </label>
          <button
            className="button button--primary"
            disabled={
              status.isLoading ||
              drafts.isFetching ||
              drafts.isError ||
              !available(chosenNeed)
            }
          >
            Crear requisición
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => select('')}
          >
            Cancelar
          </button>
        </form>
      )}
      {canCreate && (
        <Link to="/app/reclutamiento">Ver requisiciones en Talento Humano</Link>
      )}
    </>
  );
}
