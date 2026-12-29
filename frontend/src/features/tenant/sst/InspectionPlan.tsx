import { Link } from 'react-router-dom';
import {
  useGetSstManagementRecordsQuery,
  type SstEcosystemDesign,
} from '../../api/tenantApi';
import { cancelledActivityText, reactivateActivity } from './planOrigin';

export function inspectionPlanUrl(action: string, year: number) {
  return (
    '/app/sst?' +
    new URLSearchParams({
      seccion: 'diseno',
      paso: 'plan',
      year: String(year),
      accionInspeccion: action,
    })
  );
}
type Props = {
  year: number;
  action: string;
  clear: () => void;
  design: SstEcosystemDesign;
  mutate: (fn: (d: SstEcosystemDesign) => SstEcosystemDesign) => void;
};
export function InspectionPlan({ year, action, clear, design, mutate }: Props) {
  const q = useGetSstManagementRecordsQuery(
    { record_type: 'mejora' },
    { refetchOnMountOrArgChange: true },
  );
  const row = q.currentData?.items.find(
    (r) =>
      r.id === action &&
      r.metadata?.source === 'area_inspection' &&
      r.metadata.inspection_record_id,
  );
  const meta = row?.metadata;
  const text = (key: string) =>
    typeof meta?.[key] === 'string' ? String(meta[key]).trim() : '';
  const control = text('risk_control_id');
  const assessment = text('risk_assessment_id');
  const riskYear = String(meta?.risk_year ?? year);
  const id = 'plan-inspection-' + action;
  const existing = design.plan.find((p) => p.id === id);
  const related =
    control && design.plan.find((p) => p.id === 'plan-control-' + control);
  const due = row?.due_date;
  const month = due?.startsWith(year + '-') ? Number(due.slice(5, 7)) : 0;
  const responsible =
    row?.employee_name || row?.user_name || text('responsible');
  const correction =
    row?.description?.split('Acción: ').at(-1)?.trim() ||
    text('corrective_action') ||
    row?.title ||
    '';
  const activity = [
    correction,
    text('area_name') || row?.title,
    text('control_description'),
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 260);
  const closed =
    row && ['cancelled', 'completed', 'verified'].includes(row.status);
  const later = Number((due || row?.start_date)?.slice(0, 4)) > year;
  return (
    <section className="panel" aria-label="Hallazgo seleccionado">
      <div className="row-actions">
        <h3>Inspección de área · {year}</h3>
        <button type="button" className="button button--ghost" onClick={clear}>
          Ver otras fuentes
        </button>
      </div>
      {q.isError ? (
        <button type="button" onClick={() => void q.refetch()}>
          Reintentar consulta de la acción
        </button>
      ) : q.isFetching ? (
        <p>Consultando acción…</p>
      ) : !row ? (
        <p>
          La acción de inspección no está disponible para esta empresa o
          usuario.
        </p>
      ) : (
        <>
          <strong>{row.title}</strong>
          <p>{row.description}</p>
          <p>
            {responsible || 'Sin responsable'} · Plazo · {due || 'Sin fecha'}
          </p>
          {control && assessment && (
            <p>
              {text('hazard_name')} · {text('control_description')} · NR al
              inspeccionar {String(meta?.annual_nr ?? 'sin valorar')} ·{' '}
              <Link
                to={
                  '/app/sst/riesgos?' +
                  new URLSearchParams({
                    seccion: 'gtc45',
                    year: riskYear,
                    anteriores: '1',
                    revisionRiesgo: assessment,
                    controlMejora: control,
                  })
                }
              >
                Revisar control en GTC 45
              </Link>
            </p>
          )}
          <Link
            to={
              '/app/sst?' +
              new URLSearchParams({
                seccion: 'estandares',
                estandar: '7.1.1',
                tab: 'registro',
                year: String(year),
                accionInspeccion: action,
              })
            }
          >
            Ver acción correctiva
          </Link>
          {existing ? (
            existing.status === 'cancelled' ? (
              <div role="status">
                <p>{cancelledActivityText(existing)}.</p>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    mutate((d) => reactivateActivity(d, 'plan', id))
                  }
                >
                  Reactivar en el borrador
                </button>
              </div>
            ) : (
              <p role="status">
                Ya incluida · {existing.activity} · {existing.progress ?? 0} %
                de avance. Guarda el plan para conservar los cambios.
              </p>
            )
          ) : closed ? (
            <p>Acción cerrada o cancelada. No se programará nuevamente.</p>
          ) : later ? (
            <p>La acción corresponde a una vigencia posterior.</p>
          ) : (
            <>
              {related && (
                <p role="alert">
                  El control ya tiene una actividad · {related.activity}. Agrega
                  otra solo si la corrección requiere trabajo adicional.
                </p>
              )}
              <p>
                {month
                  ? 'Mes propuesto · ' +
                    new Date(year, month - 1, 1).toLocaleString('es-CO', {
                      month: 'long',
                    })
                  : 'Selecciona el mes en el borrador del plan.'}{' '}
                La programación no cierra el hallazgo.
              </p>
              <button
                type="button"
                className="button button--primary"
                onClick={() =>
                  mutate((d) =>
                    d.plan.some((p) => p.id === id)
                      ? d
                      : {
                          ...d,
                          plan: [
                            ...d.plan,
                            {
                              id,
                              activity,
                              responsible: responsible.slice(0, 200),
                              resource: text('resources').slice(0, 400),
                              months: month ? [month] : [],
                              standards: row.standard_codes,
                              progress: 0,
                              status: 'planned',
                              source: 'inspection',
                              source_ref: action,
                            },
                          ],
                        },
                  )
                }
              >
                {related
                  ? 'Agregar corrección independiente'
                  : 'Agregar corrección al borrador'}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
