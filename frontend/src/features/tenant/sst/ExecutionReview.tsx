import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import {
  useGetSstYearHoursQuery,
  useGetSstManagementRecordsQuery,
} from '../../api/tenantApi';
import {
  absenceDays,
  percentage,
  getAtelEvents,
  monthLabel,
} from './indicatorData';

const labels = {
  pending: 'Pendiente',
  effective: 'Eficaz',
  ineffective: 'No eficaz',
  inconclusive: 'No concluyente',
};
type Review = { date: string; outcome: keyof typeof labels; note: string };
declare module '../../api/tenantApi' {
  interface SstEcosystemPlanItem {
    execution_review?: Review;
  }
  interface SstEcosystemTrainingItem {
    execution_review?: Review;
  }
}
export function reviewLabel(r?: Review) {
  return r ? labels[r.outcome] : 'Sin fecha real';
}
function adjacent(date: string, offset: number) {
  return new Date(
    Date.UTC(
      Number(date.slice(0, 4)),
      Number(date.slice(5, 7)) - 1 + offset,
      1,
    ),
  )
    .toISOString()
    .slice(0, 7);
}
function Comparison({ date, today }: { date: string; today: string }) {
  const before = adjacent(date, -1),
    after = adjacent(date, 1);
  const ready = after < today.slice(0, 7);
  const a = useGetSstYearHoursQuery(
    { year: Number(before.slice(0, 4)) },
    { skip: !ready },
  );
  const b = useGetSstYearHoursQuery(
    { year: Number(after.slice(0, 4)) },
    { skip: !ready },
  );
  const records = useGetSstManagementRecordsQuery(
    { record_type: 'atel' },
    { skip: !ready },
  );
  if (!ready)
    return <p>Comparación disponible al finalizar {monthLabel(after)}.</p>;
  if (a.isError || b.isError || records.isError)
    return <p role="alert">No se pudieron consultar los indicadores.</p>;
  if (!a.currentData || !b.currentData || !records.currentData)
    return <p>Consultando indicadores…</p>;
  const events = getAtelEvents(records.currentData.items);
  return (
    <div className="measure-scroll">
      <table aria-label="Indicadores antes y después">
        <thead>
          <tr>
            <th>Mes</th>
            <th>Ausentismo</th>
            <th>AT</th>
            <th>EL nuevas</th>
          </tr>
        </thead>
        <tbody>
          {[before, after].map((key, i) => {
            const h = (i ? b : a).currentData?.months.find(
              (x) => x.month === key,
            );
            const month = events.filter((e) => e.month === key);
            return (
              <tr key={key}>
                <th scope="row">{monthLabel(key)}</th>
                <td>
                  {h && h.scheduled_days > 0
                    ? percentage(
                        absenceDays(h).counted,
                        h.scheduled_days,
                      ).toLocaleString('es-CO') + ' %'
                    : 'Sin base'}
                </td>
                <td>{month.filter((e) => e.type === 'AT').length}</td>
                <td>{month.filter((e) => e.type === 'EL').length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Datos de la empresa para los meses anterior y posterior. Los conteos
        reflejan registros disponibles. Verifica su cobertura y otras causas
        antes de concluir.
      </p>
    </div>
  );
}
export function ExecutionReview({
  year,
  value,
  disabled,
  change,
}: {
  year: number;
  value?: Review;
  disabled: boolean;
  change: (r?: Review) => void;
}) {
  const [open, setOpen] = useState(false);
  const allowed = useAppSelector((s) =>
    s.auth.context?.permissions.includes('sst.medical.read'),
  );
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
  }).format(new Date());
  const max = today < year + '-12-31' ? today : year + '-12-31';
  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      style={{ maxWidth: 'min(520px,75vw)' }}
    >
      <summary>Eficacia · {reviewLabel(value)}</summary>
      <label className="field">
        Fecha real de ejecución
        <input
          type="date"
          className="input"
          disabled={disabled || max < year + '-01-01'}
          min={year + '-01-01'}
          max={max}
          value={value?.date ?? ''}
          onChange={(e) =>
            change(
              e.target.value
                ? { date: e.target.value, outcome: 'pending', note: '' }
                : undefined,
            )
          }
        />
      </label>
      {value && (
        <>
          {open &&
            allowed &&
            value.date >= year + '-01-01' &&
            value.date <= max && <Comparison date={value.date} today={today} />}
          <label className="field">
            Valoración de eficacia
            <select
              disabled={disabled}
              className="input"
              value={value.outcome}
              onChange={(e) =>
                change({
                  ...value,
                  outcome: e.target.value as Review['outcome'],
                })
              }
            >
              {Object.entries(labels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Justificación sin datos personales
            <textarea
              className="input"
              disabled={disabled}
              maxLength={600}
              value={value.note}
              onChange={(e) => change({ ...value, note: e.target.value })}
            />
          </label>
          {value.outcome !== 'pending' && value.note.trim().length < 10 && (
            <p role="alert">
              Escribe al menos 10 caracteres para justificar la valoración.
            </p>
          )}
          <small>
            Guarda el plan para conservar la revisión. Cambiar la fecha reinicia
            la valoración.
          </small>
        </>
      )}
    </details>
  );
}
