import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import type { SstEcosystemDesign } from '../../api/tenantApi';
import { api, coverageGaps, type Task } from './SurveillanceCoverage';
import { cancelledActivityText, reactivateActivity } from './planOrigin';

type Props = {
  year: number;
  assessment: string;
  training: boolean;
  design: SstEcosystemDesign;
  mutate: (update: (draft: SstEcosystemDesign) => SstEcosystemDesign) => void;
  clear: () => void;
};

export function CoverageProposal(props: Props) {
  const ctx = useAppSelector((s) => s.auth.context);
  const allowed =
    !!ctx?.tenant_id &&
    !ctx.read_only &&
    ['sst.manage', 'sst.read', 'sst.medical.read'].every((p) =>
      ctx.permissions.includes(p),
    );
  const q = api.useSurveillanceCoverageQuery(
    { tenant: ctx?.tenant_id ?? '', year: props.year },
    { skip: !allowed, refetchOnMountOrArgChange: true },
  );
  const task = q.currentData?.items.find((t) => t.id === props.assessment);
  return (
    <section className="panel" aria-label="Propuesta de vigilancia">
      <div className="row-actions">
        <h3>Vigilancia epidemiológica · {props.year}</h3>
        <button
          type="button"
          className="button button--ghost"
          onClick={props.clear}
        >
          Ver otras fuentes
        </button>
      </div>
      {!allowed ? (
        <p>Acceso restringido.</p>
      ) : q.isError ? (
        <button type="button" onClick={() => void q.refetch()}>
          Reintentar consulta de cobertura
        </button>
      ) : q.isFetching || !q.currentData ? (
        <p>Comprobando cobertura…</p>
      ) : !task ? (
        <p>Tarea no disponible en esta vigencia.</p>
      ) : (
        <Draft {...props} task={task} />
      )}
    </section>
  );
}
function Draft({ task, training, design, mutate }: Props & { task: Task }) {
  const kind = training ? 'training' : 'plan';
  const id = kind + '-sve-' + task.id;
  const existing = design[kind].find((item) => item.id === id);
  const gaps = coverageGaps(task);
  const target = [task.area, task.position, task.task, task.hazard]
    .filter(Boolean)
    .join(' · ');
  const measures = [
    (!task.programs.length ||
      task.unreviewed ||
      task.profiled !== task.staff ||
      task.confirmed === 0) &&
      'Revisar perfiles y exposición',
    task.confirmed != null &&
      task.examined != null &&
      task.examined < task.confirmed &&
      'verificar cobertura EMO',
    ((task.enrolled != null &&
      task.confirmed != null &&
      task.enrolled < task.confirmed) ||
      !task.programs.length) &&
      'revisar inclusión en SVE',
    (Object.values(task.factors).includes(0) ||
      Object.keys(task.environmental_alerts ?? {}).length > 0) &&
      'revisar mediciones y controles',
  ]
    .filter(Boolean)
    .join(', ');
  const [title, setTitle] = useState(() =>
    (
      (training
        ? 'Reconocimiento del peligro, controles y reporte de exposición'
        : measures || 'Revisar cobertura preventiva') +
      ' · ' +
      target
    ).slice(0, 260),
  );
  const [owner, setOwner] = useState(() =>
    (
      design.direction.responsible_name ||
      design.context.responsible_name ||
      'Coordinación SST'
    ).slice(0, 200),
  );
  const [month, setMonth] = useState('');
  const valid = !!month && !!owner.trim() && !!title.trim();
  function add() {
    if (!valid || !gaps.length) return;
    mutate((d) => {
      if (d[kind].length >= 5000 || d[kind].some((x) => x.id === id)) return d;
      const common = {
        id,
        months: [Number(month)],
        status: 'planned' as const,
        standards: [],
        source: 'sve',
        source_ref: task.id,
      };
      return training
        ? {
            ...d,
            training: [
              ...d.training,
              {
                ...common,
                topic: title.trim(),
                population: [task.area, task.position]
                  .filter(Boolean)
                  .join(' · ')
                  .slice(0, 200),
                facilitator: owner.trim(),
              },
            ],
          }
        : {
            ...d,
            plan: [
              ...d.plan,
              {
                ...common,
                activity: title.trim(),
                responsible: owner.trim(),
                progress: 0,
                resource: '',
              },
            ],
          };
    });
  }
  return (
    <>
      <strong>{target}</strong>
      {existing ? (
        existing.status === 'cancelled' ? (
          <div role="status">
            <p>{cancelledActivityText(existing)}.</p>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => mutate((d) => reactivateActivity(d, kind, id))}
            >
              Reactivar en el borrador
            </button>
          </div>
        ) : (
          <p role="status">
            Ya incluida en la fila{' '}
            {design[kind].findIndex((item) => item.id === id) + 1}. Revisa el
            plan y guarda los cambios pendientes.
          </p>
        )
      ) : !gaps.length ? (
        <p>Ya no hay brechas detectadas en la tarea.</p>
      ) : design[kind].length >= 5000 ? (
        <p>Se alcanzó el límite de 5.000 actividades.</p>
      ) : (
        <>
          <p>{gaps.join(' · ')}</p>
          <div className="form-grid form-grid--three">
            <label className="field">
              {training ? 'Tema propuesto' : 'Actividad propuesta'}
              <textarea
                className="input"
                maxLength={260}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="field">
              {training ? 'Facilitador' : 'Responsable'}
              <input
                className="input"
                maxLength={200}
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              />
            </label>
            <label className="field">
              Mes propuesto
              <select
                className="input"
                aria-label="Mes propuesto"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              >
                <option value="">Seleccionar mes</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {new Date(2020, i, 1).toLocaleString('es-CO', {
                      month: 'long',
                    })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p>
            Omite nombres de trabajadores y datos clínicos. Después de agregar
            la propuesta, guarda el plan.
          </p>
          <button
            type="button"
            className="button button--primary"
            disabled={!valid}
            onClick={add}
          >
            Agregar propuesta al borrador
          </button>
        </>
      )}
    </>
  );
}
