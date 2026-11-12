import type { ReactNode } from 'react';
import { formatDateOnly } from '../../../lib/format';
import { eventConditionLabel, eventStatusLabel, formatIndicator, type AtelEvent } from './indicatorData';

export interface IndicatorBreakdownRow {
  key: string;
  label: string;
  numerator: number;
  denominator: number;
  result: number;
  detail?: string;
}

interface IndicatorMeasurementPanelProps {
  code: string;
  periodLabel: string;
  formula: string;
  legalBasis: string;
  numeratorLabel: string;
  numeratorValue: number;
  numeratorDetail: ReactNode;
  denominatorLabel: string;
  denominatorValue: number;
  denominatorDetail: ReactNode;
  resultLabel: string;
  result: number;
  goal: number | null;
  goalLabel?: string;
  sourceNote: ReactNode;
  warnings?: ReactNode;
  breakdown?: {
    title: string;
    numeratorLabel: string;
    denominatorLabel: string;
    resultLabel: string;
    rows: IndicatorBreakdownRow[];
  };
  children?: ReactNode;
}

function resultTone(
  result: number,
  goal: number | null,
): 'ok' | 'alert' | 'neutral' {
  if (goal === null) return 'neutral';
  return result <= goal ? 'ok' : 'alert';
}

export function IndicatorMeasurementPanel({
  code,
  periodLabel,
  formula,
  legalBasis,
  numeratorLabel,
  numeratorValue,
  numeratorDetail,
  denominatorLabel,
  denominatorValue,
  denominatorDetail,
  resultLabel,
  result,
  goal,
  goalLabel = 'Meta de referencia',
  sourceNote,
  warnings,
  breakdown,
  children,
}: IndicatorMeasurementPanelProps) {
  const tone = resultTone(result, goal);
  return (
    <div className="indicator-source-panel sst-indicator-panel">
      <div className="sst-indicator-panel__top">
        <div>
          <span className="badge badge--sst">Medición {code}</span>
          <h4>Resultado {periodLabel}</h4>
          <p className="table-secondary">{sourceNote}</p>
        </div>
        <div
          className={`sst-indicator-result sst-indicator-result--${tone}`}
          aria-live="polite"
        >
          <span className="stat-label">{resultLabel}</span>
          <strong>{formatIndicator(result)}</strong>
          <span>
            {goal === null
              ? 'Sin meta definida'
              : `${goalLabel}: ${formatIndicator(goal)}`}
          </span>
          {goal !== null && (
            <span className="sst-indicator-result__status">
              {tone === 'ok'
                ? 'Dentro de la meta'
                : 'Por encima de la meta'}
            </span>
          )}
        </div>
      </div>

      {warnings}

      <div className="indicator-formula">
        <div>
          <span className="stat-label">Fórmula del artículo 30</span>
          <strong>{formula}</strong>
        </div>
        <p className="table-secondary">{legalBasis}</p>
      </div>

      <div className="sst-indicator-data">
        <div>
          <span className="stat-label">{numeratorLabel}</span>
          <strong>{numeratorValue.toLocaleString('es-CO')}</strong>
          <span className="table-secondary">{numeratorDetail}</span>
        </div>
        <div>
          <span className="stat-label">{denominatorLabel}</span>
          <strong>{denominatorValue.toLocaleString('es-CO')}</strong>
          <span className="table-secondary">{denominatorDetail}</span>
        </div>
      </div>

      {breakdown && breakdown.rows.length > 0 && (
        <div className="sst-indicator-breakdown">
          <div className="form-section-heading">
            <h5>{breakdown.title}</h5>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Periodo</th>
                  <th>{breakdown.numeratorLabel}</th>
                  <th>{breakdown.denominatorLabel}</th>
                  <th>{breakdown.resultLabel}</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.rows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td>{row.numerator}</td>
                    <td>{row.denominator}</td>
                    <td>{formatIndicator(row.result)}</td>
                    <td>{row.detail ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

interface IndicatorEventTableProps {
  events: AtelEvent[];
  title: string;
  emptyMessage: string;
  showLostDays?: boolean;
}

export function IndicatorEventTable({
  events,
  title,
  emptyMessage,
  showLostDays = false,
}: IndicatorEventTableProps) {
  return (
    <div className="sst-indicator-events">
      <div className="form-section-heading">
        <h5>{title}</h5>
        <p>
          {events.length} evento(s) tomados de las investigaciones AT/EL de
          3.2.1 y 3.2.2. Los incidentes no suman en los índices de accidentalidad.
        </p>
      </div>
      {events.length === 0 ? (
        <p className="table-secondary">{emptyMessage}</p>
      ) : (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Evento</th>
                <th>Trabajador</th>
                {showLostDays && <th>Días perdidos</th>}
                <th>Situación</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{formatDateOnly(event.date)}</td>
                  <td>
                    <div className="table-primary">{event.title}</div>
                    {event.diagnosis && (
                      <div className="table-secondary">{event.diagnosis}</div>
                    )}
                  </td>
                  <td>{event.worker}</td>
                  {showLostDays && <td>{event.lostDays}</td>}
                  <td>
                    <span
                      className={
                        event.fatal
                          ? 'badge badge--rejected'
                          : event.type === 'EL'
                            ? 'badge badge--self-partial'
                            : 'badge badge--sst'
                      }
                    >
                      {eventConditionLabel(event)}
                    </span>
                  </td>
                  <td>{eventStatusLabel(event.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
