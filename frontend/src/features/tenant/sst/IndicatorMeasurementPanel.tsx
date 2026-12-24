import type { ReactNode } from 'react';
import { formatDateOnly } from '../../../lib/format';
import { IndicatorConsolidatedMatrix } from './IndicatorConsolidatedMatrix';
import {
  eventConditionLabel,
  eventStatusLabel,
  formatIndicatorByCode,
  type AtelEvent,
} from './indicatorData';
import { STANDARD_GUIDANCE_BY_CODE } from './standardGuidance.generated';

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
  year?: number;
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
  isLoading?: boolean;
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
  year,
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
  isLoading = false,
  breakdown,
  children,
}: IndicatorMeasurementPanelProps) {
  const tone = isLoading ? 'neutral' : resultTone(result, goal);
  const guidance = STANDARD_GUIDANCE_BY_CODE.get(code);
  const periodDisplay = periodLabel.replace(/^del\s+/i, '');
  const periodCard =
    periodDisplay.charAt(0).toUpperCase() + periodDisplay.slice(1);
  const processSteps =
    guidance?.steps ?? [
      'Reúne los datos de las fuentes indicadas y verifica que estén completos.',
      'Confirma el periodo y el número de trabajadores del denominador.',
      'Calcula el indicador con la fórmula del artículo 30 de la Resolución 0312 de 2019.',
      'Revisa el resultado con el COPASST o la alta dirección y guarda la evidencia.',
    ];
  return (
    <div className="indicator-source-panel sst-indicator-panel">
      <section
        className="sst-indicator-process"
        aria-labelledby={`indicator-process-${code}`}
      >
        <div className="sst-indicator-section-heading">
          <span className="badge badge--sst">Proceso</span>
          <h4 id={`indicator-process-${code}`}>
            Cómo se construye el indicador
          </h4>
          <p className="table-secondary">
            Sigue estos pasos con los datos que ya existen en la aplicación. No
            crees listas paralelas ni registres el mismo evento dos veces.
          </p>
        </div>

        <div className="sst-indicator-process__source">
          <span className="stat-label">Fuente de datos</span>
          <p>{sourceNote}</p>
        </div>

        <details className="sst-indicator-process__more">
          <summary>Ver pasos, responsable y evidencia del cálculo</summary>
          <div className="sst-indicator-process__grid">
            <div>
              <span className="stat-label">Responsable</span>
              <strong>
                {guidance?.responsible ?? 'Responsable del SG-SST'}
              </strong>
            </div>
            <div>
              <span className="stat-label">Frecuencia</span>
              <strong>
                {guidance?.frequency ?? 'Según el periodo del estándar'}
              </strong>
            </div>
            <div>
              <span className="stat-label">Periodo</span>
              <strong>{periodCard}</strong>
            </div>
          </div>

          <ol className="sst-indicator-process__steps">
            {processSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          {guidance && guidance.evidence.length > 0 && (
            <details className="sst-indicator-process__evidence">
              <summary>Evidencia mínima del proceso</summary>
              <ul>
                {guidance.evidence.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
          )}
        </details>
      </section>

      <section
        className="sst-indicator-result-section"
        aria-labelledby={`indicator-result-${code}`}
      >
        <div className="sst-indicator-panel__top">
          <div>
            <span className="badge badge--sst">Resultado</span>
            <h4 id={`indicator-result-${code}`}>Resultado {periodLabel}</h4>
            <p className="table-secondary">
              Cálculo con la fórmula del artículo 30 de la Resolución 0312 de
              2019.
            </p>
          </div>
          <div
            className={`sst-indicator-result sst-indicator-result--${tone}`}
            aria-live="polite"
          >
            <span className="stat-label">{resultLabel}</span>
            <strong>
              {isLoading ? 'Calculando…' : formatIndicatorByCode(code, result)}
            </strong>
            <span>
              {goal === null
                ? 'Sin meta definida'
                : `${goalLabel}: ${formatIndicatorByCode(code, goal)}`}
            </span>
            {!isLoading && goal !== null && (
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

        {year && <IndicatorConsolidatedMatrix year={year} />}

        {breakdown && breakdown.rows.length > 0 && (
          <details className="sst-indicator-breakdown">
            <summary>{breakdown.title}</summary>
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
                      <td>{formatIndicatorByCode(code, row.result)}</td>
                      <td>{row.detail ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}

        {children}
      </section>
    </div>
  );
}

interface IndicatorEventTableProps {
  events: AtelEvent[];
  title: string;
  emptyMessage: string;
  showLostDays?: boolean;
  showChargedDays?: boolean;
}

export function IndicatorEventTable({
  events,
  title,
  emptyMessage,
  showLostDays = false,
  showChargedDays = false,
}: IndicatorEventTableProps) {
  return (
    <details className="sst-indicator-events">
      <summary>
        {title}{' '}
        <span className="table-secondary">({events.length})</span>
      </summary>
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
                {showLostDays && <th>Días de incapacidad</th>}
                {showChargedDays && <th>Días cargados</th>}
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
                  {showChargedDays && <td>{event.chargedDays}</td>}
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
    </details>
  );
}
