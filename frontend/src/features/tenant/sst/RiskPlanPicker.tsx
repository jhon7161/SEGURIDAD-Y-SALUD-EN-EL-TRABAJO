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
export function RiskPlanPicker({ year, training, design, mutate }: Props) {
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
          c.status !== 'cerrado' &&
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
        const added = list.some((x) => x.id === id);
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
              {added ? 'Agregado' : '+ Agregar'}
            </button>{' '}
            {c.title}
          </p>
        );
      })}
    </details>
  );
}
