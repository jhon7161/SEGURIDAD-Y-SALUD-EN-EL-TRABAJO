import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  type JobRelocation,
  useCreateSstManagementRecordMutation,
  useGetSstManagementRecordsQuery,
} from '../../api/tenantApi';
import { queryErrorMessage } from '../../../lib/api';

export function RelocationFollowUp({
  move,
  canManage,
}: {
  move: JobRelocation;
  canManage: boolean;
}) {
  const [owner, setOwner] = useState('');
  const [due, setDue] = useState('');
  const records = useGetSstManagementRecordsQuery(
    { record_type: 'mejora' },
    { refetchOnMountOrArgChange: true },
  );
  const [create, save] = useCreateSstManagementRecordMutation();
  const start = move.effective_date;
  const action = records.currentData?.items.find(
    (r) =>
      r.metadata?.source === 'job_relocation' &&
      r.metadata.relocation_id === move.id &&
      r.status !== 'cancelled',
  );
  const id = action?.id ?? save.data?.id;
  const valid = owner.trim().length > 1 && !!due && due >= start;
  return (
    <section className="form-section" aria-label="Seguimiento de reubicación">
      <h3>Seguimiento posterior al traslado</h3>
      <p>
        Verifica las condiciones del nuevo puesto y la eficacia de los ajustes.
        En el plan registra únicamente información operativa y evidencia sin
        datos clínicos.
      </p>
      {records.isError ? (
        <button type="button" onClick={() => void records.refetch()}>
          Reintentar consulta del plan
        </button>
      ) : records.isFetching ? (
        <p>Consultando plan…</p>
      ) : id ? (
        <div>
          {action && (
            <>
              <p>
                {String(action.metadata?.responsible ?? 'Sin responsable')} ·
                Plazo {action.due_date} ·{' '}
                {action.status === 'verified' ? 'Verificada' : 'Por verificar'}
              </p>
              <p>
                Eficacia ·{' '}
                {String(action.metadata?.effectiveness ?? 'Pendiente')} ·{' '}
                {action.evidence_path ? 'Con evidencia' : 'Sin evidencia'}
              </p>
            </>
          )}
          <Link
            to={
              '/app/sst?' +
              new URLSearchParams({
                seccion: 'estandares',
                estandar: '7.1.1',
                tab: 'registro',
                year: (action?.start_date ?? start).slice(0, 4),
                accionReubicacion: id,
              })
            }
          >
            Abrir seguimiento en el plan de mejoramiento
          </Link>
        </div>
      ) : canManage ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!valid || save.isLoading) return;
            const result = await create({
              record_type: 'mejora',
              standard_codes: ['7.1.1'],
              title: 'Verificar ajustes del puesto después del traslado',
              description:
                'Comprobar las condiciones del puesto, documentar los ajustes y verificar su eficacia.',
              start_date: start,
              due_date: due,
              status: 'planned',
              progress: 0,
              metadata: {
                source: 'job_relocation',
                relocation_id: move.id,
                responsible: owner.trim(),
                effectiveness: 'Pendiente',
              },
            });
            if ('error' in result) void records.refetch();
          }}
        >
          <div className="form-grid form-grid--two">
            <label className="field">
              Responsable del seguimiento
              <input
                className="input"
                required
                maxLength={120}
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              />
            </label>
            <label className="field">
              Fecha de revisión
              <input
                className="input"
                type="date"
                required
                min={start}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          </div>
          <button
            className="button button--primary"
            disabled={!valid || save.isLoading}
          >
            Programar seguimiento
          </button>
          {save.isError && (
            <p role="alert">
              {queryErrorMessage(
                save.error,
                'No se pudo programar el seguimiento.',
              )}
            </p>
          )}
        </form>
      ) : (
        <p>Sin seguimiento programado.</p>
      )}
    </section>
  );
}
