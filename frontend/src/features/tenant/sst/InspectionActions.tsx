import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetSstManagementRecordsQuery,
  type SstManagementRecord,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { inspectionPlanUrl } from './InspectionPlan';

const statuses = {
  planned: 'Programada',
  in_progress: 'En curso',
  completed: 'Completada',
  verified: 'Verificada',
  cancelled: 'Cancelada',
};
const done = (r: SstManagementRecord) =>
  ['completed', 'verified', 'cancelled'].includes(r.status);

export function InspectionActions({
  assessment,
  year,
  control,
}: {
  assessment: string;
  year: number;
  control?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Inspecciones y acciones correctivas</summary>
      {open && (
        <History assessment={assessment} year={year} control={control} />
      )}
    </details>
  );
}
function History({
  assessment,
  year,
  control,
}: {
  assessment: string;
  year: number;
  control?: string | null;
}) {
  const [focused, setFocused] = useState(!!control);
  const scope = { risk_assessment_id: assessment };
  const inspections = useGetSstManagementRecordsQuery(
    { ...scope, record_type: 'inspeccion' },
    { refetchOnMountOrArgChange: true },
  );
  const actions = useGetSstManagementRecordsQuery(
    { ...scope, record_type: 'mejora' },
    { refetchOnMountOrArgChange: true },
  );
  if (inspections.isError || actions.isError)
    return (
      <p role="alert">
        No se pudo consultar el seguimiento.{' '}
        <button
          type="button"
          onClick={() => {
            void inspections.refetch();
            void actions.refetch();
          }}
        >
          Reintentar
        </button>
      </p>
    );
  if (!inspections.currentData || !actions.currentData)
    return <p role="status">Consultando inspecciones…</p>;
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
  }).format(new Date());
  const matches = (r: SstManagementRecord) =>
    r.metadata?.risk_assessment_id === assessment &&
    !!r.metadata.risk_control_id &&
    (!focused || r.metadata.risk_control_id === control);
  const corrections = actions.currentData.items.filter(
    (r) =>
      matches(r) &&
      r.metadata.source === 'area_inspection' &&
      r.metadata.inspection_record_id,
  );
  const records = inspections.currentData.items.filter(
    (r) => matches(r) && r.status !== 'cancelled',
  );
  const ids = new Set(records.map((r) => r.id));
  const groups = records.map((r) => ({
    inspection: r as SstManagementRecord | undefined,
    actions: corrections.filter(
      (a) =>
        a.metadata.inspection_record_id === r.id &&
        a.metadata.risk_control_id === r.metadata.risk_control_id,
    ),
  }));
  for (const action of corrections)
    if (!ids.has(String(action.metadata.inspection_record_id)))
      groups.push({ inspection: undefined, actions: [action] });
  const current = groups.filter(({ inspection, actions }) => {
    const source = inspection ?? actions[0];
    const origin = Number(
      source?.metadata.risk_year || source?.start_date?.slice(0, 4),
    );
    return origin === year || (origin < year && actions.some((a) => !done(a)));
  });
  return (
    <section aria-label="Seguimiento de inspecciones">
      {control && (
        <button
          type="button"
          className="button button--ghost"
          onClick={() => setFocused(!focused)}
        >
          {focused
            ? 'Ver todos los controles de esta valoración'
            : 'Solo el control seleccionado'}
        </button>
      )}
      <p>Vigencia {year} y acciones abiertas de años anteriores.</p>
      {!current.length && (
        <p>Sin inspecciones vinculadas para esta selección.</p>
      )}
      {current.map(({ inspection: r, actions: list }) => {
        const source = r ?? list[0]!;
        const meta = source.metadata;
        return (
          <article className="form-section" key={source.id}>
            <strong>
              {String(meta.control_description || source.title)} ·{' '}
              {source.start_date}
            </strong>
            {r ? (
              <>
                <p>
                  {meta.control_result === 'finding'
                    ? 'Hallazgo'
                    : meta.control_result === 'ok'
                      ? 'Conforme'
                      : meta.control_result === 'na'
                        ? 'No aplica'
                        : 'Inspección registrada'}{' '}
                  · {String(meta.area_name || r.site_name || '')}
                </p>
                {typeof meta.findings === 'string' && <p>{meta.findings}</p>}
                {r.evidence_path && (
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={r.evidence_path}
                    label="Ver evidencia de inspección"
                  />
                )}
                {meta.control_result === 'finding' &&
                  !list.some((a) => a.status !== 'cancelled') && (
                    <p role="status">Hallazgo sin acción correctiva vigente</p>
                  )}
              </>
            ) : (
              <p>Inspección de origen no disponible.</p>
            )}
            {list.map((a) => (
              <div key={a.id}>
                <strong>
                  {statuses[a.status]} · {a.progress}% ·{' '}
                  {String(a.metadata.corrective_action || a.title)}
                </strong>
                <p>
                  {a.employee_name ||
                    a.user_name ||
                    String(a.metadata.responsible || 'Sin responsable')}{' '}
                  · {a.due_date || 'Sin plazo'}{' '}
                  {!done(a) && a.due_date && a.due_date < today && ' · Vencida'}
                </p>
                <p>
                  Eficacia · {String(a.metadata.effectiveness || 'Pendiente')}
                </p>
                {typeof a.metadata.follow_up === 'string' && (
                  <p>{a.metadata.follow_up}</p>
                )}
                <div className="row-actions">
                  <Link
                    to={
                      '/app/sst?' +
                      new URLSearchParams({
                        seccion: 'estandares',
                        estandar: '7.1.1',
                        tab: 'registro',
                        year: String(year),
                        accionInspeccion: a.id,
                      })
                    }
                  >
                    Ver acción correctiva
                  </Link>
                  {!done(a) && (
                    <Link to={inspectionPlanUrl(a.id, year)}>
                      Revisar en plan anual
                    </Link>
                  )}
                  {a.evidence_path && (
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={a.evidence_path}
                      label="Ver evidencia de la acción"
                    />
                  )}
                </div>
              </div>
            ))}
          </article>
        );
      })}
    </section>
  );
}
