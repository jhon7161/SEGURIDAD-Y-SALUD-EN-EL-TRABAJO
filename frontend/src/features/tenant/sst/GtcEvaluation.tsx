import { recordedDay, type EventReview } from './eventReview';
import { InspectionActions } from './InspectionActions';
import { ControlProof } from './ControlEvidence';
import { useState, useRef } from 'react';
import {
  useUpdateRiskAssessmentMutation,
  type SstRiskAssessment,
  type SstRiskControl,
} from '../../api/tenantApi';
import { queryErrorMessage } from '../../../lib/api';
type Entry = {
  year: number;
  revision: number;
  at: string;
  nd: number | 'B';
  ne: number;
  nc: number;
  np: number | null;
  nr: number | null;
  level: string;
  reason: string;
  controls: SstRiskControl[];
  task: string;
  area: string;
  existing: string;
};
export function timeline(row: SstRiskAssessment) {
  return (
    (row as SstRiskAssessment & { evaluations?: Entry[] }).evaluations ?? []
  );
}
export function GtcEvaluation({
  row,
  year,
  manage,
  controls,
  linkedControl,
  signal,
  review,
  mode,
}: {
  mode: string;
  row: SstRiskAssessment;
  year: number;
  manage: boolean;
  controls: SstRiskControl[];
  linkedControl?: string | null;
  signal?: EventReview;
  review: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [update, state] = useUpdateRiskAssessmentMutation();
  const [error, fail] = useState('');
  const all = timeline(row);
  const history = all.filter((x) => x.year === year);
  const initial = history.at(-1),
    last = history[0];
  const valid = controls.filter((c) =>
    ['verificado', 'implementado', 'cerrado'].includes(c.status),
  );
  const linked = controls.find(c => c.id === linkedControl);
  const reduction =
    initial?.nr && last?.nr && last.revision > 1
      ? (((initial.nr - last.nr) * 100) / initial.nr).toFixed(1)
      : null;
  return (
    <div style={{ minWidth: 180, whiteSpace: 'normal' }}>
      <strong>
        {year} ·{' '}
        {initial
          ? 'Inicial ' + (initial.nr ?? '—') + ' · ' + initial.level
          : 'Sin valorar'}
      </strong>
      {last && last.revision > 1 && (
        <div>
          Residual {last.nr ?? '—'} · {last.level}
          {reduction !== null && (
            <small> · Reducción del NR {reduction}%</small>
          )}
        </div>
      )}
      {['Inicial', 'Residual', 'Historial'].includes(mode) &&
        history
          .filter(
            (x) =>
              mode === 'Historial' ||
              (mode === 'Inicial' ? x.revision === 1 : x.revision > 1),
          )
          .map((x) => (
            <p key={x.revision}>
              ND {x.nd} · NE {x.ne} · NP {x.np ?? '—'} · NC {x.nc} · NR{' '}
              {x.nr ?? '—'} · {x.level}
            </p>
          ))}
      <button
        type="button"
        className="button button--ghost button--small"
        onClick={() => modal.current?.showModal()}
      >
        {manage ? (initial ? 'Reevaluar' : 'Valorar') + ' · ' : ''}Historial
      </button>
      {signal && signal.pending > 0 && (
        <div><strong>Revisar por eventos · {signal.pending}</strong></div>
      )}
      <dialog
        ref={modal}
        aria-label="Valoración GTC 45"
        style={{
          margin: 'auto',
          width: 'min(660px,92vw)',
          maxHeight: '86dvh',
          border: 0,
          borderRadius: 18,
          padding: 24,
          background: 'var(--surface,white)',
          color: 'var(--text,#172944)',
          overflow: 'auto',
        }}
      >
        <button
          className="button button--ghost"
          type="button"
          style={{ float: 'right' }}
          onClick={() => modal.current?.close()}
        >
          Cerrar
        </button>
        <h3>
          {row.hazard_name} · {year}
        </h3>
        <p>
          {row.task} · {row.area_name}
        </p>
        {signal && (
          <section aria-label="Eventos y valoración anual" className="form-section">
            <strong>Eventos vinculados en {year} · {signal.total}</strong>
            <p>{signal.day ? 'Última valoración registrada · ' + signal.day : 'Sin fecha de valoración GTC 45 para esta vigencia'}</p>
            {signal.day && <p>Posteriores · {signal.after} · Mismo día · {signal.same}</p>}
            {signal.unknown > 0 && <p>Sin fechas suficientes para comparar · {signal.unknown}</p>}
            {signal.pending > 0 && <>
              <p>Para revisar · AT {signal.counts.AT} · EL {signal.counts.EL} · Incidentes {signal.counts.Incidente}</p>
              {signal.counts.Mortal > 0 && <strong>Mortales incluidos · {signal.counts.Mortal}</strong>}
              <p>Contrasta la investigación con las inspecciones y evidencias antes de reevaluar. La coincidencia de fechas no demuestra que un control haya fallado.</p>
              {last && last.controls.length > 0 && <details>
                <summary>Controles de la última valoración · {last.controls.length}</summary>
                {last.controls.map(c => <p key={c.id}>{c.description} · {c.status} <ControlProof control={c} /></p>)}
              </details>}
            </>}
          </section>
        )}
        <InspectionActions key={year + (linkedControl || "")} assessment={row.id} year={year} control={linkedControl} />
        {linkedControl && <p role="status">
          {linked ? 'Control de la acción · ' + linked.description + ' · ' + linked.status : 'El control vinculado no está disponible.'}
          {initial && linked && !valid.includes(linked) && ' Revisa su implementación antes de incluirlo en la reevaluación.'}
        </p>}
        {manage &&
          row.status !== 'cerrado' &&
          (initial && !valid.length ? (
            <button
              className="button"
              type="button"
              onClick={() => {
                modal.current?.close();
                review();
              }}
            >
              Registrar controles implementados para reevaluar
            </button>
          ) : (
            <form
              key={last?.revision ?? 0}
              style={{ display: 'grid', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const evaluation = {
                  year,
                  revision: last?.revision ?? 0,
                  nd: form.get('nd') === 'B' ? 'B' : Number(form.get('nd')),
                  ne: Number(form.get('ne')),
                  nc: Number(form.get('nc')),
                  reason: form.get('reason'),
                  controls: form.getAll('controls'),
                };
                if (initial && !evaluation.controls.length) {
                  fail('Selecciona los controles evaluados.');
                  return;
                }
                fail('');
                try {
                  const saved = await update({
                    id: row.id,
                    body: { evaluation } as Parameters<
                      typeof update
                    >[0]['body'],
                  }).unwrap();
                  if (
                    !timeline(saved).some(
                      (x) =>
                        x.year === year &&
                        x.revision === evaluation.revision + 1,
                    )
                  )
                    throw new Error();
                  modal.current?.close();
                } catch (err) {
                  fail(
                    queryErrorMessage(
                      err,
                      'No se confirmó el registro. Revisa la vigencia y actualiza la matriz.',
                    ),
                  );
                }
              }}
            >
              <strong>
                GTC 45 · {initial ? 'Riesgo residual' : 'Valoración inicial'}
              </strong>
              {initial &&
                valid.map((c) => (
                  <label key={c.id}>
                    <input type="checkbox" name="controls" value={c.id} />{' '}
                    {c.id === linkedControl && <strong>Acción de mejora · </strong>}
                    {c.description} · {c.status} · {c.evidence_path ? 'Con PDF' : 'Sin PDF'}
                  </label>
                ))}
              {Object.entries({
                nd: [
                  'Deficiencia',
                  '10 Muy alta',
                  '6 Alta',
                  '2 Media',
                  'B Baja, sin puntuación',
                ],
                ne: [
                  'Exposición',
                  '4 Continua',
                  '3 Frecuente',
                  '2 Ocasional',
                  '1 Esporádica',
                ],
                nc: [
                  'Consecuencia',
                  '100 Mortal',
                  '60 Muy grave',
                  '25 Grave',
                  '10 Leve',
                ],
              }).map(([key, [title, ...opts]]) => (
                <label className="field" key={key}>
                  {title} ({key.toUpperCase()})
                  <select className="input" name={key} required defaultValue="">
                    <option disabled value="">
                      Selecciona
                    </option>
                    {opts.map((o) => (
                      <option key={o} value={o.split(' ')[0]}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <small>
                NP = ND × NE · NR = NP × NC. Con deficiencia baja se registra
                nivel IV sin puntaje.
              </small>
              <label className="field">
                Justificación y evidencia
                <textarea
                  className="input"
                  required
                  minLength={5}
                  maxLength={1000}
                  name="reason"
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <button
                className="button button--primary"
                disabled={state.isLoading}
              >
                Guardar valoración {year}
              </button>
            </form>
          ))}
        <h4>Historial de vigencias</h4>
        {all.map((x) => (
          <details key={x.year + '-' + x.revision}>
            <summary>
              {x.year} ·{' '}
              {x.revision === 1 ? 'Inicial' : 'Residual ' + (x.revision - 1)} ·
              NR {x.nr ?? '—'} · Nivel {x.level}
            </summary>
            <p>
              {recordedDay(x.at)} · {x.area} · {x.task}
            </p>
            <p>
              ND {x.nd} · NE {x.ne} · NP {x.np ?? '—'} · NC {x.nc}
            </p>
            <p>{x.existing}</p>
            {x.controls.map((c) => (
              <p key={c.id}>
                {c.description} · {c.status}
                <ControlProof control={c} />
              </p>
            ))}
            <p>{x.reason}</p>
          </details>
        ))}
      </dialog>
    </div>
  );
}
