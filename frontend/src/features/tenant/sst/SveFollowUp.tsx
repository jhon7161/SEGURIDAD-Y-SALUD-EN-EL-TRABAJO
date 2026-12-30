import { currentMeasure } from './sveScope';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import {
  useGetRelocationsQuery,
  useGetEmoExamsQuery,
  useGetEmoRecommendationsQuery,
  useGetSstManagementRecordsQuery,
  type EmoExam,
  type EmoRecommendation,
  type SstManagementRecord,
} from '../../api/tenantApi';
import './measurements.css';

export function colombiaToday() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
  }).format(new Date());
}
type Person = {
  id: string;
  name: string;
  exam?: EmoExam;
  measures: EmoRecommendation[];
  programs: SstManagementRecord[];
};
type Program = { key: string; short: string };
function followDate(r: SstManagementRecord) {
  const date = r.metadata?.next_evaluation_date;
  return r.due_date || (typeof date === 'string' && date ? date : null);
}
export function SveFollowUp({ programs }: { programs: readonly Program[] }) {
  const ctx = useAppSelector((s) => s.auth.context);
  const [params, setParams] = useSearchParams();
  const selected =
    programs.find((x) => x.key === params.get('program'))?.key ?? '';
  const current = (m: EmoRecommendation) => currentMeasure(m, today);
  const linked = (p: Person, m: EmoRecommendation) =>
    p.programs.filter((r) => r.metadata.adjustment_measure === m.id);
  const allowed =
    ctx?.permissions.includes('sst.read') &&
    ctx.permissions.includes('sst.medical.read');
  const options = { skip: !allowed, refetchOnMountOrArgChange: true };
  const exams = useGetEmoExamsQuery({ track_access: 'true' }, options);
  const recommendations = useGetEmoRecommendationsQuery(
    { status: 'active', track_access: 'true' },
    options,
  );
  const sve = useGetSstManagementRecordsQuery(
    { record_type: 'otro', standard_code: '3.1.4' },
    options,
  );
  const moves = useGetRelocationsQuery(undefined, options);
  const byEmployee = useMemo(() => {
    const entries = new Map<
      string,
      NonNullable<typeof moves.currentData>['items']
    >();
    for (const m of moves.currentData?.items ?? []) {
      if (m.status === 'cancelled') continue;
      const group = entries.get(m.employee_id) ?? [];
      group.push(m);
      entries.set(m.employee_id, group);
    }
    return entries;
  }, [moves.currentData]);
  const full = useMatrixFullscreen();
  const [query, search] = useState('');
  const [filter, select] = useState('Todos');
  const today = colombiaToday();
  const soon = new Date(Date.parse(today + 'T00:00:00Z') + 30 * 86400000)
    .toISOString()
    .slice(0, 10);
  const people = useMemo(() => {
    const rows = new Map<string, Person>();
    function person(id: string, name: string) {
      const row =
        rows.get(id) ?? ({ id, name, measures: [], programs: [] } as Person);
      rows.set(id, row);
      return row;
    }
    for (const e of exams.currentData?.items ?? []) {
      if (
        !e.employee_id ||
        e.person_kind !== 'employee' ||
        !e.performed_date ||
        e.performed_date > today ||
        !['performed', 'finished', 'pending_result'].includes(e.status)
      )
        continue;
      const p = person(e.employee_id, e.employee_name);
      if (
        !p.exam ||
        String(p.exam.performed_date) < e.performed_date ||
        (p.exam.performed_date === e.performed_date &&
          p.exam.created_at < e.created_at)
      )
        p.exam = e;
    }
    for (const r of recommendations.currentData?.items ?? []) {
      if (r.status === 'active' && r.employee_id)
        person(r.employee_id, r.employee_name).measures.push(r);
    }
    for (const r of sve.currentData?.items ?? []) {
      const id = String(
        r.metadata?.employee_id || r.responsible_employee_id || '',
      );
      if (
        !id ||
        !['planned', 'in_progress'].includes(r.status) ||
        (selected && r.metadata?.sve_program !== selected) ||
        !programs.some((p) => p.key === r.metadata?.sve_program)
      )
        continue;
      person(
        id,
        String(r.metadata.employee_name || r.employee_name || 'Trabajador'),
      ).programs.push(r);
    }
    return [...rows.values()]
      .filter((p) => !selected || p.programs.length)
      .map((p) => {
        const dates = [
          p.exam?.next_exam_date,
          ...p.measures.filter(m => currentMeasure(m, today)).map((m) => (m.is_permanent ? null : m.end_date)),
          ...p.programs.map(followDate),
        ]
          .filter((v): v is string => !!v)
          .sort();
        return {
          ...p,
          first: dates[0],
          late: dates.some((d) => d < today),
          upcoming: dates.some((d) => d >= today && d <= soon),
        };
      })
      .sort(
        (a, b) =>
          (a.first ?? '9999').localeCompare(b.first ?? '9999') ||
          a.name.localeCompare(b.name),
      );
  }, [
    exams.currentData,
    recommendations.currentData,
    sve.currentData,
    today,
    programs,
    selected,
  ]);
  if (!allowed) return <p>Se requiere acceso a SST y salud ocupacional.</p>;
  const sources = [exams, recommendations, sve];
  if (sources.some((s) => s.isError))
    return (
      <p role="alert">
        No se pudo consultar el seguimiento completo.{' '}
        <button
          type="button"
          onClick={() =>
            sources.filter((s) => s.isError).forEach((s) => void s.refetch())
          }
        >
          Reintentar
        </button>
      </p>
    );
  if (sources.some((s) => s.isFetching || !s.currentData))
    return <p role="status">Consultando seguimiento…</p>;
  const matches = people.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const filters: Record<string, (p: (typeof people)[number]) => boolean> = {
    Todos: () => true,
    Vencidos: (p) => p.late,
    'Próximos 30 días': (p) => p.upcoming,
    'Restricciones vigentes': (p) =>
      p.measures.some((m) => m.kind === 'restriction' && current(m)),
    'EMO sin registro': (p) => !p.exam,
    'Resultado pendiente': (p) => p.exam?.status === 'pending_result',
    'Medida vigente sin vínculo': (p) =>
      p.measures.some((m) => current(m) && !linked(p, m).length),
    'Vínculo por revisar': (p) =>
      p.programs.some(
        (r) =>
          !!r.metadata.adjustment_measure &&
          !p.measures.some(
            (m) => m.id === r.metadata.adjustment_measure && current(m),
          ),
      ),
    'Sin seguimiento SVE': (p) => !!p.measures.length && !p.programs.length,
    'Reubicación pendiente': (p) =>
      !!byEmployee.get(p.id)?.some((m) => m.status === 'pending'),
    'Ajustes pendientes': (p) =>
      p.programs.some((r) => r.metadata.adjustment_status === 'pending'),
    'SVE sin fecha': (p) => p.programs.some((r) => !followDate(r)),
  };
  const visible = matches.filter(filters[filter]);
  const deadline = (d: string | null) =>
    !d ? (
      'Sin fecha'
    ) : (
      <span
        className={
          d < today
            ? 'badge badge--comp-overdue'
            : d <= soon
              ? 'badge badge--comp-pending'
              : ''
        }
      >
        {d} ·{' '}
        {d < today
          ? 'Vencido'
          : d === today
            ? 'Hoy'
            : d <= soon
              ? 'Próximo'
              : 'Programado'}
      </span>
    );
  return (
    <section
      className="panel measure-year"
      aria-label="Seguimiento EMO y SVE"
      style={
        full.expanded
          ? {
              position: 'fixed',
              inset: 'clamp(8px,2vw,24px)',
              background: 'var(--surface,white)',
              overflow: 'auto',
              padding: 16,
              zIndex: 1500,
            }
          : { minWidth: 0 }
      }
    >
      <div className="measure-tools">
        <h2>Seguimiento EMO y SVE</h2>
        {full.button}
      </div>
      <p>
        Estado actual al {today} en Colombia. Se incluyen pendientes abiertos de
        años anteriores. Las fechas se revisan por separado. Una recomendación
        no implica inscripción en un programa. El filtro de programa muestra
        personas con seguimiento abierto. El último examen y las medidas
        corresponden al trabajador. Solo se indica un vínculo cuando el
        seguimiento identifica la medida.
      </p>
      <div className="row-actions">
        <Link to="/app/sst/salud?seccion=emo">Exámenes</Link>
        <Link to="/app/sst/salud?seccion=emo&tab=recommendations">
          Recomendaciones y restricciones
        </Link>
        <Link
          to={
            '?seccion=sve&vista=cobertura&year=' +
            (params.get('year') || today.slice(0, 4))
          }
        >
          Cobertura SVE
        </Link>
      </div>
      <label>
        Programa de seguimiento
        <select
          className="input"
          value={selected}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            if (e.target.value) next.set('program', e.target.value);
            else next.delete('program');
            select('Todos');
            setParams(next);
          }}
        >
          <option value="">
            Todos los programas y personas sin seguimiento
          </option>
          {programs.map((x) => (
            <option key={x.key} value={x.key}>
              {x.short}
            </option>
          ))}
        </select>
      </label>
      <input
        className="input"
        type="search"
        placeholder="Buscar trabajador"
        aria-label="Buscar trabajador"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="row-actions">
        {Object.entries(filters)
          .filter(([label]) => !selected || label !== 'Sin seguimiento SVE')
          .map(([label, test]) => (
            <button
              key={label}
              className={
                'button button--small ' +
                (filter === label ? 'button--primary' : 'button--ghost')
              }
              aria-pressed={filter === label}
              onClick={() => select(label)}
              type="button"
            >
              {label} · {matches.filter(test).length}
            </button>
          ))}
      </div>
      <div className="measure-scroll">
        <table>
          <thead>
            <tr>
              {[
                'Trabajador',
                'Último EMO realizado',
                'Próximo EMO',
                'Medidas y vínculo con SVE',
                'Seguimientos SVE abiertos',
                'Reubicaciones',
              ].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                <td>
                  {p.exam?.performed_date || 'Sin registro'}
                  {p.exam?.status === 'pending_result' &&
                    ' · Resultado pendiente'}
                </td>
                <td>{deadline(p.exam?.next_exam_date ?? null)}</td>
                <td>
                  {p.measures.length
                    ? p.measures.map((m) => (
                        <p key={m.id}>
                          {m.kind === 'restriction'
                            ? 'Restricción'
                            : 'Recomendación'}{' '}
                          ·{' '}
                          {m.is_permanent ? 'Permanente' : deadline(m.end_date)}
                          {m.start_date &&
                            m.start_date > today &&
                            ' · Inicia ' + m.start_date}
                          {current(m) && ' · Vigente'}
                          <br />
                          {m.exam_id && m.exam_id === p.exam?.id
                            ? 'Del último EMO'
                            : m.exam_id
                              ? 'De otro EMO'
                              : 'Sin EMO vinculado'}
                          <br />
                          {linked(p, m).length
                            ? 'Vinculada a ' +
                              [
                                ...new Set(
                                  linked(p, m).map(
                                    (r) =>
                                      programs.find(
                                        (x) => x.key === r.metadata.sve_program,
                                      )?.short,
                                  ),
                                ),
                              ].join(', ')
                            : 'Sin vínculo con los seguimientos mostrados'}
                        </p>
                      ))
                    : 'Sin medidas activas'}
                </td>
                <td>
                  {p.programs.length
                    ? p.programs.map((r) => {
                        const prog = programs.find(
                          (x) => x.key === r.metadata.sve_program,
                        )!;
                        const year = String(
                          r.metadata.sve_year ??
                            r.start_date?.slice(0, 4) ??
                            today.slice(0, 4),
                        );
                        return (
                          <p key={r.id}>
                            <Link
                              to={
                                '?' +
                                new URLSearchParams({
                                  seccion: 'sve',
                                  program: prog.key,
                                  year,
                                  seguimiento: r.id,
                                })
                              }
                            >
                              {prog.short} · {year}
                            </Link>
                            <br />
                            {deadline(followDate(r))}
                            {!!r.metadata.adjustment_measure &&
                              !p.measures.some(
                                (m) =>
                                  m.id === r.metadata.adjustment_measure &&
                                  current(m),
                              ) && (
                                <strong>
                                  {' '}
                                  · Revisar vigencia de la medida vinculada
                                </strong>
                              )}
                            {r.metadata.adjustment_status === 'pending' && (
                              <>
                                <br />
                                Ajuste pendiente ·{' '}
                                {String(
                                  r.metadata.adjustment_owner ||
                                    'Sin responsable',
                                )}
                              </>
                            )}
                          </p>
                        );
                      })
                    : 'Sin seguimiento abierto'}
                </td>
                <td>
                  {moves.isError ? (
                    <button type="button" onClick={() => void moves.refetch()}>
                      Reintentar historial
                    </button>
                  ) : moves.isFetching ? (
                    'Consultando…'
                  ) : (
                    <>
                      {byEmployee
                        .get(p.id)
                        ?.slice(0, 3)
                        .map((m) => (
                          <p key={m.id}>
                            {m.status === 'pending' ? 'Pendiente' : 'Aplicada'}{' '}
                            · {m.effective_date}
                            <br />
                            {m.destination_position_name || 'Sin cargo'}
                            <br />
                            {m.restriction_snapshot?.some((x) =>
                              p.measures.some(
                                (r) =>
                                  r.kind === 'restriction' && r.id === x.id,
                              ),
                            )
                              ? 'Con restricción vinculada'
                              : 'Sin coincidencia con restricciones activas'}
                          </p>
                        ))}
                      {!byEmployee.has(p.id) && 'Sin reubicación registrada'}
                    </>
                  )}
                  <div>
                    <Link
                      to="/app/sst/salud?seccion=reubicaciones"
                      state={{ tenant: ctx?.tenant_id, sveEmployee: p.id }}
                    >
                      Revisar reubicación
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && <p>Sin coincidencias para estos filtros.</p>}
    </section>
  );
}
