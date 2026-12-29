import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import {
  useGetSstYearHoursQuery,
  type SstEcosystemDesign,
} from '../../api/tenantApi';
import { useSstIndicatorData } from './useSstIndicatorData';
import { buildIndicatorMonthSnapshot } from './indicatorMonthly';
import { monthLabel } from './indicatorData';
import { compareMonth } from './bulletinComparison';
import { cancelledActivityText, reactivateActivity } from './planOrigin';

export function BulletinSource({ id }: { id: string }) {
  const match = /^(?:plan|training)-epi-(\d{4})-(\d\d)-(\d{4})$/.exec(id);
  if (!match) return null;
  return (
    <div>
      <Link
        to={
          '/app/sst/salud?seccion=sve&vista=ausentismo&boletin=1&year=' +
          match[1] +
          '&referencia=' +
          match[3] +
          '#epi-' +
          match[1] +
          '-' +
          match[2]
        }
      >
        Boletín · {monthLabel(match[1] + '-' + match[2])} frente a {match[3]}
      </Link>
    </div>
  );
}

export function BulletinPlan({
  year,
  training,
  design,
  mutate,
  source,
  clear,
}: {
  year: number;
  training: boolean;
  design: SstEcosystemDesign;
  mutate: (f: (d: SstEcosystemDesign) => SstEcosystemDesign) => void;
  source: string;
  clear: () => void;
}) {
  const ctx = useAppSelector((s) => s.auth.context);
  const month = source.slice(0, 7);
  const base = Number(source.slice(8));
  const valid =
    /^\d{4}-(0[1-9]|1[0-2])-\d{4}$/.test(source) &&
    month.startsWith(year + '-') &&
    base >= 2019 &&
    base < year &&
    !!ctx?.permissions.includes('sst.medical.read') &&
    ctx.permissions.includes('sst.read');
  const data = useSstIndicatorData(year, valid);
  const prior = useGetSstYearHoursQuery({ year: base }, { skip: !valid });
  const [edit, setEdit] = useState<string>();
  const [owner, setOwner] = useState('');
  const [when, setWhen] = useState(Number(month.slice(5)));
  const id = (training ? 'training-' : 'plan-') + 'epi-' + source;
  const existing = (training ? design.training : design.plan).find(
    (x) => x.id === id,
  );
  const alerts = valid
    ? compareMonth(
        data,
        buildIndicatorMonthSnapshot(data, month),
        base,
        prior.currentData?.months,
      ).warnings
    : [];
  const value =
    edit ??
    (training
      ? 'Capacitar al equipo en medidas preventivas'
      : 'Revisar causas y definir medidas preventivas') +
      ' · ' +
      (valid ? monthLabel(month) : '') +
      ' · ' +
      alerts.join(', ');
  function add() {
    if (!valid || !alerts.length || !owner.trim() || value.trim().length < 3)
      return;
    mutate((d) => {
      if ((training ? d.training : d.plan).some((x) => x.id === id)) return d;
      const common = {
        id,
        months: [when],
        status: 'planned' as const,
        standards: [],
        source: 'epi',
        source_ref: source,
      };
      return training
        ? {
            ...d,
            training: [
              ...d.training,
              {
                ...common,
                topic: value.trim(),
                population: '',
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
                activity: value.trim(),
                resource: '',
                responsible: owner.trim(),
                progress: 0,
              },
            ],
          };
    });
  }
  return (
    <section
      className="eco-plan-summary"
      aria-label="Prevención desde el boletín"
    >
      <div>
        <h3>Boletín epidemiológico</h3>
        {!valid ? (
          <p>Revisa la vigencia y los permisos de salud ocupacional.</p>
        ) : existing ? (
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
            <p>
              Ya incluida ·{' '}
              {'topic' in existing ? existing.topic : existing.activity}. Guarda
              el plan si tienes cambios pendientes.
            </p>
          )
        ) : data.isError || prior.isError ? (
          <p role="alert">No se pudo comprobar la alerta.</p>
        ) : data.isLoading || prior.isFetching ? (
          <p>Comprobando alerta…</p>
        ) : !alerts.length ? (
          <p>Los registros actuales no muestran aumentos para este mes.</p>
        ) : (
          <>
            <p>
              {monthLabel(month)} frente a {base} · {alerts.join(' · ')}
            </p>
            <label className="field">
              {training ? 'Tema preventivo' : 'Actividad preventiva'}
              <input
                className="input"
                maxLength={200}
                value={value}
                onChange={(e) => setEdit(e.target.value)}
              />
            </label>
            <label className="field">
              {training ? 'Facilitador propuesto' : 'Responsable propuesto'}
              <input
                className="input"
                maxLength={100}
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              />
            </label>
            <label className="field">
              Mes de ejecución
              <select
                className="input"
                value={when}
                onChange={(e) => setWhen(Number(e.target.value))}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {monthLabel(year + '-' + String(i + 1).padStart(2, '0'))}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="button button--primary"
              disabled={!owner.trim() || value.trim().length < 3}
              onClick={add}
            >
              Agregar propuesta al borrador
            </button>
            <p>
              Completa los campos del plan y guarda los cambios. Omite datos
              personales y clínicos.
            </p>
          </>
        )}
        {valid && <BulletinSource id={id} />}
      </div>
      <button type="button" className="button button--ghost" onClick={clear}>
        Ver otras fuentes
      </button>
    </section>
  );
}
