import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import type { SstEcosystemDesign } from '../../api/tenantApi';
import {
  cancelledActivityText,
  reactivateActivity,
} from '../sst/planOrigin';
import {
  useReadiness,
  type Dimension,
  type Site,
  type Threat,
} from './EmergencyReadiness';
type Props = {
  year: number;
  training: boolean;
  entry: string;
  dimension: string;
  design: SstEcosystemDesign;
  mutate: (fn: (d: SstEcosystemDesign) => SstEcosystemDesign) => void;
  clear: () => void;
};
const labels = {
  people: 'Personas',
  resources: 'Recursos',
  processes: 'Procesos',
};
function validDimension(key: string): key is Dimension {
  return Object.hasOwn(labels, key);
}
export function ThreatProposal(props: Props) {
  const ctx = useAppSelector((s) => s.auth.context);
  const allowed =
    !!ctx?.tenant_id &&
    ctx.permissions.includes('sst.manage') &&
    ctx.permissions.includes('sst.read') &&
    !ctx.read_only;
  const q = useReadiness(
    { tenant: ctx?.tenant_id ?? '', year: props.year },
    { skip: !allowed, refetchOnMountOrArgChange: true },
  );
  const site = q.currentData?.items.find((s) =>
    s.threats.some((t) => t.id === props.entry),
  );
  const threat = site?.threats.find((t) => t.id === props.entry);
  const key = props.dimension;
  return (
    <section className="panel" aria-label="Intervención de emergencia">
      <div className="row-actions">
        <h3>Vulnerabilidad alta · {props.year}</h3>
        <button
          className="button button--ghost"
          type="button"
          onClick={props.clear}
        >
          Ver otras fuentes
        </button>
      </div>
      {!allowed ? (
        <p>Acceso restringido.</p>
      ) : q.isError ? (
        <button type="button" onClick={() => void q.refetch()}>
          Reintentar consulta de amenazas
        </button>
      ) : q.isFetching || !q.currentData ? (
        <p>Consultando la sede…</p>
      ) : !site?.editable ||
        !threat ||
        !validDimension(key) ||
        threat[`${key}Level`] !== 'Alta' ? (
        <p>
          La amenaza no tiene una valoración alta disponible en esta vigencia
          activa.
        </p>
      ) : (
        <Proposal {...props} site={site} threat={threat} dimension={key} />
      )}
    </section>
  );
}
function Proposal({
  training,
  design,
  mutate,
  site,
  threat,
  dimension,
  year,
}: Props & { site: Site; threat: Threat; dimension: Dimension }) {
  const kind = training ? 'training' : 'plan';
  const id = kind + '-threat-' + threat.id + '-' + dimension;
  const existing = design[kind].find((i) => i.id === id);
  const measure = threat[`${dimension}Measure`] || threat.action;
  const target = site.name + ' · ' + threat.title + ' · ' + labels[dimension];
  const brigades = site.brigades.map((b) => b.name).join(', ');
  const proposal =
    (training ? 'Preparación de brigada · ' : '') + target + ' · ' + measure;
  const needs = training
    ? brigades || 'Personal de ' + site.name + ' por designar'
    : dimension === 'resources'
      ? measure
      : threat.resources;
  const [title, setTitle] = useState(proposal.slice(0, 260));
  const [detail, setDetail] = useState(needs.slice(0, training ? 200 : 400));
  const [owner, setOwner] = useState(
    (threat.responsible || design.direction.responsible_name || '').slice(
      0,
      200,
    ),
  );
  const [month, setMonth] = useState(
    threat.due?.startsWith(year + '-')
      ? String(Number(threat.due.slice(5, 7)))
      : '',
  );
  const valid =
    !!title.trim() &&
    !!owner.trim() &&
    !!detail.trim() &&
    Number(month) >= 1 &&
    Number(month) <= 12;
  function add() {
    if (!valid) return;
    mutate((d) => {
      if (d[kind].length >= 5000 || d[kind].some((item) => item.id === id))
        return d;
      const common = {
        id,
        months: [Number(month)],
        status: 'planned' as const,
        standards: training ? ['5.1.2'] : ['5.1.1'],
        source: 'threat',
        source_ref: threat.id,
      };
      return training
        ? {
            ...d,
            training: [
              ...d.training,
              {
                ...common,
                topic: title.trim(),
                facilitator: owner.trim(),
                population: detail.trim(),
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
                resource: detail.trim(),
                progress: 0,
              },
            ],
          };
    });
  }
  return (
    <>
      <strong>{target}</strong>
      <p>Medida registrada · {measure}</p>
      <p>
        Equipos activos · {site.active} · En mantenimiento · {site.maintenance}
      </p>
      <p>
        Brigadas · {brigades || 'Sin brigada activa'} · Integrantes ·{' '}
        {site.members}
      </p>
      {!site.members && (
        <p role="status">
          Revisa la conformación de la brigada y define a quién convocar.
        </p>
      )}
      {existing ? (
        existing.status === 'cancelled' ? (
          <div role="status">
            <p>{cancelledActivityText(existing)}.</p>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                mutate((d) => reactivateActivity(d, kind, id))
              }
            >
              Reactivar en el borrador
            </button>
          </div>
        ) : (
          <p role="status">
            Ya incluida en la fila{' '}
            {design[kind].findIndex((i) => i.id === id) + 1}. Guarda los cambios
            pendientes del plan.
          </p>
        )
      ) : design[kind].length >= 5000 ? (
        <p>El plan alcanzó el límite de 5.000 actividades.</p>
      ) : (
        <>
          {(proposal.length > 260 ||
            needs.length > (training ? 200 : 400) ||
            threat.responsible?.length > 200) && (
            <p>
              Texto abreviado. Ajusta la propuesta con base en la medida
              completa.
            </p>
          )}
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
              {training ? 'Población convocada' : 'Recursos necesarios'}
              <textarea
                className="input"
                maxLength={training ? 200 : 400}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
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
                aria-label="Mes propuesto"
                className="input"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              >
                <option value="">Seleccionar mes</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option value={i + 1} key={i}>
                    {new Date(2020, i, 1).toLocaleString('es-CO', {
                      month: 'long',
                    })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            className="button button--primary"
            disabled={!valid}
            onClick={add}
          >
            Agregar intervención al borrador
          </button>
        </>
      )}
    </>
  );
}
