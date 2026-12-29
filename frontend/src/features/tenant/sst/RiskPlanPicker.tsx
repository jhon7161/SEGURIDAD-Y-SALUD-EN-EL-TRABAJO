import { ThreatProposal } from '../emergency/ThreatProposal';
import { CoverageProposal } from './CoverageProposal';
import { BulletinPlan } from './BulletinPlan';
import { AtelPlan } from './AtelPrevention';
import { InspectionPlan } from './InspectionPlan';
import { areaResultsApi } from './areaResultsApi';
import { useAppSelector } from '../../../app/hooks';
import { openControl } from './followUp';
import { cancelledActivityText, reactivateActivity } from './planOrigin';
import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { useGuideContext } from './useGuideContext';
import { useGuides } from './guideApi';
import {
  useGetAllRiskControlsQuery,
  useGetSstManagementRecordsQuery,
  type SstEcosystemDesign,
} from '../../api/tenantApi';
import { dateOf, linksOf } from './eventIndex';
type Props = {
  year: number;
  training: boolean;
  design: SstEcosystemDesign;
  mutate: (update: (d: SstEcosystemDesign) => SstEcosystemDesign) => void;
};
export function RiskPlanPicker(props: Props) {
  const [params, setParams] = useSearchParams();
  const threat = params.get('amenaza');
  const dimension = params.get('dimension') ?? '';
  if (threat) {
    return <ThreatProposal {...props} entry={threat} dimension={dimension}
      key={[props.year, threat, dimension, props.training].join(':')} clear={() => {
        const next = new URLSearchParams(params);
        next.delete('amenaza');
        next.delete('dimension');
        setParams(next);
      }} />;
  }
  const assessment = params.get('brechaSVE');
  if (assessment) {
    return <CoverageProposal {...props} assessment={assessment}
      key={assessment + props.year + props.training} clear={() => {
        const next = new URLSearchParams(params);
        next.delete('brechaSVE');
        setParams(next);
      }} />;
  }
  const area = params.get('areaControl');
  const control = params.get('control');
  const source = params.get('alertaBoletin');
  if (source) {
    return <BulletinPlan {...props} source={source} key={source + props.year + props.training} clear={() => {
      const next = new URLSearchParams(params);
      next.delete('alertaBoletin');
      setParams(next);
    }} />;
  }
  const eventId = params.get('eventoAtel');
  if (eventId) {
    return <AtelPlan {...props} eventId={eventId} key={eventId + props.year + props.training} clear={() => {
      const next = new URLSearchParams(params);
      next.delete('eventoAtel');
      setParams(next);
    }} />;
  }
  const action = params.get('accionInspeccion');
  if (!props.training && action) {
    return <InspectionPlan {...props} action={action} clear={() => {
      const next = new URLSearchParams(params);
      next.delete('accionInspeccion');
      setParams(next);
    }} />;
  }
  if (area && control) {
    return (
      <PlanControl
        {...props}
        area={area}
        control={control}
        clear={() => {
          const next = new URLSearchParams(params);
          next.delete('areaControl');
          next.delete('control');
          setParams(next);
        }}
      />
    );
  }
  return <AllSources {...props} />;
}

