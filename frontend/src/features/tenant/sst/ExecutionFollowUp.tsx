import { OpenFileButton } from '../OpenFileButton';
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
export function useExecutionActions(enabled: boolean) {
  return useGetSstManagementRecordsQuery(
    { record_type: 'mejora' },
    { skip: !enabled, refetchOnMountOrArgChange: true },
  );
}
export function findReviewAction(
  records: SstManagementRecord[] | undefined,
  kind: Props['kind'],
  id: string,
  year: number,
  date: string,
) {
  return records?.find(
    (a) =>
      a.status !== 'cancelled' &&
      a.metadata?.source === 'execution_review' &&
      a.metadata.plan_kind === kind &&
      a.metadata.item_id === id &&
      a.metadata.cycle_year === year &&
      a.metadata.execution_date === date,
  );
}
export function reviewClosed(action?: SstManagementRecord) {
  return !!action && ['completed', 'verified'].includes(action.status);
}
export function ReviewAction({
  query,
  year,
  kind,
  id,
  date,
  name,
  initial,
  readOnly,
  dirty = false,
}: {
  query: ReturnType<typeof useExecutionActions>;
  year: number;
  kind: Props['kind'];
  id: string;
  date: string;
  name: string;
  initial: string;
  readOnly: boolean;
  dirty?: boolean;
}) {
  if (query.isError)
    return (
      <button type="button" onClick={() => void query.refetch()}>
        Reintentar consulta del plan de mejoramiento
      </button>
    );
  if (!query.currentData) return <p>Consultando acciones…</p>;
  const action = findReviewAction(
    query.currentData.items,
    kind,
    id,
    year,
    date,
  );
  if (action)
    return (
      <Action
        action={action}
        year={year}
        today={new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'America/Bogota',
        }).format(new Date())}
      />
    );
  if (readOnly) return <p>Sin acción registrada</p>;
  if (dirty)
    return <p>Guarda los cambios del plan para programar la reevaluación.</p>;
  return (
    <Proposal
      year={year}
      date={date}
      kind={kind}
      id={id}
      name={name}
      initial={initial}
      busy={query.isFetching}
      refresh={() => void query.refetch()}
    />
  );
}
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
  const query = useExecutionActions(items.length > 0);
  if (!items.length) return null;
  return (
    <section className="panel" aria-label="Reevaluación de eficacia">
      <h3>Reevaluación de eficacia · {items.length} con resultado no eficaz</h3>
      {items.map((item) => {
        const date = item.execution_review!.date;
        const name = 'activity' in item ? item.activity : item.topic;
        return (
          <div key={item.id + date} className="form-section">
            <strong>
              {name} · {date}
            </strong>
            <ReviewAction
              query={query}
              year={year}
              kind={kind}
              id={item.id}
              date={date}
              name={name}
              initial={'activity' in item ? item.responsible : item.facilitator}
              readOnly={readOnly}
              dirty={dirty}
            />
          </div>
        );
      })}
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
  const closed = reviewClosed(action);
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
      {action.metadata?.follow_up &&
      typeof action.metadata.follow_up === 'string' ? (
        <p>Seguimiento · {action.metadata.follow_up}</p>
      ) : null}
      {action.evidence_path ? (
        <OpenFileButton
          bucket="sst-evidence"
          path={action.evidence_path}
          label="Ver evidencia de reevaluación"
        />
      ) : (
        <p>Sin evidencia adjunta</p>
      )}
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
  const [owner, setOwner] = useState(initial.slice(0, 150));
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
