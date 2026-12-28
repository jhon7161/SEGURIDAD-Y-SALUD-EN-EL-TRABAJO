import { DeadlineAccount } from './DeadlineAccount';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { tenantApi } from '../../api/tenantApi';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { years } from './prevention';
import './measurements.css';

type Kind = 'copasst' | 'convivencia';
type Meeting = {
  id: string;
  date: string;
  status: string;
  act: boolean;
  file: boolean;
  actions: {
    id: string;
    status: string;
    due: string | null;
    late: boolean;
    effective: boolean;
    evidence: boolean;
  }[];
};
type Committee = {
  type: Kind;
  mode: string;
  status: string;
  editable: boolean;
  meetings: Meeting[];
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    committeeMetrics: b.query<
      { items: Committee[] },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/committee-indicators/' + year,
      providesTags: ['Committees', 'ComplianceConvivencia', 'SstManagement'],
      keepUnusedDataFor: 0,
    }),
    addCommitteeTask: b.mutation<
      { created: boolean },
      {
        year: number;
        meeting: string;
        title: string;
        notify_user_id?: string;
        responsible: string;
        due: string;
      }
    >({
      query: ({ year, ...body }) => ({
        url: '/v1/tenant/sst/committee-indicators/' + year,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstManagement'],
    }),
  }),
});
function rate(n: number, d: number) {
  return d
    ? n +
        ' de ' +
        d +
        ' · ' +
        (n / d).toLocaleString('es-CO', {
          style: 'percent',
          maximumFractionDigits: 1,
        })
    : '—';
}
function totals(rows: Meeting[]) {
  const held = rows.filter((m) => m.status === 'held');
  const tasks = held.flatMap((m) => m.actions);
  return [
    rate(held.length, rows.length),
    rate(held.filter((m) => m.act).length, held.length),
    held.filter((m) => m.file).length,
    tasks.length,
    tasks.filter((a) => a.late).length,
    tasks.filter((a) => a.evidence).length,
    rate(tasks.filter((a) => a.effective).length, tasks.length),
  ];
}
export function CommitteeIndicators({
  year,
  group,
  month,
  kind,
}: {
  year: number;
  group?: string;
  month?: string | null;
  kind?: Kind;
}) {
  const ctx = useAppSelector((s) => s.auth.context);
  const [period, setPeriod] = useState(year);
  const y = kind ? period : year;
  const tenant = ctx?.tenant_id ?? '';
  const skip =
    !ctx?.permissions.includes('sst.read') || group === 'resultado-decreto';
  const q = api.useCommitteeMetricsQuery({ tenant, year: y }, { skip });
  const [save, state] = api.useAddCommitteeTaskMutation();
  const [notice, message] = useState('');
  const full = useMatrixFullscreen();
  if (skip) return null;
  if (q.isError)
    return (
      <button type="button" onClick={() => void q.refetch()}>
        Reintentar consulta de comités
      </button>
    );
  if (!q.currentData) return <p role="status">Consultando comités…</p>;
  const items = q.currentData.items;
  const types: Kind[] = kind ? [kind] : ['copasst', 'convivencia'];
  return (
    <section
      aria-label="Indicadores de comités"
      className="panel measure-year"
      data-expanded={full.expanded}
      style={full.expanded ? {
        position: 'fixed', inset: 'clamp(8px, 2vw, 24px)', zIndex: 1500,
        overflow: 'auto', padding: 16, background: 'var(--surface, white)',
      } : { minWidth: 0, marginBlock: 10, padding: 12 }}
    >
      <div className="measure-tools">
        <h3>Comités · {month && group !== 'estructura' ? month : y}</h3>
        {kind && (
          <>
            <select
              aria-label="Vigencia del seguimiento"
              value={y}
              onChange={(e) => {
                setPeriod(Number(e.target.value));
                message('');
              }}
            >
              {years.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            {full.button}
          </>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {types.map((type) => {
        const committees = items.filter((c) => c.type === type);
        const rows = committees
          .flatMap((c) => c.meetings)
          .sort((a, b) => a.date.localeCompare(b.date));
        const label =
          type === 'convivencia'
            ? 'Convivencia laboral'
            : committees.some((c) => c.mode === 'vigia')
              ? 'Vigía SST'
              : 'COPASST';
        const data = totals(
          rows.filter((r) => !month || r.date.startsWith(month)),
        );
        if (!kind)
          return (
            <p key={type}>
              <strong>{label}</strong> ·{' '}
              {!committees.length
                ? 'Sin registro visible'
                : group === 'estructura'
                  ? committees.some((c) => c.status === 'conformed')
                    ? 'Conformado'
                    : 'Sin conformación registrada'
                  : group === 'proceso'
                    ? 'Reuniones realizadas · ' +
                      data[0] +
                      ' · Con acta · ' +
                      data[1]
                    : 'Compromisos eficaces · ' +
                      data[6] +
                      ' · Vencidos · ' +
                      data[4]}{' '}
              <Link
                to={'/app/comites?seccion=' + type + '&vista=gestion&year=' + y}
              >
                Ver seguimiento
              </Link>
            </p>
          );
        if (!committees.length)
          return (
            <p key={type}>
              Sin registros visibles de {label} para esta vigencia.
            </p>
          );
        return (
          <div key={tenant + type + y}>
            <details open={full.expanded || undefined}>
              <summary>
                Matriz anual de {label} · {rows.length} reuniones
              </summary>
              <p>
                Realizadas sobre reuniones registradas, sin cancelaciones. Actas
                sobre realizadas. Eficacia sobre compromisos vinculados al plan
                según el mes de la reunión. El guion indica falta de base para
                calcular el porcentaje.
              </p>
              <div className="measure-scroll">
                <table aria-label={'Matriz de ' + label}>
                  <thead>
                    <tr>
                      {[
                        'Periodo',
                        'Realizadas',
                        'Con acta',
                        'Actas con archivo',
                        'Compromisos',
                        'Vencidos',
                        'Con evidencia',
                        'Eficacia verificada',
                      ].map((h) => (
                        <th scope="col" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 13 }, (_, i) => {
                      const list =
                        i === 12
                          ? rows
                          : rows.filter(
                              (m) => Number(m.date.slice(5, 7)) === i + 1,
                            );
                      return (
                        <tr key={i}>
                          <th scope="row">
                            {i === 12
                              ? 'Total anual'
                              : new Date(y, i, 1).toLocaleString('es-CO', {
                                  month: 'long',
                                })}
                          </th>
                          {totals(list).map((v, j) => (
                            <td key={j}>{v}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
            <details>
              <summary>Seguimiento por reunión</summary>
              <p>
                Registra únicamente compromisos generales. El plan de
                mejoramiento es visible para el personal autorizado de SST.
                Omite casos, nombres de involucrados y datos confidenciales.
              </p>
              {!rows.length && <p>Aún no hay reuniones registradas.</p>}
              {rows.map((m) => (
                <details key={m.id}>
                  <summary>
                    {m.date} ·{' '}
                    {m.status === 'held'
                      ? m.act
                        ? 'Con acta'
                        : 'Sin acta'
                      : 'Programada'}{' '}
                    · {m.actions.length} compromisos
                  </summary>
                  {m.actions.map((a, i) => (
                    <p key={a.id}>
                      <Link
                        to={
                          '/app/sst?seccion=estandares&estandar=7.1.1&tab=registro&year=' +
                          y +
                          '&accionComite=' +
                          a.id
                        }
                      >
                        Compromiso {i + 1}
                      </Link>{' '}
                      · {a.due || 'Sin plazo'} ·{' '}
                      {a.late
                        ? 'Vencido'
                        : a.effective
                          ? 'Eficaz'
                          : a.status === 'completed'
                            ? 'Cerrado'
                            : 'Por verificar'}{' '}
                      · {a.evidence ? 'Con evidencia' : 'Sin evidencia'}
                    </p>
                  ))}
                  {m.status === 'held' &&
                    committees.some((c) => c.editable) &&
                    ctx?.permissions.includes('sst.manage') &&
                    !ctx.read_only && (
                      <form
                        className="form-grid"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const values = new FormData(form);
                          try {
                            const result = await save({
                              year: y,
                              meeting: m.id,
                              title: String(values.get('title')).trim(),
                              responsible: String(
                                values.get('responsible'),
                              ).trim(),
                              notify_user_id: String(values.get('notify_user_id') || '') || undefined,
                              due: String(values.get('due')),
                            }).unwrap();
                            message(
                              result.created
                                ? 'Compromiso creado en el plan de mejoramiento.'
                                : 'Ese compromiso ya está vinculado.',
                            );
                            if (result.created) form.reset();
                          } catch {
                            message(
                              'No se pudo registrar el compromiso. Revisa el plazo y la vigencia.',
                            );
                          }
                        }}
                      >
                        <label className="field">
                          Compromiso general
                          <input
                            name="title"
                            required
                            minLength={3}
                            maxLength={150}
                          />
                        </label>
                        <DeadlineAccount />
                        <label className="field">
                          Área o cargo responsable
                          <input name="responsible" required maxLength={150} />
                        </label>
                        <label className="field">
                          Fecha de compromiso
                          <input name="due" type="date" min={m.date} required />
                        </label>
                        <button
                          type="submit"
                          className="button button--primary"
                          disabled={state.isLoading}
                        >
                          Vincular al plan
                        </button>
                      </form>
                    )}
                </details>
              ))}
            </details>
          </div>
        );
      })}
    </section>
  );
}