function PlanControl({
  training,
  year,
  design,
  mutate,
  area,
  control,
  clear,
}: Props & { area: string; control: string; clear: () => void }) {
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id) ?? '';
  const id = (training ? 'training-control-' : 'plan-control-') + control;
  const existing = training
    ? design.training.find((item) => item.id === id)
    : design.plan.find((item) => item.id === id);
  const q = areaResultsApi.useAreaPendingQuery(
    { tenant, year, area },
    {
      skip: !tenant || !!existing || !/^[a-z0-9-]+$/i.test(area),
      refetchOnMountOrArgChange: true,
    },
  );
  const item = q.currentData?.items.find((c) => c.id === control);
  const due = item?.due_date;
  const future = !!due && Number(due.slice(0, 4)) > year;
  const months = due?.startsWith(year + '-') ? [Number(due.slice(5, 7))] : [];
  const population = [
    item?.workers_exposed != null ? 'Expuestos: ' + item.workers_exposed : '',
    item?.area_name,
    item?.position_name,
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 200);
  const topic = [item?.hazard_name, item?.description]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 260);
  return (
    <section className="eco-plan-summary" aria-label="Control seleccionado">
      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <strong>Control de riesgos · {year}</strong>
        {existing ? (
          existing.status === 'cancelled' ? (
            <div role="status">
              <p>{cancelledActivityText(existing)}.</p>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() =>
                  mutate((d) =>
                    reactivateActivity(d, training ? 'training' : 'plan', id),
                  )
                }
              >
                Reactivar en el borrador
              </button>
            </div>
          ) : (
            <p role="status">
              Ya incluido ·{' '}
              {'topic' in existing
                ? existing.topic +
                  ' · ' +
                  (existing.status === 'executed' ? 'Ejecutada' : 'Programada')
                : existing.activity +
                  ' · ' +
                  existing.progress +
                  '% de avance'}
              . Guarda el plan si tienes cambios pendientes.
            </p>
          )
        ) : q.isError ? (
          <p role="alert">
            No se pudo consultar el control.{' '}
            <button type="button" onClick={() => q.refetch()}>
              Reintentar
            </button>
          </p>
        ) : q.isFetching ? (
          <p role="status">Consultando control…</p>
        ) : !item ? (
          <p role="status">
            Este control ya no está pendiente o no está disponible en esta área
            y vigencia.
          </p>
        ) : (
          <>
            <h3>{training ? topic : item.description}</h3>
            {training && (
              <>
                <p>
                  {population || 'Población por definir'} ·{' '}
                  {item.annual_nr == null
                    ? 'Sin NR anual'
                    : 'NR ' + year + ' · ' + item.annual_nr}
                </p>
                <small>
                  El número de expuestos corresponde a esta tarea. Revisa la
                  población y confirma si el responsable del control será el
                  facilitador.
                </small>
              </>
            )}
            <p>
              {item.task} · {item.responsible || 'Sin responsable'} ·{' '}
              {due?.split('-').reverse().join('/') || 'Sin fecha'}
            </p>
            <p>
              {future
                ? 'El vencimiento pertenece a una vigencia posterior.'
                : months.length
                  ? 'Se propone el mes del vencimiento.'
                  : 'Elige el mes de ejecución en el plan de esta vigencia.'}
            </p>
            {!future && (
              <button
                type="button"
                className="button button--primary"
                onClick={() =>
                  mutate((d) =>
                    training
                      ? d.training.some((x) => x.id === id)
                        ? d
                        : {
                            ...d,
                            training: [
                              ...d.training,
                              {
                                id,
                                topic,
                                population,
                                facilitator: item.responsible ?? '',
                                standards: [],
                                months,
                                status: 'planned',
                                source: 'control',
                                source_ref: control,
                              },
                            ],
                          }
                      : d.plan.some((x) => x.id === id)
                        ? d
                        : {
                            ...d,
                            plan: [
                              ...d.plan,
                              {
                                id,
                                activity: [item.description, item.task]
                                  .filter(Boolean)
                                  .join(' · ')
                                  .slice(0, 260),
                                responsible: item.responsible ?? '',
                                resource: '',
                                months,
                                standards: [],
                                progress: 0,
                                status: 'planned',
                                source: 'control',
                                source_ref: control,
                              },
                            ],
                          },
                  )
                }
              >
                {training
                  ? 'Agregar capacitación al borrador'
                  : 'Agregar al borrador del plan'}
              </button>
            )}
          </>
        )}
      </div>
      <button className="button button--ghost" type="button" onClick={clear}>
        Ver todas las fuentes
      </button>
    </section>
  );
}

