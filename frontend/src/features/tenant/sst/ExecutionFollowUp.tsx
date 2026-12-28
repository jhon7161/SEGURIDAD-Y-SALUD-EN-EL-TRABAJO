import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useCreateSstManagementRecordMutation,
  useGetSstManagementRecordsQuery,
  type SstEcosystemDesign,
  type SstManagementRecord,
} from '../../api/tenantApi';
import { queryErrorMessage } from '../../../lib/api';
type Props = {
  year: number;
  kind: 'plan' | 'training';
  design: SstEcosystemDesign;
  readOnly: boolean;
  dirty: boolean;
};
export function ExecutionFollowUp({
  year,
  kind,
  design,
  readOnly,
  dirty,
}: Props) {
  const items = design[kind].filter(
    (x) =>
      x.status === 'executed' && x.execution_review?.outcome === 'ineffective',
  );
  const q = useGetSstManagementRecordsQuery(
    { record_type: 'mejora' },
    { skip: !items.length, refetchOnMountOrArgChange: true },
  );
  const records = q.currentData;
  if (!items.length) return null;
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
  }).format(new Date());
  return (
    <section className="panel" aria-label="Reevaluación de eficacia">
      <h3>Reevaluación de eficacia · {items.length} con resultado no eficaz</h3>
      {q.isError ? (
        <button type="button" onClick={() => void q.refetch()}>
          Reintentar consulta del plan de mejoramiento
        </button>
      ) : !records ? (
        <p>Consultando acciones…</p>
      ) : (
        items.map((item) => {
          const date = item.execution_review!.date;
          const action = records.items.find(
            (a) =>
              a.status !== 'cancelled' &&
              a.metadata?.source === 'execution_review' &&
              a.metadata.plan_kind === kind &&
              a.metadata.item_id === item.id &&
              a.metadata.execution_date === date,
          );
          const name = 'activity' in item ? item.activity : item.topic;
          return (
            <div key={item.id + date} className="form-section">
              <strong>
                {name} · {date}
              </strong>
              {action ? (
                <Action action={action} year={year} today={today} />
              ) : readOnly ? (
                <p>Sin acción registrada</p>
              ) : dirty ? (
                <p>
                  Guarda los cambios del plan para programar la reevaluación.
                </p>
              ) : (
                <Proposal
                  year={year}
                  date={date}
                  kind={kind}
                  id={item.id}
                  name={name}
                  initial={
                    'activity' in item ? item.responsible : item.facilitator
                  }
                  busy={q.isFetching}
                  refresh={() => void q.refetch()}
                />
              )}
            </div>
          );
        })
      )}
    </section>
  );
}
function link(year: number, id: string) {
  return (
    '/app/sst?' +
    new URLSearchParams({
      seccion: 'estandares',
      estandar: '7.1.1',
      tab: 'registro',
      year: String(year),
      accionEficacia: id,
    })
  );
}
function Action({
  action,
  year,
  today,
}: {
  action: SstManagementRecord;
  year: number;
  today: string;
}) {
  const closed = ['completed', 'verified'].includes(action.status);
  const late = !closed && !!action.due_date && action.due_date < today;
  return (
    <div>
      <span
        className={
          'badge ' +
          (late
            ? 'badge--inactive'
            : closed
              ? 'badge--active'
              : 'badge--pending')
        }
      >
        {closed
          ? 'Reevaluación cerrada'
          : late
            ? 'Reevaluación vencida'
            : 'Reevaluación programada'}
      </span>{' '}
      {String(action.metadata?.responsible ?? '')} · {action.due_date} ·{' '}
      <Link to={link(year, action.id)}>Ver acción de mejora</Link>
    </div>
  );
}
function Proposal({
  year,
  date,
  kind,
  id,
  name,
  initial,
  busy,
  refresh,
}: {
  year: number;
  date: string;
  kind: string;
  id: string;
  name: string;
  initial: string;
  busy: boolean;
  refresh: () => void;
}) {
  const [create, save] = useCreateSstManagementRecordMutation();
  const [title, setTitle] = useState(
    ('Revisar y ajustar · ' + name).slice(0, 150),
  );
  const [owner, setOwner] = useState(initial);
  const [due, setDue] = useState('');
  const valid =
    title.trim().length >= 3 && !!owner.trim() && !!due && due >= date;
  if (save.data)
    return <Link to={link(year, save.data.id)}>Ver acción de mejora</Link>;
  return (
    <details>
      <summary>Sin acción · Programar reevaluación</summary>
      <div className="form-grid form-grid--three">
        <label className="field">
          Acción correctiva
          <input
            className="input"
            value={title}
            maxLength={150}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="field">
          Responsable de reevaluación
          <input
            className="input"
            value={owner}
            maxLength={150}
            onChange={(e) => setOwner(e.target.value)}
          />
        </label>
        <label className="field">
          Fecha de reevaluación
          <input
            className="input"
            type="date"
            min={date}
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </label>
      </div>
      <button
        className="button button--primary"
        type="button"
        disabled={!valid || busy || save.isLoading}
        onClick={async () => {
          if (!valid || busy || save.isLoading) return;
          const result = await create({
            record_type: 'mejora',
            standard_codes: ['7.1.1'],
            title: title.trim(),
            description:
              'Revisar la causa del resultado no eficaz y comprobar los ajustes realizados.',
            start_date: date,
            due_date: due,
            status: 'planned',
            progress: 0,
            metadata: {
              source: 'execution_review',
              plan_kind: kind,
              item_id: id,
              cycle_year: year,
              execution_date: date,
              responsible: owner.trim(),
              effectiveness: 'Pendiente',
            },
          });
          if ('error' in result) refresh();
        }}
      >
        Crear acción de reevaluación
      </button>
      {save.isError && (
        <p role="alert">
          {queryErrorMessage(
            save.error,
            'No se confirmó la creación. Revisa el plan.',
          )}
        </p>
      )}
    </details>
  );
}
