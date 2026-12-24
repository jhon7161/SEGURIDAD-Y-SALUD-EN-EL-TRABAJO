import { Link, useLocation } from 'react-router-dom';
import type {
  PlanningStep,
  PlanningStepStatus,
  PlanningWarning,
} from './planning';

const STATUS_LABEL: Record<PlanningStepStatus, string> = {
  complete: 'Completo',
  in_progress: 'En curso',
  pending: 'Pendiente',
  warning: 'Por alinear',
};

const STATUS_CLASS: Record<PlanningStepStatus, string> = {
  complete: 'badge badge--self-compliant',
  in_progress: 'badge badge--self-partial',
  pending: 'badge badge--self-pending',
  warning: 'badge badge--self-non-compliant',
};

interface SstPlanningChainProps {
  steps: PlanningStep[];
  warning?: PlanningWarning | null;
  compact?: boolean;
  loading?: boolean;
  title?: string;
  description?: string;
  /** En resúmenes (mapa PHVA) los pasos son informativos y no repiten enlaces. */
  linkSteps?: boolean;
}

export function SstPlanningChain({
  steps,
  warning,
  compact = false,
  loading = false,
  title = 'Ruta de planeación anual SST',
  description = 'La política define los objetivos, la evaluación inicial prioriza las brechas y el plan anual las convierte en actividades verificables.',
  linkSteps = true,
}: SstPlanningChainProps) {
  const location = useLocation();
  const estandarParam = new URLSearchParams(location.search).get('estandar');
  const currentCode =
    estandarParam && /^\d+\.\d+\.\d+$/.test(estandarParam)
      ? estandarParam
      : location.pathname.match(/\/estandares\/(\d+\.\d+\.\d+)\/?$/)?.[1] ??
        null;
  const showWarningAction =
    Boolean(warning?.to) &&
    linkSteps &&
    !steps.some((step) => step.to === warning?.to);
  return (
    <section
      className={`sst-planning-chain${compact ? ' sst-planning-chain--compact' : ''}`}
      aria-label={title}
    >
      <div className="sst-planning-chain__head">
        <div>
          <span className="eyebrow">Decreto 1072 de 2015</span>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <span className="badge badge--sst">PHVA · Planear</span>
      </div>

      {loading ? (
        <p className="table-secondary sst-planning-chain__loading">
          Cargando política, objetivos, evaluación inicial y plan anual…
        </p>
      ) : (
        <>
          <ol className="sst-planning-chain__steps">
            {steps.map((step, index) => {
              const isCurrent = step.code === currentCode;
              const stepContent = (
                <>
                  <span
                    className="sst-planning-chain__number"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <span className="sst-planning-chain__body">
                    <span className="sst-planning-chain__label">
                      {step.code} · {step.label}
                    </span>
                    <strong>{step.summary}</strong>
                    <span className={STATUS_CLASS[step.status]}>
                      {STATUS_LABEL[step.status]}
                    </span>
                  </span>
                </>
              );
              return (
                <li
                  key={step.code}
                  className={`sst-planning-chain__step sst-planning-chain__step--${step.status}`}
                >
                  {linkSteps && !isCurrent ? (
                    <Link to={step.to}>{stepContent}</Link>
                  ) : (
                    <span aria-current={isCurrent ? 'step' : undefined}>
                      {stepContent}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {warning && (
            <div className="sst-planning-chain__warning" role="status">
              <span>
                <strong>Para alinear:</strong> {warning.text}
              </span>
              {showWarningAction && warning.to && (
                <Link
                  to={warning.to}
                  className="button button--ghost button--small"
                >
                  {warning.action ?? 'Abrir'}
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