function AllSources({ year, training, design, mutate }: Props) {
  const controls = useGetAllRiskControlsQuery();
  const events = useGetSstManagementRecordsQuery({ record_type: 'atel' });
  const guides = useGuides(year);
  const guide = useGuideContext();
  const [expandedFor, expand] = useState('');
  const [params] = useSearchParams();
  const risk = params.get('valoracion');
  const source = risk || guide.id;
  const focused = source && expandedFor !== source;
  const investigations = new Map(
    (events.currentData?.items ?? [])
      .filter((e) => e.record_type === 'atel' && e.status !== 'cancelled')
      .map((e) => [e.id, e] as const),
  );
  const choices = [
    ...guides.active
      .filter(
        (g) =>
          !focused ||
          (risk ? g.links.some((l) => l.id === risk) : g.item.id === guide.id),
      )
      .flatMap(({ item, data, links }) =>
        (training ? [data.training].filter(Boolean) : data.inspection).map(
          (title, index) => ({
            id: 'guide-' + item.id + '-' + index,
            title: training ? title : 'Inspección · ' + title,
            person: '',
            area: [
              ...new Set(
                links
                  .filter((l) => !focused || !risk || l.id === risk)
                  .map((l) => l.area + ' / ' + l.position),
              ),
            ].join(', '),
            due: null,
          }),
        ),
      ),
    ...(focused && !risk ? [] : (controls.currentData?.items ?? []))
      .filter(
        (c) =>
          (!focused || c.risk_assessment_id === risk) &&
          Number(c.evaluation_date.slice(0, 4)) <= year &&
          openControl(c) &&
          (!c.due_date || Number(c.due_date.slice(0, 4)) <= year),
      )
      .map((c) => ({
        id: 'control-' + c.id,
        title: c.hazard_name + ' · ' + c.description,
        person: c.responsible,
        area: c.position_name || c.area_name,
        due: c.due_date,
      })),
    ...(focused && !risk ? [] : Array.from(investigations.values()))
      .filter(
        (e) =>
          dateOf(e).startsWith(String(year)) &&
          linksOf(e.metadata).some(
            (l) => !focused || l.key === 'risk:' + risk,
          ) &&
          String(e.metadata.actions ?? '').trim(),
      )
      .map((e) => ({
        id: 'atel-' + e.id,
        title:
          String(e.metadata.event_type || 'AT/EL') +
          ' · ' +
          String(e.metadata.actions),
        person: '',
        area: e.site_name,
        due: e.due_date,
      })),
  ];
  const list = training ? design.training : design.plan;
  return (
    <details open={!!source} style={{ marginBlock: 14 }}>
      <summary style={{ cursor: 'pointer' }}>
        {focused
          ? risk
            ? 'Importar de la valoración seleccionada'
            : 'Importar de la ficha seleccionada'
          : 'Importar del tablero, controles e investigaciones'}{' '}
        · {choices.length}
      </summary>
      {source && (
        <button
          className="button button--ghost button--small"
          type="button"
          onClick={() => expand(focused ? source : '')}
        >
          {focused
            ? 'Mostrar todas las fuentes'
            : risk
              ? 'Volver a la valoración seleccionada'
              : 'Volver a la ficha seleccionada'}
        </button>
      )}
      <p>
        Selecciona una acción para preparar un borrador editable. Revisa los
        datos y guarda el plan. Los cambios posteriores en la fuente no
        sustituyen tus ajustes.
      </p>
      {(guides.q.isError || controls.isError || events.isError) && (
        <p role="alert">No se pudieron consultar todas las fuentes.</p>
      )}
      {choices.map((c) => {
        const id = (training ? 'training-' : 'plan-') + c.id;
        const existing = list.find((x) => x.id === id);
        const added = !!existing;
        const originFields =
          c.id.startsWith('control-')
            ? { source: 'control', source_ref: c.id.slice('control-'.length) }
            : c.id.startsWith('atel-')
              ? { source: 'atel', source_ref: c.id.slice('atel-'.length) }
              : c.id.startsWith('guide-')
                ? { source: 'guide', source_ref: c.id.slice('guide-'.length) }
                : {};
        return (
          <p key={id}>
            <button
              type="button"
              className="button button--ghost button--small"
              disabled={added}
              onClick={() =>
                mutate((d) => {
                  if ((training ? d.training : d.plan).some((x) => x.id === id))
                    return d;
                  const base = {
                    id,
                    months: c.due?.startsWith(String(year))
                      ? [Number(c.due.slice(5, 7))]
                      : [],
                    standards: [],
                    status: 'planned' as const,
                    ...originFields,
                  };
                  return training
                    ? {
                        ...d,
                        training: [
                          ...d.training,
                          {
                            ...base,
                            topic: c.title.slice(0, 260),
                            population: (c.area ?? '').slice(0, 200),
                            facilitator: c.person ?? '',
                          },
                        ],
                      }
                    : {
                        ...d,
                        plan: [
                          ...d.plan,
                          {
                            ...base,
                            activity: c.title.slice(0, 260),
                            resource: '',
                            responsible: c.person ?? '',
                            progress: 0,
                          },
                        ],
                      };
                })
              }
            >
              {existing?.status === 'cancelled'
                ? 'Cancelada en el plan'
                : added
                  ? 'Agregado'
                  : '+ Agregar'}
            </button>{' '}
            {c.title}
          </p>
        );
      })}
    </details>
  );
}
